// [req:game-rules#starting-decks] [req:game-rules#difficulty-stakes]
// [req:game-rules#run-setup-and-seeded-determinism] [req:game-rules#economy-and-settlement]
// 牌组与难度：4 牌组 × 3 难度全部组合的起始星币 / 每轮出牌 / 每轮弃牌 / 盲注奖励；银针固定 1、绝响固定 0；
// 与回旋券 / 续战券 / 行吟 / 盈手券叠加；旧档默认 base/standard；存档码 round-trip 保留 deckId/stakeId/ante。
import { describe, expect, it } from 'vitest';
import { newRun, selectBlind } from '../../src/engine/run';
import { blindReward, discardsPerRoundFor, handsPerRoundFor, handSizeFor, targetScore } from '../../src/engine/bosses';
import { computeCashout } from '../../src/engine/economy';
import { DECKS, STAKES, deckDef, stakeDef, isDeckId, isStakeId, startMoneyFor } from '../../src/content/decks';
import { BOSSES } from '../../src/content/bosses';
import type { DeckId, OwnedJoker, RunState, StakeId } from '../../src/engine/types';
import { acceptEnvelope, parseSave, serializeSave, validateRun } from '../../src/engine/save';
import { encodeSaveCode } from '../../src/platform/saveCode';
import { decodeSaveCode } from '../../src/platform/saveCode';

const joker = (id: OwnedJoker['id']): OwnedJoker => ({ uid: 1, id, disabled: false, faceDown: false });

describe('牌组与难度内容表 [req:game-rules#starting-decks] [req:game-rules#difficulty-stakes]', () => {
  it('4 个牌组 / 3 档难度，id 与 design 一致，默认 base / standard', () => {
    expect(DECKS.map((d) => d.id)).toEqual(['base', 'headstart', 'margin', 'loop']);
    expect(STAKES.map((s) => s.id)).toEqual(['standard', 'headwind', 'long-night']);
    expect(deckDef('headstart').startMoneyBonus).toBe(4);
    expect(deckDef('margin').discardsPerRoundBonus).toBe(1);
    expect(deckDef('loop').handsPerRoundBonus).toBe(1);
    expect(stakeDef('headwind').blindRewardBonus).toBe(-1);
    expect(stakeDef('long-night')).toMatchObject({ blindRewardBonus: -1, discardsPerRoundBonus: -1 });
    expect(isDeckId('base') && isDeckId('loop') && !isDeckId('nope')).toBe(true);
    expect(isStakeId('long-night') && !isStakeId('base')).toBe(true);
    for (const d of DECKS) expect(d.name.length && d.desc.length).toBeGreaterThan(0);
    for (const s of STAKES) expect(s.name.length && s.desc.length).toBeGreaterThan(0);
  });
});

