// 内容文案取词接口：中文来自内容表（唯一来源，与玩法/存档用的 id 一致），英文来自 content.en.ts。
// 界面不直接读 def.name / def.desc / *_NAME，而是经这里按当前语言取词，保证切换语言立即重绘。
import type { CasketSize, CasketType, Card, Rank, Suit } from '../engine/types';
import { cardName, SUIT_NAME } from '../engine/cards';
import { ENHANCEMENT_NAME, EDITION_NAME } from '../engine/cardMods';
import { CASKET_SIZE_NAME, CASKET_TYPE_NAME } from '../engine/shop';
import { RARITY_NAME } from '../content/jokers';
import { CONSUMABLE_KIND_NAME, type ConsumableKind } from '../content/consumables';
import { HANDS } from '../content/hands';
import { BLINDS } from '../content/antes';
import { jokerDef } from '../content/jokers';
import { consumableDef } from '../content/consumables';
import { bossDef } from '../content/bosses';
import { voucherDef } from '../content/vouchers';
import { skipTagDef } from '../content/skipTags';
import { deckDef, stakeDef } from '../content/decks';
import type { Locale } from './types';
import {
  BLIND_NAME_EN,
  CASKET_SIZE_NAME_EN,
  CASKET_TYPE_NAME_EN,
  CONSUMABLE_KIND_NAME_EN,
  EDITION_NAME_EN,
  ENHANCEMENT_NAME_EN,
  HAND_NAME_EN,
  RANK_WORD_EN,
  RARITY_NAME_EN,
  SUIT_NAME_EN,
  BOSS_TEXT_EN,
  CONSUMABLE_TEXT_EN,
  JOKER_TEXT_EN,
  SKIP_TAG_TEXT_EN,
  VOUCHER_TEXT_EN,
  DECK_TEXT_EN,
  STAKE_TEXT_EN,
  type ContentText,
} from './content.en';

/** 有名称与描述的五类内容 */
export type ContentKind = 'joker' | 'consumable' | 'boss' | 'voucher' | 'skipTag' | 'deck' | 'stake';
export type { ContentText };

/** 枚举型名称表 */
export type LabelMap = 'rarity' | 'consumableKind' | 'enhancement' | 'edition' | 'casketType' | 'casketSize' | 'suit' | 'hand' | 'blind';

function zhContent(kind: ContentKind, id: string): ContentText {
  const pick = (d: { name: string; desc: string }): ContentText => ({ name: d.name, desc: d.desc });
  switch (kind) {
    case 'joker':
      return pick(jokerDef(id as never));
    case 'consumable':
      return pick(consumableDef(id as never));
    case 'boss':
      return pick(bossDef(id as never));
    case 'voucher':
      return pick(voucherDef(id as never));
    case 'skipTag':
      return pick(skipTagDef(id as never));
    case 'deck':
      return pick(deckDef(id as never));
    case 'stake':
      return pick(stakeDef(id as never));
  }
}

function enContent(kind: ContentKind, id: string): ContentText | undefined {
  switch (kind) {
    case 'joker':
      return JOKER_TEXT_EN[id as keyof typeof JOKER_TEXT_EN];
    case 'consumable':
      return CONSUMABLE_TEXT_EN[id as keyof typeof CONSUMABLE_TEXT_EN];
    case 'boss':
      return BOSS_TEXT_EN[id as keyof typeof BOSS_TEXT_EN];
    case 'voucher':
      return VOUCHER_TEXT_EN[id as keyof typeof VOUCHER_TEXT_EN];
    case 'skipTag':
      return SKIP_TAG_TEXT_EN[id as keyof typeof SKIP_TAG_TEXT_EN];
    case 'deck':
      return DECK_TEXT_EN[id as keyof typeof DECK_TEXT_EN];
    case 'stake':
      return STAKE_TEXT_EN[id as keyof typeof STAKE_TEXT_EN];
  }
}

/** 内容名称与描述：en 缺译文时回退 zh-CN（单测保证五类内容全部有英文） */
export function contentText(locale: Locale, kind: ContentKind, id: string): ContentText {
  const zh = zhContent(kind, id);
  if (locale === 'en') {
    const en = enContent(kind, id);
    if (en && en.name && en.desc) return en;
  }
  return zh;
}

/** 枚举型名称：稀有度、星仪类别、附魔、星印、星匣类型/尺寸、花色、牌型、盲注 */
export function contentLabel(locale: Locale, map: LabelMap, id: string): string {
  const zh: Record<string, string> = {
    rarity: RARITY_NAME,
    consumableKind: CONSUMABLE_KIND_NAME,
    enhancement: ENHANCEMENT_NAME,
    edition: EDITION_NAME,
    casketType: CASKET_TYPE_NAME,
    casketSize: CASKET_SIZE_NAME,
    suit: SUIT_NAME,
    hand: Object.fromEntries(HANDS.map((h) => [h.id, h.name])),
    blind: Object.fromEntries(BLINDS.map((b) => [b.kind, b.name])),
  }[map];
  if (locale === 'en') {
    const en: Record<string, string> = {
      rarity: RARITY_NAME_EN,
      consumableKind: CONSUMABLE_KIND_NAME_EN,
      enhancement: ENHANCEMENT_NAME_EN,
      edition: EDITION_NAME_EN,
      casketType: CASKET_TYPE_NAME_EN,
      casketSize: CASKET_SIZE_NAME_EN,
      suit: SUIT_NAME_EN,
      hand: HAND_NAME_EN,
      blind: BLIND_NAME_EN,
    }[map];
    if (en[id]) return en[id]!;
  }
  return zh[id] ?? id;
}

export type ConsumableKindLabel = ConsumableKind;

/** 点数词：J/Q/K/A 的英文全称，其余为数字 */
export function rankWord(rank: Rank, locale: Locale): string {
  if (locale === 'en') return RANK_WORD_EN[rank] ?? String(rank);
  return rank === 11 ? 'J' : rank === 12 ? 'Q' : rank === 13 ? 'K' : rank === 14 ? 'A' : String(rank);
}

/** 一张牌的文字名：zh「黑桃6」；en「6 of Spades」（无障碍标签与计分明细用） */
export function cardLabel(locale: Locale, card: Pick<Card, 'rank' | 'suit'>): string {
  if (locale === 'en') return `${rankWord(card.rank, locale)} of ${SUIT_NAME_EN[card.suit]}`;
  return cardName(card);
}

/** 花色词（单独取） */
export function suitLabel(locale: Locale, suit: Suit): string {
  return locale === 'en' ? SUIT_NAME_EN[suit] : SUIT_NAME[suit];
}

/** 星匣的完整名称：zh「星轨匣·小」；en「Orbit Casket · Small」 */
export function casketLabel(locale: Locale, type: CasketType, size: CasketSize): string {
  const name = contentLabel(locale, 'casketType', type);
  const sizeName = contentLabel(locale, 'casketSize', size);
  return locale === 'en' ? `${name} \u00b7 ${sizeName}` : `${name}\u00b7${sizeName}`;
}

/** 开匣界面的标题：zh「星轨匣（小）」；en「Orbit Casket (Small)」 */
export function casketTitle(locale: Locale, type: CasketType, size: CasketSize): string {
  const name = contentLabel(locale, 'casketType', type);
  const sizeName = contentLabel(locale, 'casketSize', size);
  return locale === 'en' ? `${name} (${sizeName})` : `${name}（${sizeName}）`;
}
