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

/** 中文牌名：花色 + 点数，如「黑桃6」（界面与计分明细用；也接受只有牌面的对象） */
export function cardName(card: Pick<Card, 'rank' | 'suit'>): string {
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

/** 牌面标识：点数标签-花色，只用于界面属性与测试定位，不再是对局内的身份 */
export function cardFace(rank: Rank, suit: Suit): string {
  return `${rankLabel(rank)}-${suit}`;
}

export function makeCard(uid: number, rank: Rank, suit: Suit): Card {
  return { uid, rank, suit };
}

/** 标准 52 张：4 花色 × 13 点数，实例 uid 按固定顺序 1–52（v1 迁移也按此补齐） */
export function fullDeck(): Card[] {
  const deck: Card[] = [];
  let uid = 1;
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(makeCard(uid, rank, suit));
      uid += 1;
    }
  }
  return deck;
}

export const DECK_SIZE = 52;

/** 合法的牌实例 uid：正整数 */
export function isCardUid(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1;
}

/** 校验牌面：点数 2–14、花色合法 */
export function isValidFace(card: { rank: unknown; suit: unknown }): boolean {
  return RANKS.includes(card.rank as Rank) && (SUITS as readonly string[]).includes(card.suit as string);
}

/** 按实例 uid 从一组牌里取牌，保持给定顺序；缺失的抛错（调用方应先校验） */
export function cardsByUids(cards: readonly Card[], uids: readonly number[]): Card[] {
  return uids.map((uid) => {
    const card = cards.find((c) => c.uid === uid);
    if (!card) throw new Error(`没有 uid 为 ${uid} 的牌`);
    return card;
  });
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