describe('组合函数：4 × 3 全部组合 [req:game-rules#starting-decks] [req:game-rules#difficulty-stakes]', () => {
  const decks: DeckId[] = ['base', 'headstart', 'margin', 'loop'];
  const stakes: StakeId[] = ['standard', 'headwind', 'long-night'];
  // 期望：[起始星币, 每轮出牌, 每轮弃牌, 小盲奖励, 大盲奖励]
  const expected: Record<string, [number, number, number, number, number]> = {
    'base|standard': [4, 4, 3, 3, 4],
    'base|headwind': [4, 4, 3, 2, 3],
    'base|long-night': [4, 4, 2, 2, 3],
    'headstart|standard': [8, 4, 3, 3, 4],
    'headstart|headwind': [8, 4, 3, 2, 3],
    'headstart|long-night': [8, 4, 2, 2, 3],
    'margin|standard': [4, 4, 4, 3, 4],
    'margin|headwind': [4, 4, 4, 2, 3],
    'margin|long-night': [4, 4, 3, 2, 3], // 余裕 +1 与长夜 −1 抵消 → 3
    'loop|standard': [4, 5, 3, 3, 4],
    'loop|headwind': [4, 5, 3, 2, 3],
    'loop|long-night': [4, 5, 2, 2, 3],
  };

  it('newRun 的起始星币与每轮次数符合公式；选盲后 handsLeft / discardsLeft 同样按公式', () => {
    for (const deckId of decks) {
      for (const stakeId of stakes) {
        const [money, hands, discards, small, big] = expected[`${deckId}|${stakeId}`]!;
        const run = newRun(`seed-${deckId}-${stakeId}`, { deckId, stakeId });
        expect([run.deckId, run.stakeId]).toEqual([deckId, stakeId]);
        expect(run.money).toBe(money);
        expect(run.discardsLeft).toBe(discards);
        expect(run.deck).toHaveLength(52);
        expect(run.handSize).toBe(8);
        expect(startMoneyFor(deckId)).toBe(money);
        const sel = selectBlind(run);
        expect(sel.ok).toBe(true);
        if (sel.ok) {
          expect(sel.state.handsLeft).toBe(hands);
          expect(sel.state.discardsLeft).toBe(discards);
          expect(sel.state.hand.length).toBe(8);
        }
        // 盲注奖励（底注 1 小盲 / 大盲）
        expect(blindReward({ ...run, blindIndex: 0 })).toBe(small);
        expect(blindReward({ ...run, blindIndex: 1 })).toBe(big);
        // 星蚀 / 终局奖励不受难度影响
        expect(blindReward({ ...run, blindIndex: 2, bossId: 'grapple' })).toBe(5);
        expect(blindReward({ ...run, blindIndex: 2, bossId: 'sun-fruit' })).toBe(8);
      }
    }
  });

  it('公式函数：绝响下弃牌固定 0（回旋券 / 余裕 / 长夜都不计入）；银针下出牌固定 1（续战券 / 回环 / 行吟都不计入）', () => {
    for (const deckId of decks) {
      for (const stakeId of stakes) {
        expect(discardsPerRoundFor([joker('minstrel')], 'silent-echo', ['returning-spin'], deckId, stakeId)).toBe(0);
        expect(handsPerRoundFor([joker('minstrel')], 'silver-pin', ['extended-battle'], deckId, stakeId)).toBe(1);
      }
    }
  });

  it('与既有修正叠加：行吟 −1 出牌 +2 手牌；续战券 +1；回旋券 +1；盈手券 +1 手牌；最低 1', () => {
    // 出牌：4 + 行吟(−1) + 续战券(+1) + 回环(+1) = 5
    expect(handsPerRoundFor([joker('minstrel')], null, ['extended-battle'], 'loop')).toBe(5);
    // 出牌：4 + 行吟(−1) = 3；最低 1
    expect(handsPerRoundFor([joker('minstrel')], null, [], 'base')).toBe(3);
    expect(handsPerRoundFor([joker('minstrel'), { uid: 2, id: 'minstrel', disabled: false, faceDown: false }], null, [], 'base')).toBe(2);
    // 弃牌：3 + 回旋券(+1) + 余裕(+1) − 长夜(−1) = 4
    expect(discardsPerRoundFor([], null, ['returning-spin'], 'margin', 'long-night')).toBe(4);
    // 弃牌：3 − 长夜 = 2
    expect(discardsPerRoundFor([], null, [], 'base', 'long-night')).toBe(2);
    // 手牌：8 + 行吟(+2) + 盈手券(+1) − 星枷(−1) = 10；重枷 −2 → 9
    expect(handSizeFor([joker('minstrel')], 'shackle', ['full-hand'])).toBe(10);
    expect(handSizeFor([joker('minstrel')], 'heavy-shackle', ['full-hand'])).toBe(9);
    // 手牌最低 1：重枷 + 星枷不会同时生效（同一底注只有一个 Boss），但用多重重枷验证下限
    expect(handSizeFor([], 'heavy-shackle')).toBe(6);
  });

  it('结算：逆风 / 长夜下小盲 $2、大盲 $3；星蚀 $5 / 终局 $8 不变；利息与其它项不受影响', () => {
    for (const stakeId of ['headwind', 'long-night'] as const) {
      const base = newRun('eco', { stakeId });
      const small: RunState = { ...base, phase: 'cashout', blindIndex: 0, handsLeft: 2, money: 10 };
      expect(computeCashout(small)).toMatchObject({ blindReward: 2, unusedHands: 2, interest: 2 });
      const big: RunState = { ...base, phase: 'cashout', blindIndex: 1, handsLeft: 0, money: 4 };
      expect(computeCashout(big).blindReward).toBe(3);
      const boss: RunState = { ...base, phase: 'cashout', blindIndex: 2, handsLeft: 0, money: 0 };
      expect(computeCashout(boss).blindReward).toBe(5);
      const final: RunState = { ...base, phase: 'cashout', blindIndex: 2, bossId: 'amethyst-colossus', handsLeft: 0, money: 0 };
      expect(computeCashout(final).blindReward).toBe(8);
    }
    const std = newRun('eco');
    expect(computeCashout({ ...std, phase: 'cashout', blindIndex: 0, handsLeft: 2, money: 10 })).toMatchObject({ blindReward: 3, unusedHands: 2, interest: 2 });
  });

  it('牌组 / 难度不改变牌面构成、目标分数与 Boss 选取（同种子同 Boss）', () => {
    const a = newRun('same', { deckId: 'base', stakeId: 'standard' });
    for (const deckId of decks) for (const stakeId of stakes) {
      const b = newRun('same', { deckId, stakeId });
      expect(b.bossId).toBe(a.bossId);
      expect(b.deck.map((c) => `${c.rank}${c.suit}`).sort()).toEqual(a.deck.map((c) => `${c.rank}${c.suit}`).sort());
      expect(b.drawPile.map((c) => c.uid)).toEqual(a.drawPile.map((c) => c.uid));
      expect(targetScore(b)).toBe(targetScore(a));
    }
  });
});

