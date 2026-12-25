import type { Card, HandTypeId } from './types';
import { ACE, SUITS } from './cards';
import { hasSuit, sharedSuit } from './cardMods';

export interface EvalOptions {
  /** 四芒：顺子与同花可由 4 张牌组成 */
  fourfold: boolean;
  /** 曲径：顺子允许跳过 1 个点数（相邻差可为 2） */
  byway: boolean;
}

export interface HandEval {
  handType: HandTypeId;
  /** 参与计分的牌 id，按打出顺序 */
  scoringCardUids: number[];
}

export const NO_EVAL_OPTIONS: EvalOptions = { fourfold: false, byway: false };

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

/** 按点数分组：同点数的牌归为一组，组与组内都保持打出顺序 */
function groupByRank(cards: readonly Card[]): Card[][] {
  const groups: Card[][] = [];
  for (const c of cards) {
    const group = groups.find((g) => (g[0] as Card).rank === c.rank);
    if (group) group.push(c);
    else groups.push([c]);
  }
  return groups;
}

/** 各组的点数，升序 */
function ranksOf(groups: readonly (readonly Card[])[]): number[] {
  return groups.map((g) => (g[0] as Card).rank).sort((a, b) => a - b);
}

/** 每组各取一张的全部组合 */
function oneFromEach(groups: readonly (readonly Card[])[]): Card[][] {
  let combos: Card[][] = [[]];
  for (const g of groups) {
    const next: Card[][] = [];
    for (const combo of combos) {
      for (const c of g) next.push([...combo, c]);
    }
    combos = next;
  }
  return combos;
}

/** 按打出顺序返回选中的牌 */
function inPlayOrder(cards: readonly Card[], chosen: readonly Card[]): Card[] {
  const uids = new Set(chosen.map((c) => c.uid));
  return cards.filter((c) => uids.has(c.uid));
}

/**
 * 从各点数组各取一张作为顺子牌，按打出顺序返回。
 * 同点数有多张时，优先取能与其余牌共用同一花色的那张（万华可算任一花色），
 * 使同花顺的判定不随打出顺序变化；都不共用花色时取打出顺序最前的一张。
 */
function pickStraightCards(cards: readonly Card[], groups: readonly (readonly Card[])[]): Card[] {
  const combos = oneFromEach(groups);
  const chosen = combos.find((combo) => sharedSuit(combo) !== null) ?? (combos[0] as Card[]);
  return inPlayOrder(cards, chosen);
}

/**
 * 找出构成顺子的牌；返回 null 表示不是顺子。
 * 顺子必须由互不重复的点数组成（A 可高可低）：
 * - 普通顺子要 5 个互不重复的连续点数，5 张里有重复点数不算；
 * - 四芒下 4 个连续点数即可：5 张点数各不相同且成顺则全算；有 1 张多余时去掉它、剩余 4 张成顺也算；
 *   有重复点数时每个点数只取一张、只计取出的 4 张；去重后不足 4 个点数不算顺子。
 * 曲径只放宽相邻点数的间隔（可跳 1 个点数），不改变以上规则。
 */
function findStraight(cards: readonly Card[], opts: EvalOptions): Card[] | null {
  const minLen = opts.fourfold ? 4 : 5;
  const maxGap = opts.byway ? 2 : 1;
  if (cards.length < minLen) return null;
  const groups = groupByRank(cards);
  if (groups.length >= minLen && formsRun(ranksOf(groups), maxGap)) return pickStraightCards(cards, groups);
  // 四芒：5 个不同点数不成顺时，试去掉 1 张（此时每组恰 1 张，剩 4 个点数）
  if (opts.fourfold && groups.length === 5) {
    for (let drop = 0; drop < groups.length; drop++) {
      const rest = groups.filter((_, i) => i !== drop);
      if (formsRun(ranksOf(rest), maxGap)) return pickStraightCards(cards, rest);
    }
  }
  return null;
}

/**
 * 找出构成同花的牌及其花色；返回 null 表示不是同花。
 * 万华牌视为四种花色，所以按每个候选花色统计「可算作该花色」的牌，取能覆盖最多牌的花色。
 */
