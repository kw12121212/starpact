// 更新检查（平台无关的纯逻辑 + 传输接口）。
// 版本来源：公开 GitHub Releases API 的 latest（无 token、只取正式版）。
// 更新层错误一律用稳定英文错误码返回，由界面层映射为文案（v04-i18n 再补英文）；这里不拼接用户可见句子。

export const GITHUB_API_ORIGIN = 'https://api.github.com';
export const RELEASES_LATEST_PATH = '/repos/kw12121212/starpact/releases/latest';
export const RELEASES_LATEST_URL = GITHUB_API_ORIGIN + RELEASES_LATEST_PATH;
/** 本仓库发布页（用户确认后由系统浏览器打开） */
export const RELEASE_PAGE_URL = 'https://github.com/kw12121212/starpact/releases';
const RELEASE_PAGE_PATH = '/kw12121212/starpact/releases';
const RELEASE_ASSET_PATH = '/kw12121212/starpact/releases/download/';
export const RELEASE_ASSETS_URL = 'https://github.com' + RELEASE_ASSET_PATH;
/** Release 里为各资产列出 SHA-256 的清单文件名 */
export const SHA256SUMS_ASSET_NAME = 'SHA256SUMS.txt';

export const UPDATE_TIMEOUT_MS = 8_000;
/** 自动检查：界面就绪后最多每 24 小时一次 */
export const AUTO_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1_000;
/** 手动检查的短防抖 */
export const MANUAL_CHECK_DEBOUNCE_MS = 2_000;

/** 更新层稳定错误码（Electron 主进程、Android 原生层与共享模块共用同一套） */
export type UpdateErrorCode =
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'RATE_LIMITED'
  | 'INVALID_RESPONSE'
  | 'INVALID_URL'
  | 'UNSUPPORTED'
  | 'DOWNLOAD_FAILED'
  | 'HASH_MISMATCH'
  | 'SIZE_EXCEEDED'
  | 'PERMISSION_REQUIRED'
  | 'NOT_APPIMAGE'
  | 'UPDATE_NOT_AVAILABLE'
  | 'VERSION_MISMATCH'
  | 'INSTALL_FAILED';

export const UPDATE_ERROR_CODES: readonly UpdateErrorCode[] = [
  'NETWORK_ERROR',
  'TIMEOUT',
  'RATE_LIMITED',
  'INVALID_RESPONSE',
  'INVALID_URL',
  'UNSUPPORTED',
  'DOWNLOAD_FAILED',
  'HASH_MISMATCH',
  'SIZE_EXCEEDED',
  'PERMISSION_REQUIRED',
  'NOT_APPIMAGE',
  'UPDATE_NOT_AVAILABLE',
  'VERSION_MISMATCH',
  'INSTALL_FAILED',
];

/** 是否为更新层的稳定错误码（用于校验 Electron 主进程 / Android 原生层返回的 code） */
export function isUpdateErrorCode(value: unknown): value is UpdateErrorCode {
  return typeof value === 'string' && (UPDATE_ERROR_CODES as readonly string[]).includes(value);
}

export interface ReleaseAsset {
  /** 资产文件名（如 Starpact-0.4.0-android.apk） */
  name: string;
  /** 本仓库 Release 的 HTTPS 下载地址 */
  url: string;
}

export interface ReleaseInfo {
  /** Release 的资产（只保留本仓库 download 路径下的 HTTPS 地址）；Android 应用内更新据此找安装包与校验清单 */
  assets: ReleaseAsset[];
  /** 发布标签，原样（如 v0.4.0） */
  tag: string;
  /** 规范化后的语义化版本（如 0.4.0） */
  version: string;
  /** 更新日志（发布说明原文，Markdown） */
  notes: string;
  /** 发布页地址（本仓库 GitHub Release 页） */
  htmlUrl: string;
  /** 发布时间（ISO 字符串）；缺失或非法时为 null */
  publishedAt: string | null;
}

