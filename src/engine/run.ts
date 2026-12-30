// 对局状态机与命令。所有命令是纯函数：成功返回新状态，失败返回原因且不改状态。
import type { BossId, Card, CommandResult, ConsumableId, HandResult, JokerId, OwnedJoker, RunState, ShopState, SkipTagId } from './types';
import { Rng } from './rng';
import { cardsByUids, DECK_SIZE, fullDeck, isCardUid } from './cards';
import { GLASS_SHATTER_DENOM } from './cardMods';
import { evaluateHand } from './handEvaluator';
import { scoreHand } from './scoring';
import { jokerScoreFlags } from './jokers';
import { activeBossId, discardsPerRoundFor, handSizeFor, handsPerRoundFor, isCardDebuffed, pickBoss, targetScore } from './bosses';
import { computeCashout, type CashoutBreakdown } from './economy';
import { casketPriceFor, casketSlotFree, itemPriceFor, rerollPrice, rollPackOptions, rollShop } from './shop';
import { gainConsumable } from './consumables';
import { applySkipTag, rollAnteTags, tagRngFromSeed } from './skipTags';
import { offerVoucher } from './vouchers';
import { HAND_SIZE, JOKER_SLOTS, MAX_PLAY, MIN_PLAY } from '../content/constants';
import { FINAL_ANTE } from '../content/antes';
import { DEFAULT_DECK, DEFAULT_STAKE, startMoneyFor } from '../content/decks';
import { CONSUMABLE_SLOTS } from '../content/consumables';
import { initialHandLevels } from '../content/hands';
import { jokerDef, sellPrice } from '../content/jokers';
import { msg, type Message } from '../i18n/messageCore';

const SELL_PHASES: readonly RunState['phase'][] = ['blind-select', 'shop', 'round'];
/** 读心：必须打出恰好 5 张 */
const MIND_READ_MIN = 5;

function ok<T>(state: RunState, value: T): CommandResult<T> {
  return { ok: true, state, value };
}

function fail(state: RunState, reason: Message): CommandResult<never> {
  return { ok: false, state, reason };
}

export interface NewRunOptions {
  /** 起始牌组，默认基础 */
  deckId?: RunState['deckId'];
  /** 难度档，默认标准 */
  stakeId?: RunState['stakeId'];
}

/** 新局：$4（启程 $8）、52 张牌、底注 1、5 个空契符槽 */
export function newRun(seed: string, options: NewRunOptions = {}): RunState {
  const trimmed = seed.trim();
  if (!trimmed) throw new Error('种子不能为空');
  const rng = Rng.fromSeed(trimmed);
  const bossId = pickBoss(1, {}, rng);
  const deck = fullDeck();
  const deckId = options.deckId ?? DEFAULT_DECK;
  const stakeId = options.stakeId ?? DEFAULT_STAKE;
  // 星签 RNG 由种子派生，与主 RNG 无关；底注 1 的两张星签在新局即生成
  const tagRng = tagRngFromSeed(trimmed);
  const skipTags = rollAnteTags(tagRng);
  return {
    schema: 'starpact-run',
    seed: trimmed,
    rngState: rng.state,
    phase: 'blind-select',
    ante: 1,
    blindIndex: 0,
    deckId,
    stakeId,
    bossId,
    bossAppearances: { [bossId]: 1 },
    money: startMoneyFor(deckId),
    jokers: [],
    jokerLimit: JOKER_SLOTS,
    instruments: [],
    instrumentLimit: CONSUMABLE_SLOTS,
    vouchers: [],
    voucherOffer: null,
    skipTags,
    tagRngState: tagRng.state,
    deck,
    drawPile: rng.shuffle(deck),
    hand: [],
    discardPile: [],
    playedThisAnte: [],
    handTypesThisRound: [],
    handLevels: initialHandLevels(),
    handsLeft: 0,
    discardsLeft: discardsPerRoundFor([], null, [], deckId, stakeId),
    discardsUsed: 0,
    handSize: HAND_SIZE,
    roundScore: 0,
    shop: null,
    shopCount: 0,
    lastHand: null,
    forcedCardUid: null,
    shadowFrondActive: false,
    scarletPrevUid: null,
    stats: { handsPlayed: 0, blindsBeaten: 0, bestHandScore: 0 },
    uidCounter: 0,
    instrumentCounter: 0,
    cardUidCounter: DECK_SIZE,
  };
}

