// 时间与数字的本地化格式。
import type { Locale } from './types';

/** 毫秒时间戳 → 当前语言的可读时间；非法返回空串 */
export function formatTimeMs(ms: number | null, locale: Locale): string {
  if (ms === null || !Number.isFinite(ms)) return '';
  try {
    // 显式 h23：hour12:false 在旧 ICU（Android WebView 91）的 en 下会把 0 点显示成「24:xx」
    return new Date(ms).toLocaleString(locale, { hourCycle: 'h23' });
  } catch {
    return new Date(ms).toISOString();
  }
}
