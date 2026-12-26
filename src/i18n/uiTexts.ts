// 界面文案字典聚合：两种语言、同一套强类型键。
import type { Locale } from './types';
import { UI_ZH, type UiKey } from './uiTexts.zh-CN';
import { UI_EN } from './uiTexts.en';

export type { UiKey };
export type { Locale };

/** 两套字典：zh-CN 为默认与回退语言；en 的键集合由 Record<UiKey, string> 在编译期强制一致 */
export const UI_TEXTS: Record<Locale, Record<UiKey, string>> = { 'zh-CN': UI_ZH, en: UI_EN };

export type TextParams = Record<string, string | number>;

/** 模板里的占位符名（{name}），去重并按出现顺序 */
export function placeholdersOf(template: string): string[] {
  const names: string[] = [];
  for (const m of template.matchAll(/\{(\w+)\}/g)) {
    if (!names.includes(m[1]!)) names.push(m[1]!);
  }
  return names;
}

/** 把模板里的 {name} 换成给定值；没有给出值的占位符原样保留（单测据此发现漏参） */
export function formatText(template: string, params?: TextParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, key: string) => (key in params ? String(params[key]) : m));
}
