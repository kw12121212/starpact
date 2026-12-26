// 渲染层桌面更新控制器：订阅主进程状态、能力读取幂等、下载/安装经桥接且不静默执行
import { describe, expect, it } from 'vitest';
import { createDesktopUpdater, normalizeCapability, normalizeDownloadState, type DesktopUpdater } from '../../src/platform/desktopUpdater';
import type { DownloadState, ElectronUpdatesBridge, IpcResult, UpdateCapability } from '../../src/platform/desktopBridge';
import type { HttpResult } from '../../src/platform/updateCheck';

function fakeBridge(opts: { capability?: unknown; download?: () => Promise<IpcResult>; install?: () => Promise<IpcResult> } = {}) {
  const calls: { capabilities: number; download: string[]; install: number; subscriptions: number } = {
    capabilities: 0,
    download: [],
    install: 0,
    subscriptions: 0,
  };
  let push: ((state: DownloadState) => void) | null = null;
  let detached = 0;
  const bridge: ElectronUpdatesBridge = {
    getAppVersion: async () => '0.3.0',
    checkLatestRelease: async (): Promise<HttpResult> => ({ ok: false, code: 'UNSUPPORTED' }),
    openReleasePage: async () => true,
    getCapabilities: async () => {
      calls.capabilities += 1;
      return opts.capability as UpdateCapability;
    },
    downloadUpdate: async (version) => {
      calls.download.push(version);
      return opts.download ? opts.download() : { ok: true, code: null };
    },
    installUpdate: async () => {
      calls.install += 1;
      return opts.install ? opts.install() : { ok: true, code: null };
    },
    onDownloadState: (callback) => {
      calls.subscriptions += 1;
      push = callback;
      return () => {
        detached += 1;
        push = null;
      };
    },
  };
  return { bridge, calls, emit: (state: unknown) => push?.(state as DownloadState), detached: () => detached };
}

const capability = (patch: Partial<UpdateCapability> = {}): UpdateCapability => ({ autoInstall: true, code: null, platform: 'linux', ...patch });

describe('normalizeDownloadState / normalizeCapability', () => {
  it('状态：阶段非法按 idle；进度、错误码、版本逐字段校验', () => {
    expect(normalizeDownloadState(undefined)).toEqual({ phase: 'idle', percent: null, code: null, version: null });
    expect(normalizeDownloadState('x')).toEqual({ phase: 'idle', percent: null, code: null, version: null });
    expect(normalizeDownloadState({ phase: 'nope', percent: 10, code: 'NETWORK_ERROR', version: '0.4.0' })).toEqual({
      phase: 'idle',
      percent: 10,
      code: 'NETWORK_ERROR',
      version: '0.4.0',
    });
    expect(normalizeDownloadState({ phase: 'downloading', percent: '12', code: 'NOT_A_CODE', version: '' })).toEqual({
      phase: 'downloading',
      percent: null,
      code: null,
      version: null,
    });
  });

  it('能力：autoInstall 必须是布尔；错误码与平台逐字段校验', () => {
    expect(normalizeCapability(null)).toBeNull();
    expect(normalizeCapability({ autoInstall: 'yes' })).toBeNull();
    expect(normalizeCapability({ autoInstall: false, code: 'NOT_APPIMAGE', platform: 'linux' })).toEqual({ autoInstall: false, code: 'NOT_APPIMAGE', platform: 'linux' });
    expect(normalizeCapability({ autoInstall: true, code: 'whatever', platform: 7 })).toEqual({ autoInstall: true, code: null, platform: '' });
  });
});

