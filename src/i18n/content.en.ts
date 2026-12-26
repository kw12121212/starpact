// 内容文案 · English（按稳定内容 id 索引）。中文以内容表（content/*.ts 与引擎里的 *_NAME 表）为唯一来源，
// 这里只放英文，取词接口见 content.ts。术语按 docs/I18N_GLOSSARY.md，禁用词见 uiTexts.en.ts 的说明。
import type { BlindKind, BossId, CasketSize, CasketType, ConsumableId, Edition, Enhancement, HandTypeId, JokerId, Rarity, SkipTagId, Suit, VoucherId } from '../engine/types';
import type { ConsumableKind } from '../content/consumables';

export interface ContentText {
  name: string;
  desc: string;
}

/** 12 个牌型：直白扑克名 */
export const HAND_NAME_EN: Record<HandTypeId, string> = {
  'flush-five': 'Flush Five of a Kind',
  'flush-house': 'Flush Full House',
  'five-of-a-kind': 'Five of a Kind',
  'straight-flush': 'Straight Flush',
  'four-of-a-kind': 'Four of a Kind',
  'full-house': 'Full House',
  flush: 'Flush',
  straight: 'Straight',
  'three-of-a-kind': 'Three of a Kind',
  'two-pair': 'Two Pair',
  pair: 'Pair',
  'high-card': 'High Card',
};

export const BLIND_NAME_EN: Record<BlindKind, string> = {
  small: 'Small Blind',
  big: 'Big Blind',
  boss: 'Eclipse',
};

export const RARITY_NAME_EN: Record<Rarity, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
};

export const CONSUMABLE_KIND_NAME_EN: Record<ConsumableKind, string> = {
  orbit: 'Orbit',
  oracle: 'Oracle',
  mutation: 'Mutation',
};

/** 附魔：琉璃面向玩家严禁写成 Glass */
export const ENHANCEMENT_NAME_EN: Record<Enhancement, string> = {
  'ember-core': 'Ember Core',
  'flow-tint': 'Flow Tint',
  myriad: 'Myriad',
  'iron-star': 'Iron Star',
  'gold-year': 'Gilded',
  glass: 'Crystal',
};

/** 星印 */
export const EDITION_NAME_EN: Record<Edition, string> = {
  'frost-mark': 'Frost Mark',
  'flame-mark': 'Flame Mark',
  'rainbow-mark': 'Prism Mark',
};

export const CASKET_TYPE_NAME_EN: Record<CasketType, string> = {
  orbit: 'Orbit Casket',
  oracle: 'Oracle Casket',
  mutation: 'Mutation Casket',
  joker: 'Sigil Casket',
  standard: 'Card Casket',
};

/** 三档尺寸：禁用 Mega */
export const CASKET_SIZE_NAME_EN: Record<CasketSize, string> = {
  small: 'Small',
  large: 'Large',
  mega: 'Grand',
};

export const SUIT_NAME_EN: Record<Suit, string> = {
  spades: 'Spades',
  hearts: 'Hearts',
  clubs: 'Clubs',
  diamonds: 'Diamonds',
};

export const RANK_WORD_EN: Record<number, string> = {
  11: 'Jack',
  12: 'Queen',
  13: 'King',
  14: 'Ace',
};

/** 契符 / 星仪 / 星蚀 / 星券 / 星签 的英文名称与描述（完整翻译见任务 2） */
export const JOKER_TEXT_EN: Partial<Record<JokerId, ContentText>> = {};
export const CONSUMABLE_TEXT_EN: Partial<Record<ConsumableId, ContentText>> = {};
export const BOSS_TEXT_EN: Partial<Record<BossId, ContentText>> = {};
export const VOUCHER_TEXT_EN: Partial<Record<VoucherId, ContentText>> = {};
export const SKIP_TAG_TEXT_EN: Partial<Record<SkipTagId, ContentText>> = {};
