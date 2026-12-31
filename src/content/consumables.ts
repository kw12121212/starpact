// 星仪（消耗牌）内容表：星轨（升级牌型）、星谕（牌面改造与操作）、星变（只从星变匣获得）。
// 全部名称与文案原创；id 用原创英文短语，不与任何商业游戏的牌名重合。
import type { ConsumableId, HandTypeId } from '../engine/types';

export type { ConsumableId } from '../engine/types';

export type ConsumableKind = 'orbit' | 'oracle' | 'mutation';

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
  // —— 星谕 ——
  { id: 'forge-star', kind: 'oracle', name: '铸星', cost: 3, desc: '选择 1–2 张手牌：附魔覆盖为炽核。', targets: { min: 1, max: 2 }, roundOnly: false, hand: null },
  { id: 'spark-flame', kind: 'oracle', name: '点焰', cost: 3, desc: '选择 1–2 张手牌：附魔覆盖为流彩。', targets: { min: 1, max: 2 }, roundOnly: false, hand: null },
  { id: 'melt-form', kind: 'oracle', name: '融相', cost: 3, desc: '选择 1–2 张手牌：附魔覆盖为万华。', targets: { min: 1, max: 2 }, roundOnly: false, hand: null },
  { id: 'night-watch', kind: 'oracle', name: '守夜', cost: 3, desc: '选择 1–2 张手牌：附魔覆盖为铁星。', targets: { min: 1, max: 2 }, roundOnly: false, hand: null },
  { id: 'gather-gold', kind: 'oracle', name: '聚金', cost: 3, desc: '选择 1–2 张手牌：附魔覆盖为岁金。', targets: { min: 1, max: 2 }, roundOnly: false, hand: null },
  { id: 'split-crystal', kind: 'oracle', name: '裂晶', cost: 3, desc: '选择 1 张手牌：附魔覆盖为琉璃。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'frost-etch', kind: 'oracle', name: '霜刻', cost: 4, desc: '选择 1 张手牌：星印覆盖为霜印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'flame-etch', kind: 'oracle', name: '焰刻', cost: 4, desc: '选择 1 张手牌：星印覆盖为焰印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'rainbow-etch', kind: 'oracle', name: '虹刻', cost: 4, desc: '选择 1 张手牌：星印覆盖为虹印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'star-fall', kind: 'oracle', name: '星陨', cost: 3, desc: '选择 1 张手牌：从牌组移除并获得 $3。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'guide-star', kind: 'oracle', name: '引航', cost: 4, desc: '随机使 1 个牌型等级 +1。', targets: null, roundOnly: false, hand: null },
  { id: 'mirror-shade', kind: 'oracle', name: '镜影', cost: 5, desc: '选择 1 张手牌：复制一张同点数同花色、无附魔无星印的副本加入牌组，置于抽牌堆末尾。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  // 星谕（v0.7 新增）
  { id: 'dual-etch', kind: 'oracle', name: '双刻', cost: 4, desc: '选择 1 张手牌：附魔覆盖为流彩、星印覆盖为霜印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'star-condense', kind: 'oracle', name: '凝星', cost: 3, desc: '选择 1 张手牌：附魔覆盖为炽核、星印覆盖为虹印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'star-engrave', kind: 'oracle', name: '铭星', cost: 4, desc: '选择 1–2 张手牌：星印覆盖为焰印。', targets: { min: 1, max: 2 }, roundOnly: false, hand: null },
  // 星谕（v0.9 新增）
  { id: 'gilded-frost', kind: 'oracle', name: '霜金', cost: 4, desc: '选择 1 张手牌：附魔覆盖为岁金、星印覆盖为霜印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'iron-flame', kind: 'oracle', name: '铁焰', cost: 4, desc: '选择 1 张手牌：附魔覆盖为铁星、星印覆盖为焰印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'glass-frost', kind: 'oracle', name: '璃霜', cost: 4, desc: '选择 1 张手牌：附魔覆盖为琉璃、星印覆盖为霜印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'flamehue', kind: 'oracle', name: '焰彩', cost: 4, desc: '选择 1 张手牌：附魔覆盖为流彩、星印覆盖为焰印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  // —— 星变 ——
  { id: 'myriad-form', kind: 'mutation', name: '万象', cost: 5, desc: '选择 1–2 张手牌：附魔覆盖为万华，并各随机获得霜印、焰印、虹印之一。', targets: { min: 1, max: 2 }, roundOnly: false, hand: null },
  { id: 'star-cluster', kind: 'mutation', name: '星群', cost: 5, desc: '随机使 2 个不同牌型等级各 +1。', targets: null, roundOnly: false, hand: null },
  { id: 'void-return', kind: 'mutation', name: '归墟', cost: 5, desc: '选择 1–2 张手牌：从牌组移除，每张获得 $4。', targets: { min: 1, max: 2 }, roundOnly: false, hand: null },
  { id: 'quench-star', kind: 'mutation', name: '淬星', cost: 5, desc: '选择 1 张手牌：附魔覆盖为琉璃、星印覆盖为虹印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'spirit-gather', kind: 'mutation', name: '聚灵', cost: 5, desc: '获得 1 张随机星轨放入空槽。', targets: null, roundOnly: false, hand: null },
  { id: 'bounty', kind: 'mutation', name: '丰饶', cost: 5, desc: '获得 $6。', targets: null, roundOnly: false, hand: null },
  { id: 'time-extend', kind: 'mutation', name: '续时', cost: 5, desc: '仅对局中：本回合剩余出牌次数 +1。', targets: null, roundOnly: true, hand: null },
  { id: 'star-mantle', kind: 'mutation', name: '星衣', cost: 5, desc: '选择 1–3 张手牌：各随机获得霜印、焰印、虹印之一。', targets: { min: 1, max: 3 }, roundOnly: false, hand: null },
  // 星变（v0.7 新增）
  { id: 'star-return', kind: 'mutation', name: '回星', cost: 5, desc: '仅对局中：本回合剩余弃牌次数 +1（绝响下不可使用）。', targets: null, roundOnly: true, hand: null },
  { id: 'star-cast', kind: 'mutation', name: '星铸', cost: 5, desc: '选择 1 张手牌：附魔覆盖为岁金、星印覆盖为虹印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'star-surge', kind: 'mutation', name: '星溢', cost: 5, desc: '获得 $4，并随机使 1 个牌型等级 +1。', targets: null, roundOnly: false, hand: null },
  // 星变（v0.9 新增）
  { id: 'flow-weave', kind: 'mutation', name: '流衣', cost: 5, desc: '选择 1–2 张手牌：附魔覆盖为流彩，并各随机获得霜印、焰印、虹印之一。', targets: { min: 1, max: 2 }, roundOnly: false, hand: null },
  { id: 'star-offering', kind: 'mutation', name: '献星', cost: 5, desc: '选择 1 张手牌：从牌组移除并获得 $5。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
  { id: 'iron-weave', kind: 'mutation', name: '铁衣', cost: 5, desc: '选择 1–2 张手牌：附魔覆盖为铁星，并各随机获得霜印、焰印、虹印之一。', targets: { min: 1, max: 2 }, roundOnly: false, hand: null },
  { id: 'glassflame', kind: 'mutation', name: '璃焰', cost: 5, desc: '选择 1 张手牌：附魔覆盖为琉璃、星印覆盖为焰印。', targets: { min: 1, max: 1 }, roundOnly: false, hand: null },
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
