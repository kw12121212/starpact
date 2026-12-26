// 语言模型：本期只支持简体中文（zh-CN）与 English（en）。
// 本模块不依赖 React / DOM，可在 node 单测里直接使用。

export type Locale = 'zh-CN' | 'en';

export const LOCALES: readonly Locale[] = ['zh-CN', 'en'];

/** 检测不到系统语言（如 node 单测）时的回退语言 */
export const DEFAULT_LOCALE: Locale = 'zh-CN';

export function isLocale(value: unknown): value is Locale {
  return value === 'zh-CN' || value === 'en';
}

/**
 * 按系统语言选默认语言：以 zh 开头（zh-CN / zh-Hans / zh-TW / zh-HK …）用简体中文，其余用 English；
 * 检测不到系统语言时回退 DEFAULT_LOCALE。
 */
export function resolveLocale(systemLanguage: string | null | undefined): Locale {
  if (!systemLanguage) return DEFAULT_LOCALE;
  return /^zh\b/i.test(systemLanguage.trim()) ? 'zh-CN' : 'en';
}

/** 语言名称（用该语言自身书写，供设置面板显示） */
export const LOCALE_LABEL: Record<Locale, string> = {
  'zh-CN': '简体中文',
  en: 'English',
};
