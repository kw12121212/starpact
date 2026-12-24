import type { Card, Rank, Suit } from './types';

export const SUITS: readonly Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];

export const SUIT_NAME: Record<Suit, string> = {
  spades: '黑桃',
  hearts: '红桃',
  clubs: '梅花',
  diamonds: '方片',
};

/** 2–10 为面值，11=J，12=Q，13=K，14=A */
export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export const JACK = 11;
export const QUEEN = 12;
export const KING = 13;
export const ACE = 14;

export function rankLabel(rank: Rank): string {
  switch (rank) {
    case JACK:
      return 'J';
    case QUEEN:
      return 'Q';
    case KING:
      return 'K';
    case ACE:
      return 'A';
    default:
      return String(rank);
  }
}

/** 中文牌名：花色 + 点数，如「黑桃6」（界面与计分明细用） */
export function cardName(card: Card): string {
  return `${SUIT_NAME[card.suit]}${rankLabel(card.rank)}`;
}

export function labelRank(label: string): Rank | null {
  if (label === 'J') return JACK;
  if (label === 'Q') return QUEEN;
  if (label === 'K') return KING;
  if (label === 'A') return ACE;
  const n = Number(label);
  return Number.isInteger(n) && n >= 2 && n <= 10 ? n : null;
}

export function cardId(rank: Rank, suit: Suit): string {
  return `${rankLabel(rank)}-${suit}`;
}

export function makeCard(rank: Rank, suit: Suit): Card {
  return { id: cardId(rank, suit), rank, suit };
}

/** 标准 52 张：4 花色 × 13 点数 */
export function fullDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(makeCard(rank, suit));
    }
  }
  return deck;
}

const VALID_IDS = new Set(fullDeck().map((c) => c.id));

export function isCardId(id: unknown): id is string {
  return typeof id === 'string' && VALID_IDS.has(id);
}

/** 由 id 解析牌；非法返回 null */
export function cardById(id: string): Card | null {
  const sep = id.indexOf('-');
  if (sep < 0) return null;
  const rank = labelRank(id.slice(0, sep));
  const suit = id.slice(sep + 1);
  if (rank === null || !(SUITS as readonly string[]).includes(suit)) return null;
  return makeCard(rank, suit as Suit);
}

/** 计分筹码：2–10 面值，J/Q/K=10，A=11 */
export function chipValue(card: Card): number {
  if (card.rank === ACE) return 11;
  if (card.rank >= JACK) return 10;
  return card.rank;
}

export function isFace(card: Card): boolean {
  return card.rank >= JACK && card.rank <= KING;
}

/** 偶数点数牌：2/4/6/8/10 */
export function isEvenRank(card: Card): boolean {
  return card.rank <= 10 && card.rank % 2 === 0;
}

/** 奇数点数牌：A/3/5/7/9 */
export function isOddRank(card: Card): boolean {
  return card.rank === ACE || (card.rank <= 10 && card.rank % 2 === 1);
}

export function isBlack(card: Card): boolean {
  return card.suit === 'spades' || card.suit === 'clubs';
}