function takeCards(hand: readonly Card[], cardUids: readonly number[]): Card[] {
  return cardsByUids(hand, cardUids);
}

/** 选牌校验：1–5 张、都是合法实例、都在手里、不重复、青铃必须包含强制牌（结构化原因，界面按语言渲染） */
export function selectionError(state: RunState, cardUids: readonly number[]): Message | null {
  if (cardUids.length < MIN_PLAY || cardUids.length > MAX_PLAY) {
    return msg('select.select-range', { min: MIN_PLAY, max: MAX_PLAY });
  }
  if (!cardUids.every(isCardUid)) return msg('select.invalid');
  if (new Set(cardUids).size !== cardUids.length) return msg('select.duplicate');
  const handUids = new Set(state.hand.map((c) => c.uid));
  if (!cardUids.every((uid) => handUids.has(uid))) return msg('select.not-in-hand');
  if (activeBossId(state) === 'blue-chime' && state.forcedCardUid !== null && !cardUids.includes(state.forcedCardUid)) {
    return msg('select.forced-required');
  }
  return null;
}

/** 补牌到 n 张；抽牌堆空时洗回弃牌堆 */
function refill(s: RunState, rng: Rng, n: number): RunState {
  const hand = [...s.hand];
  const draw = [...s.drawPile];
  const disc = [...s.discardPile];
  while (hand.length < n) {
    if (draw.length === 0) {
      if (disc.length === 0) break;
      draw.push(...rng.shuffle(disc));
      disc.length = 0;
    }
    const card = draw.pop();
    if (card) hand.push(card);
  }
  return { ...s, hand, drawPile: draw, discardPile: disc, rngState: rng.state };
}

/** 青铃不变式：强制牌离开手牌后从当前手牌重选（星仪移除强制牌后也调用） */
export function enforceForced(s: RunState, rng: Rng): RunState {
  if (activeBossId(s) !== 'blue-chime') return s;
  if (s.forcedCardUid !== null && s.hand.some((c) => c.uid === s.forcedCardUid)) return s;
  const forcedCardUid = s.hand.length > 0 ? (rng.pick(s.hand) as Card).uid : null;
  return { ...s, forcedCardUid, rngState: rng.state };
}

/** 绯心：为本手随机禁用 1 张契符；≥2 张时不与上一手相同 */
function pickScarlet(s: RunState, rng: Rng, excludePrev: boolean): RunState {
  if (s.jokers.length === 0) {
    return { ...s, jokers: [], scarletPrevUid: null };
  }
  const prev = excludePrev ? s.scarletPrevUid : null;
  const pool = excludePrev && s.jokers.length >= 2 ? s.jokers.filter((j) => j.uid !== prev) : s.jokers;
  const chosen = rng.pick(pool);
  return {
    ...s,
    jokers: s.jokers.map((j) => ({ ...j, disabled: j.uid === chosen.uid })),
    scarletPrevUid: chosen.uid,
    rngState: rng.state,
  };
}

/** 钩影：补牌后随机弃掉最多 2 张，不补回 */
function grapple(s: RunState, rng: Rng): RunState {
  const hand = [...s.hand];
  const disc = [...s.discardPile];
  const n = Math.min(2, hand.length);
  for (let i = 0; i < n; i++) {
    const idx = rng.int(hand.length);
    disc.push(hand.splice(idx, 1)[0] as Card);
  }
  return { ...s, hand, discardPile: disc, rngState: rng.state };
}

/**
 * 琉璃：计分完成后、胜负判定与补牌之前，按本次计分牌从左到右，
 * 对每张实际参与计分且未被禁用的琉璃牌各掷 1 次 1/4（重触发多次也只掷 1 次），掷中即从牌组与弃牌堆移除。
 */