function findFlush(cards: readonly Card[], opts: EvalOptions): { cards: Card[]; suit: Card['suit'] } | null {
  const minLen = opts.fourfold ? 4 : 5;
  if (cards.length < minLen) return null;
  let best: { cards: Card[]; suit: Card['suit'] } | null = null;
  for (const suit of SUITS) {
    const list = cards.filter((c) => hasSuit(c, suit));
    if (list.length >= minLen && (best === null || list.length > best.cards.length)) best = { cards: list, suit };
  }
  return best;
}

/**
 * 找出构成同花顺的牌；返回 null 表示不是同花顺。
 * 同花顺的牌必须点数互不重复、成顺（A 可高可低），并共同拥有一个花色（万华可算任一花色）。
 * - 普通模式：整手 5 张成顺且同花才算，不因其中 4 张同花而升级；
 * - 四芒：其中 4 张成顺且同花也算，并且优先于 5 张的普通顺子 / 同花 / 其它牌型：
 *   整手牌成顺且同花则全算；否则在每个点数各取一张的组合里去掉 1 张，剩余 4 张成顺且同花时只计这 4 张。
 *   同点数有多张时按取牌优先级：先看能与其余牌组成同花的那张，其次才是打出顺序最前的一张。
 */
function findStraightFlush(cards: readonly Card[], opts: EvalOptions): Card[] | null {
  if (cards.length < (opts.fourfold ? 4 : 5)) return null;
  const maxGap = opts.byway ? 2 : 1;
  const isRun = (cs: readonly Card[]) =>
    formsRun(
      cs.map((c) => c.rank).sort((a, b) => a - b),
      maxGap,
    );
  const combos = oneFromEach(groupByRank(cards));
  // 整手牌（没有重复点数被舍去）成顺且同花：全算
  for (const combo of combos) {
    if (combo.length === cards.length && isRun(combo) && sharedSuit(combo) !== null) return inPlayOrder(cards, combo);
  }
  if (!opts.fourfold) return null;
  // 四芒：4 张成顺且同花，只计这 4 张
  for (const combo of combos) {
    if (combo.length === 4) {
      if (isRun(combo) && sharedSuit(combo) !== null) return inPlayOrder(cards, combo);
    } else if (combo.length === 5) {
      for (let drop = 0; drop < combo.length; drop++) {
        const rest = combo.filter((_, i) => i !== drop);
        if (isRun(rest) && sharedSuit(rest) !== null) return inPlayOrder(cards, rest);
      }
    }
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

function uids(cards: readonly Card[]): number[] {
  return cards.map((c) => c.uid);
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
  const straightFlushCards = findStraightFlush(cards, opts);

  const flush = flushCards;
  const sameSuitAll = five && flush !== null && flush.cards.length === cards.length;

  if (five && top === 5 && sameSuitAll) {
    return { handType: 'flush-five', scoringCardUids: uids(cards) };
  }
  if (five && top === 3 && second === 2 && sameSuitAll) {
    return { handType: 'flush-house', scoringCardUids: uids(cards) };
  }
  if (top === 5) {
    return { handType: 'five-of-a-kind', scoringCardUids: uids(cards) };
  }
  if (straightFlushCards) {
    return { handType: 'straight-flush', scoringCardUids: uids(straightFlushCards) };
  }
  if (top === 4) {
    return { handType: 'four-of-a-kind', scoringCardUids: uids(cardsOfCount(cards, counts, 4)) };
  }
  if (top === 3 && second >= 2) {
    return { handType: 'full-house', scoringCardUids: uids(cards) };
  }
  if (flush) {
    return { handType: 'flush', scoringCardUids: uids(flush.cards) };
  }
  if (straightCards) {
    return { handType: 'straight', scoringCardUids: uids(straightCards) };
  }
  if (top === 3) {
    return { handType: 'three-of-a-kind', scoringCardUids: uids(cardsOfCount(cards, counts, 3)) };
  }
  if (top === 2 && second === 2) {
    return { handType: 'two-pair', scoringCardUids: uids(cardsOfCount(cards, counts, 2)) };
  }
  if (top === 2) {
    return { handType: 'pair', scoringCardUids: uids(cardsOfCount(cards, counts, 2)) };
  }
  let best = cards[0] as Card;
  for (const c of cards) {
    if (c.rank > best.rank) best = c;
  }
  return { handType: 'high-card', scoringCardUids: [best.uid] };
}
