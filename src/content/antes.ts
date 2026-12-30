import type { BlindKind } from '../engine/types';

/** 底注 1–8 的基础门槛（v0.7 起底注 9+ 为无尽：见 anteBase） */
export const ANTE_BASE: readonly number[] = [300, 800, 2000, 5000, 11000, 20000, 35000, 50000];

/** 通关底注：击败第 8 底注 Boss 并结算后进入胜利界面（之前 MAX_ANTE 的语义） */
export const FINAL_ANTE = 8;

/**
 * 无尽底注 9 起的基础目标封顶：floor(Number.MAX_SAFE_INTEGER / 6)。
 * 6 是星蚀最大门槛倍率（紫晶巨像 ×6）；封顶保证「基础 × 倍率」仍是安全整数，不出现 NaN / Infinity。
 */
export const MAX_SAFE_ANTE_CAP = Math.floor(Number.MAX_SAFE_INTEGER / 6);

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

/** 当前底注的基础门槛：1–8 查表；9 起 50,000 × 2^(底注−8)，封顶 MAX_SAFE_ANTE_CAP */
export function anteBase(ante: number): number {
  if (!Number.isInteger(ante) || ante < 1) {
    throw new Error(`底注超出范围：${ante}`);
  }
  const value = ANTE_BASE[ante - 1];
  if (value !== undefined) return value;
  // 2 的幂在 2^53 以内都是精确整数；封顶后再 min，保证乘以最大倍率仍在安全整数内
  return Math.min(50000 * 2 ** (ante - 8), MAX_SAFE_ANTE_CAP);
}

export function blindDef(blindIndex: 0 | 1 | 2): BlindDef {
  const def = BLINDS[blindIndex];
  if (!def) {
    throw new Error(`盲注超出范围：${blindIndex}`);
  }
  return def;
}
