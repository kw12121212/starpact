// Android 原生更新桥接：Capacitor 插件 UpdatePlugin 的窄接口与错误码归一。
// 原生层负责 HTTPS 下载（GitHub 主机白名单、重定向上限、大小上限）、SHA-256 校验与调用系统安装器；
// WebView 里的 JS 不直接请求 Release 资产（没有 CORS），也不接触文件路径。
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { isUpdateErrorCode, type UpdateErrorCode } from './updateCheck';

export const UPDATE_PLUGIN_NAME = 'UpdatePlugin';
/** 下载进度事件名（原生 notifyListeners → 这里 addListener） */
export const DOWNLOAD_PROGRESS_EVENT = 'downloadProgress';

export interface AndroidAppInfo {
  versionName: string;
  versionCode: number;
}

export interface FetchTextOptions {
  url: string;
  /** 可选：期望的 SHA-256（64 位十六进制），原生层比对不符即报 HASH_MISMATCH */
  sha256?: string;
  /** 可选：正文上限（字节），原生层封顶 64KB */
  maxBytes?: number;
  /** 可选：Accept 头 */
  accept?: string;
}

export interface FetchTextResult {
  status: number;
  text: string;
  /** 正文实际的 SHA-256（小写） */
  sha256: string;
}

export interface DownloadApkOptions {
  url: string;
  /** 期望的 SHA-256（来自 Release 的 SHA256SUMS.txt） */
  sha256: string;
  /** 缓存文件名（只允许字母数字与 . _ -） */
  fileName: string;
}

export interface DownloadApkResult {
  fileName: string;
  size: number;
  sha256: string;
}

/** started：已交给系统安装器；permission-required：缺「安装未知应用」授权，已打开系统授权页 */
export type InstallStatus = 'started' | 'permission-required';

export interface DownloadProgress {
  percent: number;
  bytes: number;
  /** 未知时为 -1 */
  total: number;
}

export interface AndroidUpdatesPlugin {
  getAppInfo(): Promise<AndroidAppInfo>;
  fetchText(options: FetchTextOptions): Promise<FetchTextResult>;
  downloadApk(options: DownloadApkOptions): Promise<DownloadApkResult>;
  installApk(): Promise<{ status: InstallStatus }>;
  openReleasePage(options: { url: string }): Promise<{ opened: boolean }>;
  addListener(eventName: typeof DOWNLOAD_PROGRESS_EVENT, callback: (progress: DownloadProgress) => void): Promise<PluginListenerHandle>;
}

let cached: AndroidUpdatesPlugin | null | undefined;

/** 取 Android 原生更新插件；不在 Android 原生环境或没有该插件时返回 null（结果缓存） */
export function androidUpdates(): AndroidUpdatesPlugin | null {
  if (cached !== undefined) return cached;
  cached = null;
  try {
    if (Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable(UPDATE_PLUGIN_NAME)) {
      cached = registerPlugin<AndroidUpdatesPlugin>(UPDATE_PLUGIN_NAME);
    }
  } catch {
    cached = null;
  }
  return cached;
}

/** 原生层 reject 的 { code, message } → 稳定错误码；认不出的一律按 fallback */
export function toUpdateErrorCode(err: unknown, fallback: UpdateErrorCode): UpdateErrorCode {
  const code = typeof err === 'object' && err !== null ? (err as { code?: unknown }).code : null;
  return isUpdateErrorCode(code) ? code : fallback;
}

/** 校验原生推来的进度：不合法返回 null */
export function normalizeProgress(raw: unknown): DownloadProgress | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.percent !== 'number' || !Number.isFinite(p.percent)) return null;
  const bytes = typeof p.bytes === 'number' && Number.isFinite(p.bytes) && p.bytes >= 0 ? p.bytes : 0;
  const total = typeof p.total === 'number' && Number.isFinite(p.total) && p.total >= 0 ? p.total : -1;
  return { percent: Math.max(0, Math.min(100, Math.round(p.percent))), bytes, total };
}
