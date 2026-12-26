// 运行平台桥接：Electron 预加载脚本暴露的窄接口 window.starpact，以及 Web / Electron 两种更新传输实现。
// Electron 下更新检查只在主进程执行（经 IPC），渲染层自己不发起任何外部请求；Web 下由渲染层经 HTTPS 访问 GitHub API。
// Android 的更新检查与 Web 相同（当前版本取原生），安装包下载与安装经原生插件（见 androidBridge / androidUpdater）。
import { androidUpdates, type AndroidUpdatesPlugin } from './androidBridge';
import {
  GITHUB_API_ORIGIN,
  RELEASES_LATEST_PATH,
  UPDATE_TIMEOUT_MS,
  isReleasePageUrl,
  normalizeVersion,
  type HttpResult,
  type UpdateErrorCode,
  type UpdateTransport,
} from './updateCheck';

export type DownloadPhase = 'idle' | 'checking' | 'downloading' | 'downloaded' | 'installing' | 'error';

/** 桌面端下载/安装状态（与主进程 reducer 的输出同形） */
export interface DownloadState {
  phase: DownloadPhase;
  percent: number | null;
  code: UpdateErrorCode | null;
  version: string | null;
}

/** 当前运行方式能否应用内下载并安装 */
export interface UpdateCapability {
  autoInstall: boolean;
  code: UpdateErrorCode | null;
  platform: string;
}

export interface IpcResult {
  ok: boolean;
  code: UpdateErrorCode | null;
}

/** Electron 预加载脚本暴露的更新接口（窄 IPC：版本、检查、下载、安装、打开发布页） */
export interface ElectronUpdatesBridge {
  getAppVersion(): Promise<string>;
  checkLatestRelease(): Promise<HttpResult>;
  openReleasePage(url: string): Promise<boolean>;
  getCapabilities(): Promise<UpdateCapability>;
  downloadUpdate(expectedVersion: string): Promise<IpcResult>;
  installUpdate(): Promise<IpcResult>;
  onDownloadState(callback: (state: DownloadState) => void): () => void;
}

export interface StarpactBridge {
  readonly platform: 'electron';
  /** 系统语言（主进程 app.getLocale()），用于首次启动决定界面语言 */
  readonly locale?: { getSystemLocale(): Promise<string> };
  readonly updates?: ElectronUpdatesBridge;
}

declare global {
  interface Window {
    starpact?: StarpactBridge;
  }
}

export type RuntimePlatform = 'electron' | 'android' | 'web';

/** 取 Electron 桥接；不存在（浏览器 / Android WebView）或缺少更新接口时返回 null */
export function desktopBridge(): StarpactBridge | null {
  const b = (globalThis as { window?: Window }).window?.starpact;
  return b && b.platform === 'electron' && b.updates ? b : null;
}

export function runtimePlatform(): RuntimePlatform {
  if (desktopBridge()) return 'electron';
  if (androidUpdates()) return 'android';
  return 'web';
}

export interface WebTransportDeps {
  /** 当前版本（Web 取构建期注入的 package.json 版本） */
  version: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

function isAbortError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { name?: unknown }).name === 'AbortError';
}

/** Web 传输：GET GitHub Releases latest（无 token、不带凭据、不读缓存），超时与断网转错误码 */
export function createWebTransport(deps: WebTransportDeps): UpdateTransport {
  const doFetch: typeof fetch = deps.fetchImpl ?? ((input, init) => fetch(input, init));
  const timeoutMs = deps.timeoutMs ?? UPDATE_TIMEOUT_MS;
  return {
    async getVersion() {
      return deps.version;
    },
    async fetchLatestRelease() {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await doFetch(GITHUB_API_ORIGIN + RELEASES_LATEST_PATH, {
          method: 'GET',
          headers: { Accept: 'application/vnd.github+json' },
          signal: controller.signal,
          credentials: 'omit',
          cache: 'no-store',
        });
        let body: unknown = null;
        try {
          body = await res.json();
        } catch {
          body = null;
        }
        return { ok: true, status: res.status, body };
      } catch (err) {
        return { ok: false, code: isAbortError(err) ? 'TIMEOUT' : 'NETWORK_ERROR' };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/** Electron 传输：全部经主进程 IPC；主进程不可达或 IPC 失败转错误码，渲染层不直接联网 */
export function createElectronTransport(bridge: ElectronUpdatesBridge): UpdateTransport {
  return {
    async getVersion() {
      try {
        return await bridge.getAppVersion();
      } catch {
        return '';
      }
    },
    async fetchLatestRelease() {
      try {
        return await bridge.checkLatestRelease();
      } catch {
        return { ok: false, code: 'NETWORK_ERROR' };
      }
    },
  };
}

/** 按当前运行平台创建传输：Electron 走主进程，其余（Web）走 HTTPS fetch */
export function createPlatformTransport(version: string, fetchImpl?: typeof fetch): UpdateTransport {
  const bridge = desktopBridge();
  if (bridge?.updates) return createElectronTransport(bridge.updates);
  const android = androidUpdates();
  if (android) return createAndroidTransport(android, version, fetchImpl);
  return createWebTransport(fetchImpl ? { version, fetchImpl } : { version });
}

/**
 * Android 传输：当前版本取原生 getAppInfo()；更新检查与 Web 相同，由共享模块经 HTTPS 访问 GitHub API。
 * 安装包与 SHA256SUMS.txt 不在这里取——那部分只由原生层下载。
 */
export function createAndroidTransport(plugin: AndroidUpdatesPlugin, fallbackVersion: string, fetchImpl?: typeof fetch): UpdateTransport {
  const web = createWebTransport(fetchImpl ? { version: fallbackVersion, fetchImpl } : { version: fallbackVersion });
  return {
    async getVersion() {
      try {
        const info = await plugin.getAppInfo();
        return normalizeVersion(info.versionName) ?? fallbackVersion;
      } catch {
        return fallbackVersion;
      }
    },
    fetchLatestRelease: web.fetchLatestRelease,
  };
}

/**
 * 打开发布页：只接受本仓库 GitHub Release 页地址。Electron 经主进程用系统默认浏览器打开；
 * Web 由浏览器新标签页打开（noopener）。地址不合法时不做任何事并返回 false。
 * Android 经原生插件交给系统浏览器。
 */
export async function openReleasePage(url: string): Promise<boolean> {
  if (!isReleasePageUrl(url)) return false;
  const bridge = desktopBridge();
  if (bridge?.updates) {
    try {
      return (await bridge.updates.openReleasePage(url)) === true;
    } catch {
      return false;
    }
  }
  const android = androidUpdates();
  if (android) {
    try {
      return (await android.openReleasePage({ url })).opened === true;
    } catch {
      return false;
    }
  }
  // 带 noopener 的 window.open 按规范恒返回 null，不能用返回值判断成败：未抛错即视为已请求打开
  try {
    (globalThis as { window?: Window }).window?.open(url, '_blank', 'noopener,noreferrer');
    return true;
  } catch {
    return false;
  }
}

/** Web 端的更新动作：用户确认后刷新页面加载新版本（带版本参数，便于绕开静态托管的旧缓存） */
export function reloadForUpdate(version: string): void {
  const w = (globalThis as { window?: Window }).window;
  if (!w) return;
  const url = new URL(w.location.href);
  url.searchParams.set('v', version);
  w.location.assign(url.toString());
}
