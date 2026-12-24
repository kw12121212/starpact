// 商店：2 个契符货架、稀有度权重、重摇定价。
import type { JokerId, OwnedJoker, Rarity, RunState, ShopOffer } from './types';
import { JOKERS } from '../content/jokers';
import { REROLL_BASE_PRICE, SHOP_SLOTS } from '../content/constants';
import { Rng } from './rng';
import { hasJoker } from './jokers';

const RARITY_WEIGHT: readonly [rarity: Rarity, cumulative: number][] = [
  ['common', 0.7],
  ['uncommon', 0.95],
  ['rare', 1],
];

/** 普通70% / 少见25% / 稀有5% */
export function rollRarity(rng: Rng): Rarity {
  const r = rng.next();
  for (const [rarity, cum] of RARITY_WEIGHT) {
    if (r < cum) return rarity;
  }
  return 'rare';
}

/** 先选稀有度，再在该稀有度内等概率选具体契符 */
export function rollOffer(rng: Rng): ShopOffer {
  const rarity = rollRarity(rng);
  const pool = JOKERS.filter((j) => j.rarity === rarity);
  return { jokerId: rng.pick(pool).id, sold: false };
}

export function rollShop(rng: Rng): ShopOffer[] {
  return Array.from({ length: SHOP_SLOTS }, () => rollOffer(rng));
}

/** 下一次重摇价格：混沌的首摇免费；其余 $5 起、同店每付费重摇 +$1 */
export function rerollPrice(jokers: readonly OwnedJoker[], shop: { paidRerolls: number; freeRerollUsed: boolean }): number {
  if (hasJoker(jokers, 'mayhem') && !shop.freeRerollUsed) return 0;
  return REROLL_BASE_PRICE + shop.paidRerolls;
}

export function offerCost(offer: ShopOffer): number {
  return JOKERS.find((j) => j.id === offer.jokerId)?.cost ?? 0;
}

export function nextRerollPriceLabel(state: RunState): string {
  return `$${rerollPrice(state.jokers, state.shop ?? { paidRerolls: 0, freeRerollUsed: false })}`;
}

export type { JokerId };
