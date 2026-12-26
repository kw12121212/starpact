// 更新层稳定错误码 → 用户可见文案（两种语言）。更新层只返回错误码，这里是唯一的文案映射。
import type { UpdateErrorCode } from '../platform/updateCheck';
import type { Locale } from './types';

const UPDATE_ERROR_TEXTS_ZH: Record<UpdateErrorCode, string> = {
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

const UPDATE_ERROR_TEXTS_EN: Record<UpdateErrorCode, string> = {
  NETWORK_ERROR: 'Network connection failed. Check your connection and try again.',
  TIMEOUT: 'The update check timed out. Please try again later.',
  RATE_LIMITED: 'Too many checks. Please try again later.',
  INVALID_RESPONSE: 'The update information is invalid. Try again later or open the release page.',
  INVALID_URL: 'The update address is invalid.',
  UNSUPPORTED: 'This platform does not support this action. Open the release page to download.',
  DOWNLOAD_FAILED: 'The download failed. Try again or open the release page.',
  HASH_MISMATCH: 'The file failed verification and was discarded. Download it again or open the release page.',
  SIZE_EXCEEDED: 'The download exceeded the size limit and was stopped.',
  PERMISSION_REQUIRED: 'A required permission is missing. Grant it in the system settings first.',
  NOT_APPIMAGE: 'In-app install is not supported for this way of running the app. Open the release page to download.',
  UPDATE_NOT_AVAILABLE: 'No update is available right now.',
  VERSION_MISMATCH: 'The update version does not match the check result. Check again.',
  INSTALL_FAILED: 'Installation failed. Open the release page to download.',
};

export const UPDATE_ERROR_TEXTS: Record<Locale, Record<UpdateErrorCode, string>> = {
  'zh-CN': UPDATE_ERROR_TEXTS_ZH,
  en: UPDATE_ERROR_TEXTS_EN,
};
