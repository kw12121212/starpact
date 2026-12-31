// 图鉴 / 统计弹层的展示逻辑 [req:player-experience#v09-almanac-and-stats]：
// 只显示已见条目（未见只贡献总数）、常用前 5、最近几局字段、中英文案。
import { describe, expect, it } from 'vitest';
import type { RunState } from '../../src/engine/types';
import { newRun } from '../../src/engine/run';
import { emptyAlmanac, recordDefeat, recordSeen, recordSettlement, recordVictory, observeRun } from '../../src/engine/almanac';
import { almanacView, recentRunRows, seenSections, topJokerRows } from '../../src/ui/almanacView';
import { UI_TEXTS } from '../../src/i18n/uiTexts';
import { JOKERS } from '../../src/content/jokers';

const run = (seed: string, ante: number, over: Partial<RunState> = {}): RunState =>
  ({ ...newRun(seed), seed, ante, deckId: 'loop', stakeId: 'headwind', stats: { handsPlayed: 20, blindsBeaten: 6, bestHandScore: 12345 }, ...over });

describe('空档案', () => {
  it('五类 0 / 总数、常用与最近为空；没有任何条目行', () => {
    for (const locale of ['zh-CN', 'en'] as const) {
      const v = almanacView(emptyAlmanac(), locale);
      expect([v.wins, v.highestAnte, v.highestEndless]).toEqual([0, 0, 0]);
      expect(v.top).toEqual([]);
      expect(v.recent).toEqual([]);
      expect(v.sections.map((s) => [s.kind, s.seen, s.total, s.rows.length])).toEqual([
        ['joker', 0, 60, 0], ['consumable', 0, 46, 0], ['boss', 0, 27, 0], ['deck', 0, 4, 0], ['stake', 0, 3, 0],
      ]);
    }
  });
});

describe('已见：只显示已见、按内容表顺序、未见不出现 [req:player-experience#v09-almanac-and-stats]', () => {
  it('已见 2 张契符：只列这 2 张（按内容表顺序），其余 58 张的名字 / 说明都不出现', () => {
    const a = recordSeen(emptyAlmanac(), 'joker', ['zenith', 'stardust']);
    const zh = seenSections(a, 'zh-CN')[0]!;
    expect(zh.rows.map((r) => r.id)).toEqual(['stardust', 'zenith']);
    const order = JOKERS.map((j) => j.id);
    expect(order.indexOf('stardust')).toBeLessThan(order.indexOf('zenith'));
    const en = seenSections(a, 'en')[0]!;
    expect(en.rows.map((r) => r.name)).toEqual(['Stardust', 'Zenith']);
    // 未见的条目名不出现在任何行里
    const allNames = new Set([...zh.rows, ...en.rows].map((r) => r.name + r.desc));
    for (const j of JOKERS) if (!['stardust', 'zenith'].includes(j.id)) expect(allNames.has(j.name + j.desc)).toBe(false);
    expect(zh.seen).toBe(2);
    expect(zh.total).toBe(60);
  });

  it('五类各自只列已见；计数为已见数 / 总数', () => {
    let a = recordSeen(emptyAlmanac(), 'consumable', ['forge-star', 'flamehue']);
    a = recordSeen(a, 'boss', ['grapple']);
    a = recordSeen(a, 'deck', ['loop', 'base']);
    a = recordSeen(a, 'stake', ['headwind']);
    const v = almanacView(a, 'zh-CN');
    expect(v.sections.map((s) => [s.seen, s.total])).toEqual([[0, 60], [2, 46], [1, 27], [2, 4], [1, 3]]);
    expect(v.sections[1]!.rows.map((r) => r.id)).toEqual(['forge-star', 'flamehue']);
    expect(v.sections[3]!.rows.map((r) => r.id)).toEqual(['base', 'loop']);
    expect(v.sections[3]!.rows[0]!.name).toBe('基础');
  });
});

describe('常用契符前 5', () => {
  it('计数降序、并列按内容表顺序、带名称与次数；无记录为空', () => {
    expect(topJokerRows(emptyAlmanac(), 'en')).toEqual([]);
    const order = JOKERS.map((j) => j.id);
    const [i0, i1, i2] = [order[0]!, order[1]!, order[2]!];
    // 同一批里的重复 id 只计一次：三次独立结算让 i0 与 i1 都到 2，i2 只到 1 → 并列按内容表顺序 i0、i1 在前
    let a = recordSettlement(emptyAlmanac(), [i0, i1, i2]);
    a = recordSettlement(a, [i0, i1, i0]);
    a = recordSettlement(a, [i1]);
    a = recordSettlement(a, [i0]);
    const rows = topJokerRows(a, 'zh-CN');
    expect(rows.map((r) => [r.id, r.count])).toEqual([[i0, 3], [i1, 3], [i2, 1]]);
    expect(rows[0]!.name).toBe(JOKERS[0]!.name);
  });
});

describe('最近几局 [req:player-experience#v09-almanac-and-stats]', () => {
  it('每条含结果 / 牌组 / 难度 / 种子 / 到达底注 / 击败盲注数 / 最佳单手；新在前；中英各自取词', () => {
    let a = recordDefeat(emptyAlmanac(), run('lose-1', 3));
    a = recordVictory(a, run('win-1', 8));
    const zh = recentRunRows(a.recentRuns, 'zh-CN');
    expect(zh.map((r) => r.won)).toEqual([true, false]);
    expect(zh[0]!.result).toBe('通关');
    expect(zh[0]!.line).toBe('回环 · 逆风 · 种子 win-1 · 到达底注 8 · 击败 6 个盲注 · 最佳单手 12,345');
    const en = recentRunRows(a.recentRuns, 'en');
    expect(en[0]!.result).toBe('Cleared');
    expect(en[1]!.result).toBe('Lost');
    expect(en[1]!.line).toBe('Loop · Headwind · seed lose-1 · reached Ante 3 · 6 blinds beaten · best hand 12,345');
    expect(new Set(zh.map((r) => r.key)).size).toBe(2);
  });
});

describe('统计三项分开', () => {
  it('胜场 / 最高常规底注 / 无尽最高层数各自独立', () => {
    let a = observeRun(emptyAlmanac(), run('o', 5));
    a = recordVictory(a, run('w', 8));
    a = observeRun(a, run('e', 11));
    const v = almanacView(a, 'en');
    expect([v.wins, v.highestAnte, v.highestEndless]).toEqual([1, 8, 3]);
  });
});

describe('字典：两种语言键与占位符一致', () => {
  it('almRecentLine 两边占位符集合相同； almCount / almTimes 同', () => {
    const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of ['almRecentLine', 'almCount', 'almTimes'] as const) {
      expect(ph(UI_TEXTS.en[key])).toEqual(ph(UI_TEXTS['zh-CN'][key]));
    }
  });
});