/** 一次 HTTP 取回的结果：成功带状态码与解析后的 JSON，失败带稳定错误码 */
export type HttpResult = { ok: true; status: number; body: unknown } | { ok: false; code: UpdateErrorCode };

export interface UpdateTransport {
  /** 当前应用版本（Web 取构建期注入；Electron 取主进程 app.getVersion()） */
  getVersion(): Promise<string>;
  /** 取 GitHub Releases latest 的原始响应；任何失败都转成错误码，不抛错 */
  fetchLatestRelease(): Promise<HttpResult>;
}

export type CheckResult =
  | { status: 'up-to-date'; current: string; latest: ReleaseInfo }
  | { status: 'available'; current: string; latest: ReleaseInfo }
  | { status: 'error'; code: UpdateErrorCode };

type SemVer = [number, number, number];

/** 解析 SemVer（允许前导 v）：返回 [major, minor, patch]，非法返回 null */
export function parseSemVer(input: string): SemVer | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(input.trim());
  if (!m) return null;
  const part = (i: 1 | 2 | 3): number => {
    const n = Number(m[i]);
    return Number.isSafeInteger(n) ? n : NaN;
  };
  const v: SemVer = [part(1), part(2), part(3)];
  return v.some((n) => Number.isNaN(n)) ? null : v;
}

/** 规范化为不带前导 v 的版本号；非法返回 null */
export function normalizeVersion(input: string): string | null {
  const v = parseSemVer(input);
  return v ? v.join('.') : null;
}

/** a > b 返回 1，a < b 返回 -1，相等 0；任一非法返回 null */
export function compareVersions(a: string, b: string): number | null {
  const va = parseSemVer(a);
  const vb = parseSemVer(b);
  if (!va || !vb) return null;
  for (let i = 0; i < 3; i += 1) {
    const d = va[i]! - vb[i]!;
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}

/** 是否到了自动检查的时间：从未检查过，或距上次尝试已满间隔 */
export function isAutoCheckDue(lastAttemptAt: number | null, now: number, interval = AUTO_CHECK_INTERVAL_MS): boolean {
  if (lastAttemptAt === null || !Number.isFinite(lastAttemptAt)) return true;
  return now - lastAttemptAt >= interval;
}

/** 是否为本仓库 GitHub Release 页地址（只接受 HTTPS 与本仓库路径） */
export function isReleasePageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:' || u.username || u.password) return false;
  if (u.origin !== 'https://github.com') return false;
  if (!u.pathname.startsWith(RELEASE_PAGE_PATH)) return false;
  const rest = u.pathname.slice(RELEASE_PAGE_PATH.length);
  // 允许 /releases、/releases/、/releases/latest、/releases/tag/<tag>（tag 不含斜杠与空白）
  return rest === '' || rest === '/' || rest === '/latest' || /^\/tag\/[^\s/]+$/.test(rest);
}

/**
 * 解析 GitHub Releases latest 响应：忽略 draft、prerelease 与非法 tag，返回 null 表示「无可用正式版/响应非法」。
 * htmlUrl 不是本仓库发布页时回退为仓库发布页，避免把任意外链交给系统浏览器。
 */
export function parseLatestRelease(payload: unknown): ReleaseInfo | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
  const p = payload as Record<string, unknown>;
  if (p.draft === true || p.prerelease === true) return null;
  if (typeof p.tag_name !== 'string') return null;
  const version = normalizeVersion(p.tag_name);
  if (!version) return null;
  const notes = typeof p.body === 'string' ? p.body : '';
  const htmlUrl = isReleasePageUrl(p.html_url) ? p.html_url : RELEASE_PAGE_URL;
  const publishedAt = typeof p.published_at === 'string' && !Number.isNaN(Date.parse(p.published_at)) ? p.published_at : null;
  return { tag: p.tag_name, version, notes, htmlUrl, publishedAt, assets: parseReleaseAssets(p.assets) };
  }