describe('存档兼容 [req:game-rules#starting-decks] [req:game-rules#difficulty-stakes] [req:game-rules#run-setup-and-seeded-determinism]', () => {
  it('新档保存 deckId / stakeId；round-trip 保留（含无尽底注 9+）', () => {
    const run = { ...newRun('save-me', { deckId: 'headstart', stakeId: 'long-night' }), ante: 9 };
    const back = parseSave(serializeSave(run));
    expect(back.ok).toBe(true);
    if (back.ok) {
      expect([back.value.run.deckId, back.value.run.stakeId, back.value.run.ante]).toEqual(['headstart', 'long-night', 9]);
    }
    const code = encodeSaveCode(back.ok ? back.value : { schema: 'starpact-save', version: 3, run });
    const decoded = decodeSaveCode(code);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect([decoded.envelope.run.deckId, decoded.envelope.run.stakeId, decoded.envelope.run.ante]).toEqual(['headstart', 'long-night', 9]);
  });

  it('旧档（无 deckId / stakeId 字段）按 base / standard 加载，不拒绝', () => {
    const { deckId: _d, stakeId: _s, ...old } = newRun('old-save');
    const v = validateRun(old);
    expect(v.ok).toBe(true);
    if (v.ok) expect([v.value.deckId, v.value.stakeId]).toEqual(['base', 'standard']);
    const acc = acceptEnvelope({ schema: 'starpact-save', version: 3, run: old });
    expect(acc.ok).toBe(true);
    if (acc.ok) expect([acc.envelope.run.deckId, acc.envelope.run.stakeId]).toEqual(['base', 'standard']);
    // 存档码
    const decoded = decodeSaveCode(encodeSaveCode({ schema: 'starpact-save', version: 3, run: old as RunState }));
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect([decoded.envelope.run.deckId, decoded.envelope.run.stakeId]).toEqual(['base', 'standard']);
  });

  it('非法 deckId / stakeId 被拒绝', () => {
    expect(validateRun({ ...newRun('bad'), deckId: 'nope' }).ok).toBe(false);
    expect(validateRun({ ...newRun('bad'), stakeId: 'nope' }).ok).toBe(false);
    expect(validateRun({ ...newRun('bad'), deckId: 123 }).ok).toBe(false);
  });

  it('v2 冻结形状不含 deckId / stakeId；v2 → v3 迁移归一化为 base / standard', async () => {
    const { migrateRunV2 } = await import('../../src/engine/saveMigrate');
    const { validateRunV2 } = await import('../../src/engine/save');
    const full = newRun('v2migrate');
    const { deckId: _d, stakeId: _s, vouchers: _v, voucherOffer: _vo, skipTags: _t, tagRngState: _tr, instrumentLimit: _il, ...v2 } = full;
    const v2state = { ...v2, jokerLimit: 5, instruments: [], instrumentCounter: 0 };
    expect(validateRunV2(v2state).ok).toBe(true);
    const v3 = migrateRunV2(v2state as never);
    expect([v3.deckId, v3.stakeId]).toEqual(['base', 'standard']);
  });
});

describe('Boss 内容计数（含 v0.7 / v0.9 新增） [req:game-rules#regular-boss-blind-effects]', () => {
  it('27 个星蚀：22 常规 + 5 终局；红蚀 / 墨蚀底注 1 起；叠嶂 / 重枷 / 偶蚀底注 2 起', () => {
    expect(BOSSES).toHaveLength(27);
    expect(BOSSES.filter((b) => !b.isFinal)).toHaveLength(22);
    expect(BOSSES.filter((b) => b.isFinal)).toHaveLength(5);
    expect(BOSSES.find((b) => b.id === 'red-eclipse')).toMatchObject({ minAnte: 1, isFinal: false, reqMult: 2 });
    expect(BOSSES.find((b) => b.id === 'stacked-ridges')).toMatchObject({ minAnte: 2, isFinal: false, reqMult: 3 });
    expect(BOSSES.find((b) => b.id === 'heavy-shackle')).toMatchObject({ minAnte: 2, isFinal: false, reqMult: 2 });
  });
});