function shatterGlass(
  s: RunState,
  rng: Rng,
  scoringUids: readonly number[],
  played: readonly Card[],
  boss: BossId | null,
  pre: { playedThisAnte: readonly number[]; shadowFrondActive: boolean },
): RunState {
  const rolled = new Set<number>();
  const broken = new Set<number>();
  for (const uid of scoringUids) {
    if (rolled.has(uid)) continue;
    rolled.add(uid);
    const card = played.find((c) => c.uid === uid);
    if (!card || card.enh !== 'glass') continue;
    if (isCardDebuffed(card, boss, pre.playedThisAnte, pre.shadowFrondActive)) continue;
    if (rng.int(GLASS_SHATTER_DENOM) === 0) broken.add(uid);
  }
  if (broken.size === 0) return { ...s, rngState: rng.state };
  return {
    ...s,
    deck: s.deck.filter((c) => !broken.has(c.uid)),
    discardPile: s.discardPile.filter((c) => !broken.has(c.uid)),
    rngState: rng.state,
  };
}

/** 击败盲注：进入结算，清掉本轮 Boss 临时状态 */
function beatBlind(s: RunState): RunState {
  return {
    ...s,
    phase: 'cashout',
    jokers: s.jokers.map((j) => ({ ...j, disabled: false, faceDown: false })),
    forcedCardUid: null,
    shadowFrondActive: false,
    scarletPrevUid: null,
    stats: { ...s.stats, blindsBeaten: s.stats.blindsBeaten + 1 },
  };
}

/** 开始盲注而不是跳过：该盲注对应的星签作废，之后不可再获得 */
function forfeitCurrentTag(s: RunState): RunState['skipTags'] {
  return s.skipTags.map((t) => (t.blindIndex === s.blindIndex && t.status === 'pending' ? { ...t, status: 'forfeited' as const } : t));
}

/** 进入盲注：整副重洗、抽到手牌上限、应用 Boss 进入效果 */
export function selectBlind(state: RunState): CommandResult {
  if (state.phase !== 'blind-select') return fail(state, msg('phase.not-blind-select'));
  const rng = new Rng(state.rngState);
  const boss = activeBossId(state);
  const drawPile = rng.shuffle(state.deck);
  const handSize = handSizeFor(state.jokers, boss, state.vouchers);
  const handsLeft = handsPerRoundFor(state.jokers, boss, state.vouchers, state.deckId, state.stakeId);
  const discardsLeft = discardsPerRoundFor(state.jokers, boss, state.vouchers, state.deckId, state.stakeId);
  let s: RunState = {
    ...state,
    phase: 'round',
    drawPile,
    hand: [],
    discardPile: [],
      handTypesThisRound: [],
      handsLeft,
      discardsLeft,
    discardsUsed: 0,
    handSize,
    roundScore: 0,
    lastHand: null,
    forcedCardUid: null,
      shadowFrondActive: false,
      scarletPrevUid: null,
      jokers: state.jokers.map((j) => ({ ...j, disabled: false, faceDown: false })),
      skipTags: forfeitCurrentTag(state),
    };
  s = refill(s, rng, handSize);
  if (boss === 'sun-fruit') {
    s = { ...s, jokers: rng.shuffle(s.jokers).map((j) => ({ ...j, faceDown: true })) };
  } else if (boss === 'shadow-frond') {
    s = { ...s, shadowFrondActive: true };
  } else if (boss === 'scarlet-core') {
    s = pickScarlet(s, rng, false);
  } else if (boss === 'blue-chime') {
    s = enforceForced(s, rng);
  }
  s = { ...s, rngState: rng.state };
  return ok(s, undefined);
}

/**
 * 跳过当前盲注（仅小盲注/大盲注）：立即结算对应星签效果，直接进入同底注下一盲注。
 * 不进行对局、不获得盲注奖励、不进入结算或商店、不计入已击败盲注数、不改变出牌/弃牌次数；
 * 星签效果只用星签 RNG，主 RNG 不动。
 */
