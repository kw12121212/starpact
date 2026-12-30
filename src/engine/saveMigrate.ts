// 存档迁移（只做结构转换，不碰存储；转换结果由 save.ts 再做校验）：
// - v1（v0.1.0）→ v2：补牌实例 uid、牌型等级、星仪槽、商品位与星匣位。
// - v2（v0.2）→ v3：补星券、星仪槽上限、星签 RNG 与当前底注星签。
// v1→v2 的中间态 MUST 使用冻结的 v2 四类星匣权重与冻结的 v2 校验（见 save.ts validateRunV2），
// 不得产出 v0.3 的牌面匣；本文件自带这份冻结权重，不随 shop.ts 的现行权重变化。
import type { Card, CasketOffer, CasketSize, CasketType, HandTypeId, Rank, RunState, ShopState, Suit } from './types';
import { fullDeck } from './cards';
import { Rng } from './rng';
import { rollItem, type RolledShop } from './shop';
import { initialHandLevels } from '../content/hands';
import { CASKET_SLOTS, SHOP_SLOTS } from '../content/constants';
import { DEFAULT_DECK, DEFAULT_STAKE } from '../content/decks';
import { CONSUMABLE_SLOTS } from '../content/consumables';
import { rollAnteTags, tagRngFromSeed } from './skipTags';
import type { CardV1, RunStateV1 } from './saveLegacy';

const faceKey = (c: { rank: number; suit: string }): string => `${c.rank}-${c.suit}`;

// —— 冻结的 v0.2 星匣规则（只用于 v1→v2 中间态） ——

/** v0.2 的四类星匣权重：星轨匣 25% / 星谕匣 25% / 星变匣 20% / 契符匣 30% */
const CASKET_WEIGHT_V2: readonly [CasketType, number][] = [
  ['orbit', 0.25],
  ['oracle', 0.5],
  ['mutation', 0.7],
  ['joker', 1],
];

/** v0.2 的尺寸权重：小 50% / 大 30% / 巨 20% */
const SIZE_WEIGHT_V2: readonly [CasketSize, number][] = [
  ['small', 0.5],
  ['large', 0.8],
  ['mega', 1],
];

function weightedV2<T>(rng: Rng, table: readonly [T, number][]): T {
  const r = rng.next();
  for (const [value, cum] of table) {
    if (r < cum) return value;
  }
  return table[table.length - 1]![0];
}

/** 冻结的 v0.2 星匣位：只在四类中抽，不会产出牌面匣 */
export function rollCasketV2(rng: Rng, forcedType: CasketType | null = null): CasketOffer {
  const type = forcedType ?? weightedV2(rng, CASKET_WEIGHT_V2);
  const size = weightedV2(rng, SIZE_WEIGHT_V2);
  return { type, size, sold: false };
}

/** 冻结的 v0.2 整店货架（商品位规则未变，星匣位按四类权重） */
export function rollShopV2(rng: Rng, firstShop: boolean): RolledShop {
  const items = Array.from({ length: SHOP_SLOTS }, () => rollItem(rng));
  const caskets = Array.from({ length: CASKET_SLOTS }, (_, i) => rollCasketV2(rng, firstShop && i === 0 ? 'joker' : null));
  return { items, caskets };
}

// —— v1 → v2 ——

/**
 * v1 对局 → v2 对局。
 * - 牌：按标准牌组的固定 uid（1–52）补实例标识；v0.1.0 没有复制与改造，牌面即身份。
 * - 牌型等级全 1、星仪槽为空、牌无附魔与星印。
 * - 商店阶段：保留契符商品（已售状态）与重摇计数，用存档内的随机数状态按冻结 v2 权重补 2 个星匣位并写回；
 *   旧档不知是否首店，按非首店处理（不强制契符匣）。
 */
