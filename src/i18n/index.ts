// 轻量 i18n 核心（不依赖 React / DOM）：
// - 当前语言来自本地设置（用户选择过）或系统语言（未选择过），可订阅，切换时持久化并通知订阅者；
// - t(key, params) 按当前语言取界面文案并插值；
// - 内容名称 / 描述按稳定 id 取词（content.ts）；
// - 引擎 / 状态层的结构化消息在这里按当前语言渲染（message.ts）。
import { loadSettings, patchSettings, type SettingsBackend } from '../platform/settings';
import type { UpdateErrorCode } from '../platform/updateCheck';
import { UPDATE_ERROR_TEXTS } from './errorTexts';
import { formatText, placeholdersOf, type TextParams, UI_TEXTS, type UiKey } from './uiTexts';
import { formatTimeMs } from './format';
import { resolveLocale, type Locale } from './types';

export type Listener = () => void;

export interface I18nOptions {
  /** 本地设置存储；缺省用全局 localStorage（没有则为 null，例如 node 单测） */
  backend?: SettingsBackend | null;
  /** 系统语言（Web/Android 用 navigator.language；Electron 用主进程 app.getLocale()）；检测不到时回退默认语言 */
  systemLanguage?: string | null;
}

export interface I18n {
  /** 当前界面语言 */
  getLocale(): Locale;
  /** true 表示用户尚未选择过语言，当前语言跟随系统语言 */
  isFollowingSystem(): boolean;
  /** 订阅语言变化（React 用 useSyncExternalStore 接入） */
  subscribe(listener: Listener): () => void;
  /** 用户在设置里切换语言：立即生效并持久化到 starpact:settings:v1（增量写入，保留其它字段） */
  setLocale(locale: Locale): void;
  /** 系统语言变化（如 Electron 主进程异步取回）：只在用户未选择过语言时重新决定当前语言 */
  setSystemLanguage(language: string | null | undefined): void;
  /** 按当前语言渲染界面文案；缺键回退 zh-CN，再缺则返回键名本身（单测保证不会发生） */
  t(key: UiKey, params?: TextParams): string;
  /** 更新层错误码 → 文案 */
  error(code: UpdateErrorCode): string;
  /** 毫秒时间戳 → 当前语言的可读时间 */
  formatTime(ms: number | null): string;
}

export function createI18n(options: I18nOptions = {}): I18n {
  const backend = options.backend === undefined ? ((globalThis as { localStorage?: SettingsBackend }).localStorage ?? null) : options.backend;
  let systemLanguage = options.systemLanguage ?? null;
  const listeners = new Set<Listener>();
  // 当前语言与「是否用户选择过」分开记：用户没选过时，系统语言变化会重新决定当前语言
  let saved = loadSettings(backend).locale;
  let locale: Locale = saved ?? resolveLocale(systemLanguage);

  const emit = () => {
    for (const l of listeners) l();
  };

  const t = (key: UiKey, params?: TextParams): string => {
    const table = UI_TEXTS[locale] ?? UI_TEXTS['zh-CN'];
    const template = table[key] ?? UI_TEXTS['zh-CN'][key] ?? key;
    return formatText(template, params);
  };

  return {
    getLocale: () => locale,
    isFollowingSystem: () => saved === null,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setLocale(next) {
      saved = next;
      patchSettings({ locale: next }, backend, loadSettings(backend));
      if (locale !== next) {
        locale = next;
        emit();
      }
    },
    setSystemLanguage(language) {
      systemLanguage = language ?? null;
      if (saved !== null) return;
      const next = resolveLocale(systemLanguage);
      if (locale !== next) {
        locale = next;
        emit();
      }
    },
    t,
    error: (code) => UPDATE_ERROR_TEXTS[locale][code] ?? UPDATE_ERROR_TEXTS['zh-CN'][code] ?? code,
    formatTime: (ms) => formatTimeMs(ms, locale),
  };
}

/** 浏览器 / WebView 的系统语言（navigator.language）；没有 navigator 时返回 null */
export function detectSystemLanguage(): string | null {
  const nav = (globalThis as { navigator?: { language?: string } }).navigator;
  return nav?.language ?? null;
}

export { formatText, placeholdersOf, UI_TEXTS, resolveLocale };
export { contentText, contentLabel, cardLabel, suitLabel } from './content';
export { UPDATE_ERROR_TEXTS } from './errorTexts';
export type { ContentKind, ContentText, LabelMap } from './content';
export type { Locale, TextParams, UiKey };
