// 存档信封与校验（纯函数，不碰存储）。
// 当前信封 version 3；读取时 v1 先按 v1→v2→v3、v2 按 v2→v3 迁移，见 acceptEnvelope。
import type { CasketType, Card, Phase, RunState, SaveEnvelope } from './types';
import { isCardUid, isValidFace } from './cards';
import { isEdition, isEnhancement } from './cardMods';
import { isBossId } from '../content/bosses';
import { isJokerId } from '../content/jokers';
import { isConsumableId, consumableDef } from '../content/consumables';
import { isVoucherId } from '../content/vouchers';
import { isSkipTagId } from '../content/skipTags';
import { CASKET_CHOICES } from './shop';
import { HANDS, HAND_TYPE_IDS } from '../content/hands';
import { JOKER_SLOTS, MAX_ANTE } from '../content/constants';
import { DEFAULT_DECK, DEFAULT_STAKE, isDeckId, isStakeId } from '../content/decks';
import { CONSUMABLE_SLOTS } from '../content/consumables';
import { SAVE_V1_VERSION, validateRunV1 } from './saveLegacy';
import { migrateRunV1, migrateRunV2 } from './saveMigrate';
import { msg, type Message } from '../i18n/messageCore';

export const SAVE_SCHEMA = 'starpact-save';
/** 当前存档信封版本（v0.3 起）；v0.2 的存档为 version 2、v0.1.0 的为 version 1，读取时自动迁移 */
export const SAVE_VERSION = 3;
export const SAVE_V2_VERSION = 2;

/** v0.2 的四类星匣（冻结，用于 v2 中间态校验） */
const CASKET_TYPES_V2: readonly CasketType[] = ['orbit', 'oracle', 'mutation', 'joker'];
/** v0.3 起的五类星匣 */
const CASKET_TYPES_V3: readonly CasketType[] = [...CASKET_TYPES_V2, 'standard'];

const PHASES: readonly Phase[] = ['blind-select', 'round', 'cashout', 'shop', 'pack', 'victory', 'defeat'];
const HAND_TYPES = new Set<string>(HANDS.map((h) => h.id));
const TAG_STATUSES = new Set(['pending', 'claimed', 'forfeited']);

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; reason: Message };

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isInt(v: unknown, min = 0): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min;
}

function validCard(v: unknown): v is Card {
  if (!isObj(v)) return false;
  if (!isCardUid(v.uid) || !isValidFace({ rank: v.rank, suit: v.suit })) return false;
  // 附魔/星印可缺省或为 null，存在则必须是合法 id
  if (v.enh !== undefined && v.enh !== null && !isEnhancement(v.enh)) return false;
  if (v.ed !== undefined && v.ed !== null && !isEdition(v.ed)) return false;
  return true;
}

function cardList(v: unknown, field: 'valid.f-deck' | 'valid.f-draw-pile' | 'valid.f-hand' | 'valid.f-discard-pile', errors: Message[]): v is Card[] {
  if (!Array.isArray(v)) {
    errors.push(msg('valid.not-array', { field: msg(field) }));
    return false;
  }
  let ok = true;
  for (const c of v) {
    if (!validCard(c)) {
      ok = false;
      errors.push(msg('valid.invalid-card', { field: msg(field) }));
      break;
    }
  }
  return ok;
}

/** 一个开匣选项是否合法（按星匣类型：牌面选项只出现在牌面匣里） */
function validPackOption(o: unknown, type: CasketType): boolean {
  if (!isObj(o)) return false;
  if (o.kind === 'joker') return isJokerId(o.jokerId);
  if (o.kind === 'consumable') return isConsumableId(o.consumableId);
  if (o.kind === 'card') {
    return (
      type === 'standard' &&
      isValidFace({ rank: o.rank, suit: o.suit }) &&
      (o.enh === null || isEnhancement(o.enh)) &&
      (o.ed === null || isEdition(o.ed))
    );
  }
  return false;
}

/** 校验模式：v2 = 冻结的 v0.2 形状（四类星匣、无 v3 字段）；v3 = 当前形状 */
type RunMode = 'v2' | 'v3';

