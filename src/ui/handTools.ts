// 手牌排序与牌组查看的纯派生：只读 run，不改 run.hand / 计分顺序 / RNG / 存档。
import type { Card, RunState, Suit } from '../engine/types';
import type { HandSortMode } from '../platform/settings';

const SUIT_ORDER: Record<Suit, number> = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 };

/** 手牌的显示顺序（稳定排序：同键保持原有相对顺序）；返回新数组，不动入参 */
export function sortHandForDisplay<T extends Pick<Card, 'rank' | 'suit'>>(cards: readonly T[], mode: HandSortMode): T[] {
  const copy = cards.map((c, i) => ({ c, i }));
  copy.sort((a, b) => {
    if (mode === 'suit') return SUIT_ORDER[a.c.suit] - SUIT_ORDER[b.c.suit] || b.c.rank - a.c.rank || a.i - b.i;
    return b.c.rank - a.c.rank || SUIT_ORDER[a.c.suit] - SUIT_ORDER[b.c.suit] || a.i - b.i;
  });
  return copy.map((x) => x.c);
}

/**
 * 一张牌当前所在的位置（只给类别，不暴露牌堆内顺序）。物理位置优先：在手 → 在抽牌堆 → 弃牌堆；
 * 弃牌堆里本底注打出过的牌按更有信息量的「本底注已出」归类。
 * 同一底注进入下一道盲注时，上一道打出的牌会洗回抽牌堆或重新发到手里：它们按物理位置归类，
 * 「本底注出过」另由 playedThisAnte 标记给出（旧伤等星蚀按它禁牌），这样 summary.draw 恒等于 drawPile.length。
 */
export type CardZone = 'hand' | 'draw' | 'discard' | 'played';

export function zoneOfCard(run: Pick<RunState, 'hand' | 'drawPile' | 'discardPile' | 'playedThisAnte'>, uid: number): CardZone | null {
  if (run.hand.some((c) => c.uid === uid)) return 'hand';
  if (run.drawPile.some((c) => c.uid === uid)) return 'draw';
  if (run.discardPile.some((c) => c.uid === uid)) return run.playedThisAnte.includes(uid) ? 'played' : 'discard';
  return null;
}

/** 本底注是否打出过这张牌（与所在位置正交：洗回牌堆或重新发到手里后仍为 true；跨底注才清零） */
export function wasPlayedThisAnte(run: Pick<RunState, 'playedThisAnte'>, uid: number): boolean {
  return run.playedThisAnte.includes(uid);
}

export interface DeckSummary {
  total: number;
  hand: number;
  draw: number;
  discard: number;
  played: number;
}

/** 牌组各位置的数量（按当前牌组逐张归类，与 zoneOfCard 同一口径） */
export function summarizeDeck(run: Pick<RunState, 'deck' | 'hand' | 'drawPile' | 'discardPile' | 'playedThisAnte'>): DeckSummary {
  const summary: DeckSummary = { total: run.deck.length, hand: 0, draw: 0, discard: 0, played: 0 };
  for (const c of run.deck) {
    const zone = zoneOfCard(run, c.uid);
    if (zone) summary[zone] += 1;
  }
  return summary;
}

/** 牌组查看的条目：按花色（黑桃→红桃→梅花→方片）× 点数（A 高到 2）排列，带位置类别 */
export interface DeckEntry {
  card: Card;
  zone: CardZone;
  /** 本底注打出过（位置之外的正交标记，见 wasPlayedThisAnte） */
  playedThisAnte: boolean;
}

export function deckEntries(run: Pick<RunState, 'deck' | 'hand' | 'drawPile' | 'discardPile' | 'playedThisAnte'>): DeckEntry[] {
  return run.deck
    .map((card) => ({ card, zone: zoneOfCard(run, card.uid), playedThisAnte: wasPlayedThisAnte(run, card.uid) }))
    .filter((e): e is DeckEntry => e.zone !== null)
    .sort((a, b) => SUIT_ORDER[a.card.suit] - SUIT_ORDER[b.card.suit] || b.card.rank - a.card.rank);
}
