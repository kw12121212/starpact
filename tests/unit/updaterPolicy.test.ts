// Electron 更新器纯逻辑（electron/updater-policy.cjs）：平台能力、版本核对、错误码映射、下载状态归约、缓存目录
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import type { UpdateErrorCode } from '../../src/platform/updateCheck';

type Event =
  | { type: 'reset' }
  | { type: 'checking' }
  | { type: 'available'; version: string }
  | { type: 'not-available' }
  | { type: 'progress'; percent: number }
  | { type: 'downloaded'; version: string }
  | { type: 'installing' }
  | { type: 'error'; code: string }
  | { type: 'unknown-event' };

interface DownloadState {
  phase: string;
  percent: number | null;
  code: string | null;
  version: string | null;
}

interface Capability {
  autoInstall: boolean;
  code: 'NOT_APPIMAGE' | 'UNSUPPORTED' | null;
}

interface UpdaterPolicy {
  FEED_TIMEOUT_MS: number;
  DOWNLOAD_TIMEOUT_MS: number;
  INITIAL_DOWNLOAD_STATE: Readonly<DownloadState>;
  normalizeVersion(value: unknown): string;
  versionsMatch(expected: unknown, actual: unknown): boolean;
  platformCapability(input: { platform: string; appImagePath?: string | null; canWriteAppImage?: boolean }): Capability;
  mapUpdaterError(err: unknown): UpdateErrorCode;
  reduceDownload(state: DownloadState, event: Event): DownloadState;
  isBusy(state: DownloadState): boolean;
  pendingCacheDir(input: { cachePath: string | null; userDataPath: string; updaterCacheDirName?: string | null }): string;
  readUpdaterCacheDirName(text: unknown): string | null;
}

const policy = createRequire(import.meta.url)('../../electron/updater-policy.cjs') as UpdaterPolicy;

const err = (message: string, code?: string): Error & { code?: string } => Object.assign(new Error(message), code ? { code } : {});

describe('版本核对', () => {
  it('归一化去掉前导 v；非字符串为空', () => {
    expect(policy.normalizeVersion('v0.4.0')).toBe('0.4.0');
    expect(policy.normalizeVersion(' 0.4.0 ')).toBe('0.4.0');
    expect(policy.normalizeVersion(42)).toBe('');
    expect(policy.normalizeVersion(null)).toBe('');
  });

  it('只有归一化后完全相同才算一致；空值永不相符', () => {
    expect(policy.versionsMatch('0.4.0', 'v0.4.0')).toBe(true);
    expect(policy.versionsMatch('v0.4.0', '0.4.0')).toBe(true);
    expect(policy.versionsMatch('0.4.0', '0.4.1')).toBe(false);
    expect(policy.versionsMatch('0.4', '0.4.0')).toBe(false);
    expect(policy.versionsMatch('', '0.4.0')).toBe(false);
    expect(policy.versionsMatch(undefined, undefined)).toBe(false);
  });
});

describe('platformCapability：当前运行方式能否应用内下载并安装', () => {
  it('macOS 永不自动安装', () => {
    expect(policy.platformCapability({ platform: 'darwin', appImagePath: '/Applications/Starpact.app', canWriteAppImage: true })).toEqual({
      autoInstall: false,
      code: 'UNSUPPORTED',
    });
  });

  it('Linux：只有以可写的真实 AppImage 运行才行；解包目录或不可写时只打开发布页', () => {
    expect(policy.platformCapability({ platform: 'linux', appImagePath: '', canWriteAppImage: false })).toEqual({ autoInstall: false, code: 'NOT_APPIMAGE' });
    expect(policy.platformCapability({ platform: 'linux' })).toEqual({ autoInstall: false, code: 'NOT_APPIMAGE' });
    expect(policy.platformCapability({ platform: 'linux', appImagePath: null, canWriteAppImage: true })).toEqual({ autoInstall: false, code: 'NOT_APPIMAGE' });
    expect(policy.platformCapability({ platform: 'linux', appImagePath: '/opt/Starpact.AppImage', canWriteAppImage: false })).toEqual({
      autoInstall: false,
      code: 'NOT_APPIMAGE',
    });
    expect(policy.platformCapability({ platform: 'linux', appImagePath: '/opt/Starpact.AppImage', canWriteAppImage: true })).toEqual({ autoInstall: true, code: null });
  });

  it('Windows 未签名 NSIS 可下载并在确认后安装；未知平台不支持', () => {
    expect(policy.platformCapability({ platform: 'win32' })).toEqual({ autoInstall: true, code: null });
    expect(policy.platformCapability({ platform: 'freebsd', appImagePath: '/x', canWriteAppImage: true })).toEqual({ autoInstall: false, code: 'UNSUPPORTED' });
  });
});

