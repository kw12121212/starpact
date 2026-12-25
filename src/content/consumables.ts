// 星仪（消耗牌）内容表：星轨（升级牌型）、星谕（牌面改造与操作）、星变（只从星变匣获得）。
// 全部名称与文案原创；id 用原创英文短语，不与任何商业游戏的牌名重合。
import type { HandTypeId } from '../engine/types';

export type ConsumableKind = 'orbit' | 'oracle' | 'mutation';

export type ConsumableId =
  // 星轨：12 个牌型各 1 张
  | 'lone-star'
  | 'twin-birth'
  | 'co-shine'
  | 'tri-star'
  | 'flow-order'
  | 'even-glow'
  | 'full-hall'
  | 'four-signs'
  | 'silver-river'
  | 'five-lights'
  | 'canopy'
  | 'sky-vault';

export interface ConsumableDef {
  id: ConsumableId;
  kind: ConsumableKind;
  name: string;
  /** 购买价；出售得 max(1, floor(cost/2)) */
  cost: number;
  desc: string;
  /** 需要的手牌目标数范围；无目标为 null */
  targets: { min: number; max: number } | null;
  /** 仅对局阶段可用 */
  roundOnly: boolean;
  /** 星轨：对应的牌型 */
  hand: HandTypeId | null;
}

export const CONSUMABLE_KIND_NAME: Record<ConsumableKind, string> = {
  orbit: '星轨',
  oracle: '星谕',
  mutation: '星变',
};

/** 星仪槽数量 */
export const CONSUMABLE_SLOTS = 2;

export const CONSUMABLES: readonly ConsumableDef[] = [
  { id: 'lone-star', kind: 'orbit', name: '孤星', cost: 3, desc: '高牌等级 +1。', targets: null, roundOnly: false, hand: 'high-card' },
  { id: 'twin-birth', kind: 'orbit', name: '双生', cost: 3, desc: '一对等级 +1。', targets: null, roundOnly: false, hand: 'pair' },
  { id: 'co-shine', kind: 'orbit', name: '并曜', cost: 3, desc: '两对等级 +1。', targets: null, roundOnly: false, hand: 'two-pair' },
  { id: 'tri-star', kind: 'orbit', name: '三辰', cost: 3, desc: '三条等级 +1。', targets: null, roundOnly: false, hand: 'three-of-a-kind' },
  { id: 'flow-order', kind: 'orbit', name: '流序', cost: 3, desc: '顺子等级 +1。', targets: null, roundOnly: false, hand: 'straight' },
  { id: 'even-glow', kind: 'orbit', name: '齐辉', cost: 3, desc: '同花等级 +1。', targets: null, roundOnly: false, hand: 'flush' },
  { id: 'full-hall', kind: 'orbit', name: '满堂', cost: 3, desc: '葫芦等级 +1。', targets: null, roundOnly: false, hand: 'full-house' },
  { id: 'four-signs', kind: 'orbit', name: '四象', cost: 3, desc: '四条等级 +1。', targets: null, roundOnly: false, hand: 'four-of-a-kind' },
  { id: 'silver-river', kind: 'orbit', name: '银河', cost: 3, desc: '同花顺等级 +1。', targets: null, roundOnly: false, hand: 'straight-flush' },
  { id: 'five-lights', kind: 'orbit', name: '五曜', cost: 3, desc: '五条等级 +1。', targets: null, roundOnly: false, hand: 'five-of-a-kind' },
  { id: 'canopy', kind: 'orbit', name: '华盖', cost: 3, desc: '同花葫芦等级 +1。', targets: null, roundOnly: false, hand: 'flush-house' },
  { id: 'sky-vault', kind: 'orbit', name: '天穹', cost: 3, desc: '同花五条等级 +1。', targets: null, roundOnly: false, hand: 'flush-five' },
];

const BY_ID = new Map<ConsumableId, ConsumableDef>(CONSUMABLES.map((c) => [c.id, c]));
const VALID_IDS = new Set<string>(CONSUMABLES.map((c) => c.id));

export function consumableDef(id: ConsumableId): ConsumableDef {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`未知星仪：${id}`);
  return def;
}

export function isConsumableId(v: unknown): v is ConsumableId {
  return typeof v === 'string' && VALID_IDS.has(v);
}

export function consumablesOfKind(kind: ConsumableKind): readonly ConsumableDef[] {
  return CONSUMABLES.filter((c) => c.kind === kind);
}

/** 出售价：max(1, floor(购买价/2)) */
export function consumableSellPrice(cost: number): number {
  return Math.max(1, Math.floor(cost / 2));
}
