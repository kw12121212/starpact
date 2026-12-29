'use strict';
// Electron 更新器（electron-updater）的纯逻辑：平台能力、版本核对、错误码映射、下载状态归约、缓存目录计算。
// 无副作用、不依赖 Electron，供 updater.cjs 调用并可直接单测。
const path = require('node:path');

const FEED_TIMEOUT_MS = 30_000;
const DOWNLOAD_TIMEOUT_MS = 10 * 60_000;

/** 下载/安装阶段：idle → checking → downloading → downloaded → installing；任一步出错进入 error */
const DOWNLOAD_PHASES = Object.freeze(['idle', 'checking', 'downloading', 'downloaded', 'installing', 'error']);

const INITIAL_DOWNLOAD_STATE = Object.freeze({ phase: 'idle', percent: null, code: null, version: null });

/** 去掉前导 v 的版本号；非字符串返回空串 */
function normalizeVersion(value) {
  return typeof value === 'string' ? value.trim().replace(/^v/, '') : '';
}

/** 渲染层检查到的版本与更新源（latest*.yml）给出的版本是否一致 */
function versionsMatch(expected, actual) {
  const a = normalizeVersion(expected);
  const b = normalizeVersion(actual);
  return a !== '' && a === b;
}

/**
 * 当前运行方式能否应用内下载并安装：
 *  - macOS：永不自动安装（只打开发布页）；
 *  - Linux：只有以真实 AppImage 运行且该文件可写时才行，否则只打开发布页；
 *  - Windows：未签名 NSIS，可下载并在用户确认后安装（是否启用以 Windows 本机 npm run test:updater:win 通过为准）。
 */
function platformCapability({ platform, appImagePath, canWriteAppImage }) {
  if (platform === 'darwin') return { autoInstall: false, code: 'UNSUPPORTED' };
  if (platform === 'linux') {
    if (typeof appImagePath !== 'string' || appImagePath === '') return { autoInstall: false, code: 'NOT_APPIMAGE' };
    return canWriteAppImage ? { autoInstall: true, code: null } : { autoInstall: false, code: 'NOT_APPIMAGE' };
  }
  if (platform === 'win32') return { autoInstall: true, code: null };
  return { autoInstall: false, code: 'UNSUPPORTED' };
}

/** electron-updater / 网络层的异常 → 稳定错误码（与渲染层共用同一套） */
function mapUpdaterError(err) {
  const code = typeof err === 'object' && err !== null && typeof err.code === 'string' ? err.code : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (code === 'ERR_CHECKSUM_MISMATCH' || /sha512 checksum mismatch/i.test(msg)) return 'HASH_MISMATCH';
  if (code === 'ERR_UPDATER_INVALID_VERSION' || /version is not a valid semver/i.test(msg)) return 'INVALID_RESPONSE';
  if (code === 'ERR_UPDATER_INVALID_CHANNEL') return 'INVALID_RESPONSE';
  if (/timed?\s?out|net::ERR_TIMED_OUT|ETIMEDOUT|ESOCKETTIMEDOUT/i.test(msg) || code === 'ETIMEDOUT' || code === 'ESOCKETTIMEDOUT') {
    return 'TIMEOUT';
  }
  const status = /Status code:[ \t]*(\d{3})/.exec(msg);
  if (status) {
    const n = Number(status[1]);
    if (n === 403 || n === 429) return 'RATE_LIMITED';
    if (n >= 500) return 'NETWORK_ERROR';
    return 'DOWNLOAD_FAILED';
  }
  // Chromium 网络栈错误（net::ERR_*）与 Node 网络 errno：连接类一律按网络错误，超时已在上面单独处理
  if (/net::ERR_[A-Z_]+/i.test(msg)) return 'NETWORK_ERROR';
  if (/^(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|EHOSTUNREACH|ENETUNREACH|EPIPE|ECONNABORTED|EPROTO)\b/i.test(msg) || /^(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|EHOSTUNREACH|ENETUNREACH|EPIPE|ECONNABORTED)$/.test(code)) {
    return 'NETWORK_ERROR';
  }
  if (/size exceeded|content length/i.test(msg)) return 'SIZE_EXCEEDED';
  if (/EPERM|EACCES|permission denied/i.test(msg)) return 'PERMISSION_REQUIRED';
  return 'DOWNLOAD_FAILED';
}

/**
 * 下载状态归约。
 * 事件：checking | available(version) | not-available | progress(percent) | downloaded(version) | installing | error(code) | reset
 */
function reduceDownload(state, event) {
  const base = { percent: null, code: null, version: state.version ?? null };
  switch (event.type) {
    case 'reset':
      return { phase: 'idle', percent: null, code: null, version: null };
    case 'checking':
      return { ...base, phase: 'checking', percent: null, code: null };
    case 'available':
      return { ...base, phase: 'checking', version: normalizeVersion(event.version) || state.version };
    case 'not-available':
      return { ...base, phase: 'error', code: 'UPDATE_NOT_AVAILABLE' };
    case 'progress': {
      const raw = Number(event.percent);
      const percent = Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw * 10) / 10)) : 0;
      return { ...base, phase: 'downloading', percent };
    }
    case 'downloaded':
      return { ...base, phase: 'downloaded', percent: 100, version: normalizeVersion(event.version) || state.version };
    case 'installing':
      return state.phase === 'downloaded' ? { ...base, phase: 'installing', percent: 100 } : state;
    case 'error':
      return { ...base, phase: 'error', code: event.code };
    default:
      return state;
  }
}

/** 是否处于「进行中」：此时不应再次发起下载或安装 */
function isBusy(state) {
  return state.phase === 'checking' || state.phase === 'downloading' || state.phase === 'installing';
}

/**
 * electron-updater 的待安装缓存目录（与它内部计算方式一致）：
 * 有系统缓存目录时为 <cache>/<updaterCacheDirName>/pending，否则为 <userData>/pending。
 */
function pendingCacheDir({ cachePath, userDataPath, updaterCacheDirName }) {
  const name = typeof updaterCacheDirName === 'string' && updaterCacheDirName !== '' ? updaterCacheDirName : 'starpact-updater';
  const base = typeof cachePath === 'string' && cachePath !== '' ? path.join(cachePath, name) : userDataPath;
  return path.join(base, 'pending');
}

/** 从 app-update.yml 文本里读 updaterCacheDirName（electron-builder 写入）；读不到返回 null */
function readUpdaterCacheDirName(text) {
  const m = /^updaterCacheDirName:[ \t\r]*([A-Za-z0-9._-]+)[ \t\r]*$/m.exec(typeof text === 'string' ? text : '');
  return m ? m[1] : null;
}

module.exports = {
  FEED_TIMEOUT_MS,
  DOWNLOAD_TIMEOUT_MS,
  DOWNLOAD_PHASES,
  INITIAL_DOWNLOAD_STATE,
  normalizeVersion,
  versionsMatch,
  platformCapability,
  mapUpdaterError,
  reduceDownload,
  isBusy,
  pendingCacheDir,
  readUpdaterCacheDirName,
};
