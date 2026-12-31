// 星仪（消耗牌）引擎：槽位、获得、出售、使用与效果。全部纯函数；随机只走对局种子 PRNG。
import type { BossId, Card, CommandResult, ConsumableId, Edition, Enhancement, HandTypeId, OwnedConsumable, RunState } from './types';
import { msg, type Message } from '../i18n/messageCore';
import type { ConsumableDef } from '../content/consumables';
import { consumableDef, consumableSellPrice, consumablesOfKind } from '../content/consumables';
import { HAND_TYPE_IDS } from '../content/hands';
import { EDITIONS } from './cardMods';
import { Rng } from './rng';
import { enforceForced } from './run';
import { activeBossId } from './bosses';

/** 允许使用/出售星仪的阶段（开匣阶段在商店引擎中另行禁止） */
export const USE_PHASES: readonly RunState['phase'][] = ['blind-select', 'shop', 'round'];

function ok<T>(state: RunState, value: T): CommandResult<T> {
  return { ok: true, state, value };
}

function fail(state: RunState, reason: Message): CommandResult<never> {
  return { ok: false, state, reason };
}

/** 牌型等级 +1 */
export function levelUpHand(s: RunState, hand: HandTypeId): RunState {
  return { ...s, handLevels: { ...s.handLevels, [hand]: s.handLevels[hand] + 1 } };
}

/** 第一个空槽的下标；槽满（达到当前上限：基础 2，星仪券后 3）返回 -1 */
export function freeInstrumentSlot(s: RunState): number {
  return s.instruments.length >= s.instrumentLimit ? -1 : s.instruments.length;
}

/** 获得一张星仪：放入第一个空槽；槽满拒绝且不产生其他效果 */
export function gainConsumable(s: RunState, id: ConsumableId): CommandResult<OwnedConsumable> {
  if (freeInstrumentSlot(s) < 0) return fail(s, msg('instrument.slots-full'));
  const uid = s.instrumentCounter + 1;
  const owned: OwnedConsumable = { uid, id };
  return ok({ ...s, instruments: [...s.instruments, owned], instrumentCounter: uid }, owned);
}

/** 出售星仪：得 max(1, floor(购买价/2))，释放槽位 */
export function sellConsumable(state: RunState, uid: number): CommandResult {
  if (!USE_PHASES.includes(state.phase)) return fail(state, msg('instrument.sell-phase'));
  const owned = state.instruments.find((i) => i.uid === uid);
  if (!owned) return fail(state, msg('instrument.not-owned'));
  const price = consumableSellPrice(consumableDef(owned.id).cost);
  return ok(
    { ...state, instruments: state.instruments.filter((i) => i.uid !== uid), money: state.money + price },
    undefined,
  );
}

/** 需要手牌目标的星仪在对局外被拒的原因（引擎与界面提示共用） */
const TARGET_PHASE_REASON: Message = msg('instrument.targets-round-only');

/** 封仪：对局阶段不能使用星仪（选盲阶段仍可使用，出售不受影响） */
export const MUTE_RITE_REASON: Message = msg('instrument.mute-rite');

/** 回星：绝响生效时拒绝使用（不消耗星仪） */
export const STAR_RETURN_ECHO_REASON: Message = msg('instrument.star-return-echo');

/** 星仪是否能在当前阶段使用（不含目标校验）；不可用时返回原因。bossId 为当前进行中的星蚀（封仪只在 Boss 盲注生效） */
export function consumableUsableInPhase(def: ConsumableDef, phase: RunState['phase'], bossId: BossId | null = null): Message | null {
  if (!USE_PHASES.includes(phase)) return msg('instrument.use-phase');
  if (bossId === 'mute-rite' && phase === 'round') return MUTE_RITE_REASON;
  // 回星：绝响生效时拒绝使用且不消耗（弃牌固定为 0，+1 无意义）
  if (def.id === 'star-return' && bossId === 'silent-echo' && phase === 'round') return STAR_RETURN_ECHO_REASON;
  if (def.roundOnly && phase !== 'round') return msg('instrument.round-only');
  // 需要手牌目标的星仪只能在对局中使用。商店/选盲常残留上一轮的手牌，
  // 所以在这里就拦下并说明原因，而不是等玩家选够目标才报错
  if (def.targets !== null && phase !== 'round') return TARGET_PHASE_REASON;
  return null;
}

/** 从牌组各处移除若干实例 */
function removeFromDeck(s: RunState, uids: readonly number[]): RunState {
  const gone = new Set(uids);
  const keep = (c: { uid: number }) => !gone.has(c.uid);
  return {
    ...s,
    deck: s.deck.filter(keep),
    hand: s.hand.filter(keep),
    drawPile: s.drawPile.filter(keep),
    discardPile: s.discardPile.filter(keep),
  };
}