describe('mapUpdaterError：更新器异常 → 稳定错误码', () => {
  const cases: Array<[unknown, UpdateErrorCode]> = [
    [err('sha512 checksum mismatch, expected aabb, got ccdd', 'ERR_CHECKSUM_MISMATCH'), 'HASH_MISMATCH'],
    [err('SHA512 checksum mismatch'), 'HASH_MISMATCH'],
    [err('Version is not a valid semver: x.y', 'ERR_UPDATER_INVALID_VERSION'), 'INVALID_RESPONSE'],
    [err('channel is invalid', 'ERR_UPDATER_INVALID_CHANNEL'), 'INVALID_RESPONSE'],
    [err('feed timed out', 'ETIMEDOUT'), 'TIMEOUT'],
    [err('request timeout'), 'TIMEOUT'],
    [err('net::ERR_TIMED_OUT', 'net::ERR_TIMED_OUT'), 'TIMEOUT'],
    [err('Cannot download https://example.invalid/latest.yml, status: 404. Status code: 404'), 'DOWNLOAD_FAILED'],
    [err('Status code: 403'), 'RATE_LIMITED'],
    [err('Status code: 429'), 'RATE_LIMITED'],
    [err('Status code: 503'), 'NETWORK_ERROR'],
    [err('net::ERR_NAME_NOT_RESOLVED', 'net::ERR_NAME_NOT_RESOLVED'), 'NETWORK_ERROR'],
    [err('net::ERR_INTERNET_DISCONNECTED'), 'NETWORK_ERROR'],
    [err('net::ERR_CONNECTION_REFUSED'), 'NETWORK_ERROR'],
    [err('getaddrinfo ENOTFOUND github.com', 'ENOTFOUND'), 'NETWORK_ERROR'],
    [err('socket hang up', 'ECONNRESET'), 'NETWORK_ERROR'],
    [err('EPERM: operation not permitted, unlink', 'EPERM'), 'PERMISSION_REQUIRED'],
    [err('EACCES: permission denied, open', 'EACCES'), 'PERMISSION_REQUIRED'],
    [err('Cannot find module app-update.yml', 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND'), 'DOWNLOAD_FAILED'],
    [err('anything unexpected'), 'DOWNLOAD_FAILED'],
    ['plain string', 'DOWNLOAD_FAILED'],
    [null, 'DOWNLOAD_FAILED'],
    [undefined, 'DOWNLOAD_FAILED'],
  ];
  it.each(cases)('maps %j → %s', (input, expected) => {
    expect(policy.mapUpdaterError(input)).toBe(expected);
  });
});

describe('reduceDownload：下载状态归约', () => {
  const S = (patch: Partial<DownloadState>): DownloadState => ({ ...policy.INITIAL_DOWNLOAD_STATE, ...patch });

  it('checking → available → downloading → downloaded → installing', () => {
    let s = policy.reduceDownload(policy.INITIAL_DOWNLOAD_STATE, { type: 'checking' });
    expect(s).toEqual(S({ phase: 'checking' }));
    s = policy.reduceDownload(s, { type: 'available', version: 'v0.4.0' });
    expect(s).toEqual(S({ phase: 'checking', version: '0.4.0' }));
    s = policy.reduceDownload(s, { type: 'progress', percent: 42.456 });
    expect(s).toEqual(S({ phase: 'downloading', percent: 42.5, version: '0.4.0' }));
    s = policy.reduceDownload(s, { type: 'progress', percent: 140 });
    expect(s.percent).toBe(100);
    s = policy.reduceDownload(s, { type: 'progress', percent: -3 });
    expect(s.percent).toBe(0);
    s = policy.reduceDownload(s, { type: 'downloaded', version: '0.4.0' });
    expect(s).toEqual(S({ phase: 'downloaded', percent: 100, version: '0.4.0' }));
    s = policy.reduceDownload(s, { type: 'installing' });
    expect(s.phase).toBe('installing');
    s = policy.reduceDownload(s, { type: 'reset' });
    expect(s).toEqual(S({ phase: 'idle' }));
  });

  it('出错进入 error 并保留已知版本；not-available 与 error 都可从任何阶段进入', () => {
    let s = policy.reduceDownload(S({ phase: 'downloading', percent: 50, version: '0.4.0' }), { type: 'error', code: 'NETWORK_ERROR' });
    expect(s).toEqual(S({ phase: 'error', code: 'NETWORK_ERROR', version: '0.4.0' }));
    s = policy.reduceDownload(policy.INITIAL_DOWNLOAD_STATE, { type: 'not-available' });
    expect(s).toEqual(S({ phase: 'error', code: 'UPDATE_NOT_AVAILABLE' }));
  });

  it('未下载完成时不能进入 installing；未知事件不改变状态；非法进度按 0', () => {
    expect(policy.reduceDownload(S({ phase: 'idle' }), { type: 'installing' }).phase).toBe('idle');
    const before = S({ phase: 'downloaded' });
    expect(policy.reduceDownload(before, { type: 'unknown-event' })).toBe(before);
    expect(policy.reduceDownload(S({ phase: 'downloading' }), { type: 'progress', percent: Number.NaN }).percent).toBe(0);
    // downloaded 的版本缺失时保留原版本
    expect(policy.reduceDownload(S({ phase: 'downloading', version: '0.4.0' }), { type: 'downloaded', version: '' }).version).toBe('0.4.0');
  });

  it('isBusy：checking / downloading / installing 进行中', () => {
    for (const phase of ['checking', 'downloading', 'installing']) expect(policy.isBusy(S({ phase }))).toBe(true);
    for (const phase of ['idle', 'downloaded', 'error']) expect(policy.isBusy(S({ phase }))).toBe(false);
  });

  it('初始状态与超时常量', () => {
    expect(policy.INITIAL_DOWNLOAD_STATE).toEqual({ phase: 'idle', percent: null, code: null, version: null });
    expect(policy.FEED_TIMEOUT_MS).toBe(30_000);
    expect(policy.DOWNLOAD_TIMEOUT_MS).toBe(600_000);
  });
});

describe('缓存目录', () => {
  it('有系统缓存目录时为 <cache>/<updaterCacheDirName>/pending，否则为 <userData>/pending；名字缺省为 starpact-updater', () => {
    expect(policy.pendingCacheDir({ cachePath: '/var/tmp/cache', userDataPath: '/var/tmp/config/starpact', updaterCacheDirName: 'starpact-updater' })).toBe(
      '/var/tmp/cache/starpact-updater/pending',
    );
    expect(policy.pendingCacheDir({ cachePath: '/var/tmp/cache', userDataPath: '/var/tmp/config/starpact' })).toBe(
      '/var/tmp/cache/starpact-updater/pending',
    );
    expect(policy.pendingCacheDir({ cachePath: null, userDataPath: '/var/tmp/config/starpact', updaterCacheDirName: 'starpact-updater' })).toBe(
      '/var/tmp/config/starpact/pending',
    );
    expect(policy.pendingCacheDir({ cachePath: '', userDataPath: '/var/tmp/config/starpact' })).toBe('/var/tmp/config/starpact/pending');
  });

  it('从 app-update.yml 文本读 updaterCacheDirName；读不到返回 null', () => {
    expect(policy.readUpdaterCacheDirName('owner: kw12121212\nrepo: starpact\nprovider: github\nupdaterCacheDirName: starpact-updater\n')).toBe('starpact-updater');
    expect(policy.readUpdaterCacheDirName('provider: github')).toBeNull();
    expect(policy.readUpdaterCacheDirName('updaterCacheDirName: ../evil')).toBeNull();
    expect(policy.readUpdaterCacheDirName(undefined)).toBeNull();
  });
});
