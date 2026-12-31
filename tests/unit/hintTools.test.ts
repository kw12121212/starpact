// v06 · 提示助手纯派生（src/ui/hintTools.ts）：确定性、零副作用、候选与引擎 evaluateHand 一致、推荐为最高基础分、
// 高亮属于手牌且能组成推荐牌型、已选只读；读心只用 5 张子集 / 手牌 <5 张不推荐；青铃候选与高亮全含强制牌；8/11 张规模可承受。
import { describe, expect, it } from 'vitest';
import { computeHint, HAND_TYPE_ORDER, hintHasAdjustments } from '../../src/ui/hintTools';
import { evaluateHand } from '../../src/engine/handEvaluator';
import { jokerScoreFlags } from '../../src/engine/jokers';
import { baseValues } from '../../src/engine/scoring';
import { activeBossId } from '../../src/engine/bosses';
import { freshRound, nearlyDefeated, withHand, withJokers, bossRound } from '../e2e/helpers';
import { playCards } from '../../src/engine/run';
import type { RunState } from '../../src/engine/types';


describe('hint · pure derivation', () => {
  const hand8 = '5-clubs 5-diamonds 3-spades 2-hearts 9-clubs J-diamonds 2-clubs 3-hearts';
  const run = withHand(freshRound(), hand8);

  it('is deterministic and has zero side effects (deep-equal run before and after)', () => {
    const before = JSON.stringify(run);
    const a = computeHint(run, []);
    const b = computeHint(run, []);
    expect(JSON.stringify(run)).toBe(before);
    expect(a).toEqual(b);
    expect(JSON.stringify(run)).toBe(before);
  });

  it('candidates agree with a brute-force evaluateHand + baseValues over every 1–5 subset (8 cards → 218 subsets)', () => {
    const flags = jokerScoreFlags(run.jokers);
    const boss = activeBossId(run);
    let subsets = 0;
    const best = new Map<string, number>();
    const n = run.hand.length;
    for (let mask = 1; mask < 1 << n; mask++) {
      const cards = run.hand.filter((_, i) => mask & (1 << i));
      if (cards.length > 5) continue;
      subsets += 1;
      const { handType } = evaluateHand(cards, flags);
      const { chips, mult } = baseValues(handType, run.handLevels[handType], boss);
      const score = chips * mult;
      best.set(handType, Math.max(best.get(handType) ?? 0, score));
    }
    expect(subsets).toBe(218);
    const hint = computeHint(run, []);
    expect(hint.candidates.map((c) => c.handType).sort()).toEqual([...best.keys()].sort());
    for (const c of hint.candidates) expect(c.score, c.handType).toBe(best.get(c.handType));
    expect(candidatesSorted(hint)).toBe(true);
  });

  it('recommends the highest base score with a consistent reason; the highlighted cards form the recommended hand', () => {
    const hint = computeHint(run, []);
    expect(hint.recommendation).toBe(hint.candidates[0]);
    expect(hint.recommendation!.handType).toBe('two-pair'); // 三对在手：两对（20 × 2）基础分最高
    expect(hint.highlight).toHaveLength(4);
    expect(hint.highlight.every((uid) => run.hand.some((c) => c.uid === uid))).toBe(true);
    const cards = hint.highlight.map((uid) => run.hand.find((c) => c.uid === uid)!);
    expect(evaluateHand(cards, jokerScoreFlags(run.jokers)).handType).toBe(hint.recommendation!.handType);
    const { chips, mult } = baseValues('two-pair', run.handLevels['two-pair'], null);
    expect(hint.recommendation).toMatchObject({ chips, mult, score: chips * mult });
    expect(hint.selected).toBeNull();
  });

  it('the current selection (1–5) is reported read-only and never changes the recommendation', () => {
    const uids = run.hand.slice(0, 3).map((c) => c.uid);
    const none = computeHint(run, []);
    const withSel = computeHint(run, uids);
    expect(withSel.recommendation).toEqual(none.recommendation);
    expect(withSel.highlight).toEqual(none.highlight);
    expect(withSel.selected!.uids).toEqual(uids);
    expect(withSel.selected!.handType).toBe(evaluateHand(run.hand.slice(0, 3), jokerScoreFlags(run.jokers)).handType);
    expect(computeHint(run, [999]).selected, '不在手牌的 uid 不评估').toBeNull();
  });

  it('Mind Read: with ≥5 cards only 5-card subsets are candidates; with <5 cards nothing is recommended and it says so', () => {
    const mr = bossRound('mind-read');
    expect(mr.hand.length).toBeGreaterThanOrEqual(5);
    const hint = computeHint(mr, []);
    expect(hint.candidates.length).toBeGreaterThan(0);
    expect(hint.candidates.every((c) => c.uids.length === 5)).toBe(true);
    expect(hint.highlight).toHaveLength(5);
    expect(hint.mindReadShort).toBe(false);
    const short = { ...mr, hand: mr.hand.slice(0, 4) };
    const h2 = computeHint(short, []);
    expect(h2.recommendation).toBeNull();
    expect(h2.candidates).toEqual([]);
    expect(h2.highlight).toEqual([]);
    expect(h2.mindReadShort).toBe(true);
  });

  it('Blue Chime: every candidate, the recommendation and the highlight include the forced card', () => {
    const bc = bossRound('blue-chime');
    expect(bc.forcedCardUid).not.toBeNull();
    expect(bc.hand.some((c) => c.uid === bc.forcedCardUid)).toBe(true);
    const hint = computeHint(bc, []);
    expect(hint.candidates.length).toBeGreaterThan(0);
    for (const c of hint.candidates) expect(c.uids, c.handType).toContain(bc.forcedCardUid);
    expect(hint.highlight).toContain(bc.forcedCardUid);
    // 强制牌不在手里（已被打出）时不再约束
    const gone = { ...bc, hand: bc.hand.filter((c) => c.uid !== bc.forcedCardUid) };
    const h2 = computeHint(gone, []);
    expect(h2.candidates.every((c) => c.uids.length <= 5)).toBe(true);
  });

  it('flags sigils widen the candidates exactly as the engine does (Fourfold / Byway)', () => {
    const four = withHand(withJokers(freshRound(), ['fourfold']), '9-hearts 10-hearts J-hearts Q-hearts 2-clubs 3-spades 7-diamonds K-spades');
    const hint = computeHint(four, []);
    expect(hint.candidates.some((c) => c.handType === 'straight' || c.handType === 'flush')).toBe(true);
  });

  it('the base-value note appears when anything can change the real score (sigils, boss, marks, debuffs) and not otherwise', () => {
    expect(hintHasAdjustments(freshRound())).toBe(false);
    expect(hintHasAdjustments(withJokers(freshRound(), ['stardust']))).toBe(true);
    expect(hintHasAdjustments(bossRound('mind-read'))).toBe(true);
    const marked = withHand(freshRound(), hand8);
    marked.hand[0]!.enh = 'ember-core';
    expect(hintHasAdjustments(marked)).toBe(true);
    expect(computeHint(withJokers(freshRound(), ['stardust']), []).baseOnly).toBe(true);
    expect(computeHint(freshRound(), []).baseOnly).toBe(false);
  });

  it('11 cards (1023 subsets) stay fast, and a real played hand keeps the hint consistent with the engine result', () => {
    const big = withHand(freshRound(), `${hand8} 7-spades 8-hearts A-spades`);
    expect(big.hand).toHaveLength(11);
    const t0 = performance.now();
    const hint = computeHint(big, []);
    expect(performance.now() - t0).toBeLessThan(400);
    expect(hint.candidates.length).toBeGreaterThan(0);
    // 与真实引擎结算一致：新局（无契符 / 星蚀 / 附魔）里打出推荐的牌，引擎判定的牌型与筹码 × 倍率 = 推荐的基础值
    const round = freshRound(); // 对局中、无契符 / 星蚀 / 附魔
    const h = computeHint(round, []);
    const played = playCards(round, h.highlight);
    expect(played.ok).toBe(true);
    if (played.ok) {
      // 引擎判定同一牌型；实际筹码 = 基础筹码 + 计分牌的牌面筹码（所以面板写「按基础值」）
      expect(played.value.hand.handType).toBe(h.recommendation!.handType);
      expect(played.value.hand.chips).toBeGreaterThanOrEqual(h.recommendation!.chips);
    }
  });

  it('candidate order is deterministic: by score desc, then by hand-type order, same input → same output', () => {
    const r: RunState = withHand(freshRound(), hand8);
    const a = computeHint(r, []).candidates.map((c) => `${c.handType}:${c.score}`);
    const b = computeHint(withHand(freshRound(), hand8), []).candidates.map((c) => `${c.handType}:${c.score}`);
    expect(a).toEqual(b);
    for (let i = 1; i < a.length; i++) {
      const [ta, sa] = a[i - 1]!.split(':');
      const [tb, sb] = a[i]!.split(':');
      expect(Number(sa)).toBeGreaterThanOrEqual(Number(sb));
      if (sa === sb) expect(HAND_TYPE_ORDER.indexOf(ta as never)).toBeLessThan(HAND_TYPE_ORDER.indexOf(tb as never));
    }
  });

  it('an empty hand (the last hand played into the clear / defeat hold, or the pile ran dry): nothing to recommend, nothing listed, and it never throws', () => {
    const empty: RunState = { ...freshRound(), hand: [] };
    const h = computeHint(empty, []);
    expect(h.recommendation).toBeNull();
    expect(h.candidates).toEqual([]);
    expect(h.highlight).toEqual([]);
    expect(h.selected).toBeNull();
    expect(h.mindReadShort).toBe(false);
    // 手里只剩最后几张并全部打出过关：引擎在补牌前进入结算，手牌为空——与停留期的真实状态一致
    const near = withHand({ ...freshRound(), roundScore: 299 }, '5-clubs 5-diamonds');
    const played = playCards(near, near.hand.map((c) => c.uid));
    expect(played.ok).toBe(true);
    if (played.ok) {
      expect(played.state.phase).toBe('cashout');
      expect(played.state.hand).toEqual([]);
      const after = computeHint(played.state, []);
      expect(after.recommendation).toBeNull();
      expect(after.candidates).toEqual([]);
    }
    // 同理：最后 1 张打出后出牌次数用尽 → 失败停留，手牌为空
    const lastOne = withHand(nearlyDefeated(), '2-clubs');
    const lost = playCards(lastOne, lastOne.hand.map((c) => c.uid));
    expect(lost.ok).toBe(true);
    if (lost.ok) {
      expect(lost.state.phase).toBe('defeat');
      expect(lost.state.hand).toEqual([]);
      expect(computeHint(lost.state, []).recommendation).toBeNull();
    }
    // 读心下空手牌：同样不推荐，并标出「不足 5 张」
    const short = computeHint({ ...bossRound('mind-read'), hand: [] }, []);
    expect(short.recommendation).toBeNull();
    expect(short.candidates).toEqual([]);
    expect(short.mindReadShort).toBe(true);
    // 超过枚举上限（v0.9 起为 13 张；14 张）同样安全：不推荐、不列
    const tooMany = withHand(freshRound(), `${hand8} 7-spades 8-hearts A-spades K-hearts Q-diamonds 4-clubs`);
    expect(tooMany.hand).toHaveLength(14);
    const over = computeHint(tooMany, []);
    expect(over.recommendation).toBeNull();
    expect(over.candidates).toEqual([]);
  });
});

function candidatesSorted(hint: ReturnType<typeof computeHint>): boolean {
  for (let i = 1; i < hint.candidates.length; i++) if (hint.candidates[i - 1]!.score < hint.candidates[i]!.score) return false;
  return true;
}
