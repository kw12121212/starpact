'use strict';
// Electron 主进程的更新安全策略：纯函数、无副作用，供 main.cjs 调用并可直接单测。
// 要点：
//  - 生产只访问 GitHub HTTPS 主机白名单；
//  - 测试专用回环覆盖仅当 STARPACT_UPDATE_TEST_API_URL 严格匹配 http://127.0.0.1 或 http://localhost（可带端口/路径）时生效，其它值一律忽略；
//  - 打开发布页只接受本仓库 GitHub Release 页地址。

const OWNER = 'kw12121212';
const REPO = 'starpact';

/** electron-updater 的 GitHub provider 与 Release 资产下载会用到的全部主机 */
const GITHUB_HOSTS = Object.freeze([
  'api.github.com',
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'github-releases.githubusercontent.com',
]);

const RELEASES_LATEST_PATH = `/repos/${OWNER}/${REPO}/releases/latest`;
const RELEASE_PAGE_RE = new RegExp(`^https://github\\.com/${OWNER}/${REPO}/releases(?:/(?:latest|tag/[^\\s/]+))?(?:[?#][^\\s]*)?$`);

const TIMEOUT_MS = 8000;
const MAX_BODY_BYTES = 256 * 1024;

/**
 * 解析测试专用回环基址。合法值：http://127.0.0.1[:port][/path] 或 http://localhost[:port][/path]。
 * 其它协议、主机、带凭据/查询串/片段的值一律视为非法，返回 null（调用方据此回退生产默认）。
 */
function resolveTestApiBase(raw) {
  if (typeof raw !== 'string' || raw === '') return null;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'http:') return null;
  if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') return null;
  if (u.username !== '' || u.password !== '') return null;
  if (u.search !== '' || u.hash !== '') return null;
  return `http://${u.host}${u.pathname.replace(/\/+$/, '')}`;
}

function parse(url) {
  if (typeof url !== 'string') return null;
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** 是否为 GitHub HTTPS 白名单主机（主进程更新流量的生产范围） */
function isGithubUpdateUrl(url) {
  const u = parse(url);
  return u !== null && u.protocol === 'https:' && u.username === '' && u.password === '' && GITHUB_HOSTS.includes(u.hostname);
}

/** 主进程更新 session 的放行规则：GitHub HTTPS 白名单；测试模式下额外放行回环基址下的明文 HTTP */
function isAllowedUpdateUrl(url, testApiBase) {
  const u = parse(url);
  if (u === null || u.username !== '' || u.password !== '') return false;
  if (u.protocol === 'https:') return GITHUB_HOSTS.includes(u.hostname);
  if (u.protocol !== 'http:' || !testApiBase) return false;
  const base = parse(testApiBase);
  if (base === null || u.host !== base.host) return false;
  // 基址不带路径（解析后 pathname 为 '/'）：放行该 origin 下的任意路径
  if (base.pathname === '/') return true;
  // 路径前缀必须卡在边界上：基址 /api 只放行 /api 与 /api/…，不放行 /apix
  return u.pathname === base.pathname || u.pathname.startsWith(`${base.pathname}/`);
}

/** 是否为本仓库 GitHub Release 页地址 */
function isReleasePageUrl(url) {
  return typeof url === 'string' && RELEASE_PAGE_RE.test(url);
}

/** 最新正式版检查地址：生产为 GitHub API；测试模式为回环基址下的同一路径 */
function latestReleaseUrl(testApiBase) {
  return `${testApiBase || 'https://api.github.com'}${RELEASES_LATEST_PATH}`;
}

/** HTTP 状态 → 稳定错误码（与渲染层共享模块保持一致）；2xx 返回 null */
function httpStatusToErrorCode(status) {
  if (Number.isInteger(status) && status >= 200 && status < 300) return null;
  if (status === 403 || status === 429) return 'RATE_LIMITED';
  if (status >= 500) return 'NETWORK_ERROR';
  return 'INVALID_RESPONSE';
}

module.exports = {
  OWNER,
  REPO,
  GITHUB_HOSTS,
  RELEASES_LATEST_PATH,
  TIMEOUT_MS,
  MAX_BODY_BYTES,
  resolveTestApiBase,
  isGithubUpdateUrl,
  isAllowedUpdateUrl,
  isReleasePageUrl,
  latestReleaseUrl,
  httpStatusToErrorCode,
};
