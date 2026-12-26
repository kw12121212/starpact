// 时间与数字的本地化格式。
import type { Locale } from './types';

/** 毫秒时间戳 → 当前语言的可读时间；非法返回空串 */
export function formatTimeMs(ms: number | null, locale: Locale): string {
  if (ms === null || !Number.isFinite(ms)) return '';
  try {
    return new Date(ms).toLocaleString(locale, { hour12: false });
  } catch {
    return new Date(ms).toISOString();
  }
}
