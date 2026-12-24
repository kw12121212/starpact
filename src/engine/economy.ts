// 回合结算经济：利息、未用出牌、盲注奖励、回合末契符收入。
import type { JokerId, OwnedJoker, RunState } from './types';
import { INTEREST_CAP, INTEREST_PER } from '../content/constants';
import { blindReward } from './bosses';
import { jokerDef } from '../content/jokers';

export interface JokerIncome {
  uid: number;
  jokerId: JokerId;
  amount: number;
}

export interface CashoutBreakdown {
  blindReward: number;
  unusedHands: number;
  interest: number;
  jokerIncome: JokerIncome[];
  total: number;
}

/** 利息 = min($5, floor(持币/5))，按击破盲注前持币，在加入任何本轮收入前计算 */
export function interestFor(money: number): number {
  if (money < 0) return 0;
  return Math.min(INTEREST_CAP, Math.floor(money / INTEREST_PER));
}

/** 单张契符的回合末收入 */
export function jokerEndOfRoundIncome(
  joker: OwnedJoker,
  ctx: { deck9s: number; discardsLeft: number; discardsUsed: number },
): number {
  if (joker.disabled) return 0;
  switch (joker.id) {
    case 'coffer':
      return 4;
    case 'nine-sky':
      return ctx.deck9s;
    case 'hoard':
      return ctx.discardsUsed === 0 ? 2 * ctx.discardsLeft : 0;
    default:
      return 0;
  }
}

export function computeCashout(state: RunState): CashoutBreakdown {
  const reward = blindReward(state);
  const unused = Math.max(0, state.handsLeft);
  const interest = interestFor(state.money);
  const ctx = {
    deck9s: state.deck.filter((c) => c.rank === 9).length,
    discardsLeft: state.discardsLeft,
    discardsUsed: state.discardsUsed,
  };
  const jokerIncome = state.jokers
    .map((j) => ({ uid: j.uid, jokerId: j.id, amount: jokerEndOfRoundIncome(j, ctx) }))
    .filter((entry) => entry.amount > 0);
  const total = reward + unused + interest + jokerIncome.reduce((sum, e) => sum + e.amount, 0);
  return { blindReward: reward, unusedHands: unused, interest, jokerIncome, total };
}

export function incomeLabel(jokerId: JokerId): string {
  return jokerDef(jokerId).name;
}