/** 校验 RunState 的结构与 id 合法性 */
function checkRun(v: unknown, mode: RunMode): ValidationResult<RunState> {
  const errors: Message[] = [];
  if (!isObj(v)) return { ok: false, reason: msg('valid.run-not-object') };
  if (v.schema !== 'starpact-run') errors.push(msg('valid.schema'));
  if (typeof v.seed !== 'string' || !v.seed) errors.push(msg('valid.seed'));
  if (!isInt(v.rngState, -2147483648)) errors.push(msg('valid.rng'));
  if (!PHASES.includes(v.phase as Phase)) errors.push(msg('valid.phase'));
  // v0.7 起底注无上限（无尽）；v2 冻结形状仍限 1–8
  if (!isInt(v.ante, 1) || (mode === 'v2' && v.ante > MAX_ANTE)) errors.push(msg('valid.ante'));
  if (![0, 1, 2].includes(v.blindIndex as number)) errors.push(msg('valid.blind'));
  // 牌组 / 难度（v0.7 起可选字段）：缺省归一化为 base / standard；存在则必须合法
  if (v.deckId !== undefined && !isDeckId(v.deckId)) errors.push(msg('valid.deck'));
  if (v.stakeId !== undefined && !isStakeId(v.stakeId)) errors.push(msg('valid.stake'));
  if (!isBossId(v.bossId)) errors.push(msg('valid.boss-id'));
  if (!isObj(v.bossAppearances) || !Object.entries(v.bossAppearances).every(([k, n]) => isBossId(k) && isInt(n))) {
    errors.push(msg('valid.boss-appearances'));
  }
  if (!isInt(v.money)) errors.push(msg('valid.money'));
  if (!Array.isArray(v.jokers) || v.jokers.length > 100) {
    errors.push(msg('valid.jokers-list'));
  } else {
    const uids = new Set<number>();
    for (const j of v.jokers) {
      if (!isObj(j) || !isInt(j.uid, 1) || !isJokerId(j.id) || typeof j.disabled !== 'boolean' || typeof j.faceDown !== 'boolean') {
        errors.push(msg('valid.joker-entry'));
        break;
      }
      if (uids.has(j.uid)) {
        errors.push(msg('valid.joker-uid-dup'));
        break;
      }
      uids.add(j.uid);
    }
  }
  // 契符槽上限：v2 固定 5；v3 基础 5、广契券后 6。持有数不得超过上限
  if (!isInt(v.jokerLimit, 1) || v.jokerLimit > (mode === 'v3' ? 6 : 5)) errors.push(msg('valid.joker-limit'));
  else if (Array.isArray(v.jokers) && v.jokers.length > v.jokerLimit) errors.push(msg('valid.joker-over-limit'));
  // 星仪槽上限：v2 固定 2；v3 基础 2、星仪券后 3
  let instrumentLimit = 2;
  if (mode === 'v3') {
    if (v.instrumentLimit !== CONSUMABLE_SLOTS && v.instrumentLimit !== CONSUMABLE_SLOTS + 1) errors.push(msg('valid.instrument-limit'));
    else instrumentLimit = v.instrumentLimit;
  }
  if (!Array.isArray(v.instruments) || v.instruments.length > instrumentLimit) {
    errors.push(msg('valid.instruments'));
  } else {
    const seen = new Set<number>();
    for (const i of v.instruments) {
      if (!isObj(i) || !isInt(i.uid, 1) || !isConsumableId(i.id) || seen.has(i.uid)) {
        errors.push(msg('valid.instrument-entry'));
        break;
      }
      seen.add(i.uid);
    }
  }
  if (!isInt(v.instrumentCounter)) errors.push(msg('valid.instrument-counter'));
  if (mode === 'v3') {
    // 星券：id 合法且不重复；待售星券为 null 或未拥有的合法星券
    if (!Array.isArray(v.vouchers) || !v.vouchers.every(isVoucherId) || new Set(v.vouchers).size !== v.vouchers.length) {
      errors.push(msg('valid.vouchers'));
    } else if (v.voucherOffer !== null && (!isVoucherId(v.voucherOffer) || v.vouchers.includes(v.voucherOffer))) {
      errors.push(msg('valid.voucher-offer'));
    }
    // 槽上限与星券一致：广契券 → 契符槽 6，星仪券 → 星仪槽 3
    if (Array.isArray(v.vouchers) && isInt(v.jokerLimit, 1) && v.jokerLimit !== JOKER_SLOTS + (v.vouchers.includes('broad-pact') ? 1 : 0)) {
      errors.push(msg('valid.joker-limit-voucher-mismatch'));
    }
    if (
      Array.isArray(v.vouchers) &&
      (v.instrumentLimit === CONSUMABLE_SLOTS || v.instrumentLimit === CONSUMABLE_SLOTS + 1) &&
      v.instrumentLimit !== CONSUMABLE_SLOTS + (v.vouchers.includes('instrument-voucher') ? 1 : 0)
    ) {
      errors.push(msg('valid.instrument-limit-voucher-mismatch'));
    }
    // 星签：恰好两张（[小盲注, 大盲注]），id 合法且互不相同，状态合法
    const tags: unknown = v.skipTags;
    if (!Array.isArray(tags) || tags.length !== 2) {
      errors.push(msg('valid.skip-tags'));
    } else {
      const [first, second] = tags as [unknown, unknown];
      const validTag = (t: unknown, blindIndex: 0 | 1) =>
        isObj(t) && t.blindIndex === blindIndex && isSkipTagId(t.id) && typeof t.status === 'string' && TAG_STATUSES.has(t.status);
      if (!validTag(first, 0) || !validTag(second, 1) || !isObj(first) || !isObj(second) || first.id === second.id) errors.push(msg('valid.skip-tags'));
    }
    if (!isInt(v.tagRngState, -2147483648)) errors.push(msg('valid.tag-rng'));
  }
  const deckOk = cardList(v.deck, 'valid.f-deck', errors);
  const drawOk = cardList(v.drawPile, 'valid.f-draw-pile', errors);
  const handOk = cardList(v.hand, 'valid.f-hand', errors);
  const discOk = cardList(v.discardPile, 'valid.f-discard-pile', errors);
  if (deckOk && drawOk && handOk && discOk) {
    const all = [...(v.hand as Card[]), ...(v.drawPile as Card[]), ...(v.discardPile as Card[])];
    // 实例 uid 在牌组内唯一；手牌/抽牌堆/弃牌堆互不重复且都属于牌组
    const deckUids = (v.deck as Card[]).map((c) => c.uid);
    if (new Set(deckUids).size !== deckUids.length) errors.push(msg('valid.card-dup-in-deck'));
    if (new Set(all.map((c) => c.uid)).size !== all.length) errors.push(msg('valid.card-dup-in-piles'));
    const deckSet = new Set(deckUids);
    if (!all.every((c) => deckSet.has(c.uid))) errors.push(msg('valid.card-not-in-deck'));
  }
  if (!Array.isArray(v.playedThisAnte) || !v.playedThisAnte.every(isCardUid)) errors.push(msg('valid.played-this-ante'));
  if (!Array.isArray(v.handTypesThisRound) || !v.handTypesThisRound.every((t) => HAND_TYPES.has(t as string))) {
    errors.push(msg('valid.hand-types'));
  }
  // 12 个牌型等级齐全且 ≥1
  const levels = v.handLevels;
  if (!isObj(levels) || !HAND_TYPE_IDS.every((h) => isInt(levels[h], 1))) errors.push(msg('valid.hand-levels'));
  if (!isInt(v.handsLeft) || !isInt(v.discardsLeft) || !isInt(v.discardsUsed) || !isInt(v.handSize, 1)) {
    errors.push(msg('valid.round-counters'));
  }
  if (!isInt(v.roundScore)) errors.push(msg('valid.round-score'));
  if (!isInt(v.shopCount)) errors.push(msg('valid.shop-count'));
  const casketTypes = mode === 'v3' ? CASKET_TYPES_V3 : CASKET_TYPES_V2;
  if (v.shop !== null) {
    const sh = v.shop;
    const isObjOk = isObj(sh);
    const itemsOk = isObjOk && Array.isArray(sh.items) && sh.items.length === 2 && sh.items.every((it) => {
      if (!isObj(it) || typeof it.sold !== 'boolean') return false;
      if (it.kind === 'joker') return isJokerId(it.jokerId) && it.consumableId === null;
      if (it.kind === 'oracle' || it.kind === 'orbit') {
        return it.jokerId === null && isConsumableId(it.consumableId) && consumableDef(it.consumableId).kind === it.kind;
      }
      return false;
    });
    const casketsOk = isObjOk && Array.isArray(sh.caskets) && sh.caskets.length === 2 && sh.caskets.every((c) => {
      if (!isObj(c) || typeof c.sold !== 'boolean') return false;
      if (!casketTypes.includes(c.type as CasketType)) return false;
      return c.size === 'small' || c.size === 'large' || c.size === 'mega';
    });
    let packOk = true;
    if (isObjOk && sh.pack !== null) {
      const pk = sh.pack;
      if (!isObj(pk) || !casketTypes.includes(pk.type as CasketType)) {
        packOk = false;
      } else {
        const type = pk.type as CasketType;
        const options = Array.isArray(pk.options) ? pk.options : [];
        const sizeOk = pk.size === 'small' || pk.size === 'large' || pk.size === 'mega';
        const cards = options.filter((o) => isObj(o) && o.kind === 'card');
        // 牌面匣只有牌面选项且点数/花色互不重复；其它星匣没有牌面选项
        const kindOk = type === 'standard' ? cards.length === options.length : cards.length === 0;
        const faces = new Set(cards.map((o) => `${(o as Record<string, unknown>).rank}-${(o as Record<string, unknown>).suit}`));
        packOk =
          sizeOk &&
          options.length === CASKET_CHOICES[pk.size as keyof typeof CASKET_CHOICES] &&
          kindOk &&
          faces.size === cards.length &&
          options.every((o) => validPackOption(o, type));
      }
    }
    if (!isObjOk || !itemsOk || !casketsOk || !packOk || !isInt(sh.paidRerolls) || typeof sh.freeRerollUsed !== 'boolean') {
      errors.push(msg('valid.shop-state'));
    }
    // 阶段与开匣状态一致
    if (isObjOk && (v.phase === 'pack') !== (sh.pack !== null)) errors.push(msg('valid.pack-phase-mismatch'));
  } else if (v.phase === 'shop' || v.phase === 'pack') {
    errors.push(msg('valid.shop-missing'));
  }
  if (v.lastHand !== null) {
    const lh = v.lastHand;
    if (
      !isObj(lh) ||
      !HAND_TYPES.has(lh.handType as string) ||
      !isInt(lh.chips) ||
      !isInt(lh.mult) ||
      !isInt(lh.score) ||
      !Array.isArray(lh.scoringCardUids) ||
      !lh.scoringCardUids.every(isCardUid) ||
      !Array.isArray(lh.contributions) ||
      typeof lh.rejected !== 'boolean'
    ) {
      errors.push(msg('valid.last-hand'));
    }
  }
  if (v.forcedCardUid !== null && !isCardUid(v.forcedCardUid)) errors.push(msg('valid.forced-card'));
  if (typeof v.shadowFrondActive !== 'boolean') errors.push(msg('valid.shadow-frond'));
  if (v.scarletPrevUid !== null && !isInt(v.scarletPrevUid, 1)) errors.push(msg('valid.scarlet'));
  if (!isObj(v.stats) || !isInt(v.stats.handsPlayed) || !isInt(v.stats.blindsBeaten) || !isInt(v.stats.bestHandScore)) {
    errors.push(msg('valid.stats'));
  }
  if (!isInt(v.uidCounter)) errors.push(msg('valid.uid-counter'));
  if (!isInt(v.cardUidCounter, 1)) errors.push(msg('valid.card-uid-counter'));
  if (errors.length > 0) return { ok: false, reason: errors[0] as Message };
  const run = v as unknown as RunState;
  // 旧档缺省归一化：不改信封版本，不改其它字段
  return { ok: true, value: { ...run, deckId: run.deckId ?? DEFAULT_DECK, stakeId: run.stakeId ?? DEFAULT_STAKE } };
}

