// Android 应用内更新：资产与 SHA256SUMS 清单解析、原生错误码归一、控制器流程（取清单 → 下载校验 → 系统安装器）
import { describe, expect, it } from 'vitest';
import {
  SHA256SUMS_ASSET_NAME,
  androidApkAssetName,
  findReleaseAsset,
  isReleaseAssetUrl,
  isUpdateErrorCode,
  parseLatestRelease,
  parseSha256Sums,
  type ReleaseAsset,
  type ReleaseInfo,
} from '../../src/platform/updateCheck';
import { normalizeProgress, toUpdateErrorCode, type AndroidUpdatesPlugin } from '../../src/platform/androidBridge';
import { IDLE_ANDROID, SHA256SUMS_MAX_BYTES, createAndroidUpdater } from '../../src/platform/androidUpdater';

const APK_SHA = `${'ab'.repeat(31)}cd`;
const APK_NAME = androidApkAssetName('99.0.0');
const APK_ASSET: ReleaseAsset = { name: APK_NAME, url: `https://github.com/kw12121212/starpact/releases/download/v99.0.0/${APK_NAME}` };
const SUMS_ASSET: ReleaseAsset = { name: SHA256SUMS_ASSET_NAME, url: 'https://github.com/kw12121212/starpact/releases/download/v99.0.0/SHA256SUMS.txt' };

function release(assets: ReleaseAsset[] = [APK_ASSET, SUMS_ASSET]): ReleaseInfo {
  return {
    tag: 'v99.0.0',
    version: '99.0.0',
    notes: '',
    htmlUrl: 'https://github.com/kw12121212/starpact/releases/tag/v99.0.0',
    publishedAt: null,
    assets,
  };
}

describe('发布资产与校验清单解析', () => {
  it('只认本仓库 Release 的 HTTPS 下载地址', () => {
    expect(isReleaseAssetUrl(APK_ASSET.url)).toBe(true);
    for (const bad of [
      'http://github.com/kw12121212/starpact/releases/download/v1/a.apk',
      'https://evil.example/kw12121212/starpact/releases/download/v1/a.apk',
      'https://github.com/other/repo/releases/download/v1/a.apk',
      'https://github.com/kw12121212/starpact/releases/download/',
      'https://user@github.com/kw12121212/starpact/releases/download/v1/a.apk',
      'https://github.com/kw12121212/starpact/releases/tag/v1',
      'not a url',
      null,
      42,
    ]) {
      expect(isReleaseAssetUrl(bad), String(bad)).toBe(false);
    }
  });

  it('GitHub API 的 assets：保留合法资产，丢弃非法地址与空名字，同名只留第一个；没有 assets 时为空数组', () => {
    const parsed = parseLatestRelease({
      tag_name: 'v99.0.0',
      assets: [
        { name: APK_NAME, browser_download_url: APK_ASSET.url },
        { name: SHA256SUMS_ASSET_NAME, browser_download_url: SUMS_ASSET.url },
        { name: 'evil.apk', browser_download_url: 'https://evil.example/evil.apk' },
        { name: '', browser_download_url: APK_ASSET.url },
        { name: APK_NAME, browser_download_url: 'https://github.com/kw12121212/starpact/releases/download/v99.0.0/other.apk' },
        'junk',
      ],
    });
    expect(parsed?.assets).toEqual([APK_ASSET, SUMS_ASSET]);
    expect(parseLatestRelease({ tag_name: 'v99.0.0' })?.assets).toEqual([]);
  });

  it('Android 安装包按版本命名，可在资产里找到；找不到返回 null', () => {
    expect(APK_NAME).toBe('Starpact-99.0.0-android.apk');
    expect(findReleaseAsset(release(), APK_NAME)).toEqual(APK_ASSET);
    expect(findReleaseAsset(release(), 'Starpact-99.0.1-android.apk')).toBeNull();
    expect(findReleaseAsset(release([]), APK_NAME)).toBeNull();
  });

  it('SHA256SUMS.txt：两个空格与二进制星号两种格式、CRLF、大小写混排都认；没有该文件或行格式非法返回 null', () => {
    expect(parseSha256Sums(`${APK_SHA}  ${APK_NAME}\n${'0'.repeat(64)}  SHA256SUMS.txt\n`, APK_NAME)).toBe(APK_SHA);
    expect(parseSha256Sums(`${APK_SHA.toUpperCase()} *${APK_NAME}\r\n`, APK_NAME)).toBe(APK_SHA);
    expect(parseSha256Sums(`${APK_SHA}  ${APK_NAME}`, 'other.apk')).toBeNull();
    expect(parseSha256Sums(`not-a-hash  ${APK_NAME}\n${'abc'}  ${APK_NAME}\n`, APK_NAME)).toBeNull();
    expect(parseSha256Sums('', APK_NAME)).toBeNull();
  });
});

