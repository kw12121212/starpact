import type { Card, HandTypeId } from './types';
import { ACE } from './cards';

export interface EvalOptions {
  /** 四指：顺子与同花可由 4 张牌组成 */
  fourFingers: boolean;
  /** 捷径：顺子允许跳过 1 个点数（相邻差可为 2） */
  shortcut: boolean;
}

export interface HandEval {
  handType: HandTypeId;
  /** 参与计分的牌 id，按打出顺序 */
  scoringCardIds: string[];
}

export const NO_EVAL_OPTIONS: EvalOptions = { fourFingers: false, shortcut: false };

export function rankCounts(cards: readonly Card[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const c of cards) {
    counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
  }
  return counts;
}

/** 含一对：任意点数出现 ≥ 2 次 */
export function hasPair(counts: ReadonlyMap<number, number>): boolean {
  for (const n of counts.values()) {
    if (n >= 2) return true;
  }
  return false;
}

/** 含三条：任意点数出现 ≥ 3 次 */
export function hasThree(counts: ReadonlyMap<number, number>): boolean {
  for (const n of counts.values()) {
    if (n >= 3) return true;
  }
  return false;
}

function isRun(ranks: readonly number[], maxGap: number): boolean {
  if (ranks.length < 2) return false;
  for (let i = 1; i < ranks.length; i++) {
    const gap = (ranks[i] as number) - (ranks[i - 1] as number);
    if (gap < 1 || gap > maxGap) return false;
  }
  return true;
}

/** 给定点数集合（升序、去重）能否整体构成顺子，A 可高可低 */
function formsRun(sortedUnique: readonly number[], maxGap: number): boolean {
  if (isRun(sortedUnique, maxGap)) return true;
  if (sortedUnique.includes(ACE)) {
    const low = sortedUnique.map((r) => (r === ACE ? 1 : r)).sort((a, b) => a - b);
    return isRun(low, maxGap);
  }
  return false;
}

function uniqueSorted(cards: readonly Card[]): number[] {
  return [...new Set(cards.map((c) => c.rank))].sort((a, b) => a - b);
}

/**
 * 找出构成顺子的牌；返回 null 表示不是顺子。
 * 全部牌成顺则全算；四指下 5 张里有 1 张多余时，去掉它后剩余 4 张成顺也算。
 */
function findStraight(cards: readonly Card[], opts: EvalOptions): Card[] | null {
  const minLen = opts.fourFingers ? 4 : 5;
  const maxGap = opts.shortcut ? 2 : 1;
  if (cards.length < minLen) return null;
  if (formsRun(uniqueSorted(cards), maxGap)) return [...cards];
  if (opts.fourFingers && cards.length === 5) {
    for (let drop = 0; drop < cards.length; drop++) {
      const rest = cards.filter((_, i) => i !== drop);
      if (formsRun(uniqueSorted(rest), maxGap)) return rest;
    }
  }
  return null;
}

/** 找出构成同花的牌；返回 null 表示不是同花 */
function findFlush(cards: readonly Card[], opts: EvalOptions): Card[] | null {
  const minLen = opts.fourFingers ? 4 : 5;
  if (cards.length < minLen) return null;
  const bySuit = new Map<string, Card[]>();
  for (const c of cards) {
    const list = bySuit.get(c.suit) ?? [];
    list.push(c);
    bySuit.set(c.suit, list);
  }
  for (const list of bySuit.values()) {
    if (list.length >= minLen) return list;
  }
  return null;
}

function cardsOfCount(
  cards: readonly Card[],
  counts: ReadonlyMap<number, number>,
  n: number,
): Card[] {
  return cards.filter((c) => counts.get(c.rank) === n);
}

function ids(cards: readonly Card[]): string[] {
  return cards.map((c) => c.id);
}

/**
 * 判定 1–5 张牌的牌型与计分牌。
 * 优先级：同花五条 > 同花葫芦 > 五条 > 同花顺 > 四条 > 葫芦 > 同花 > 顺子 > 三条 > 两对 > 一对 > 高牌。
 */
export function evaluateHand(cards: readonly Card[], opts: EvalOptions): HandEval {
  if (cards.length < 1 || cards.length > 5) {
    throw new Error(`牌型判定需要 1–5 张牌，收到 ${cards.length} 张`);
  }
  const counts = rankCounts(cards);
  const multiplicities = [...counts.values()].sort((a, b) => b - a);
  const top = multiplicities[0] ?? 0;
  const second = multiplicities[1] ?? 0;
  const five = cards.length === 5;
  const flushCards = findFlush(cards, opts);
  const straightCards = findStraight(cards, opts);

  const sameSuitAll = five && flushCards !== null && flushCards.length === cards.length;
  const straightFlush =
    flushCards !== null &&
    straightCards !== null &&
    straightCards.every((c) => c.suit === (flushCards[0] as Card).suit);

  if (five && top === 5 && sameSuitAll) {
    return { handType: 'flush-five', scoringCardIds: ids(cards) };
  }
  if (five && top === 3 && second === 2 && sameSuitAll) {
    return { handType: 'flush-house', scoringCardIds: ids(cards) };
  }
  if (top === 5) {
    return { handType: 'five-of-a-kind', scoringCardIds: ids(cards) };
  }
  if (straightFlush) {
    return { handType: 'straight-flush', scoringCardIds: ids(straightCards) };
  }
  if (top === 4) {
    return { handType: 'four-of-a-kind', scoringCardIds: ids(cardsOfCount(cards, counts, 4)) };
  }
  if (top === 3 && second >= 2) {
    return { handType: 'full-house', scoringCardIds: ids(cards) };
  }
  if (flushCards) {
    return { handType: 'flush', scoringCardIds: ids(flushCards) };
  }
  if (straightCards) {
    return { handType: 'straight', scoringCardIds: ids(straightCards) };
  }
  if (top === 3) {
    return { handType: 'three-of-a-kind', scoringCardIds: ids(cardsOfCount(cards, counts, 3)) };
  }
  if (top === 2 && second === 2) {
    return { handType: 'two-pair', scoringCardIds: ids(cardsOfCount(cards, counts, 2)) };
  }
  if (top === 2) {
    return { handType: 'pair', scoringCardIds: ids(cardsOfCount(cards, counts, 2)) };
  }
  let best = cards[0] as Card;
  for (const c of cards) {
    if (c.rank > best.rank) best = c;
  }
  return { handType: 'high-card', scoringCardIds: [best.id] };
}

/** 按给定 id 集合过滤牌，保持原顺序 */
export function cardsByIds(cards: readonly Card[], idsWanted: readonly string[]): Card[] {
  const keep = new Set(idsWanted);
  return cards.filter((c) => keep.has(c.id));
}
