// 星仪效果引擎（纯函数）。本文件先实现星轨的升级效果；星谕、星变在后续任务加入。
import type { ConsumableDef } from '../content/consumables';
import type { CommandResult, HandTypeId, RunState } from './types';
import { Rng } from './rng';

function ok<T>(state: RunState, value: T): CommandResult<T> {
  return { ok: true, state, value };
}

function fail(state: RunState, reason: string): CommandResult<never> {
  return { ok: false, state, reason };
}

/** 牌型等级 +1 */
export function levelUpHand(s: RunState, hand: HandTypeId): RunState {
  return { ...s, handLevels: { ...s.handLevels, [hand]: s.handLevels[hand] + 1 } };
}

/**
 * 结算一张星仪的效果（不含槽位移除与阶段校验，见 useConsumable）。
 * targets 为手牌实例 uid；无目标的星仪忽略它。
 */
export function applyConsumableEffect(
  s: RunState,
  def: ConsumableDef,
  _targets: readonly number[],
  _rng: Rng,
): CommandResult<undefined> {
  if (def.kind === 'orbit') {
    if (def.hand === null) return fail(s, '星轨未配置牌型');
    return ok(levelUpHand(s, def.hand), undefined);
  }
  return fail(s, '该星仪尚未实现');
}
