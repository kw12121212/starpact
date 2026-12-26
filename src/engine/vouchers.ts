// 星券引擎：持有判定、修正值、购买动作与待售星券的抽取。
// 星券只能在商店用星币购买（$10）、永久生效、不可出售、每张全局只能获得一次；随机只用对局种子 PRNG。
// 价格类修正（折扣、重摇基础价）由 shop.ts 的 helper 读取，这里不依赖 shop.ts，避免循环引用。
import type { CommandResult, RunState, VoucherId } from './types';
import { msg, type Message } from '../i18n/messageCore';
import { VOUCHER_PRICE, VOUCHER_IDS, voucherDef } from '../content/vouchers';
import { INTEREST_CAP, JOKER_SLOTS, REROLL_BASE_PRICE } from '../content/constants';
import { CONSUMABLE_SLOTS } from '../content/consumables';
import type { Rng } from './rng';

type VoucherState = { vouchers: readonly VoucherId[] };

export function hasVoucher(s: VoucherState, id: VoucherId): boolean {
  return s.vouchers.includes(id);
}

/** 尚未拥有的星券（按内容表顺序） */
export function unownedVouchers(s: VoucherState): VoucherId[] {
  return VOUCHER_IDS.filter((id) => !s.vouchers.includes(id));
}

/**
 * 进入商店时：没有待售星券且仍有未拥有星券 → 用对局种子 PRNG 等概率抽 1 张作为待售。
 * 已有待售（未买延续）或已全部拥有时不抽、不消耗随机数。
 */
export function offerVoucher(s: RunState, rng: Rng): RunState {
  if (s.voucherOffer !== null) return s;
  const pool = unownedVouchers(s);
  if (pool.length === 0) return s;
  return { ...s, voucherOffer: rng.pick(pool), rngState: rng.state };
}

// —— 修正值（都从当前持有的星券推导） ——

/** 利息上限：基础 $5，余息券 $7 */
export function interestCapFor(s: VoucherState): number {
  return hasVoucher(s, 'lingering-interest') ? 7 : INTEREST_CAP;
}

/** 重摇基础价：基础 $5，轻摇券 $3（同店每次付费重摇仍 +$1，混沌首摇免费且不计涨价） */
export function rerollBasePriceFor(s: VoucherState): number {
  return hasVoucher(s, 'light-shake') ? 3 : REROLL_BASE_PRICE;
}

/** 商店商品位与星匣的折扣：商约券 $1（最低 $1）；星券本身不打折 */
export function shopDiscountFor(s: VoucherState): 0 | 1 {
  return hasVoucher(s, 'merchant-pact') ? 1 : 0;
}

export function applyShopDiscount(price: number, s: VoucherState): number {
  return Math.max(1, price - shopDiscountFor(s));
}

/** 契符槽上限：基础 5，广契券 6（购买时写入 RunState.jokerLimit） */
export function jokerLimitFor(s: VoucherState): number {
  return JOKER_SLOTS + (hasVoucher(s, 'broad-pact') ? 1 : 0);
}

/** 星仪槽上限：基础 2，星仪券 3（购买时写入 RunState.instrumentLimit） */
export function instrumentLimitFor(s: VoucherState): number {
  return CONSUMABLE_SLOTS + (hasVoucher(s, 'instrument-voucher') ? 1 : 0);
}

// —— 购买 ——

function ok<T>(state: RunState, value: T): CommandResult<T> {
  return { ok: true, state, value };
}

function fail(state: RunState, reason: Message): CommandResult<never> {
  return { ok: false, state, reason };
}

/**
 * 购买待售星券：仅商店阶段（开匣中不可）、有待售星券且星币足够。
 * 成功：扣 $10、加入已拥有、本店不再出售；广契券/星仪券立即提高对应槽上限。
 * 商约券/轻摇券的价格效果由修正值即时推导，购买后本店标价立即变化、无需改写货架。
 */
export function buyVoucher(state: RunState): CommandResult<VoucherId> {
  if (state.phase !== 'shop') return fail(state, msg(state.phase === 'pack' ? 'voucher.pack-blocked' : 'phase.not-shop'));
  const offer = state.voucherOffer;
  if (offer === null) return fail(state, msg('voucher.none-offered'));
  if (state.money < VOUCHER_PRICE) return fail(state, msg('shop.no-money', { cost: VOUCHER_PRICE }));
  const s: RunState = { ...state, money: state.money - VOUCHER_PRICE, vouchers: [...state.vouchers, offer], voucherOffer: null };
  return ok({ ...s, jokerLimit: jokerLimitFor(s), instrumentLimit: instrumentLimitFor(s) }, offer);
}

/** 星券名称（界面与提示用） */
export function voucherName(id: VoucherId): string {
  return voucherDef(id).name;
}
