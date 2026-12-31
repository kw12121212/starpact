// 随机星印星变（万象 / 星衣 / 流衣 / 铁衣）的一致性守卫（Gate 2 M-1 修复）：
// modCards 会对同一 uid 在牌组 / 手牌 / 抽牌堆 / 弃牌堆的每份副本各调一次回调，随机不能写在回调里。
// 这里要求：每个目标只消耗 1 个随机数；结果写入该牌的全部副本；按点选顺序消耗；洗牌后保持。
import { describe, expect, it } from 'vitest';
import type { Card, ConsumableId, Edition, RunState } from '../../src/engine/types';
import { consumableDef } from '../../src/content/consumables';
import { EDITIONS } from '../../src/engine/cardMods';
import { gainConsumable, useConsumable } from '../../src/engine/consumables';
import { Rng } from '../../src/engine/rng';
import { newRun, selectBlind } from '../../src/engine/run';
import { parseSave, serializeSave } from '../../src/engine/save';
import { must, withHand } from './runHelpers';
import { text } from './messageText';

const card = (rank: number, suit: Card['suit'], uid: number, extra: Partial<Card> = {}): Card => ({ uid, rank, suit, ...extra });

/** 随机星印的 4 张星变：附魔（null = 不改附魔）与可选目标数上限 */
const RANDOM_EDITION_CARDS = [
  { id: 'myriad-form', enh: 'myriad' },
  { id: 'star-mantle', enh: null },
  { id: 'flow-weave', enh: 'flow-tint' },
  { id: 'iron-weave', enh: 'iron-star' },
] as const satisfies readonly { id: ConsumableId; enh: RunState['hand'][number]['enh'] | null }[];

/**
 * 对局中的一手牌：手牌 5 张（uid 1–5），其中 uid 1 同时躺在抽牌堆、uid 2 同时躺在弃牌堆，
 * 牌组保留标准 52 张（含这 5 个 uid 的副本）。这样同一张牌在 2–4 处各有一份副本。
 */
function roundWithCopies(seed: string, discardsLeft = 3): RunState {
  const base = newRun(seed);
  const hand = [card(5, 'clubs', 1), card(9, 'spades', 2), card(3, 'hearts', 3), card(7, 'diamonds', 4), card(2, 'clubs', 5)];
  return {
    ...base,
    blindIndex: 2,
    bossId: 'grapple',
    phase: 'round',
    hand,
    handSize: 8,
    handsLeft: 4,
    discardsLeft,
    // uid 1 的副本在抽牌堆（带一个不同的旧星印，证明被覆盖），uid 2 的副本在弃牌堆
    drawPile: base.drawPile.map((c) => (c.uid === 1 ? { ...c, ed: 'frost-mark' as Edition } : c)),
    discardPile: [card(9, 'spades', 2, { ed: 'flame-mark' })],
  };
}

function withCard(run: RunState, id: ConsumableId): RunState {
  const g = gainConsumable(run, id);
  if (!g.ok) throw new Error(`获得 ${id} 失败：${g.reason}`);
  return g.state;
}

/** 合法的对局状态：固定手牌走标准实例（牌组里仍保有同 uid 的副本），手牌已从抽牌堆 / 弃牌堆移走，可过存档校验 */
function legalRound(seed: string): RunState {
  return withHand({ ...must(selectBlind(newRun(seed))), discardsLeft: 0 }, '5c 9s 3h 7d 2c');
}

/** 某个 uid 在四处全部副本的星印 */
function edsEverywhere(s: RunState, uid: number): (Edition | null | undefined)[] {
  return [...s.deck, ...s.hand, ...s.drawPile, ...s.discardPile].filter((c) => c.uid === uid).map((c) => c.ed);
}

function copiesEverywhere(s: RunState, uid: number): Card[] {
  return [...s.deck, ...s.hand, ...s.drawPile, ...s.discardPile].filter((c) => c.uid === uid);
}

/** 用同一 rngState 新建 Rng，依次取 n 次星印随机，返回期望与取完后的状态 */
function expectedRolls(rngState: number, n: number): { eds: Edition[]; state: number } {
  const rng = new Rng(rngState);
  const eds = Array.from({ length: n }, () => rng.pick(EDITIONS));
  return { eds, state: rng.state };
}

