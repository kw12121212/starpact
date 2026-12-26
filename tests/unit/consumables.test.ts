// 星仪：星轨内容、牌型等级与计分
import { text } from './messageText';
import { describe, expect, it } from 'vitest';
import type { HandTypeId } from '../../src/engine/types';
import { consumableDef, consumableSellPrice, consumablesOfKind, CONSUMABLE_KIND_NAME } from '../../src/content/consumables';
import { HAND_TYPE_IDS, handDef, initialHandLevels } from '../../src/content/hands';
import { gainConsumable, levelUpHand, useConsumable } from '../../src/engine/consumables';
import { baseValues, scoreHand } from '../../src/engine/scoring';
import { newRun, playCards } from '../../src/engine/run';
import { parseSave, serializeSave } from '../../src/engine/save';
import { cards, ids } from './helpers';
import { must, startRound, withHand } from './runHelpers';


const ORBIT_MAP: Record<string, HandTypeId> = {
  'lone-star': 'high-card',
  'twin-birth': 'pair',
  'co-shine': 'two-pair',
  'tri-star': 'three-of-a-kind',
  'flow-order': 'straight',
  'even-glow': 'flush',
  'full-hall': 'full-house',
  'four-signs': 'four-of-a-kind',
  'silver-river': 'straight-flush',
  'five-lights': 'five-of-a-kind',
  canopy: 'flush-house',
  'sky-vault': 'flush-five',
};

describe('星轨内容表', () => {
  it('12 张星轨：唯一 id、正确牌型映射、$3、无目标、名称与牌型名对应', () => {
    const orbits = consumablesOfKind('orbit');
    expect(orbits).toHaveLength(12);
    expect(new Set(orbits.map((o) => o.id)).size).toBe(12);
    expect(new Set(orbits.map((o) => o.hand)).size).toBe(12);
    for (const o of orbits) {
      expect(o.cost).toBe(3);
      expect(o.targets).toBeNull();
      expect(ORBIT_MAP[o.id]).toBe(o.hand);
      expect(CONSUMABLE_KIND_NAME[o.kind]).toBe('星轨');
    }
    // 中文牌型名出现在说明里
    expect(consumableDef('twin-birth').desc).toContain(handDef('pair').name);
    expect(consumableDef('sky-vault').desc).toContain(handDef('flush-five').name);
    expect(consumableSellPrice(3)).toBe(1);
  });
});

describe('牌型等级', () => {
  it('新局 12 个牌型等级均为 1', () => {
    const r = newRun('LEVELS');
    expect(Object.keys(r.handLevels)).toHaveLength(12);
    expect(HAND_TYPE_IDS.every((h) => r.handLevels[h] === 1)).toBe(true);
    expect(initialHandLevels().pair).toBe(1);
  });

  it('双生：一对 Lv2 基础值 25×3；两对仍为 1', () => {
    // 先获得双生再使用：一对等级 +1，两对不变，星仪被消耗
    const gained = gainConsumable(startRound(), 'twin-birth');
    if (!gained.ok) throw new Error(text(gained.reason));
    const s = must(useConsumable(gained.state, gained.value.uid));
    expect(s.handLevels.pair).toBe(2);
    expect(s.instruments).toHaveLength(0);
    expect(s.handLevels['two-pair']).toBe(1);
    expect(baseValues('pair', s.handLevels.pair, null)).toEqual({ chips: 25, mult: 3 });
    const r = scoreHand({
      jokers: [], played: cards('5c 5d 3s 2h'), held: [], discardsLeft: 3, handTypesThisRound: [], handLevels: s.handLevels,
      playedThisAnte: [], bossId: null, shadowFrondActive: false,
    });
    // 基础 25 + 两张 5 = 35，×3 = 105
    expect([r.chips, r.mult, r.score]).toEqual([35, 3, 105]);
  });

  it('一对 Lv3（40×4）在晶蚀下变 20×2', () => {
    expect(baseValues('pair', 3, null)).toEqual({ chips: 40, mult: 4 });
    expect(baseValues('pair', 3, 'crystal-etch')).toEqual({ chips: 20, mult: 2 });
    const levels = { ...initialHandLevels(), pair: 3 };
    const r = scoreHand({
      jokers: [], played: cards('5c 5d 3s 2h'), held: [], discardsLeft: 3, handTypesThisRound: [], handLevels: levels,
      playedThisAnte: [], bossId: 'crystal-etch', shadowFrondActive: false,
    });
    // 基础 ceil(40/2)=20、倍率 ceil(4/2)=2；牌面 10 → 30×2 = 60
    expect([r.chips, r.mult, r.score]).toEqual([30, 2, 60]);
  });

  it('孤星使高牌 Lv2 后，等级随存档往返保持，之后结算用升级后的基础值', () => {
    const s = levelUpHand(startRound(), 'high-card');
    expect(s.handLevels['high-card']).toBe(2);
    const restored = parseSave(serializeSave(s));
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.value.run.handLevels).toEqual(s.handLevels);
    // 直接用 restored 的状态打一手高牌（只有 K 计分）
    const played = must(playCards(withHand(restored.value.run, 'Kc 2d 3s 4h 5c 6d 7s 8c'), ids('Kc 2d')));
    expect(played.lastHand!.handType).toBe('high-card');
    expect(played.lastHand!.chips).toBe(15 + 10);
    expect(played.lastHand!.mult).toBe(2);
  });
});
