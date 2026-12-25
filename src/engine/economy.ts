// 回合结算经济：利息、未用出牌、盲注奖励、回合末契符收入。
import type { JokerId, OwnedJoker, RunState } from './types';
import { INTEREST_CAP, INTEREST_PER } from '../content/constants';
import { blindReward } from './bosses';
import { jokerDef } from '../content/jokers';
import { interestCapFor } from './vouchers';

export interface JokerIncome {
  uid: number;
  jokerId: JokerId;
  amount: number;
}

/** 回合末仍留在手中的岁金牌收入（无论是否被禁用） */
export const GOLD_CARD_INCOME = 3;

export interface CashoutBreakdown {
  blindReward: number;
  unusedHands: number;
  interest: number;
  jokerIncome: JokerIncome[];
  /** 岁金牌张数 */
  goldCards: number;
  /** 岁金收入合计 */
  goldCardIncome: number;
  total: number;
}

/** 利息 = min(上限, floor(持币/5))，上限基础 $5、余息券 $7；按进入结算时持币，在加入任何本轮收入前计算 */
export function interestFor(money: number, cap: number = INTEREST_CAP): number {
  if (money < 0) return 0;
  return Math.min(cap, Math.floor(money / INTEREST_PER));
}

/** 单张契符的回合末收入 */
export function jokerEndOfRoundIncome(
  joker: OwnedJoker,
  ctx: { deck9s: number; discardsLeft: number; discardsUsed: number; money?: number },
): number {
  if (joker.disabled) return 0;
  switch (joker.id) {
    case 'coffer':
      return 4;
    case 'nine-sky':
      return ctx.deck9s;
    case 'hoard':
      return ctx.discardsUsed === 0 ? 2 * ctx.discardsLeft : 0;
    // 星利：进入结算时持币至少 $10 额外 +$2（不计入利息基数）
    case 'star-interest':
      return (ctx.money ?? 0) >= 10 ? 2 : 0;
    default:
      return 0;
  }
}

export function computeCashout(state: RunState): CashoutBreakdown {
  const reward = blindReward(state);
  const unused = Math.max(0, state.handsLeft);
  const interest = interestFor(state.money, interestCapFor(state));
  const ctx = {
    deck9s: state.deck.filter((c) => c.rank === 9).length,
    discardsLeft: state.discardsLeft,
    discardsUsed: state.discardsUsed,
    money: state.money,
  };
  const jokerIncome = state.jokers
    .map((j) => ({ uid: j.uid, jokerId: j.id, amount: jokerEndOfRoundIncome(j, ctx) }))
    .filter((entry) => entry.amount > 0);
  // 岁金：击破盲注时仍留在手中的每张 +$3，不计入利息基数
  const goldCards = state.hand.filter((c) => c.enh === 'gold-year').length;
  const goldCardIncome = goldCards * GOLD_CARD_INCOME;
  const total = reward + unused + interest + jokerIncome.reduce((sum, e) => sum + e.amount, 0) + goldCardIncome;
  return { blindReward: reward, unusedHands: unused, interest, jokerIncome, goldCards, goldCardIncome, total };
}

export function incomeLabel(jokerId: JokerId): string {
  return jokerDef(jokerId).name;
}