/** 校验当前（v3）对局 */
export function validateRun(v: unknown): ValidationResult<RunState> {
  return checkRun(v, 'v3');
}

/** 校验冻结的 v0.2 对局形状：四类星匣、星仪最多 2、契符槽 5；v3 字段不参与（迁移时忽略） */
export function validateRunV2(v: unknown): ValidationResult<RunState> {
  return checkRun(v, 'v2');
}

export function toEnvelope(run: RunState): SaveEnvelope {
  return { schema: SAVE_SCHEMA, version: SAVE_VERSION, run };
}

export function validateEnvelope(v: unknown): ValidationResult<SaveEnvelope> {
  if (!isObj(v)) return { ok: false, reason: msg('save.envelope-not-object') };
  if (v.schema !== SAVE_SCHEMA) return { ok: false, reason: msg('save.schema-mismatch') };
  if (v.version !== SAVE_VERSION) return { ok: false, reason: msg('save.version-unsupported') };
  const run = validateRun(v.run);
  if (!run.ok) return { ok: false, reason: msg('save.run-invalid', { detail: run.reason }) };
  return { ok: true, value: { schema: SAVE_SCHEMA, version: SAVE_VERSION, run: run.value } };
}

export type AcceptResult = { ok: true; envelope: SaveEnvelope; migrated: boolean; fromVersion: number } | { ok: false; reason: Message };