function modCards(s: RunState, uids: readonly number[], mod: (c: Card) => Card): RunState {
  const hit = new Set(uids);
  const apply = (c: Card) => (hit.has(c.uid) ? mod(c) : c);
  return { ...s, deck: s.deck.map(apply), hand: s.hand.map(apply), drawPile: s.drawPile.map(apply), discardPile: s.discardPile.map(apply) };
}

const setEnh = (enh: Enhancement) => (c: Card) => ({ ...c, enh });
const setEd = (ed: Edition) => (c: Card) => ({ ...c, ed });

/** 随机星印：霜印、焰印、虹印之一 */
function randomEdition(rng: Rng): Edition {
  return rng.pick(EDITIONS);
}

/**
 * 按 targets 的顺序依次给每张牌随机覆盖一个星印。
 * 同一张牌在牌组、手牌、抽牌堆、弃牌堆各有一份副本，modCards 会对每份副本各调一次回调——
 * 所以随机数不能在回调里掷：每个目标先掷一次（恰好消耗 1 个随机数），再把同一个值写到该 uid 的全部副本，
 * 保证手牌里看到的星印与牌组一致、下一轮洗牌后不变。
 */
function setRandomEditions(s: RunState, targets: readonly number[], rng: Rng): RunState {
  let cur = s;
  for (const uid of targets) cur = modCards(cur, [uid], setEd(randomEdition(rng)));
  return cur;
}

/**
 * 结算一张星仪的效果。调用方已校验阶段、目标与前置条件；这里按玩家点选目标的先后顺序、按各牌说明顺序执行，
 * 只在 state 的副本上工作，随机数全部来自 rng。
 */
export function applyConsumableEffect(s: RunState, def: ConsumableDef, targets: readonly number[], rng: Rng): RunState {
  switch (def.id) {
    case 'forge-star':
      return modCards(s, targets, setEnh('ember-core'));
    case 'spark-flame':
      return modCards(s, targets, setEnh('flow-tint'));
    case 'melt-form':
      return modCards(s, targets, setEnh('myriad'));
    case 'night-watch':
      return modCards(s, targets, setEnh('iron-star'));
    case 'gather-gold':
      return modCards(s, targets, setEnh('gold-year'));
    case 'split-crystal':
      return modCards(s, targets, setEnh('glass'));
    case 'frost-etch':
      return modCards(s, targets, setEd('frost-mark'));
    case 'flame-etch':
      return modCards(s, targets, setEd('flame-mark'));
    case 'rainbow-etch':
      return modCards(s, targets, setEd('rainbow-mark'));
    case 'star-fall':
      return { ...removeFromDeck(s, targets), money: s.money + 3 * targets.length };
    case 'void-return':
      return { ...removeFromDeck(s, targets), money: s.money + 4 * targets.length };
    case 'guide-star': {
      return levelUpHand(s, rng.pick(HAND_TYPE_IDS));
    }
    case 'star-cluster': {
      const first = rng.pick(HAND_TYPE_IDS);
      const second = rng.pick(HAND_TYPE_IDS.filter((h) => h !== first));
      return levelUpHand(levelUpHand(s, first), second);
    }
    case 'mirror-shade': {
      const src = s.hand.find((c) => c.uid === targets[0]);
      if (!src) return s;
      const uid = s.cardUidCounter + 1;
      const copy = { uid, rank: src.rank, suit: src.suit };
      // 置于抽牌堆末尾（最后被抽到：补牌从数组尾弹出，所以放在数组头）
      return { ...s, deck: [...s.deck, copy], drawPile: [copy, ...s.drawPile], cardUidCounter: uid };
    }
    case 'myriad-form': {
      // 每个目标依次：附魔万华，再随机覆盖一个星印（每个目标只掷一次，写入全部副本）
      return setRandomEditions(modCards(s, targets, setEnh('myriad')), targets, rng);
    }
    case 'quench-star':
      return modCards(s, targets, (c) => ({ ...c, enh: 'glass', ed: 'rainbow-mark' }));
    case 'star-mantle': {
      return setRandomEditions(s, targets, rng);
    }
    case 'bounty':
      return { ...s, money: s.money + 6 };
    case 'time-extend':
      return { ...s, handsLeft: s.handsLeft + 1 };
    // —— v0.7 新增 ——
    case 'dual-etch':
      return modCards(s, targets, (c) => ({ ...c, enh: 'flow-tint', ed: 'frost-mark' }));
    case 'star-condense':
      return modCards(s, targets, (c) => ({ ...c, enh: 'ember-core', ed: 'rainbow-mark' }));
    case 'star-engrave':
      return modCards(s, targets, setEd('flame-mark'));
    case 'star-return':
      return { ...s, discardsLeft: s.discardsLeft + 1 };
    case 'star-cast':
      return modCards(s, targets, (c) => ({ ...c, enh: 'gold-year', ed: 'rainbow-mark' }));
    case 'star-surge':
      return { ...levelUpHand(s, rng.pick(HAND_TYPE_IDS)), money: s.money + 4 };
    // —— v0.9 新增 ——
    case 'gilded-frost':
      return modCards(s, targets, (c) => ({ ...c, enh: 'gold-year', ed: 'frost-mark' }));
    case 'iron-flame':
      return modCards(s, targets, (c) => ({ ...c, enh: 'iron-star', ed: 'flame-mark' }));
    case 'glass-frost':
      return modCards(s, targets, (c) => ({ ...c, enh: 'glass', ed: 'frost-mark' }));
    case 'flamehue':
      return modCards(s, targets, (c) => ({ ...c, enh: 'flow-tint', ed: 'flame-mark' }));
    case 'flow-weave':
    case 'iron-weave': {
      // 与万象同口径：先按目标覆盖附魔，再按玩家点选顺序依次各消耗一次星印随机（写入全部副本）
      const enh = def.id === 'flow-weave' ? 'flow-tint' : 'iron-star';
      return setRandomEditions(modCards(s, targets, setEnh(enh)), targets, rng);
    }
    case 'star-offering':
      return { ...removeFromDeck(s, targets), money: s.money + 5 * targets.length };
    case 'glassflame':
      return modCards(s, targets, (c) => ({ ...c, enh: 'glass', ed: 'flame-mark' }));
    case 'spirit-gather': {
      // 自身稍后被移除：先把随机星轨放进移除后的第一个空槽
      // 自身随后被移除，所以这里追加不会超槽
      const orbit = rng.pick(consumablesOfKind('orbit'));
      const uid = s.instrumentCounter + 1;
      const owned: OwnedConsumable = { uid, id: orbit.id };
      return { ...s, instruments: [...s.instruments, owned], instrumentCounter: uid };
    }
    default:
      if (def.kind === 'orbit' && def.hand) return levelUpHand(s, def.hand);
      return s;
  }
}