/** HTTP 结果 → 错误码：2xx 交由响应解析；403/429 视为限流；5xx 视为网络/服务错误；其余为非法响应 */
export function httpStatusToErrorCode(status: number): UpdateErrorCode | null {
  if (status >= 200 && status < 300) return null;
  if (status === 403 || status === 429) return 'RATE_LIMITED';
  if (status >= 500) return 'NETWORK_ERROR';
  return 'INVALID_RESPONSE';
}

/** 执行一次检查：不抛错；传输层失败、响应非法都转成带错误码的结果 */
export async function checkForUpdate(transport: UpdateTransport, currentVersion: string): Promise<CheckResult> {
  let current: string;
  try {
    current = normalizeVersion(currentVersion) ?? currentVersion.trim();
  } catch {
    current = currentVersion;
  }
  let res: HttpResult;
  try {
    res = await transport.fetchLatestRelease();
  } catch {
    return { status: 'error', code: 'NETWORK_ERROR' };
  }
  if (!res.ok) return { status: 'error', code: res.code };
  const code = httpStatusToErrorCode(res.status);
  if (code) return { status: 'error', code };
  const latest = parseLatestRelease(res.body);
  if (!latest) return { status: 'error', code: 'INVALID_RESPONSE' };
  const cmp = compareVersions(latest.version, current);
  // 当前版本读不出来时按「有更新」处理：宁可让用户看到入口，也不漏掉新版本
  if (cmp !== null && cmp <= 0) return { status: 'up-to-date', current, latest };
  return { status: 'available', current, latest };
}

/** 更新日志摘要：去掉常见 Markdown 标记，限制行数与长度；完整内容到发布页查看 */
export function summarizeNotes(notes: string, maxLines = 12, maxChars = 600): string {
  const lines = notes
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s{0,3}#{1,6}\s*/, '')
        .replace(/^\s*[-*+]\s+/, '· ')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .trim(),
    )
    .filter((line, i, all) => !(line === '' && (i === 0 || all[i - 1] === '')));
  let out = lines.slice(0, maxLines).join('\n');
  if (out.length > maxChars) out = `${out.slice(0, maxChars - 1).trimEnd()}…`;
  if (lines.length > maxLines) out += '\n…';
  return out;
}

/** 是否为本仓库 Release 资产的下载地址（只接受 HTTPS、github.com 与本仓库的 download 路径） */
export function isReleaseAssetUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:' || u.username || u.password) return false;
  if (u.origin !== 'https://github.com') return false;
  return u.pathname.startsWith(RELEASE_ASSET_PATH) && u.pathname.length > RELEASE_ASSET_PATH.length;
}

/** 从 GitHub API 的 assets 数组里取合法资产：名字非空、地址为本仓库 Release 资产、同名只留第一个 */
function parseReleaseAssets(raw: unknown): ReleaseAsset[] {
  if (!Array.isArray(raw)) return [];
  const out: ReleaseAsset[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const p = item as Record<string, unknown>;
    if (typeof p.name !== 'string' || p.name === '') continue;
    const url = p.browser_download_url;
    if (!isReleaseAssetUrl(url) || out.some((a) => a.name === p.name)) continue;
    out.push({ name: p.name, url });
  }
  return out;
}

/** Android 安装包的发布资产名 */
export function androidApkAssetName(version: string): string {
  return `Starpact-${version}-android.apk`;
}

/** 按名字在发布资产里查找；找不到返回 null */
export function findReleaseAsset(latest: Pick<ReleaseInfo, 'assets'>, name: string): ReleaseAsset | null {
  return latest.assets.find((a) => a.name === name) ?? null;
}

/**
 * 解析 sha256sum 格式的 SHA256SUMS.txt（每行「<64 位十六进制>  <文件名>」，二进制模式为「<哈希> *<文件名>」）。
 * 返回指定文件的 SHA-256（小写）；清单里没有这一行返回 null。
 */
export function parseSha256Sums(text: string, fileName: string): string | null {
  for (const line of text.split('\n')) {
    const m = /^([0-9a-fA-F]{64}) [ *](.+?)\r?$/.exec(line);
    if (m && m[2] === fileName) return m[1]!.toLowerCase();
  }
  return null;
}