export function skipBlind(state: RunState): CommandResult<{ tagId: SkipTagId; message: Message }> {
  if (state.phase !== 'blind-select') return fail(state, msg('phase.not-blind-select'));
  if (state.blindIndex === 2) return fail(state, msg('skip.boss-not-skippable'));
  const tag = state.skipTags[state.blindIndex];
  if (!tag || tag.status !== 'pending') return fail(state, msg('skip.no-tag-pending'));
  const rng = new Rng(state.tagRngState);
  const outcome = applySkipTag(state, tag.id, rng);
  const skipTags = state.skipTags.map((t) => (t.blindIndex === state.blindIndex ? { ...t, status: 'claimed' as const } : t));
  const next: RunState = {
    ...outcome.state,
    skipTags,
    blindIndex: (state.blindIndex + 1) as 0 | 1 | 2,
    tagRngState: rng.state,
    rngState: state.rngState,
  };
  return ok(next, { tagId: tag.id, message: outcome.message });
}

/** 打出一手牌（按实例 uid） */
export function playCards(state: RunState, cardUids: readonly number[]): CommandResult<{ hand: HandResult }> {
  if (state.phase !== 'round') return fail(state, msg('phase.not-round'));
  const error = selectionError(state, cardUids);
  if (error) return fail(state, error);

  const rng = new Rng(state.rngState);
  const played = takeCards(state.hand, cardUids);
  const playedSet = new Set(cardUids);
  const boss = activeBossId(state);
  let s: RunState = {
    ...state,
    hand: state.hand.filter((c) => !playedSet.has(c.uid)),
    discardPile: [...state.discardPile, ...played],
    handsLeft: state.handsLeft - 1,
    playedThisAnte: [...state.playedThisAnte, ...cardUids],
    stats: { ...state.stats, handsPlayed: state.stats.handsPlayed + 1 },
  };

  // 读心：少于 5 张的出牌被拒绝——0 分、不触发契符、不记牌型、不触发钩影
  const rejected = boss === 'mind-read' && played.length < MIND_READ_MIN;
  let hand: HandResult;
  if (rejected) {
    hand = {
      handType: evaluateHand(played, jokerScoreFlags(s.jokers)).handType,
      scoringCardUids: [],
      chips: 0,
      mult: 0,
      score: 0,
      contributions: [],
      rejected: true,
    };
  } else {
    const result = scoreHand({
      jokers: s.jokers,
      played,
      held: s.hand,
      discardsLeft: s.discardsLeft,
      handTypesThisRound: s.handTypesThisRound,
      handLevels: s.handLevels,
      playedThisAnte: state.playedThisAnte,
      bossId: boss,
      shadowFrondActive: s.shadowFrondActive,
    });
    hand = { ...result, rejected: false };
    s = {
      ...s,
      roundScore: s.roundScore + result.score,
      handTypesThisRound: [...s.handTypesThisRound, result.handType],
      stats: { ...s.stats, bestHandScore: Math.max(s.stats.bestHandScore, result.score) },
    };
  }
  s = { ...s, lastHand: hand };
  if (!rejected) {
    s = shatterGlass(s, rng, hand.scoringCardUids, played, boss, {
      playedThisAnte: state.playedThisAnte,
      shadowFrondActive: s.shadowFrondActive,
    });
  }
  // 漏星：出牌结算后若星币 > 0 立即失去 $1，包括击破盲注的那一手（在进入结算前扣款，利息与星利按扣款后的持币计算）
  if (boss === 'star-leak' && s.money > 0) s = { ...s, money: s.money - 1 };

  if (!rejected && s.roundScore >= targetScore(s)) {
    return ok(beatBlind(s), { hand });
  }
  if (s.handsLeft <= 0) {
    return ok({ ...s, phase: 'defeat' }, { hand });
  }

  s = refill(s, rng, s.handSize);
  if (!rejected && boss === 'grapple') s = grapple(s, rng);
  s = enforceForced(s, rng);
  if (boss === 'scarlet-core') s = pickScarlet(s, rng, true);
  return ok(s, { hand });
}