describe('原生层结果归一', () => {
  it('原生 reject 的稳定错误码原样透传；Capacitor 自己的代码与认不出的值按兜底码处理', () => {
    expect(isUpdateErrorCode('HASH_MISMATCH')).toBe(true);
    expect(isUpdateErrorCode('UNIMPLEMENTED')).toBe(false);
    expect(toUpdateErrorCode({ code: 'PERMISSION_REQUIRED', message: 'x' }, 'DOWNLOAD_FAILED')).toBe('PERMISSION_REQUIRED');
    expect(toUpdateErrorCode({ code: 'UNAVAILABLE' }, 'DOWNLOAD_FAILED')).toBe('DOWNLOAD_FAILED');
    expect(toUpdateErrorCode(new Error('boom'), 'INSTALL_FAILED')).toBe('INSTALL_FAILED');
    expect(toUpdateErrorCode(null, 'INSTALL_FAILED')).toBe('INSTALL_FAILED');
  });

  it('进度事件：百分比夹到 0–100，缺字段的长度按未知处理，不合法返回 null', () => {
    expect(normalizeProgress({ percent: 40.4, bytes: 4, total: 10 })).toEqual({ percent: 40, bytes: 4, total: 10 });
    expect(normalizeProgress({ percent: 140 })).toEqual({ percent: 100, bytes: 0, total: -1 });
    expect(normalizeProgress({ percent: -3 })).toEqual({ percent: 0, bytes: 0, total: -1 });
    expect(normalizeProgress({ percent: '40' })).toBeNull();
    expect(normalizeProgress(null)).toBeNull();
  });
});

interface FakePlugin {
  plugin: AndroidUpdatesPlugin;
  calls: Array<{ method: string; options: unknown }>;
  behavior: { sumsText: string; fetchError: unknown; downloadError: unknown; installStatus: 'permission-required' | 'started' };
  emit(progress: unknown): void;
}

function fakePlugin(): FakePlugin {
  const calls: Array<{ method: string; options: unknown }> = [];
  let progress: ((p: unknown) => void) | null = null;
  const behavior = { sumsText: `${APK_SHA}  ${APK_NAME}\n`, fetchError: null as unknown, downloadError: null as unknown, installStatus: 'permission-required' as 'permission-required' | 'started' };
  const plugin: AndroidUpdatesPlugin = {
    async getAppInfo() {
      calls.push({ method: 'getAppInfo', options: undefined });
      return { versionName: '0.3.0', versionCode: 3 };
    },
    async fetchText(options) {
      calls.push({ method: 'fetchText', options });
      if (behavior.fetchError) throw behavior.fetchError;
      return { status: 200, text: behavior.sumsText, sha256: 'f'.repeat(64) };
    },
    async downloadApk(options) {
      calls.push({ method: 'downloadApk', options });
      if (behavior.downloadError) throw behavior.downloadError;
      progress?.({ percent: 40, bytes: 4, total: 10 });
      return { fileName: options.fileName, size: 10, sha256: options.sha256 };
    },
    async installApk() {
      calls.push({ method: 'installApk', options: undefined });
      return { status: behavior.installStatus };
    },
    async openReleasePage(options) {
      calls.push({ method: 'openReleasePage', options });
      return { opened: true };
    },
    async addListener(_event, callback) {
      calls.push({ method: 'addListener', options: null });
      progress = callback as (p: unknown) => void;
      return { remove: async () => undefined };
    },
  };
  return { plugin, calls, behavior, emit: (p) => progress?.(p) };
}

const methods = (fake: FakePlugin): string[] => fake.calls.map((c) => c.method);

