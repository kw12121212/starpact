import type { HandLevels, HandTypeId } from '../engine/types';
export type { HandLevels } from '../engine/types';

export interface HandDef {
  id: HandTypeId;
  name: string;
  /** 等级 1 的基础筹码与倍率 */
  baseChips: number;
  baseMult: number;
  /** 每升 1 级增加的筹码与倍率 */
  chipsPerLevel: number;
  multPerLevel: number;
}

/** 顺序即判定优先级：从高到低 */
export const HANDS: readonly HandDef[] = [
  { id: 'flush-five', name: '同花五条', baseChips: 160, baseMult: 16, chipsPerLevel: 50, multPerLevel: 3 },
  { id: 'flush-house', name: '同花葫芦', baseChips: 140, baseMult: 14, chipsPerLevel: 40, multPerLevel: 4 },
  { id: 'five-of-a-kind', name: '五条', baseChips: 120, baseMult: 12, chipsPerLevel: 35, multPerLevel: 3 },
  { id: 'straight-flush', name: '同花顺', baseChips: 100, baseMult: 8, chipsPerLevel: 40, multPerLevel: 4 },
  { id: 'four-of-a-kind', name: '四条', baseChips: 60, baseMult: 7, chipsPerLevel: 30, multPerLevel: 3 },
  { id: 'full-house', name: '葫芦', baseChips: 40, baseMult: 4, chipsPerLevel: 25, multPerLevel: 2 },
  { id: 'flush', name: '同花', baseChips: 35, baseMult: 4, chipsPerLevel: 15, multPerLevel: 2 },
  { id: 'straight', name: '顺子', baseChips: 30, baseMult: 4, chipsPerLevel: 30, multPerLevel: 3 },
  { id: 'three-of-a-kind', name: '三条', baseChips: 30, baseMult: 3, chipsPerLevel: 20, multPerLevel: 2 },
  { id: 'two-pair', name: '两对', baseChips: 20, baseMult: 2, chipsPerLevel: 20, multPerLevel: 1 },
  { id: 'pair', name: '一对', baseChips: 10, baseMult: 2, chipsPerLevel: 15, multPerLevel: 1 },
  { id: 'high-card', name: '高牌', baseChips: 5, baseMult: 1, chipsPerLevel: 10, multPerLevel: 1 },
];

const HAND_BY_ID = new Map(HANDS.map((h) => [h.id, h]));

export function handDef(id: HandTypeId): HandDef {
  const def = HAND_BY_ID.get(id);
  if (!def) {
    throw new Error(`未知牌型：${id}`);
  }
  return def;
}

/** 按等级取基础筹码与倍率 */
export function handBase(id: HandTypeId, level = 1): { chips: number; mult: number } {
  const def = handDef(id);
  const steps = Math.max(0, level - 1);
  return {
    chips: def.baseChips + def.chipsPerLevel * steps,
    mult: def.baseMult + def.multPerLevel * steps,
  };
}

export const HAND_TYPE_IDS: readonly HandTypeId[] = HANDS.map((h) => h.id);

export function initialHandLevels(): HandLevels {
  const levels = {} as HandLevels;
  for (const h of HANDS) levels[h.id] = 1;
  return levels;
}
