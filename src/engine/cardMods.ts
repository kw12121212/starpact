// 牌面改造：附魔与星印的计分效果、万能花色与覆盖规则。
import type { Card, Edition, Enhancement, Suit } from './types';
import { SUITS } from './cards';
import { cardName } from './cards';
import type { ScoreAccumulator } from './scoring';

export const ENHANCEMENTS: readonly Enhancement[] = ['ember-core', 'flow-tint', 'myriad', 'iron-star', 'gold-year', 'glass'];
export const EDITIONS: readonly Edition[] = ['frost-mark', 'flame-mark', 'rainbow-mark'];

export const ENHANCEMENT_NAME: Record<Enhancement, string> = {
  'ember-core': '炽核',
  'flow-tint': '流彩',
  myriad: '万华',
  'iron-star': '铁星',
  'gold-year': '岁金',
  glass: '琉璃',
};

export const EDITION_NAME: Record<Edition, string> = {
  'frost-mark': '霜印',
  'flame-mark': '焰印',
  'rainbow-mark': '虹印',
};

export function isEnhancement(v: unknown): v is Enhancement {
  return typeof v === 'string' && (ENHANCEMENTS as readonly string[]).includes(v);
}

export function isEdition(v: unknown): v is Edition {
  return typeof v === 'string' && (EDITIONS as readonly string[]).includes(v);
}

/** 一张牌在花色判定中视为哪些花色：万华为全部四种，其余为印刷花色 */
export function suitsOf(card: Card): readonly Suit[] {
  return card.enh === 'myriad' ? SUITS : [card.suit];
}

export function hasSuit(card: Card, suit: Suit): boolean {
  return card.enh === 'myriad' || card.suit === suit;
}

/** 一组牌共同拥有的花色（优先取非万华牌的印刷花色）；没有则 null */
export function sharedSuit(cards: readonly Card[]): Suit | null {
  if (cards.length === 0) return null;
  const first = cards[0] as Card;
  for (const suit of suitsOf(first)) {
    if (cards.every((c) => hasSuit(c, suit))) return suit;
  }
  return null;
}

/** 琉璃碎裂概率的分母 */
export const GLASS_SHATTER_DENOM = 4;

/**
 * 结算一张计分牌自身的牌面加成：先筹码（点数已由调用方记入）→ 附魔/星印的筹码 → 加性倍率 → 乘性倍率。
 * 被禁用的牌由调用方跳过，不会走到这里。
 */
export function applyCardMods(acc: ScoreAccumulator, card: Card): void {
  const name = cardName(card);
  if (card.enh === 'ember-core') acc.addChips(`${name}·炽核`, 30);
  if (card.ed === 'frost-mark') acc.addChips(`${name}·霜印`, 50);
  if (card.enh === 'flow-tint') acc.addMult(`${name}·流彩`, 4);
  if (card.ed === 'flame-mark') acc.addMult(`${name}·焰印`, 10);
  if (card.enh === 'glass') acc.xmult(`${name}·琉璃`, 2);
  if (card.ed === 'rainbow-mark') acc.xmult(`${name}·虹印`, 1.5);
}

/** 留牌阶段：铁星先于留牌契符触发 */
export function applyHeldCardMods(acc: ScoreAccumulator, card: Card): void {
  if (card.enh === 'iron-star') acc.xmult(`${cardName(card)}·铁星`, 1.5);
}

/** 覆盖附魔/星印（后施加覆盖先前） */
export function withEnhancement(card: Card, enh: Enhancement): Card {
  return { ...card, enh };
}

export function withEdition(card: Card, ed: Edition): Card {
  return { ...card, ed };
}
