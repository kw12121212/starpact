// [req:game-rules#endless-mode] [req:game-rules#blind-and-ante-progression]
// 无尽模式规则与状态：第 9 底注起基础目标 min(50000×2^(ante−8), 封顶)；ante≥9 星蚀只从 18 个常规星蚀选；
// leaveShop 无上限推进；continueEndless（victory→第 8 底注后商店→离开→第 9 底注）；胜利仅 ante===8 && blindIndex===2；
// 存档校验接受任意正整数底注；失败路径。
import { describe, expect, it } from 'vitest';
import { newRun, playCards, selectBlind, claimCashout, leaveShop, continueEndless } from '../../src/engine/run';
import { anteBase, targetScore, bossCandidates, pickBoss } from '../../src/engine/bosses';
import { BOSSES } from '../../src/content/bosses';
import { Rng } from '../../src/engine/rng';
import { validateRun, serializeSave, parseSave } from '../../src/engine/save';
import type { RunState } from '../../src/engine/types';
import { MAX_SAFE_ANTE_CAP, FINAL_ANTE } from '../../src/content/antes';

/** 走到指定底注 / 盲注（跳过中间，直接构造合法状态：只改 ante/blindIndex/boss 与 appearances） */
function atAnte(ante: number, blindIndex: 0 | 1 | 2 = 0): RunState {
  const run = newRun('endless-test');
  const rng = new Rng(run.rngState);
  const bossId = pickBoss(ante, {}, rng);
  return { ...run, ante, blindIndex, bossId, bossAppearances: { [bossId]: 1 }, rngState: rng.state };
}

describe('无尽模式：底注 9 起基础目标 [req:game-rules#endless-mode]', () => {
  it('底注 1–8 基础门槛不变', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(anteBase)).toEqual([300, 800, 2000, 5000, 11000, 20000, 35000, 50000]);
  });
  it('底注 9 起 = 50,000 × 2^(底注−8)：9→100000、10→200000、11→400000、12→800000', () => {
    expect(anteBase(9)).toBe(100000);
    expect(anteBase(10)).toBe(200000);
    expect(anteBase(11)).toBe(400000);
    expect(anteBase(12)).toBe(800000);
  });
  it('封顶 floor(MAX_SAFE_INTEGER/6)=1,501,199,875,790,165：底注 43 起不再增长，乘星蚀最大倍率 ×6 仍是安全整数', () => {
    expect(MAX_SAFE_ANTE_CAP).toBe(1501199875790165);
    expect(anteBase(42)).toBe(50000 * 2 ** 34);
    expect(anteBase(43)).toBe(MAX_SAFE_ANTE_CAP);
    expect(anteBase(100)).toBe(MAX_SAFE_ANTE_CAP);
    expect(anteBase(1000)).toBe(MAX_SAFE_ANTE_CAP);
    expect(Number.isSafeInteger(anteBase(1000) * 6)).toBe(true);
    for (const a of [9, 20, 42, 43, 44, 100, 9999]) {
      const v = anteBase(a);
      expect(Number.isFinite(v) && Number.isInteger(v) && v > 0).toBe(true);
      expect(Number.isSafeInteger(v * 6)).toBe(true);
    }
  });
  it('底注 9 小盲 ×1 / 大盲 ×1.5 / 星蚀按各自倍率', () => {
    const s = atAnte(9);
    expect(targetScore({ ...s, blindIndex: 0 })).toBe(100000);
    expect(targetScore({ ...s, blindIndex: 1 })).toBe(150000);
    expect(targetScore({ ...s, blindIndex: 2 })).toBe(100000 * BOSSES.find((b) => b.id === s.bossId)!.reqMult);
  });
});

describe('无尽模式：星蚀候选池 [req:game-rules#endless-mode] [req:game-rules#boss-blind-selection]', () => {
  it('底注 1=10 / 2=18 / 3–7=22 / 8=5 终局 / 9 起只从 22 个常规星蚀选（v0.9 候选池扩充）', () => {
    expect(bossCandidates(1)).toHaveLength(10);
    expect(bossCandidates(2)).toHaveLength(18);
    for (const a of [3, 4, 5, 6, 7]) expect(bossCandidates(a)).toHaveLength(22);
    expect(bossCandidates(8)).toHaveLength(5);
    for (const a of [9, 10, 12, 20]) {
      const c = bossCandidates(a);
      expect(c).toHaveLength(22);
      expect(c.every((id) => !BOSSES.find((b) => b.id === id)!.isFinal)).toBe(true);
    }
    // 底注 1 含红蚀、墨蚀；底注 2 起含叠嶂、重枷、偶蚀
    expect(bossCandidates(1)).toContain('red-eclipse');
    expect(bossCandidates(1)).toContain('ink-eclipse');
    expect(bossCandidates(2)).toEqual(expect.arrayContaining(['stacked-ridges', 'heavy-shackle', 'even-eclipse']));
  });
  it('底注 9 起 pickBoss 不出现终局星蚀，且按最少出场优先', () => {
    const rng = new Rng(42);
    for (let i = 0; i < 50; i++) {
      const id = pickBoss(9 + (i % 5), {}, rng);
      expect(BOSSES.find((b) => b.id === id)!.isFinal).toBe(false);
    }
    // 18 个常规都已出场 1 次后，某 3 个出场 2 次 → 只从剩下 15 个里选
    const appearances: Partial<Record<string, number>> = {};
    for (const id of bossCandidates(9)) appearances[id] = 1;
    appearances['grapple'] = 2;
    appearances['rampart'] = 2;
    appearances['crystal-etch'] = 2;
    const picked = new Set<string>();
    for (let i = 0; i < 100; i++) picked.add(pickBoss(9, appearances as never, rng));
    expect(picked.has('grapple')).toBe(false);
    expect(picked.has('rampart')).toBe(false);
    expect(picked.has('crystal-etch')).toBe(false);
  });
});