/** 弃牌（按实例 uid） */
export function discardCards(state: RunState, cardUids: readonly number[]): CommandResult {
  if (state.phase !== 'round') return fail(state, msg('phase.not-round'));
  if (state.discardsLeft <= 0) return fail(state, msg('round.no-discards'));
  const error = selectionError(state, cardUids);
  if (error) return fail(state, error);

  const rng = new Rng(state.rngState);
  const discarded = takeCards(state.hand, cardUids);
  const set = new Set(cardUids);
  let s: RunState = {
    ...state,
    hand: state.hand.filter((c) => !set.has(c.uid)),
    discardPile: [...state.discardPile, ...discarded],
    discardsLeft: state.discardsLeft - 1,
    discardsUsed: state.discardsUsed + 1,
  };
  s = refill(s, rng, s.handSize);
  s = enforceForced(s, rng);
  return ok(s, undefined);
}

function canAdjustJokers(state: RunState): Message | null {
  if (!SELL_PHASES.includes(state.phase)) return msg('joker.adjust-phase');
  if (state.jokers.some((j) => j.faceDown)) return msg('joker.sun-fruit-locked');
  return null;
}

/** 出售契符 */
export function sellJoker(state: RunState, uid: number): CommandResult {
  const blocked = canAdjustJokers(state);
  if (blocked) return fail(state, blocked);
  const index = state.jokers.findIndex((j) => j.uid === uid);
  if (index < 0) return fail(state, msg('joker.not-owned'));
  const rng = new Rng(state.rngState);
  const sold = state.jokers[index] as OwnedJoker;
  let s: RunState = {
    ...state,
    jokers: state.jokers.filter((j) => j.uid !== uid),
    money: state.money + sellPrice(jokerDef(sold.id)),
    // 幽叶：卖出 1 张契符后解除全部扑克牌禁用
    shadowFrondActive: false,
  };
  // 绯心：被禁用的契符被卖掉时立即从剩余契符重选
  if (sold.disabled && activeBossId(s) === 'scarlet-core') s = pickScarlet(s, rng, false);
  return ok({ ...s, rngState: rng.state }, undefined);
}

/** 左右调序：dir = -1 左移 / +1 右移 */
export function reorderJoker(state: RunState, uid: number, dir: -1 | 1): CommandResult {
  const blocked = canAdjustJokers(state);
  if (blocked) return fail(state, blocked);
  const index = state.jokers.findIndex((j) => j.uid === uid);
  if (index < 0) return fail(state, msg('joker.not-owned'));
  const target = index + dir;
  if (target < 0 || target >= state.jokers.length) return fail(state, msg(dir < 0 ? 'joker.leftmost' : 'joker.rightmost'));
  const jokers = [...state.jokers];
  [jokers[index], jokers[target]] = [jokers[target] as OwnedJoker, jokers[index] as OwnedJoker];
  return ok({ ...state, jokers }, undefined);
}

/** 购买商品位（契符或星仪）：星币不足或对应槽满时拒绝且不扣款 */
export function buyShopItem(state: RunState, slot: number): CommandResult {
  if (state.phase !== 'shop' || !state.shop) return fail(state, msg('phase.not-shop'));
  const item = state.shop.items[slot];
  if (!item) return fail(state, msg('shop.slot-missing'));
  if (item.sold) return fail(state, msg('shop.slot-sold'));
  const cost = itemPriceFor(state, item);
  if (state.money < cost) return fail(state, msg('shop.no-money', { cost }));
  const items = state.shop.items.map((it, i) => (i === slot ? { ...it, sold: true } : it));
  if (item.kind === 'joker') {
    if (state.jokers.length >= state.jokerLimit) return fail(state, msg('joker.slots-full'));
    const uidCounter = state.uidCounter + 1;
    const owned: OwnedJoker = { uid: uidCounter, id: item.jokerId as JokerId, disabled: false, faceDown: false };
    return ok({ ...state, money: state.money - cost, jokers: [...state.jokers, owned], uidCounter, shop: { ...state.shop, items } }, undefined);
  }
  const gained = gainConsumable(state, item.consumableId as ConsumableId);
  if (!gained.ok) return fail(state, gained.reason);
  return ok({ ...gained.state, money: state.money - cost, shop: { ...gained.state.shop!, items } }, undefined);
}

