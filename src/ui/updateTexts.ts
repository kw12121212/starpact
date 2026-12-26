// 更新与设置的界面文案（简体中文集中在此；v04-i18n 统一迁移为 zh-CN/en 字典）。
// 更新层只返回稳定错误码，这里是错误码 → 用户可见中文的唯一映射。
import type { UpdateErrorCode } from '../platform/updateCheck';

export const UPDATE_TEXTS = {
  settingsEntry: '设置',
  settingsTitle: '设置与更新',
  currentVersion: '当前版本',
  versionUnknown: '未知',
  versionTag: '版本标签：{tag}',
  publishedAt: '发布时间：{time}',
  autoCheckLabel: '自动检查更新',
  autoCheckOn: '自动检查更新：已开启',
  autoCheckOff: '自动检查更新：已关闭',
  autoCheckHint: '启动后每天最多自动检查一次；关闭后仍可手动检查。',
  checkNow: '检查更新',
  checking: '正在检查更新…',
  upToDate: '已是最新版本。',
  foundVersion: '发现新版本 {version}',
  banner: '发现新版本 {version} · 查看',
  availableHint: '新版本已发布，可查看更新日志后前往发布页。',
  notConfirmed: '暂未能确认是否有新版本。',
  releaseNotes: '更新日志',
  openReleasePage: '打开发布页',
  reloadPage: '刷新页面',
  reloadHint: '点击后重新加载页面以使用新版本；未点击前不会自动刷新。',
  desktopHint: '桌面端：下载并经更新器校验（SHA-512）后，仍需你确认才会重启安装；失败可打开发布页。',
  unsignedWarning: 'Windows 安装包未签名：更新只校验文件完整性（SHA-512），不校验发布者签名。',
  downloadUpdate: '下载更新',
  downloadChecking: '正在读取更新源…',
  downloading: '下载中 {percent}%',
  downloaded: '更新已下载并校验通过，可以重启安装。',
  installUpdate: '重启并安装',
  installing: '正在安装，应用即将重启…',
  androidHint: 'Android：应用内下载安装包并按发布页的 SHA-256 校验，再由系统安装器请你确认；不会静默下载或安装。',
  androidDownloadInstall: '下载并安装',
  androidPreparing: '正在获取校验清单…',
  androidPermissionNeeded: '系统要求先允许「安装未知应用」，已为你打开授权页；授权后回到这里继续安装。',
  androidContinueInstall: '继续安装',
  androidInstalling: '安装包已校验通过，已交给系统安装器，请在系统弹窗中确认安装。',
  androidMissingAssets: '该版本没有提供可校验的 Android 安装包（缺安装包或 SHA256SUMS.txt），请打开发布页下载。',
  openPageFailed: '未能打开发布页，请手动访问：{url}',
  lastChecked: '上次检查：{time}',
  neverChecked: '尚未检查更新',
  close: '关闭',
} as const;

export const UPDATE_ERROR_TEXTS: Record<UpdateErrorCode, string> = {
  NETWORK_ERROR: '网络连接失败，请检查网络后重试。',
  TIMEOUT: '检查更新超时，请稍后重试。',
  RATE_LIMITED: '检查过于频繁，请稍后再试。',
  INVALID_RESPONSE: '更新信息无效，请稍后重试或打开发布页。',
  INVALID_URL: '更新地址无效。',
  UNSUPPORTED: '当前平台不支持此操作，请打开发布页下载。',
  DOWNLOAD_FAILED: '下载失败，请重试或打开发布页。',
  HASH_MISMATCH: '文件校验失败，已丢弃下载内容，请重新下载或打开发布页。',
  SIZE_EXCEEDED: '下载文件超出大小限制，已停止下载。',
  PERMISSION_REQUIRED: '缺少所需权限，请先在系统中授权。',
  NOT_APPIMAGE: '当前运行方式不支持应用内安装，请打开发布页下载。',
  UPDATE_NOT_AVAILABLE: '当前没有可用的更新。',
  VERSION_MISMATCH: '更新版本与检查结果不一致，请重新检查。',
  INSTALL_FAILED: '安装失败，请打开发布页下载。',
};

/** 把文案模板里的 {name} 换成给定值 */
export function formatText(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => (key in vars ? String(vars[key]) : m));
}

/** 毫秒时间戳 → 本地可读时间；非法返回空串 */
export function formatTimeMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '';
  try {
    return new Date(ms).toLocaleString('zh-CN', { hour12: false });
  } catch {
    return new Date(ms).toISOString();
  }
}
