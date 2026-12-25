// 存档信封与校验（纯函数，不碰存储）。
import type { Card, Phase, RunState, SaveEnvelope } from './types';
import { isCardUid, isValidFace } from './cards';
import { isEdition, isEnhancement } from './cardMods';
import { isBossId } from '../content/bosses';
import { isJokerId } from '../content/jokers';
import { isConsumableId, consumableDef } from '../content/consumables';
import { CASKET_CHOICES } from './shop';
import { HANDS, HAND_TYPE_IDS } from '../content/hands';
import { MAX_ANTE } from '../content/constants';
import { SAVE_V1_VERSION, validateRunV1 } from './saveLegacy';
import { migrateRunV1 } from './saveMigrate';

export const SAVE_SCHEMA = 'starpact-save';
/** 当前存档信封版本（v0.2 起）；v0.1.0 的存档为 version 1，读取时自动迁移 */
export const SAVE_VERSION = 2;

const PHASES: readonly Phase[] = ['blind-select', 'round', 'cashout', 'shop', 'pack', 'victory', 'defeat'];
const HAND_TYPES = new Set<string>(HANDS.map((h) => h.id));

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; reason: string };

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

function cardList(v: unknown, field: string, errors: string[]): v is Card[] {
  if (!Array.isArray(v)) {
    errors.push(`${field} 不是数组`);
    return false;
  }
  let ok = true;
  for (const c of v) {
    if (!validCard(c)) {
      ok = false;
    errors.push(`${field} 含非法牌（实例 uid 或牌面）`);
      break;
    }
  }
  return ok;
}

/** 校验 RunState 的结构与 id 合法性 */
export function validateRun(v: unknown): ValidationResult<RunState> {
  const errors: string[] = [];
  if (!isObj(v)) return { ok: false, reason: '对局不是对象' };
  if (v.schema !== 'starpact-run') errors.push('对局 schema 不匹配');
  if (typeof v.seed !== 'string' || !v.seed) errors.push('种子非法');
  if (!isInt(v.rngState, -2147483648)) errors.push('随机数状态非法');
  if (!PHASES.includes(v.phase as Phase)) errors.push('阶段非法');
  if (!isInt(v.ante, 1) || v.ante > MAX_ANTE) errors.push('底注非法');
  if (![0, 1, 2].includes(v.blindIndex as number)) errors.push('盲注非法');
  if (!isBossId(v.bossId)) errors.push('星蚀 id 非法');
  if (!isObj(v.bossAppearances) || !Object.entries(v.bossAppearances).every(([k, n]) => isBossId(k) && isInt(n))) {
    errors.push('星蚀出场记录非法');
  }
  if (!isInt(v.money)) errors.push('星币非法');
  if (!Array.isArray(v.jokers) || v.jokers.length > 100) {
    errors.push('契符列表非法');
  } else {
    const uids = new Set<number>();
    for (const j of v.jokers) {
      if (!isObj(j) || !isInt(j.uid, 1) || !isJokerId(j.id) || typeof j.disabled !== 'boolean' || typeof j.faceDown !== 'boolean') {
        errors.push('契符条目非法');
        break;
      }
      if (uids.has(j.uid)) {
        errors.push('契符 uid 重复');
        break;
      }
      uids.add(j.uid);
    }
  }
  if (!isInt(v.jokerLimit, 1)) errors.push('契符槽数非法');
  // 星仪：最多 2 个，uid 唯一且 ≥1，id 合法
  if (!Array.isArray(v.instruments) || v.instruments.length > 2) {
    errors.push('星仪槽非法');
  } else {
    const seen = new Set<number>();
    for (const i of v.instruments) {
      if (!isObj(i) || !isInt(i.uid, 1) || !isConsumableId(i.id) || seen.has(i.uid)) {
        errors.push('星仪条目非法');
        break;
      }
      seen.add(i.uid);
    }
  }
  if (!isInt(v.instrumentCounter)) errors.push('星仪计数器非法');
  const deckOk = cardList(v.deck, '牌组', errors);
  const drawOk = cardList(v.drawPile, '抽牌堆', errors);
  const handOk = cardList(v.hand, '手牌', errors);
  const discOk = cardList(v.discardPile, '弃牌堆', errors);
  if (deckOk && drawOk && handOk && discOk) {
    const all = [...(v.hand as Card[]), ...(v.drawPile as Card[]), ...(v.discardPile as Card[])];
    // 实例 uid 在牌组内唯一；手牌/抽牌堆/弃牌堆互不重复且都属于牌组
    const deckUids = (v.deck as Card[]).map((c) => c.uid);
    if (new Set(deckUids).size !== deckUids.length) errors.push('牌组中有重复的牌实例');
    if (new Set(all.map((c) => c.uid)).size !== all.length) errors.push('手牌/抽牌堆/弃牌堆中有重复牌实例');
    const deckSet = new Set(deckUids);
    if (!all.every((c) => deckSet.has(c.uid))) errors.push('存在不在牌组中的牌');
  }
  if (!Array.isArray(v.playedThisAnte) || !v.playedThisAnte.every(isCardUid)) errors.push('本底注出牌记录非法');
  if (!Array.isArray(v.handTypesThisRound) || !v.handTypesThisRound.every((t) => HAND_TYPES.has(t as string))) {
    errors.push('本回合牌型记录非法');
  }
  // 12 个牌型等级齐全且 ≥1
  const levels = v.handLevels;
  if (!isObj(levels) || !HAND_TYPE_IDS.every((h) => isInt(levels[h], 1))) errors.push('牌型等级非法');
  if (!isInt(v.handsLeft) || !isInt(v.discardsLeft) || !isInt(v.discardsUsed) || !isInt(v.handSize, 1)) {
    errors.push('出牌/弃牌/手牌上限非法');
  }
  if (!isInt(v.roundScore)) errors.push('回合分数非法');
  if (!isInt(v.shopCount)) errors.push('商店计数非法');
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
      if (c.type !== 'orbit' && c.type !== 'oracle' && c.type !== 'mutation' && c.type !== 'joker') return false;
      return c.size === 'small' || c.size === 'large' || c.size === 'mega';
    });
    let packOk = true;
    if (isObjOk && sh.pack !== null) {
      const pk = sh.pack;
      packOk =
        isObj(pk) &&
        (pk.type === 'orbit' || pk.type === 'oracle' || pk.type === 'mutation' || pk.type === 'joker') &&
        (pk.size === 'small' || pk.size === 'large' || pk.size === 'mega') &&
        Array.isArray(pk.options) &&
        pk.options.length === CASKET_CHOICES[pk.size] &&
        pk.options.every((o) =>
          isObj(o) && (o.kind === 'joker' ? isJokerId(o.jokerId) : o.kind === 'consumable' && isConsumableId(o.consumableId)),
        );
    }
    if (!isObjOk || !itemsOk || !casketsOk || !packOk || !isInt(sh.paidRerolls) || typeof sh.freeRerollUsed !== 'boolean') {
      errors.push('商店状态非法');
    }
    // 阶段与开匣状态一致
    if (isObjOk && (v.phase === 'pack') !== (sh.pack !== null)) errors.push('开匣阶段与状态不一致');
  } else if (v.phase === 'shop' || v.phase === 'pack') {
    errors.push('商店阶段缺少商店状态');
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
      errors.push('上一手记录非法');
    }
  }
  if (v.forcedCardUid !== null && !isCardUid(v.forcedCardUid)) errors.push('强制牌非法');
  if (typeof v.shadowFrondActive !== 'boolean') errors.push('幽叶状态非法');
  if (v.scarletPrevUid !== null && !isInt(v.scarletPrevUid, 1)) errors.push('绯心状态非法');
  if (!isObj(v.stats) || !isInt(v.stats.handsPlayed) || !isInt(v.stats.blindsBeaten) || !isInt(v.stats.bestHandScore)) {
    errors.push('统计非法');
  }
  if (!isInt(v.uidCounter)) errors.push('uid 计数器非法');
  if (!isInt(v.cardUidCounter, 1)) errors.push('牌实例计数器非法');
  if (errors.length > 0) return { ok: false, reason: errors[0] as string };
  return { ok: true, value: v as unknown as RunState };
}

