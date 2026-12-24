import type { BlindKind } from '../engine/types';

/** 底注 1–8 的基础门槛 */
export const ANTE_BASE: readonly number[] = [300, 800, 2000, 5000, 11000, 20000, 35000, 50000];

export interface BlindDef {
  kind: BlindKind;
  name: string;
  /** 小盲/大盲门槛倍率；Boss 的倍率取自其定义 */
  mult: number;
  reward: number;
}

export const BLINDS: readonly BlindDef[] = [
  { kind: 'small', name: '小盲注', mult: 1, reward: 3 },
  { kind: 'big', name: '大盲注', mult: 1.5, reward: 4 },
  { kind: 'boss', name: '星蚀', mult: 2, reward: 5 },
];

export const FINAL_BOSS_REWARD = 8;

export function anteBase(ante: number): number {
  const value = ANTE_BASE[ante - 1];
  if (value === undefined) {
    throw new Error(`底注超出范围：${ante}`);
  }
  return value;
}

export function blindDef(blindIndex: 0 | 1 | 2): BlindDef {
  const def = BLINDS[blindIndex];
  if (!def) {
    throw new Error(`盲注超出范围：${blindIndex}`);
  }
  return def;
}