describe('createAndroidUpdater', () => {
  it('构造时只订阅进度：不取清单、不下载、不安装', () => {
    const fake = fakePlugin();
    const updater = createAndroidUpdater(fake.plugin);
    expect(methods(fake)).toEqual(['addListener']);
    expect(updater.getView()).toEqual(IDLE_ANDROID);
  });

  it('完整流程：原生取 SHA256SUMS.txt → 下载并校验 → 交给系统安装器；缺授权时等待用户点「继续安装」', async () => {
    const fake = fakePlugin();
    const updater = createAndroidUpdater(fake.plugin);
    const seen: string[] = [];
    updater.subscribe(() => seen.push(updater.getView().phase));
    await updater.downloadAndInstall(release());
    expect(methods(fake).slice(1)).toEqual(['fetchText', 'downloadApk', 'installApk']);
    expect(fake.calls[1]!.options, '清单由原生层按 64KB 上限取回').toEqual({ url: SUMS_ASSET.url, maxBytes: SHA256SUMS_MAX_BYTES });
    expect(fake.calls[2]!.options, '下载地址、清单里的哈希与缓存文件名来自发布资产').toEqual({ url: APK_ASSET.url, sha256: APK_SHA, fileName: APK_NAME });
    expect(updater.getView(), '缺「安装未知应用」授权 → 等用户').toMatchObject({ phase: 'needs-permission', code: null, missing: false });
    expect(seen).toEqual(['preparing', 'downloading', 'downloading', 'needs-permission']);
    // 用户点「继续安装」：再交给系统安装器
    fake.behavior.installStatus = 'started';
    await updater.install();
    expect(methods(fake).slice(-1)).toEqual(['installApk']);
    expect(updater.getView()).toMatchObject({ phase: 'installing', percent: 100 });
  });

  it('已授权时下载完成后直接交给系统安装器', async () => {
    const fake = fakePlugin();
    fake.behavior.installStatus = 'started';
    const updater = createAndroidUpdater(fake.plugin);
    await updater.downloadAndInstall(release());
    expect(methods(fake).slice(1)).toEqual(['fetchText', 'downloadApk', 'installApk']);
    expect(updater.getView().phase).toBe('installing');
  });

  it('Release 缺安装包、缺 SHA256SUMS.txt 或清单里没有该 APK 的哈希：只提示，不取清单也不下载', async () => {
    for (const assets of [[SUMS_ASSET], [APK_ASSET], []]) {
      const fake = fakePlugin();
      const updater = createAndroidUpdater(fake.plugin);
      await updater.downloadAndInstall(release(assets));
      expect(updater.getView(), JSON.stringify(assets)).toMatchObject({ phase: 'error', missing: true });
      expect(methods(fake)).toEqual(['addListener']);
    }
    const fake = fakePlugin();
    fake.behavior.sumsText = `${'0'.repeat(64)}  other.apk\n`;
    const updater = createAndroidUpdater(fake.plugin);
    await updater.downloadAndInstall(release());
    expect(updater.getView()).toMatchObject({ phase: 'error', missing: true });
    expect(methods(fake).slice(1), '只取了清单').toEqual(['fetchText']);
  });

  it('下载校验不符：原生层报 HASH_MISMATCH，绝不交给安装器；取清单失败的错误码原样显示', async () => {
    const fake = fakePlugin();
    fake.behavior.downloadError = { code: 'HASH_MISMATCH', message: 'sha256 mismatch' };
    const updater = createAndroidUpdater(fake.plugin);
    await updater.downloadAndInstall(release());
    expect(updater.getView()).toMatchObject({ phase: 'error', code: 'HASH_MISMATCH', missing: false, percent: null });
    expect(methods(fake)).not.toContain('installApk');

    const limited = fakePlugin();
    limited.behavior.fetchError = { code: 'RATE_LIMITED', message: 'rate' };
    const u2 = createAndroidUpdater(limited.plugin);
    await u2.downloadAndInstall(release());
    expect(u2.getView()).toMatchObject({ phase: 'error', code: 'RATE_LIMITED' });
    expect(methods(limited).slice(1)).toEqual(['fetchText']);
  });

  it('认不出的原生错误按 DOWNLOAD_FAILED；安装器启动失败按 INSTALL_FAILED', async () => {
    const fake = fakePlugin();
    fake.behavior.downloadError = new Error('socket closed');
    const updater = createAndroidUpdater(fake.plugin);
    await updater.downloadAndInstall(release());
    expect(updater.getView()).toMatchObject({ phase: 'error', code: 'DOWNLOAD_FAILED' });

    const failing = fakePlugin();
    failing.plugin.installApk = async () => {
      throw { code: 'INSTALL_FAILED', message: 'no activity' };
    };
    const u2 = createAndroidUpdater(failing.plugin);
    await u2.install();
    expect(u2.getView()).toMatchObject({ phase: 'error', code: 'INSTALL_FAILED' });
  });

  it('进行中不重复发起；原生插件不可用时为 UNSUPPORTED', async () => {
    const fake = fakePlugin();
    let releaseFetch: (() => void) | null = null;
    const slow = fake.plugin.fetchText;
    fake.plugin.fetchText = async (options) => {
      await new Promise<void>((resolve) => {
        releaseFetch = resolve;
      });
      return slow(options);
    };
    const updater = createAndroidUpdater(fake.plugin);
    const first = updater.downloadAndInstall(release());
    await updater.downloadAndInstall(release());
    expect(updater.getView().phase).toBe('preparing');
    releaseFetch!();
    await first;
    expect(methods(fake).filter((m) => m === 'fetchText')).toHaveLength(1);

    const none = createAndroidUpdater(null);
    await none.downloadAndInstall(release());
    expect(none.getView()).toMatchObject({ phase: 'error', code: 'UNSUPPORTED' });
  });
});
