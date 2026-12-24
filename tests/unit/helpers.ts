import { JACK, KING, QUEEN, ACE, makeCard } from '../../src/engine/cards';
import type { Card, Rank, Suit } from '../../src/engine/types';

const SUIT_CODE: Record<string, Suit> = { s: 'spades', h: 'hearts', c: 'clubs', d: 'diamonds' };
const RANK_CODE: Record<string, number> = { J: JACK, Q: QUEEN, K: KING, A: ACE };

/** 解析 "10h" / "As" / "5c" 形式的牌 */
export function card(code: string): Card {
  const suit = SUIT_CODE[code.slice(-1)];
  const rankText = code.slice(0, -1);
  const rank = RANK_CODE[rankText] ?? Number(rankText);
  if (!suit || !Number.isInteger(rank) || rank < 2 || rank > 14) {
    throw new Error(`非法牌码：${code}`);
  }
  return makeCard(rank as Rank, suit);
}

/** 解析空格分隔的牌，如 "5c 5d 3s 2h" */
export function cards(codes: string): Card[] {
  return codes.trim().split(/\s+/).filter(Boolean).map(card);
}

export function ids(codes: string): string[] {
  return cards(codes).map((c) => c.id);
}
