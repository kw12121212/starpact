import { describe, expect, it } from 'vitest';
import { HANDS, handBase } from '../../src/content/hands';
import { JOKERS } from '../../src/content/jokers';
import { BOSSES } from '../../src/content/bosses';
import { ANTE_BASE, BLINDS } from '../../src/content/antes';
import {
  DISCARDS_PER_ROUND,
  HANDS_PER_ROUND,
  HAND_SIZE,
  JOKER_SLOTS,
  START_MONEY,
} from '../../src/content/constants';

describe('契符内容', () => {
  it('60 张（v0.9 新增 16 张）：普通 31 / 少见 20 / 稀有 9，id 唯一，价格 2–8，售价 = max(1, floor(买价/2))', () => {
    expect(JOKERS).toHaveLength(60);
    const byRarity = { common: 0, uncommon: 0, rare: 0 };
    for (const j of JOKERS) byRarity[j.rarity] += 1;
    expect(byRarity).toEqual({ common: 31, uncommon: 20, rare: 9 });
    expect(new Set(JOKERS.map((j) => j.id)).size).toBe(60);
    for (const j of JOKERS) {
      expect(j.cost).toBeGreaterThanOrEqual(2);
      expect(j.cost).toBeLessThanOrEqual(8);
    }
  });
});

describe('星蚀内容', () => {
  it('27 个（v0.9 新增 4 个）：22 常规 + 5 终局；底注 1 起 10 个（含红蚀/墨蚀）、底注 2 起 8 个（含暗灯/漏星/叠嶂/重枷/偶蚀）、底注 3 起 4 个（封仪/绝响/短昼/断流）、终局 5 个', () => {
    expect(BOSSES).toHaveLength(27);
    const regular = BOSSES.filter((b) => !b.isFinal);
    const final = BOSSES.filter((b) => b.isFinal);
    expect(regular).toHaveLength(22);
    expect(final).toHaveLength(5);
    expect(regular.filter((b) => b.minAnte === 1)).toHaveLength(10);
    expect(regular.filter((b) => b.minAnte === 2)).toHaveLength(8);
    expect(regular.filter((b) => b.minAnte === 3)).toHaveLength(4);
    expect(final.every((b) => b.minAnte === 8)).toBe(true);
    expect(final.every((b) => b.reward === 8)).toBe(true);
    expect(regular.every((b) => b.reward === 5)).toBe(true);
    expect(new Set(BOSSES.map((b) => b.id)).size).toBe(27);
  });

  it('门槛倍率：壁垒 ×4、银针 ×1、紫晶巨像 ×6、叠嶂 ×3，其余 ×2', () => {
    const mult = Object.fromEntries(BOSSES.map((b) => [b.id, b.reqMult]));
    expect(mult['rampart']).toBe(4);
    expect(mult['silver-pin']).toBe(1);
    expect(mult['amethyst-colossus']).toBe(6);
    expect(mult['stacked-ridges']).toBe(3);
    expect(BOSSES.filter((b) => b.reqMult === 2)).toHaveLength(23);
  });
});

describe('牌型基础值与增量', () => {
  const base = Object.fromEntries(HANDS.map((h) => [h.id, `${h.baseChips}x${h.baseMult}`]));
  it('等级 1 基础筹码×倍率', () => {
    expect(base).toEqual({
      'flush-five': '160x16',
      'flush-house': '140x14',
      'five-of-a-kind': '120x12',
      'straight-flush': '100x8',
      'four-of-a-kind': '60x7',
      'full-house': '40x4',
      flush: '35x4',
      straight: '30x4',
      'three-of-a-kind': '30x3',
      'two-pair': '20x2',
      pair: '10x2',
      'high-card': '5x1',
    });
  });

  it('每级增量', () => {
    const growth = Object.fromEntries(HANDS.map((h) => [h.id, `+${h.chipsPerLevel}/+${h.multPerLevel}`]));
    expect(growth).toEqual({
      'flush-five': '+50/+3',
      'flush-house': '+40/+4',
      'five-of-a-kind': '+35/+3',
      'straight-flush': '+40/+4',
      'four-of-a-kind': '+30/+3',
      'full-house': '+25/+2',
      flush: '+15/+2',
      straight: '+30/+3',
      'three-of-a-kind': '+20/+2',
      'two-pair': '+20/+1',
      pair: '+15/+1',
      'high-card': '+10/+1',
    });
    expect(handBase('pair', 1)).toEqual({ chips: 10, mult: 2 });
    expect(handBase('pair', 3)).toEqual({ chips: 40, mult: 4 });
  });
});

describe('底注与盲注', () => {
  it('8 个底注门槛', () => {
    expect(ANTE_BASE).toEqual([300, 800, 2000, 5000, 11000, 20000, 35000, 50000]);
  });

  it('小盲 ×1 奖 $3，大盲 ×1.5 奖 $4，Boss 奖 $5（终局 $8）', () => {
    expect(BLINDS.map((b) => [b.kind, b.mult, b.reward])).toEqual([
      ['small', 1, 3],
      ['big', 1.5, 4],
      ['boss', 2, 5],
    ]);
  });

  it('常量：手牌 8、出牌 4、弃牌 3、契符槽 5、起始 $4', () => {
    expect([HAND_SIZE, HANDS_PER_ROUND, DISCARDS_PER_ROUND, JOKER_SLOTS, START_MONEY]).toEqual([8, 4, 3, 5, 4]);
  });
});
