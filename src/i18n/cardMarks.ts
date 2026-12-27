// 牌面角标的短标识：手机与叠放手牌上显示（替代「取名称首字」）。
// 6 种附魔 + 3 种星印在每种语言下 MUST 各自两两不同（单测守卫）；代码内部 id 不面向玩家，可以保留。
import type { Edition, Enhancement } from '../engine/types';
import type { Locale } from './types';

export type CardMark = Enhancement | Edition;

/** 附魔短标识 */
export const ENHANCEMENT_SHORT: Record<Locale, Record<Enhancement, string>> = {
  'zh-CN': { 'ember-core': '炽', 'flow-tint': '流', myriad: '万', 'iron-star': '铁', 'gold-year': '岁', glass: '琉' },
  // Flow Tint 取 Tint 的 T：F 留给星印（Frost / Flame）
  en: { 'ember-core': 'E', 'flow-tint': 'T', myriad: 'M', 'iron-star': 'I', 'gold-year': 'G', glass: 'C' },
};

/** 星印短标识 */
export const EDITION_SHORT: Record<Locale, Record<Edition, string>> = {
  'zh-CN': { 'frost-mark': '霜', 'flame-mark': '焰', 'rainbow-mark': '虹' },
  en: { 'frost-mark': 'FM', 'flame-mark': 'FL', 'rainbow-mark': 'PM' },
};

export function isEdition(mark: CardMark): mark is Edition {
  return mark in EDITION_SHORT['zh-CN'];
}

/** 某种语言下某条角标的短标识 */
export function cardMarkShort(locale: Locale, mark: CardMark): string {
  return isEdition(mark) ? EDITION_SHORT[locale][mark] : ENHANCEMENT_SHORT[locale][mark];
}

/** 某种语言下全部 9 类角标的短标识（供单测核对唯一性） */
export function allCardMarkShorts(locale: Locale): { mark: CardMark; short: string }[] {
  const enh: { mark: CardMark; short: string }[] = (Object.keys(ENHANCEMENT_SHORT[locale]) as Enhancement[]).map((mark) => ({ mark, short: ENHANCEMENT_SHORT[locale][mark] }));
  const ed: { mark: CardMark; short: string }[] = (Object.keys(EDITION_SHORT[locale]) as Edition[]).map((mark) => ({ mark, short: EDITION_SHORT[locale][mark] }));
  return enh.concat(ed);
}