describe('随机星印星变 [req:game-rules#star-mutation-cards] [req:game-rules#star-instrument-slots-and-actions]', () => {
  for (const { id, enh } of RANDOM_EDITION_CARDS) {
    describe(id, () => {
      it(`${id}：同一张牌在牌组 / 手牌 / 抽牌堆 / 弃牌堆的全部副本星印一致，附魔${enh ? `覆盖为 ${enh}` : '不变'}`, () => {
        for (const seed of ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7']) {
          const run = withCard(roundWithCopies(seed), id);
          const r = useConsumable(run, run.instruments[0]!.uid, [1, 2]);
          if (!r.ok) throw new Error(text(r.reason));
          for (const uid of [1, 2]) {
            const copies = copiesEverywhere(r.state, uid);
            expect(copies.length, `uid ${uid} 的副本数`).toBeGreaterThanOrEqual(2);
            const eds = copies.map((c) => c.ed);
            expect(EDITIONS).toContain(eds[0]);
            expect(new Set(eds).size, `uid ${uid} 各处星印 ${eds.join(',')}`).toBe(1);
            expect(eds[0]).not.toBeUndefined();
            for (const c of copies) expect(c.enh).toBe(enh ?? copiesEverywhere(run, uid)[0]!.enh);
          }
          // 未选中的牌不动
          for (const uid of [3, 4, 5]) expect(edsEverywhere(r.state, uid)).toEqual(edsEverywhere(run, uid));
          // 星仪已消耗
          expect(r.state.instruments).toHaveLength(0);
        }
      });

      it(`${id}：每个目标恰好消耗 1 个随机数——赋值与最终 rngState 都等于用同一种子新建 Rng 依次取数`, () => {
        for (const seed of ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9']) {
          const run = withCard(roundWithCopies(seed), id);
          for (const targets of [[1], [2], [1, 2], [2, 1]] as const) {
            const want = expectedRolls(run.rngState, targets.length);
            const r = useConsumable(run, run.instruments[0]!.uid, [...targets]);
            if (!r.ok) throw new Error(text(r.reason));
            expect(targets.map((uid) => r.state.hand.find((c) => c.uid === uid)!.ed)).toEqual(want.eds);
            expect(r.state.rngState).toBe(want.state);
          }
        }
      });

      it(`${id}：改变点选顺序按新顺序消耗随机数（先点 2 再点 1 ≠ 先点 1 再点 2）`, () => {
        const seen = new Set<string>();
        let differ = 0;
        for (let k = 0; k < 30; k++) {
          const run = withCard(roundWithCopies(`order-${k}`), id);
          const forward = useConsumable(run, run.instruments[0]!.uid, [1, 2]);
          const backward = useConsumable(run, run.instruments[0]!.uid, [2, 1]);
          if (!forward.ok) throw new Error(text(forward.reason));
          if (!backward.ok) throw new Error(text(backward.reason));
          const rng = new Rng(run.rngState);
          const first = rng.pick(EDITIONS);
          const second = rng.pick(EDITIONS);
          // 正序：uid 1 拿第 1 个随机，uid 2 拿第 2 个
          expect([1, 2].map((uid) => forward.state.hand.find((c) => c.uid === uid)!.ed)).toEqual([first, second]);
          // 反序：uid 2 拿第 1 个随机，uid 1 拿第 2 个
          expect([1, 2].map((uid) => backward.state.hand.find((c) => c.uid === uid)!.ed)).toEqual([second, first]);
          expect(backward.state.rngState).toBe(forward.state.rngState);
          seen.add(first);
          seen.add(second);
          if (first !== second) differ++;
        }
        expect(seen.size).toBe(3);
        expect(differ).toBeGreaterThan(0);
      });

      it(`${id}：多种子下三种星印都出现`, () => {
        const seen = new Set<Edition | null | undefined>();
        for (let k = 0; k < 60; k++) {
          const run = withCard(roundWithCopies(`cover-${k}`), id);
          const r = useConsumable(run, run.instruments[0]!.uid, [1]);
          if (!r.ok) throw new Error(text(r.reason));
          seen.add(r.state.hand[0]!.ed);
        }
        expect([...seen].sort()).toEqual([...EDITIONS].sort());
      });

      it(`${id}：存档往返不丢星印；下一轮洗牌 / 抽牌后星印保持`, () => {
        let mismatched = 0;
        for (let k = 0; k < 12; k++) {
          const round = legalRound(`next-${k}`);
          const target = round.hand[0]!.uid;
          const second = round.hand[1]!.uid;
          expect(round.deck.some((c) => c.uid === target)).toBe(true);
          const run = withCard(round, id);
          const r = useConsumable(run, run.instruments[0]!.uid, [target, second]);
          if (!r.ok) throw new Error(text(r.reason));
          const parsed = parseSave(serializeSave(r.state));
          if (!parsed.ok) throw new Error(text(parsed.reason));
          const saved = parsed.value.run;
          const after = copiesEverywhere(saved, target).map((c) => c.ed);
          expect(new Set(after).size).toBe(1);
          const seenByPlayer = r.state.hand.find((c) => c.uid === target)!.ed;
          const nr = selectBlind({ ...saved, phase: 'blind-select', blindIndex: 1, roundScore: 0, hand: [], drawPile: saved.deck, discardPile: [] });
          if (!nr.ok) throw new Error(JSON.stringify(nr.reason));
          const inNext = [...nr.state.hand, ...nr.state.drawPile].filter((c) => c.uid === target);
          expect(inNext).toHaveLength(1);
          expect(new Set(inNext.map((c) => c.ed)).size).toBe(1);
          expect(inNext[0]!.ed).toBe(seenByPlayer);
          if (seenByPlayer !== inNext[0]!.ed) mismatched++;
        }
        expect(mismatched).toBe(0);
      });

      it(`${id}：目标数仍按内容表校验`, () => {
        const def = consumableDef(id);
        const run = withCard(roundWithCopies('limits'), id);
        const tooMany = useConsumable(run, run.instruments[0]!.uid, [1, 2, 3, 4]);
        expect(tooMany.ok).toBe(false);
        if (!tooMany.ok) {
          expect(tooMany.state).toBe(run);
          expect(tooMany.state.rngState).toBe(run.rngState);
        }
        expect(def.targets?.max).toBe(id === 'star-mantle' ? 3 : 2);
      });
    });
  }

  it('非随机的星变（如焰彩）不消耗随机数', () => {
    const run = withCard(roundWithCopies('fixed'), 'flamehue');
    const r = useConsumable(run, run.instruments[0]!.uid, [1]);
    if (!r.ok) throw new Error(text(r.reason));
    expect(r.state.rngState).toBe(run.rngState);
    expect(r.state.hand[0]).toMatchObject({ enh: 'flow-tint', ed: 'flame-mark' });
  });
});
