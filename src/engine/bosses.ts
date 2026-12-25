// 星蚀（Boss 盲注）效果与选取；手牌上限 / 每轮出牌与弃牌次数的修正（契符 + 星券 + 星蚀）。
import type { BossId, Card, OwnedJoker, RunState, VoucherId } from './types';
import { hasSuit } from './cardMods';
import { isFace } from './cards';
import { BOSSES, bossDef } from '../content/bosses';
import { anteBase, blindDef, FINAL_BOSS_REWARD } from '../content/antes';
import { DISCARDS_PER_ROUND, HAND_SIZE, HANDS_PER_ROUND, MAX_ANTE } from '../content/constants';
import { Rng } from './rng';
import { jokerModifiers } from './jokers';

/** 花色禁用类星蚀 */
const SUIT_DEBUFF: Partial<Record<BossId, Card['suit']>> = {
  'flame-sever': 'hearts',
  'dim-gold': 'diamonds',
  'withered-vine': 'clubs',
  'black-thorn': 'spades',
};

export function isCardDebuffed(
  card: Card,
  bossId: BossId | null,
  playedThisAnte: readonly number[],
  shadowFrondActive: boolean,
): boolean {
  if (shadowFrondActive) return true;
  if (bossId === null) return false;
  const suit = SUIT_DEBUFF[bossId];
  // 万华视为四种花色：被任一花色星蚀禁用
  if (suit && hasSuit(card, suit)) return true;
  if (bossId === 'old-scar' && playedThisAnte.includes(card.uid)) return true;
  // 暗灯：所有 J/Q/K 禁用（仍参与牌型判定，不计分）
  if (bossId === 'dark-lamp' && isFace(card)) return true;
  return false;
}

/** 当前正在进行的 Boss（仅 Boss 盲注时有值；小盲/大盲为 null） */
export function activeBossId(state: Pick<RunState, 'blindIndex' | 'bossId'>): BossId | null {
  return state.blindIndex === 2 ? state.bossId : null;
}

/** 当前盲注目标分数 */
export function targetScore(state: Pick<RunState, 'ante' | 'blindIndex' | 'bossId'>): number {
  const base = anteBase(state.ante);
  const blind = blindDef(state.blindIndex);
  if (state.blindIndex === 2) {
    return base * bossDef(state.bossId).reqMult;
  }
  return base * blind.mult;
}

/** 当前盲注奖励 */
export function blindReward(state: Pick<RunState, 'blindIndex' | 'bossId'>): number {
  if (state.blindIndex === 2) {
    return bossDef(state.bossId).isFinal ? FINAL_BOSS_REWARD : bossDef(state.bossId).reward;
  }
  return blindDef(state.blindIndex).reward;
}

/** 手牌上限：基础 + 契符修正 + 星券修正（盈手券 +1）+ Boss 修正，最低 1 */
export function handSizeFor(jokers: readonly OwnedJoker[], bossId: BossId | null, vouchers: readonly VoucherId[] = []): number {
  const mods = jokerModifiers(jokers);
  const shackle = bossId === 'shackle' ? -1 : 0;
  const fullHand = vouchers.includes('full-hand') ? 1 : 0;
  return Math.max(1, HAND_SIZE + mods.handSizeBonus + shackle + fullHand);
}

/** 每轮出牌次数：基础 + 契符修正 + 星券修正（续战券 +1），银针固定 1（续战券不生效），最低 1 */
export function handsPerRoundFor(jokers: readonly OwnedJoker[], bossId: BossId | null, vouchers: readonly VoucherId[] = []): number {
  const mods = jokerModifiers(jokers);
  if (bossId === 'silver-pin') return 1;
  const extended = vouchers.includes('extended-battle') ? 1 : 0;
  return Math.max(1, HANDS_PER_ROUND + mods.handsPerRoundBonus + extended);
}

/** 每轮弃牌次数：基础 3 + 星券修正（回旋券 +1），最低 1；绝响星蚀下固定为 0（回旋券不生效） */
export function discardsPerRoundFor(_jokers: readonly OwnedJoker[], bossId: BossId | null, vouchers: readonly VoucherId[] = []): number {
  if (bossId === 'silent-echo') return 0;
  const returning = vouchers.includes('returning-spin') ? 1 : 0;
  return Math.max(1, DISCARDS_PER_ROUND + returning);
}

/** 某底注可选的 Boss 候选 */
export function bossCandidates(ante: number): BossId[] {
  if (ante >= MAX_ANTE) {
    return BOSSES.filter((b) => b.isFinal).map((b) => b.id);
  }
  return BOSSES.filter((b) => !b.isFinal && b.minAnte <= ante).map((b) => b.id);
}

/**
 * 选出本底注 Boss：在「最早出现底注 ≤ 当前底注」的候选中，
 * 只取本局出场次数最少的那批，再等概率随机选 1 个；被选中即出场次数 + 1。
 */
export function pickBoss(
  ante: number,
  appearances: Partial<Record<BossId, number>>,
  rng: Rng,
): BossId {
  const candidates = bossCandidates(ante);
  const minAppear = Math.min(...candidates.map((id) => appearances[id] ?? 0));
  const pool = candidates.filter((id) => (appearances[id] ?? 0) === minAppear);
  return rng.pick(pool);
}