/**
 * 读取任一代信封并统一返回 version 3：
 * - v3 直接校验；
 * - v2 先按冻结的 v0.2 规则校验，再迁移为 v3 并再校验一次；
 * - v1 先按 v1 格式校验并迁移为 v2（冻结 v2 星匣权重），通过冻结 v2 校验后再迁移为 v3 并校验。
 * migrated 表示来源是旧档；fromVersion 是来源信封的版本。
 */
export function acceptEnvelope(v: unknown): AcceptResult {
  if (!isObj(v)) return { ok: false, reason: msg('save.envelope-not-object') };
  if (v.schema !== SAVE_SCHEMA) return { ok: false, reason: msg('save.schema-mismatch') };
  const finish = (run: unknown, fromVersion: number): AcceptResult => {
    const checked = validateRun(run);
    if (!checked.ok) {
      return { ok: false, reason: msg(fromVersion === SAVE_VERSION ? 'save.run-invalid' : 'save.migrate-failed', { detail: checked.reason }) };
    }
    return { ok: true, envelope: { schema: SAVE_SCHEMA, version: SAVE_VERSION, run: checked.value }, migrated: fromVersion !== SAVE_VERSION, fromVersion };
  };
  if (v.version === SAVE_V1_VERSION) {
    const old = validateRunV1(v.run);
    // 冻结的 v1 校验器（saveLegacy.ts）仍返回中文细节字符串：作为 detail 原样带入，英文界面按表翻译
    if (!old.ok) return { ok: false, reason: msg('save.run-invalid', { detail: old.reason }) };
    const mid = validateRunV2(migrateRunV1(old.value));
    if (!mid.ok) return { ok: false, reason: msg('save.migrate-failed-v1-v2', { detail: mid.reason }) };
    return finish(migrateRunV2(mid.value), SAVE_V1_VERSION);
  }
  if (v.version === SAVE_V2_VERSION) {
    const old = validateRunV2(v.run);
    if (!old.ok) return { ok: false, reason: msg('save.run-invalid', { detail: old.reason }) };
    return finish(migrateRunV2(old.value), SAVE_V2_VERSION);
  }
  if (v.version !== SAVE_VERSION) return { ok: false, reason: msg('save.version-unsupported') };
  return finish(v.run, SAVE_VERSION);
}

export function serializeSave(run: RunState): string {
  return JSON.stringify(toEnvelope(run));
}

/** 解析存档文本；失败返回原因 */
export function parseSave(text: string): ValidationResult<SaveEnvelope> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: msg('save.unparsable') };
  }
  return validateEnvelope(parsed);
}

/** 解析旧键（v1 / v2 的主档或备份）里的文本；旧信封会被迁移为 v3 */
export function readLegacySave(text: string): AcceptResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: msg('save.unparsable') };
  }
  return acceptEnvelope(parsed);
}