describe('无尽模式：胜利与继续 [req:game-rules#endless-mode] [req:game-rules#blind-and-ante-progression]', () => {
  it('FINAL_ANTE = 8：胜利仅在第 8 底注 Boss 结算后进入', () => {
    expect(FINAL_ANTE).toBe(8);
    const victoryCashout: RunState = { ...atAnte(8, 2), phase: 'cashout', handsLeft: 2, jokers: [] };
    const r = claimCashout(victoryCashout);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.phase).toBe('victory');
  });
  it('底注 ≥9 的 Boss 结算不进入胜利，而是进商店', () => {
    for (const ante of [9, 10, 15]) {
      const cashout: RunState = { ...atAnte(ante, 2), phase: 'cashout', handsLeft: 1 };
      const r = claimCashout(cashout);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.state.phase).toBe('shop');
        expect(r.state.ante).toBe(ante);
      }
    }
  });
  it('continueEndless：victory → 第 8 底注后商店（ante 8 / blindIndex 2 / phase shop、shopCount+1、钱不变）；离开商店 → 第 9 底注选盲', () => {
    const victory: RunState = { ...atAnte(8, 2), phase: 'victory', money: 42, shopCount: 7, stats: { ...atAnte(8, 2).stats, blindsBeaten: 24 } };
    const r = continueEndless(victory);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.state;
    expect(s.phase).toBe('shop');
    expect(s.ante).toBe(8);
    expect(s.blindIndex).toBe(2);
    expect(s.shopCount).toBe(8);
    expect(s.money).toBe(42); // 不重复结算、不加钱
    expect(s.shop).not.toBeNull();
    expect(s.stats.blindsBeaten).toBe(24); // 不重算
    // 离开商店 → 第 9 底注小盲选盲，Boss 从 18 个常规里选
    const left = leaveShop(s);
    expect(left.ok).toBe(true);
    if (left.ok) {
      expect(left.state.phase).toBe('blind-select');
      expect(left.state.ante).toBe(9);
      expect(left.state.blindIndex).toBe(0);
      expect(BOSSES.find((b) => b.id === left.state.bossId)!.isFinal).toBe(false);
      expect(targetScore(left.state)).toBe(100000);
      // 继续推进：第 9 底注 Boss 结算不再胜利
      const b9: RunState = { ...left.state, blindIndex: 2, phase: 'cashout', handsLeft: 0 };
      const c = claimCashout(b9);
      expect(c.ok && c.state.phase === 'shop').toBe(true);
      const l9 = leaveShop((c as { ok: true; state: RunState }).state);
      expect(l9.ok && l9.state.ante === 10).toBe(true);
    }
  });
  it('continueEndless 只在 victory 阶段允许（其它阶段拒绝且不改状态）', () => {
    for (const phase of ['blind-select', 'round', 'cashout', 'shop', 'defeat'] as const) {
      const s: RunState = { ...atAnte(8, 2), phase };
      const r = continueEndless(s);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.state).toBe(s);
    }
  });
  it('leaveShop 在任意底注都能推进到下一底注（无上限）', () => {
    for (const ante of [8, 9, 30, 100]) {
      const s: RunState = { ...atAnte(ante, 2), phase: 'shop', shop: { items: [], caskets: [], paidRerolls: 0, freeRerollUsed: false, pack: null } };
      const r = leaveShop(s);
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.state.ante).toBe(ante + 1);
    }
  });
});

describe('无尽模式：存档与失败 [req:game-rules#endless-mode]', () => {
  it('存档接受任意正整数底注（含 9+），round-trip 保留底注与阶段', () => {
    for (const ante of [9, 12, 43, 120]) {
      const s = atAnte(ante, 1);
      expect(validateRun(JSON.parse(serializeSave(s)).run).ok).toBe(true);
      const back = parseSave(serializeSave(s));
      expect(back.ok).toBe(true);
      if (back.ok) {
        expect(back.value.run.ante).toBe(ante);
        expect(back.value.run.blindIndex).toBe(1);
      }
    }
  });
  it('存档仍拒绝 0 / 负 / 非整数底注', () => {
    for (const bad of [0, -1, 1.5, NaN]) {
      const s = { ...atAnte(9), ante: bad };
      expect(validateRun(s).ok).toBe(false);
    }
  });
  it('底注 ≥9 出牌用尽且未达标 → 失败界面（不进入胜利）', () => {
    const s = atAnte(10, 0);
    const sel = selectBlind(s);
    expect(sel.ok).toBe(true);
    if (!sel.ok) return;
    const oneHand = { ...sel.state, handsLeft: 1 };
    const uid = oneHand.hand[0]!.uid;
    const r = playCards(oneHand, [uid]);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.phase).toBe('defeat');
      expect(r.state.roundScore).toBeLessThan(targetScore(sel.state));
    }
  });
});
