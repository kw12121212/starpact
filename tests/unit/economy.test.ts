import { describe, expect, it } from 'vitest';
import type { RunState } from '../../src/engine/types';
import { computeCashout, interestFor, jokerEndOfRoundIncome } from '../../src/engine/economy';
import { claimCashout, playCards } from '../../src/engine/run';
import { targetScore } from '../../src/engine/bosses';
import { ids } from './helpers';
import { must, startRound, withHand, withJokers } from './runHelpers';

const joker = (id: 'coffer' | 'nine-sky' | 'hoard' | 'stardust', disabled = false) => ({
  uid: 1,
  id,
  disabled,
  faceDown: false,
});

describe('回合结算经济', () => {
  it('利息 = min(5, floor(持币/5))', () => {
    expect([0, 4, 5, 24, 25, 100].map((m) => interestFor(m))).toEqual([0, 0, 1, 4, 5, 5]);
  });

  it('回合末契符收入：聚宝 +$4、九霄每张 9 +$1、积存未弃牌时每剩余弃牌 +$2；禁用不生效', () => {
    const ctx = { deck9s: 4, discardsLeft: 3, discardsUsed: 0 };
    expect(jokerEndOfRoundIncome(joker('coffer'), ctx)).toBe(4);
    expect(jokerEndOfRoundIncome(joker('nine-sky'), ctx)).toBe(4);
    expect(jokerEndOfRoundIncome(joker('hoard'), ctx)).toBe(6);
    expect(jokerEndOfRoundIncome(joker('hoard'), { ...ctx, discardsUsed: 1, discardsLeft: 2 })).toBe(0);
    expect(jokerEndOfRoundIncome(joker('stardust'), ctx)).toBe(0);
    expect(jokerEndOfRoundIncome(joker('coffer', true), ctx)).toBe(0);
  });

  it('结算明细：持币 $24、剩 2 次出牌、聚宝+九霄+积存、未弃牌 → +$23 → $47', () => {
    const base: RunState = { ...startRound('CASH'), money: 24, handsLeft: 3, discardsLeft: 3, discardsUsed: 0 };
    const c = computeCashout(withJokers(base, ['coffer', 'nine-sky', 'hoard']));
    expect([c.interest, c.unusedHands, c.blindReward, c.jokerIncome.map((e) => e.amount), c.total]).toEqual([
      4, 3, 3, [4, 4, 6], 24,
    ]);
    // 出牌后剩 2 次出牌再击破：$24 + $4 + $2 + $3 + $14 = $47
    const won = must(playCards(withHand({ ...withJokers(base, ['coffer', 'nine-sky', 'hoard']), roundScore: targetScore(base) - 1 }, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('5c 5d')));
    const w = computeCashout(won);
    expect([w.interest, w.unusedHands, w.blindReward, w.total]).toEqual([4, 2, 3, 23]);
    expect(must(claimCashout(won)).money).toBe(47);
  });

  it('持币 $4、剩 3 次出牌：利息 $0、未用出牌 $3、奖励 $3 → $10', () => {
    const base = { ...startRound('CASH2'), money: 4 };
    const won = must(playCards(withHand({ ...base, roundScore: targetScore(base) - 1 }, '5c 5d 3s 2h 9c Jd 2c 3h'), ids('5c 5d')));
    const c = computeCashout(won);
    expect([c.interest, c.unusedHands, c.blindReward, c.total]).toEqual([0, 3, 3, 6]);
    expect(must(claimCashout(won)).money).toBe(10);
  });

  it('用过弃牌时积存为 $0', () => {
    const s = withJokers({ ...startRound('CASH3'), discardsUsed: 1, discardsLeft: 2 }, ['hoard']);
    expect(computeCashout(s).jokerIncome).toEqual([]);
  });
});