export function migrateRunV1(v1: RunStateV1): RunStateV2 {
  // 标准 52 张：牌面 → 固定 uid；万一出现标准牌组外的牌面，用计数器补一个不冲突的 uid
  const canonical = fullDeck();
  const uidByFace = new Map(canonical.map((c) => [faceKey(c), c.uid]));
  let cardUidCounter = canonical.length;
  const uidOf = (c: CardV1): number => {
    const known = uidByFace.get(faceKey(c));
    if (known !== undefined) return known;
    cardUidCounter += 1;
    return cardUidCounter;
  };
  // 牌面已由 validateRunV1 校验过
  const lift = (cards: readonly CardV1[]): Card[] => cards.map((c) => ({ uid: uidOf(c), rank: c.rank as Rank, suit: c.suit as Suit }));
  const deck = lift(v1.deck);
  const uidById = new Map(v1.deck.map((c, i) => [c.id, deck[i]!.uid]));
  const uidOfId = (id: string): number | null => uidById.get(id) ?? null;

  // 商店：旧档只有契符商品位；星匣位用存档随机数生成，并把推进后的状态写回
  let shop: ShopState | null = null;
  let rngState = v1.rngState;
  if (v1.shop !== null) {
    const rng = new Rng(v1.rngState);
    const caskets = Array.from({ length: CASKET_SLOTS }, () => rollCasketV2(rng));
    shop = {
      items: v1.shop.offers.map((o) => ({ kind: 'joker', jokerId: o.jokerId, consumableId: null, sold: o.sold })),
      caskets,
      paidRerolls: v1.shop.paidRerolls,
      freeRerollUsed: v1.shop.freeRerollUsed,
      pack: null,
    };
    rngState = rng.state;
  } else if (v1.phase === 'shop') {
    // 旧档处于商店却没有货架（v0.1.0 不会产生）：按非首店补整店，保证冻结 v2 校验能过
    const rng = new Rng(v1.rngState);
    shop = { ...rollShopV2(rng, false), paidRerolls: 0, freeRerollUsed: false, pack: null };
    rngState = rng.state;
  }

  // v1 的上一手没有逐来源明细与拒绝标记：补成空明细，续玩只显示分数不重播动画
  const lastHand = v1.lastHand;
  const normalizedLast =
    lastHand === null
      ? null
      : {
          handType: lastHand.handType as HandTypeId,
          scoringCardUids: [],
          chips: lastHand.chips,
          mult: lastHand.mult,
          score: lastHand.score,
          contributions: [],
          rejected: false,
        };

  return {
    schema: 'starpact-run',
    seed: v1.seed,
    rngState,
    phase: v1.phase,
    ante: v1.ante,
    blindIndex: v1.blindIndex,
    bossId: v1.bossId,
    bossAppearances: v1.bossAppearances,
    money: v1.money,
    jokers: v1.jokers,
    jokerLimit: v1.jokerLimit,
    instruments: [],
    deck,
    drawPile: lift(v1.drawPile),
    hand: lift(v1.hand),
    discardPile: lift(v1.discardPile),
    playedThisAnte: v1.playedThisAnte.map(uidOfId).filter((u): u is number => u !== null),
    handTypesThisRound: v1.handTypesThisRound as HandTypeId[],
    handLevels: initialHandLevels(),
    handsLeft: v1.handsLeft,
    discardsLeft: v1.discardsLeft,
    discardsUsed: v1.discardsUsed,
    handSize: v1.handSize,
    roundScore: v1.roundScore,
    shop,
    // 商店阶段：已进店 ≥1 次（按非首店）；其它阶段：按已走过的底注数推算
    shopCount: v1.phase === 'shop' ? v1.ante : v1.ante - 1,
    lastHand: normalizedLast,
    forcedCardUid: v1.forcedCardId === null ? null : uidOfId(v1.forcedCardId),
    instrumentCounter: 0,
    cardUidCounter,
    shadowFrondActive: v1.shadowFrondActive,
    scarletPrevUid: v1.scarletPrevUid,
    stats: v1.stats,
    uidCounter: v1.uidCounter,
  };
}

// —— v2 → v3 ——

/** v0.2 的对局形状：没有星券、星签、星仪槽上限，也没有 v0.7 的牌组 / 难度字段 */
export type RunStateV2 = Omit<RunState, 'vouchers' | 'voucherOffer' | 'skipTags' | 'tagRngState' | 'instrumentLimit' | 'deckId' | 'stakeId'>;

/**
 * v2 对局 → v3 对局。
 * - 保留 v2 全部状态；星券为空、无待售星券（当前商店不补发，下次进店起提供）；星仪槽上限 2。
 * - 星签 RNG 由对局种子派生，并为当前底注生成小/大盲注两张不同星签。
 * - 迁移生成的星签按迁移时阶段与当前 blindIndex 标记：早于当前 blindIndex 的已失效；
 *   phase 不是 blind-select 时当前 blindIndex 的星签也已失效；其余待领取。
 * - v0.7 的牌组 / 难度：旧档没有，归一化为基础牌组 + 标准难度。
 */
export function migrateRunV2(v2: RunStateV2): RunState {
  const rng = tagRngFromSeed(v2.seed);
  const skipTags = rollAnteTags(rng).map((tag) => {
    const missed = tag.blindIndex < v2.blindIndex || (tag.blindIndex === v2.blindIndex && v2.phase !== 'blind-select');
    return { ...tag, status: missed ? ('forfeited' as const) : ('pending' as const) };
  });
  return {
    ...v2,
    deckId: DEFAULT_DECK,
    stakeId: DEFAULT_STAKE,
    instrumentLimit: CONSUMABLE_SLOTS,
    vouchers: [],
    voucherOffer: null,
    skipTags,
    tagRngState: rng.state,
  };
}