describe('createDesktopUpdater', () => {
  it('没有桥接（Web / Android）：能力为 null，下载与安装都是空操作', async () => {
    const updater: DesktopUpdater = createDesktopUpdater(null);
    expect(updater.getView()).toEqual({ capability: null, download: { phase: 'idle', percent: null, code: null, version: null } });
    await expect(updater.loadCapabilities()).resolves.toBeNull();
    await updater.download('0.4.0');
    await updater.install();
    expect(updater.getView().download.phase).toBe('idle');
  });

  it('loadCapabilities 幂等：重复调用只读一次能力、只订阅一次状态', async () => {
    const f = fakeBridge({ capability: capability() });
    const updater = createDesktopUpdater(f.bridge);
    const [a, b] = await Promise.all([updater.loadCapabilities(), updater.loadCapabilities()]);
    expect(a).toEqual(capability());
    expect(b).toEqual(capability());
    await updater.loadCapabilities();
    expect(f.calls.capabilities).toBe(1);
    expect(f.calls.subscriptions).toBe(1);
    expect(updater.getView().capability).toEqual(capability());
  });

  it('主进程推送的状态经校验后更新视图，并通知订阅者', async () => {
    const f = fakeBridge({ capability: capability({ autoInstall: false, code: 'NOT_APPIMAGE' }) });
    const updater = createDesktopUpdater(f.bridge);
    await updater.loadCapabilities();
    expect(updater.getView().capability?.autoInstall).toBe(false);
    let notified = 0;
    const off = updater.subscribe(() => {
      notified += 1;
    });
    f.emit({ phase: 'downloading', percent: 37.5, code: null, version: '0.4.0' });
    expect(updater.getView().download).toEqual({ phase: 'downloading', percent: 37.5, code: null, version: '0.4.0' });
    f.emit({ bogus: true });
    expect(updater.getView().download).toEqual({ phase: 'idle', percent: null, code: null, version: null });
    expect(notified).toBe(2);
    off();
    f.emit({ phase: 'downloaded', percent: 100, code: null, version: '0.4.0' });
    expect(notified).toBe(2);
  });

  it('能力读取失败：能力为 null（界面不显示下载/安装）', async () => {
    const f = fakeBridge();
    const bridge: ElectronUpdatesBridge = { ...f.bridge, getCapabilities: async () => Promise.reject(new Error('ipc down')) };
    const updater = createDesktopUpdater(bridge);
    await expect(updater.loadCapabilities()).resolves.toBeNull();
    expect(updater.getView().capability).toBeNull();
  });

  it('下载：只在被调用时把目标版本交给桥接；桥接拒绝 → 界面显示下载失败', async () => {
    const f = fakeBridge({ capability: capability() });
    const updater = createDesktopUpdater(f.bridge);
    await updater.loadCapabilities();
    expect(f.calls.download).toEqual([]);
    await updater.download('0.4.0');
    expect(f.calls.download).toEqual(['0.4.0']);
    expect(updater.getView().download.phase).toBe('idle');

    const failing = fakeBridge({ capability: capability(), download: () => Promise.reject(new Error('boom')) });
    const u2 = createDesktopUpdater(failing.bridge);
    await u2.loadCapabilities();
    await u2.download('0.4.0');
    expect(u2.getView().download).toEqual({ phase: 'error', percent: null, code: 'DOWNLOAD_FAILED', version: '0.4.0' });
  });

  it('安装：只在被调用时调用桥接；主进程拒绝时带入错误码；桥接异常按安装失败', async () => {
    const ok = fakeBridge({ capability: capability() });
    const u1 = createDesktopUpdater(ok.bridge);
    await u1.loadCapabilities();
    expect(ok.calls.install).toBe(0);
    await u1.install();
    expect(ok.calls.install).toBe(1);
    expect(u1.getView().download.phase).toBe('idle');

    const refused = fakeBridge({ capability: capability(), install: async () => ({ ok: false, code: 'INSTALL_FAILED' }) });
    const u2 = createDesktopUpdater(refused.bridge);
    await u2.loadCapabilities();
    await u2.install();
    expect(u2.getView().download).toMatchObject({ phase: 'error', code: 'INSTALL_FAILED' });

    const throwing = fakeBridge({ capability: capability(), install: () => Promise.reject(new Error('quit failed')) });
    const u3 = createDesktopUpdater(throwing.bridge);
    await u3.loadCapabilities();
    await u3.install();
    expect(u3.getView().download).toMatchObject({ phase: 'error', code: 'INSTALL_FAILED' });
  });
});