/** 购买星匣：原子扣款、标记已售、生成选项并进入开匣阶段 */
export function buyCasket(state: RunState, slot: number): CommandResult {
  if (state.phase !== 'shop' || !state.shop) return fail(state, msg('phase.not-shop'));
  const casket = state.shop.caskets[slot];
  if (!casket) return fail(state, msg('casket.missing'));
  if (casket.sold) return fail(state, msg('casket.sold'));
  const price = casketPriceFor(state, casket.size);
  if (state.money < price) return fail(state, msg('shop.no-money', { cost: price }));
  if (!casketSlotFree(state, casket.type)) {
    return fail(state, msg(casket.type === 'joker' ? 'casket.joker-slots-full' : 'casket.instrument-slots-full'));
  }
  const rng = new Rng(state.rngState);
  const options = rollPackOptions(rng, casket);
  const caskets = state.shop.caskets.map((c, i) => (i === slot ? { ...c, sold: true } : c));
  const shop = { ...state.shop, caskets, pack: { type: casket.type, size: casket.size, options } };
  return ok({ ...state, money: state.money - price, shop, phase: 'pack', rngState: rng.state }, undefined);
}

/** 开匣：选择 1 个选项加入第一个空槽，回到商店 */
export function pickPackOption(state: RunState, index: number): CommandResult {
  if (state.phase !== 'pack' || !state.shop?.pack) return fail(state, msg('phase.not-pack'));
  const option = state.shop.pack.options[index];
  if (!option) return fail(state, msg('pack.option-missing'));
  let s: RunState;
  if (option.kind === 'card') {
    // 牌面：以新实例加入牌组末尾，不进手牌/抽牌堆/弃牌堆；不占槽
    const uid = state.cardUidCounter + 1;
    const card: Card = { uid, rank: option.rank, suit: option.suit, ...(option.enh ? { enh: option.enh } : {}), ...(option.ed ? { ed: option.ed } : {}) };
    s = { ...state, deck: [...state.deck, card], cardUidCounter: uid };
  } else if (option.kind === 'joker') {
    if (state.jokers.length >= state.jokerLimit) return fail(state, msg('joker.slots-full'));
    const uidCounter = state.uidCounter + 1;
    const owned: OwnedJoker = { uid: uidCounter, id: option.jokerId, disabled: false, faceDown: false };
    s = { ...state, jokers: [...state.jokers, owned], uidCounter };
  } else {
    const gained = gainConsumable(state, option.consumableId);
    if (!gained.ok) return fail(state, gained.reason);
    s = gained.state;
  }
  return ok({ ...s, shop: { ...s.shop!, pack: null }, phase: 'shop' }, undefined);
}

/** 开匣：跳过，不获得任何牌，回到商店 */
export function skipPack(state: RunState): CommandResult {
  if (state.phase !== 'pack' || !state.shop?.pack) return fail(state, msg('phase.not-pack'));
  return ok({ ...state, shop: { ...state.shop, pack: null }, phase: 'shop' }, undefined);
}

/** 重摇：替换全部 2 个商品位与 2 个星匣位；开匣中不可重摇；价格见 rerollPrice */
export function rerollShop(state: RunState): CommandResult {
  if (!state.shop) return fail(state, msg('phase.not-shop'));
  if (state.phase === 'pack') return fail(state, msg('pack.reroll-blocked'));
  if (state.phase !== 'shop') return fail(state, msg('phase.not-shop'));
  const price = rerollPrice(state.jokers, state.shop, state.vouchers);
  if (state.money < price) return fail(state, msg('shop.no-money', { cost: price }));
  const rng = new Rng(state.rngState);
  const rolled = rollShop(rng, false);
  const shop: ShopState = {
    items: rolled.items,
    caskets: rolled.caskets,
    paidRerolls: price === 0 ? state.shop.paidRerolls : state.shop.paidRerolls + 1,
    freeRerollUsed: price === 0 ? true : state.shop.freeRerollUsed,
    pack: null,
  };
  return ok({ ...state, money: state.money - price, shop, rngState: rng.state }, undefined);
}

