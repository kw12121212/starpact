// 商店：2 个商品位（契符 / 星谕 / 星轨）、2 个星匣位（星轨 / 星谕 / 星变 / 契符 / 牌面）、重摇定价与开匣选项。
import type { CasketOffer, CasketSize, CasketType, CardOption, ConsumableId, JokerId, OwnedJoker, PackOption, Rarity, RunState, ShopItem } from './types';
import { JOKERS } from '../content/jokers';
import { CONSUMABLE_SLOTS, consumableDef, consumablesOfKind } from '../content/consumables';
import { JOKER_SLOTS, SHOP_SLOTS, CASKET_SLOTS } from '../content/constants';
import { Rng } from './rng';
import { hasJoker } from './jokers';
import { EDITIONS, ENHANCEMENTS } from './cardMods';
import { RANKS, SUITS } from './cards';
import { applyShopDiscount, rerollBasePriceFor } from './vouchers';
import type { VoucherId } from './types';

const RARITY_WEIGHT: readonly [rarity: Rarity, cumulative: number][] = [
  ['common', 0.7],
  ['uncommon', 0.95],
  ['rare', 1],
];

/** 商品位类别权重：契符 20 / 星谕 4 / 星轨 4（共 28） */
const ITEM_WEIGHT: readonly [ShopItem['kind'], cumulative: number][] = [
  ['joker', 20 / 28],
  ['oracle', 24 / 28],
  ['orbit', 1],
];

/** 星匣类型权重（v0.3 五类）：星轨匣 20% / 星谕匣 20% / 星变匣 15% / 契符匣 25% / 牌面匣 20% */
const CASKET_WEIGHT: readonly [CasketType, cumulative: number][] = [
  ['orbit', 0.2],
  ['oracle', 0.4],
  ['mutation', 0.55],
  ['joker', 0.8],
  ['standard', 1],
];

/** 星匣尺寸权重：小 50% / 大 30% / 巨 20% */
const SIZE_WEIGHT: readonly [CasketSize, cumulative: number][] = [
  ['small', 0.5],
  ['large', 0.8],
  ['mega', 1],
];

export const CASKET_PRICE: Record<CasketSize, number> = { small: 4, large: 6, mega: 8 };
export const CASKET_CHOICES: Record<CasketSize, number> = { small: 3, large: 4, mega: 5 };

export const CASKET_TYPE_NAME: Record<CasketType, string> = { orbit: '星轨匣', oracle: '星谕匣', mutation: '星变匣', joker: '契符匣', standard: '牌面匣' };
export const CASKET_SIZE_NAME: Record<CasketSize, string> = { small: '小', large: '大', mega: '巨' };

/** 牌面匣选项：附魔概率 40%、星印概率 15%（各自独立判定，互不影响） */
export const CARD_OPTION_ENH_CHANCE = 0.4;
export const CARD_OPTION_ED_CHANCE = 0.15;

/** 普通70% / 少见25% / 稀有5% */
export function rollRarity(rng: Rng): Rarity {
  const r = rng.next();
  for (const [rarity, cum] of RARITY_WEIGHT) {
    if (r < cum) return rarity;
  }
  return 'rare';
}

function weighted<T>(rng: Rng, table: readonly [T, number][]): T {
  const r = rng.next();
  for (const [value, cum] of table) {
    if (r < cum) return value;
  }
  return table[table.length - 1]![0];
}

/** 一个商品位：先按 20/4/4 选类别；契符再按稀有度权重选，星仪在本类别内等概率 */
export function rollItem(rng: Rng): ShopItem {
  const kind = weighted(rng, ITEM_WEIGHT);
  if (kind === 'joker') {
    const rarity = rollRarity(rng);
    const pool = JOKERS.filter((j) => j.rarity === rarity);
    return { kind, jokerId: rng.pick(pool).id, consumableId: null, sold: false };
  }
  return { kind, jokerId: null, consumableId: rng.pick(consumablesOfKind(kind)).id, sold: false };
}

/** 一个星匣位：类型 20/20/15/25/20，尺寸 50/30/20 */
export function rollCasket(rng: Rng, forcedType: CasketType | null = null): CasketOffer {
  const type = forcedType ?? weighted(rng, CASKET_WEIGHT);
  const size = weighted(rng, SIZE_WEIGHT);
  return { type, size, sold: false };
}

/** 商品位价格：契符按内容表，星仪按内容表价格 */
export function itemCost(item: ShopItem): number {
  if (item.kind === 'joker') return JOKERS.find((j) => j.id === item.jokerId)?.cost ?? 0;
  return item.consumableId ? consumableDef(item.consumableId).cost : 0;
}

/** 商品位实际支付价：内容表价格减去商约券折扣（最低 $1） */
export function itemPriceFor(s: Pick<RunState, 'vouchers'>, item: ShopItem): number {
  return applyShopDiscount(itemCost(item), s);
}

