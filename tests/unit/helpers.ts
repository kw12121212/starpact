import { JACK, KING, QUEEN, ACE, cardFace, DECK_SIZE, fullDeck, makeCard, RANKS } from '../../src/engine/cards';
import type { Card, Rank, Suit } from '../../src/engine/types';

const SUIT_CODE: Record<string, Suit> = { s: 'spades', h: 'hearts', c: 'clubs', d: 'diamonds' };
const RANK_CODE: Record<string, number> = { J: JACK, Q: QUEEN, K: KING, A: ACE };

/** 标准牌组里某牌面的实例 uid（按 fullDeck 的固定顺序 1–52） */
const BASE_UID = new Map(fullDeck().map((c) => [cardFace(c.rank, c.suit), c.uid]));

/** 解析 "10h" / "As" / "5c" 形式的牌（标准牌组实例） */
export function card(code: string): Card {
  const suit = SUIT_CODE[code.slice(-1)];
  const rankText = code.slice(0, -1);
  const rank = RANK_CODE[rankText] ?? Number(rankText);
  if (!suit || !Number.isInteger(rank) || rank < 2 || rank > 14) {
    throw new Error(`非法牌码：${code}`);
  }
  return makeCard(uidOf(code), rank as Rank, suit);
}

/** 牌码 → 标准牌组实例 uid */
export function uidOf(code: string): number {
  const suit = SUIT_CODE[code.slice(-1)];
  const rankText = code.slice(0, -1);
  const rank = RANK_CODE[rankText] ?? Number(rankText);
  const uid = BASE_UID.get(cardFace(rank as Rank, suit as Suit));
  if (uid === undefined) throw new Error(`非法牌码：${code}`);
  return uid;
}

/** 解析空格分隔的牌，如 "5c 5d 3s 2h" */
export function cards(codes: string): Card[] {
  return codes.trim().split(/\s+/).filter(Boolean).map(card);
}

/** 牌码串 → 实例 uid 列表（给 playCards / discardCards 等命令用） */
export function ids(codes: string): number[] {
  return cards(codes).map((c) => c.uid);
}

/** 牌面标签列表（"K-clubs"），用于可读的断言 */
export function faces(cs: readonly Card[]): string[] {
  return cs.map((c) => cardFace(c.rank, c.suit));
}

/** 新副本：对局内下一个实例 uid */
export function copyCard(s: { cardUidCounter: number }, src: Card): { card: Card; cardUidCounter: number } {
  const uid = s.cardUidCounter + 1;
  return { card: { ...src, uid }, cardUidCounter: uid };
}

export const DECK = DECK_SIZE;
export { RANKS };