/** 离开商店：推进到下一盲注；Boss 后进入下一底注并选定新 Boss（底注 9 起无尽，无上限） */
export function leaveShop(state: RunState): CommandResult {
  if (state.phase === 'pack') return fail(state, msg('pack.leave-blocked'));
  if (state.phase !== 'shop') return fail(state, msg('phase.not-shop'));
  const base: RunState = { ...state, shop: null, phase: 'blind-select' };
  if (state.blindIndex < 2) {
    return ok({ ...base, blindIndex: (state.blindIndex + 1) as 0 | 1 | 2 }, undefined);
  }
  const ante = state.ante + 1;
  const rng = new Rng(state.rngState);
  const bossId = pickBoss(ante, state.bossAppearances, rng);
  // 新底注：用星签 RNG 重新生成小/大盲注两张星签
  const tagRng = new Rng(state.tagRngState);
  const skipTags = rollAnteTags(tagRng);
  return ok(
    {
      ...base,
      ante,
      blindIndex: 0,
      playedThisAnte: [],
      bossId,
      bossAppearances: { ...state.bossAppearances, [bossId]: (state.bossAppearances[bossId] ?? 0) + 1 },
      rngState: rng.state,
      skipTags,
      tagRngState: tagRng.state,
    },
    undefined,
  );
}

/** 确认结算：加入收入；击败第 8 底注 Boss 后直接胜利（victory），否则进商店；底注 9 起 Boss 结算仍进商店 */
export function claimCashout(state: RunState): CommandResult<{ cashout: CashoutBreakdown }> {
  if (state.phase !== 'cashout') return fail(state, msg('phase.not-cashout'));
  const cashout = computeCashout(state);
  const money = state.money + cashout.total;
  if (state.ante === FINAL_ANTE && state.blindIndex === 2) {
    return ok({ ...state, money, phase: 'victory' }, { cashout });
  }
  const rng = new Rng(state.rngState);
  const rolled = rollShop(rng, state.shopCount === 0);
  const shop: ShopState = { ...rolled, paidRerolls: 0, freeRerollUsed: false, pack: null };
  // 进入商店：没有待售星券且仍有未拥有星券时抽 1 张（未买的待售延续到本店，不重抽）
  const entered = offerVoucher({ ...state, money, phase: 'shop', shop, shopCount: state.shopCount + 1, rngState: rng.state }, rng);
  return ok({ ...entered, rngState: rng.state }, { cashout });
}

/**
 * 继续无尽（仅 victory 阶段）：进入第 8 底注后的商店——ante 8 / blindIndex 2 / phase shop，
 * 用既有 RNG 状态 rollShop / offerVoucher 且 shopCount+1；不改钱、不重算结算、不重掷已定结果。
 * 离开该商店后由 leaveShop 进入第 9 底注选盲。
 */
export function continueEndless(state: RunState): CommandResult {
  if (state.phase !== 'victory') return fail(state, msg('phase.not-victory'));
  const rng = new Rng(state.rngState);
  const rolled = rollShop(rng, state.shopCount === 0);
  const shop: ShopState = { ...rolled, paidRerolls: 0, freeRerollUsed: false, pack: null };
  const entered = offerVoucher({ ...state, phase: 'shop', shop, shopCount: state.shopCount + 1, rngState: rng.state }, rng);
  return ok({ ...entered, rngState: rng.state }, undefined);
}

/** 结算预览（不改状态） */
export function previewCashout(state: RunState): CashoutBreakdown {
  return computeCashout(state);
}