/** 星匣实际支付价：小 $4 / 大 $6 / 巨 $8 减去商约券折扣（最低 $1） */
export function casketPriceFor(s: Pick<RunState, 'vouchers'>, size: CasketSize): number {
  return applyShopDiscount(CASKET_PRICE[size], s);
}

export interface RolledShop {
  items: ShopItem[];
  caskets: CasketOffer[];
}

/** 整店货架：2 个商品位 + 2 个星匣位；本局首店的第 1 个星匣位固定为契符匣（尺寸仍按权重） */
export function rollShop(rng: Rng, firstShop: boolean): RolledShop {
  const items = Array.from({ length: SHOP_SLOTS }, () => rollItem(rng));
  const caskets = Array.from({ length: CASKET_SLOTS }, (_, i) => rollCasket(rng, firstShop && i === 0 ? 'joker' : null));
  return { items, caskets };
}

/** 从候选里不重复地抽 n 个（等概率） */
function sampleDistinct<T>(rng: Rng, pool: readonly T[], n: number): T[] {
  const remaining = [...pool];
  const out: T[] = [];
  while (out.length < n && remaining.length > 0) {
    const idx = rng.int(remaining.length);
    out.push(remaining.splice(idx, 1)[0] as T);
  }
  return out;
}

/** 牌面匣的选项：从 52 个标准点数/花色中无放回抽取，每项独立掷附魔（40%）与星印（15%） */
export function rollStandardOptions(rng: Rng, n: number): PackOption[] {
  const faces: { rank: number; suit: CardOption['suit'] }[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) faces.push({ rank, suit });
  }
  const picked = sampleDistinct(rng, faces, n);
  return picked.map((face) => {
    const enh = rng.next() < CARD_OPTION_ENH_CHANCE ? rng.pick(ENHANCEMENTS) : null;
    const ed = rng.next() < CARD_OPTION_ED_CHANCE ? rng.pick(EDITIONS) : null;
    return { kind: 'card', rank: face.rank, suit: face.suit, enh, ed };
  });
}

/** 契符匣：按稀有度权重依次选，包内不重复；该稀有度已无可选时从全部未选契符中等概率补选 */
function rollJokerOptions(rng: Rng, n: number): PackOption[] {
  const chosen: PackOption[] = [];
  const taken = new Set<JokerId>();
  while (chosen.length < n) {
    const rarity = rollRarity(rng);
    const pool = JOKERS.filter((j) => j.rarity === rarity && !taken.has(j.id));
    const anyLeft = JOKERS.filter((j) => !taken.has(j.id));
    const pickFrom = pool.length > 0 ? pool : anyLeft;
    const pick = rng.pick(pickFrom);
    taken.add(pick.id);
    chosen.push({ kind: 'joker', jokerId: pick.id });
  }
  return chosen;
}

/** 按星匣类型与尺寸生成互不重复的选项 */
export function rollPackOptions(rng: Rng, casket: { type: CasketType; size: CasketSize }): PackOption[] {
  const n = CASKET_CHOICES[casket.size];
  if (casket.type === 'joker') return rollJokerOptions(rng, n);
  if (casket.type === 'standard') return rollStandardOptions(rng, n);
  const pool = consumablesOfKind(casket.type).map((c) => c.id as ConsumableId);
  return sampleDistinct(rng, pool, n).map((consumableId) => ({ kind: 'consumable', consumableId }));
}

/** 下一次重摇价格：混沌的首摇免费且不计涨价；其余按基础价（$5，轻摇券 $3）+ 同店已付费重摇次数 */
export function rerollPrice(
  jokers: readonly OwnedJoker[],
  shop: { paidRerolls: number; freeRerollUsed: boolean },
  vouchers: readonly VoucherId[] = [],
): number {
  if (hasJoker(jokers, 'mayhem') && !shop.freeRerollUsed) return 0;
  return rerollBasePriceFor({ vouchers }) + shop.paidRerolls;
}

export function nextRerollPriceLabel(state: RunState): string {
  return `$${rerollPrice(state.jokers, state.shop ?? { paidRerolls: 0, freeRerollUsed: false }, state.vouchers)}`;
}

/** 购买某类星匣所要求的空槽是否具备（星仪槽上限按当前上限，星仪券后为 3） */
export function casketSlotFree(state: RunState, type: CasketType): boolean {
  // 牌面匣的牌加入牌组末尾，不占任何槽
  if (type === 'standard') return true;
  if (type === 'joker') return state.jokers.length < state.jokerLimit;
  return state.instruments.length < state.instrumentLimit;
}

export const SLOT_LIMIT = { joker: JOKER_SLOTS, instrument: CONSUMABLE_SLOTS } as const;
