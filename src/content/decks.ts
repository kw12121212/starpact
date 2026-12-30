// v0.7 牌组与难度档（Stakes）：新局前可选，全部开局可选、无需解锁。
// 修正只改变起始星币与每轮出牌 / 弃牌的基础次数、小盲 / 大盲奖励；牌面构成、牌型、契符、星券、星匣与商店规则不变。
// id 稳定（随存档保存），中文以本表为唯一来源，英文见 i18n/content.en.ts。
import type { DeckId, StakeId } from '../engine/types';

export interface DeckDef {
  id: DeckId;
  name: string;
  /** 一句效果说明 */
  desc: string;
  /** 起始星币修正（基础 $4） */
  startMoneyBonus: number;
  /** 每轮出牌次数修正（基础 4，最低 1；银针下固定 1） */
  handsPerRoundBonus: number;
  /** 每轮弃牌次数修正（基础 3，最低 1；绝响下固定 0） */
  discardsPerRoundBonus: number;
}

export interface StakeDef {
  id: StakeId;
  name: string;
  desc: string;
  /** 小盲 / 大盲注奖励修正（星蚀与终局奖励不变） */
  blindRewardBonus: number;
  /** 每轮出牌次数修正（当前各档均为 0；公式保留以便扩展） */
  handsPerRoundBonus: number;
  /** 每轮弃牌次数修正（长夜 −1；绝响下仍固定 0） */
  discardsPerRoundBonus: number;
}

export const DECKS: readonly DeckDef[] = [
  { id: 'base', name: '基础', desc: '无修正。', startMoneyBonus: 0, handsPerRoundBonus: 0, discardsPerRoundBonus: 0 },
  { id: 'headstart', name: '启程', desc: '起始星币 $8。', startMoneyBonus: 4, handsPerRoundBonus: 0, discardsPerRoundBonus: 0 },
  { id: 'margin', name: '余裕', desc: '每轮弃牌次数 +1。', startMoneyBonus: 0, handsPerRoundBonus: 0, discardsPerRoundBonus: 1 },
  { id: 'loop', name: '回环', desc: '每轮出牌次数 +1。', startMoneyBonus: 0, handsPerRoundBonus: 1, discardsPerRoundBonus: 0 },
];

export const STAKES: readonly StakeDef[] = [
  { id: 'standard', name: '标准', desc: '无修正。', blindRewardBonus: 0, handsPerRoundBonus: 0, discardsPerRoundBonus: 0 },
  { id: 'headwind', name: '逆风', desc: '小盲注与大盲注的奖励各 −$1。', blindRewardBonus: -1, handsPerRoundBonus: 0, discardsPerRoundBonus: 0 },
  { id: 'long-night', name: '长夜', desc: '含逆风修正；每轮弃牌次数 −1。', blindRewardBonus: -1, handsPerRoundBonus: 0, discardsPerRoundBonus: -1 },
];

export const DEFAULT_DECK: DeckId = 'base';
export const DEFAULT_STAKE: StakeId = 'standard';

const DECK_BY_ID = new Map(DECKS.map((d) => [d.id, d]));
const STAKE_BY_ID = new Map(STAKES.map((s) => [s.id, s]));
const DECK_IDS = new Set<string>(DECKS.map((d) => d.id));
const STAKE_IDS = new Set<string>(STAKES.map((s) => s.id));

export function deckDef(id: DeckId): DeckDef {
  const def = DECK_BY_ID.get(id);
  if (!def) throw new Error(`未知牌组：${id}`);
  return def;
}

export function stakeDef(id: StakeId): StakeDef {
  const def = STAKE_BY_ID.get(id);
  if (!def) throw new Error(`未知难度：${id}`);
  return def;
}

export function isDeckId(v: unknown): v is DeckId {
  return typeof v === 'string' && DECK_IDS.has(v);
}

export function isStakeId(v: unknown): v is StakeId {
  return typeof v === 'string' && STAKE_IDS.has(v);
}

export function deckModifiers(id: DeckId): Pick<DeckDef, 'startMoneyBonus' | 'handsPerRoundBonus' | 'discardsPerRoundBonus'> {
  const d = deckDef(id);
  return { startMoneyBonus: d.startMoneyBonus, handsPerRoundBonus: d.handsPerRoundBonus, discardsPerRoundBonus: d.discardsPerRoundBonus };
}

export function stakeModifiers(id: StakeId): Pick<StakeDef, 'blindRewardBonus' | 'handsPerRoundBonus' | 'discardsPerRoundBonus'> {
  const s = stakeDef(id);
  return { blindRewardBonus: s.blindRewardBonus, handsPerRoundBonus: s.handsPerRoundBonus, discardsPerRoundBonus: s.discardsPerRoundBonus };
}

/** 起始星币 = 基础 $4 + 牌组修正（启程 +4 → $8） */
export function startMoneyFor(deckId: DeckId): number {
  return 4 + deckModifiers(deckId).startMoneyBonus;
}
