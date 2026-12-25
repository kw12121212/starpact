// 星券内容表：8 张永久优惠券。全部名称与文案原创。
import type { VoucherId } from '../engine/types';

export type { VoucherId } from '../engine/types';

export interface VoucherDef {
  id: VoucherId;
  name: string;
  desc: string;
}

/** 每张星券的售价（商店购买；永久生效、不可出售、全局限一次） */
export const VOUCHER_PRICE = 10;

export const VOUCHERS: readonly VoucherDef[] = [
  { id: 'lingering-interest', name: '余息券', desc: '利息上限由 $5 提高到 $7。' },
  { id: 'light-shake', name: '轻摇券', desc: '商店重摇基础价由 $5 降为 $3；同店每次付费重摇仍 +$1。' },
  { id: 'merchant-pact', name: '商约券', desc: '商店商品位与星匣价格各减 $1（最低 $1）；星券本身不打折。' },
  { id: 'broad-pact', name: '广契券', desc: '契符槽上限由 5 提高到 6。' },
  { id: 'instrument-voucher', name: '星仪券', desc: '星仪槽上限由 2 提高到 3。' },
  { id: 'full-hand', name: '盈手券', desc: '每轮手牌上限 +1。' },
  { id: 'returning-spin', name: '回旋券', desc: '每轮弃牌次数 +1（绝响下固定为 0）。' },
  { id: 'extended-battle', name: '续战券', desc: '每轮出牌次数 +1（银针下固定为 1）。' },
];

export const VOUCHER_IDS: readonly VoucherId[] = VOUCHERS.map((v) => v.id);

const BY_ID = new Map<VoucherId, VoucherDef>(VOUCHERS.map((v) => [v.id, v]));

export function voucherDef(id: VoucherId): VoucherDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`未知星券：${id}`);
  return def;
}

export function isVoucherId(v: unknown): v is VoucherId {
  return typeof v === 'string' && BY_ID.has(v as VoucherId);
}
