// v0.1.0（存档信封 version 1）的对局格式：牌以「点数-花色」字符串为身份。
// 本模块只用于校验与迁移旧档，游戏逻辑一律面对 v2（牌实例 uid）。
import type { BossId, JokerId, Phase } from './types';
import { isBossId } from '../content/bosses';
import { isJokerId } from '../content/jokers';
import { HANDS } from '../content/hands';
import { MAX_ANTE } from '../content/constants';
import { labelRank, RANKS, SUITS } from './cards';

export const SAVE_V1_VERSION = 1;

export interface CardV1 {
  id: string;
  rank: number;
  suit: string;
}

export interface OwnedJokerV1 {
  uid: number;
  id: JokerId;
  disabled: boolean;
  faceDown: boolean;
}

export interface ShopOfferV1 {
  jokerId: JokerId;
  sold: boolean;
}

export interface ShopStateV1 {
  offers: ShopOfferV1[];
  paidRerolls: number;
  freeRerollUsed: boolean;
}

export interface RunStateV1 {
  schema: 'starpact-run';
  seed: string;
  rngState: number;
  phase: Phase;
  ante: number;
  blindIndex: 0 | 1 | 2;
  bossId: BossId;
  bossAppearances: Partial<Record<BossId, number>>;
  money: number;
  jokers: OwnedJokerV1[];
  jokerLimit: number;
  deck: CardV1[];
  drawPile: CardV1[];
  hand: CardV1[];
  discardPile: CardV1[];
  playedThisAnte: string[];
  handTypesThisRound: string[];
  handsLeft: number;
  discardsLeft: number;
  discardsUsed: number;
  handSize: number;
  roundScore: number;
  shop: ShopStateV1 | null;
  /** v0.1.0 的上一手：只有牌型、筹码、倍率与分数，没有逐来源明细 */
  lastHand: { handType: string; chips: number; mult: number; score: number } | null;
  forcedCardId: string | null;
  shadowFrondActive: boolean;
  scarletPrevUid: number | null;
  stats: { handsPlayed: number; blindsBeaten: number; bestHandScore: number };
  uidCounter: number;
}

const PHASES: readonly Phase[] = ['blind-select', 'round', 'cashout', 'shop', 'victory', 'defeat'];
const HAND_TYPES = new Set<string>(HANDS.map((h) => h.id));

export type ValidationResultV1<T> = { ok: true; value: T } | { ok: false; reason: string };

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isInt(v: unknown, min = 0): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min;
}

function isCardIdV1(id: unknown): id is string {
  if (typeof id !== 'string') return false;
  const sep = id.indexOf('-');
  if (sep < 0) return false;
  return labelRank(id.slice(0, sep)) !== null && (SUITS as readonly string[]).includes(id.slice(sep + 1));
}

function validCardV1(v: unknown): v is CardV1 {
  if (!isObj(v)) return false;
  const { id, rank, suit } = v;
  if (!isCardIdV1(id)) return false;
  const sep = (id as string).indexOf('-');
  return labelRank((id as string).slice(0, sep)) === rank && (id as string).slice(sep + 1) === suit;
}

function cardListV1(v: unknown, field: string, errors: string[]): v is CardV1[] {
  if (!Array.isArray(v)) {
    errors.push(`${field} 不是数组`);
    return false;
  }
  for (const c of v) {
    if (!validCardV1(c)) {
      errors.push(`${field} 含非法牌`);
      return false;
    }
  }
  return true;
}

/** 校验 v1 对局的结构与 id 合法性（与 v0.1.0 的 validateRun 等价） */
export function validateRunV1(v: unknown): ValidationResultV1<RunStateV1> {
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
  const deckOk = cardListV1(v.deck, '牌组', errors);
  const drawOk = cardListV1(v.drawPile, '抽牌堆', errors);
  const handOk = cardListV1(v.hand, '手牌', errors);
  const discOk = cardListV1(v.discardPile, '弃牌堆', errors);
  if (deckOk && drawOk && handOk && discOk) {
    const all = [...(v.hand as CardV1[]), ...(v.drawPile as CardV1[]), ...(v.discardPile as CardV1[])];
    if (new Set(all.map((c) => c.id)).size !== all.length) errors.push('手牌/抽牌堆/弃牌堆中有重复牌');
    const deckIds = new Set((v.deck as CardV1[]).map((c) => c.id));
    if (!all.every((c) => deckIds.has(c.id))) errors.push('存在不在牌组中的牌');
  }
  if (!Array.isArray(v.playedThisAnte) || !v.playedThisAnte.every((id) => isCardIdV1(id))) errors.push('本底注出牌记录非法');
  if (!Array.isArray(v.handTypesThisRound) || !v.handTypesThisRound.every((t) => HAND_TYPES.has(t as string))) {
    errors.push('本回合牌型记录非法');
  }
  if (!isInt(v.handsLeft) || !isInt(v.discardsLeft) || !isInt(v.discardsUsed) || !isInt(v.handSize, 1)) {
    errors.push('出牌/弃牌/手牌上限非法');
  }
  if (!isInt(v.roundScore)) errors.push('回合分数非法');
  if (v.shop !== null) {
    if (
      !isObj(v.shop) ||
      !Array.isArray(v.shop.offers) ||
      !v.shop.offers.every((o) => isObj(o) && isJokerId(o.jokerId) && typeof o.sold === 'boolean') ||
      !isInt(v.shop.paidRerolls) ||
      typeof v.shop.freeRerollUsed !== 'boolean'
    ) {
      errors.push('商店状态非法');
    }
  }
  if (v.lastHand !== null) {
    const lh = v.lastHand;
    if (!isObj(lh) || !HAND_TYPES.has(lh.handType as string) || !isInt(lh.chips) || !isInt(lh.mult) || !isInt(lh.score)) {
      errors.push('上一手记录非法');
    }
  }
  if (v.forcedCardId !== null && !isCardIdV1(v.forcedCardId)) errors.push('强制牌非法');
  if (typeof v.shadowFrondActive !== 'boolean') errors.push('幽叶状态非法');
  if (v.scarletPrevUid !== null && !isInt(v.scarletPrevUid, 1)) errors.push('绯心状态非法');
  if (!isObj(v.stats) || !isInt(v.stats.handsPlayed) || !isInt(v.stats.blindsBeaten) || !isInt(v.stats.bestHandScore)) {
    errors.push('统计非法');
  }
  if (!isInt(v.uidCounter)) errors.push('uid 计数器非法');
  if (errors.length > 0) return { ok: false, reason: errors[0] as string };
  return { ok: true, value: v as unknown as RunStateV1 };
}

export const V1_HAND_TYPES = HAND_TYPES;
export { isCardIdV1, RANKS };