/**
 * 使用星仪。校验全部通过才结算；任何拒绝都不改状态、不消耗星仪与随机数。
 * targets：手牌实例 uid（需要目标的星仪），无目标的星仪传空数组。
 */
export function useConsumable(state: RunState, uid: number, targets: readonly number[] = []): CommandResult<ConsumableDef> {
  if (!USE_PHASES.includes(state.phase)) return fail(state, msg('instrument.use-phase'));
  const owned = state.instruments.find((i) => i.uid === uid);
  if (!owned) return fail(state, msg('instrument.not-owned'));
  const def = consumableDef(owned.id);
  const phaseReason = consumableUsableInPhase(def, state.phase, activeBossId(state));
  if (phaseReason) return fail(state, phaseReason);

  // 目标校验
  const error = targetError(state, def, targets);
  if (error) return fail(state, error);

  // 前置条件：移除牌组至少留 1 张（星陨 / 归墟 / 献星）
  if (def.id === 'star-fall' || def.id === 'void-return' || def.id === 'star-offering') {
    if (state.deck.length - targets.length < 1) return fail(state, msg('instrument.deck-min'));
  }

  const rng = new Rng(state.rngState);
  let s = applyConsumableEffect(state, def, targets, rng);
  s = { ...s, instruments: s.instruments.filter((i) => i.uid !== uid), rngState: rng.state };
  // 青铃：强制牌被移除后按规则重选
  if (s.phase === 'round') s = enforceForced(s, rng);
  return ok({ ...s, rngState: rng.state }, def);
}

/** 目标校验（供界面实时显示原因）：合法返回 null */
export function targetError(state: RunState, def: ConsumableDef, targets: readonly number[]): Message | null {
  if (def.targets === null) {
    return targets.length === 0 ? null : msg('instrument.no-targets-needed');
  }
  if (targets.length < def.targets.min || targets.length > def.targets.max) {
    return msg('instrument.select-range', { min: def.targets.min, max: def.targets.max });
  }
  if (new Set(targets).size !== targets.length) return msg('instrument.targets-duplicate');
  if (state.phase !== 'round') return TARGET_PHASE_REASON;
  const hand = new Set(state.hand.map((c) => c.uid));
  if (!targets.every((t) => hand.has(t))) return msg('select.not-in-hand');
  return null;
}
