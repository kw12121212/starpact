// v1（v0.1.0）→ v2 迁移：补牌实例 uid、牌型等级、星仪槽、商品位与星匣位。
// 只做结构转换，不碰存储；转换结果由 save.ts 再做一次 v2 校验。
import type { Card, HandTypeId, Rank, RunState, ShopState, Suit } from './types';
import { fullDeck } from './cards';
import { Rng } from './rng';
import { rollCasket, rollShop } from './shop';
import { initialHandLevels } from '../content/hands';
import { CASKET_SLOTS } from '../content/constants';
import type { CardV1, RunStateV1 } from './saveLegacy';

const faceKey = (c: { rank: number; suit: string }): string => `${c.rank}-${c.suit}`;

/**
 * v1 对局 → v2 对局。
 * - 牌：按标准牌组的固定 uid（1–52）补实例标识；v0.1.0 没有复制与改造，牌面即身份。
 * - 牌型等级全 1、星仪槽为空、牌无附魔与星印。
 * - 商店阶段：保留契符商品（已售状态）与重摇计数，用存档内的随机数状态补 2 个星匣位并写回；
 *   旧档不知是否首店，按非首店处理（不强制契符匣）。
 */
export function migrateRunV1(v1: RunStateV1): RunState {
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
    const caskets = Array.from({ length: CASKET_SLOTS }, () => rollCasket(rng));
    shop = {
      items: v1.shop.offers.map((o) => ({ kind: 'joker', jokerId: o.jokerId, consumableId: null, sold: o.sold })),
      caskets,
      paidRerolls: v1.shop.paidRerolls,
      freeRerollUsed: v1.shop.freeRerollUsed,
      pack: null,
    };
    rngState = rng.state;
  } else if (v1.phase === 'shop') {
    // 旧档处于商店却没有货架（v0.1.0 不会产生）：按非首店补整店，保证 v2 校验能过
    const rng = new Rng(v1.rngState);
    shop = { ...rollShop(rng, false), paidRerolls: 0, freeRerollUsed: false, pack: null };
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