export function toEnvelope(run: RunState): SaveEnvelope {
  return { schema: SAVE_SCHEMA, version: SAVE_VERSION, run };
}

export function validateEnvelope(v: unknown): ValidationResult<SaveEnvelope> {
  if (!isObj(v)) return { ok: false, reason: '存档不是对象' };
  if (v.schema !== SAVE_SCHEMA) return { ok: false, reason: '存档 schema 不匹配' };
  if (v.version !== SAVE_VERSION) return { ok: false, reason: '存档版本不支持' };
  const run = validateRun(v.run);
  if (!run.ok) return { ok: false, reason: `对局数据非法：${run.reason}` };
  return { ok: true, value: { schema: SAVE_SCHEMA, version: SAVE_VERSION, run: run.value } };
}

export type AcceptResult = { ok: true; envelope: SaveEnvelope; migrated: boolean } | { ok: false; reason: string };

/**
 * 读取任一代信封：v2 直接校验；v1 先按 v1 格式校验并迁移为 v2，再校验一次。
 * 返回的 envelope 恒为 version 2；migrated 表示来源是 v1 旧档。
 */
export function acceptEnvelope(v: unknown): AcceptResult {
  if (!isObj(v)) return { ok: false, reason: '存档不是对象' };
  if (v.schema !== SAVE_SCHEMA) return { ok: false, reason: '存档 schema 不匹配' };
  if (v.version === SAVE_V1_VERSION) {
    const old = validateRunV1(v.run);
    if (!old.ok) return { ok: false, reason: `对局数据非法：${old.reason}` };
    const run = validateRun(migrateRunV1(old.value));
    if (!run.ok) return { ok: false, reason: `旧存档迁移失败：${run.reason}` };
    return { ok: true, envelope: { schema: SAVE_SCHEMA, version: SAVE_VERSION, run: run.value }, migrated: true };
  }
  if (v.version !== SAVE_VERSION) return { ok: false, reason: '存档版本不支持' };
  const run = validateRun(v.run);
  if (!run.ok) return { ok: false, reason: `对局数据非法：${run.reason}` };
  return { ok: true, envelope: { schema: SAVE_SCHEMA, version: SAVE_VERSION, run: run.value }, migrated: false };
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
    return { ok: false, reason: '存档无法解析' };
  }
  return validateEnvelope(parsed);
}

/** 解析本地旧键（v1 主档/备份）里的文本；v1 信封会被迁移为 v2 */
export function readLegacySave(text: string): AcceptResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: '存档无法解析' };
  }
  return acceptEnvelope(parsed);
}
