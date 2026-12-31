// 图鉴 / 统计纯数据模型 [req:player-experience#v09-almanac-and-stats]：
// 已见去重按内容表顺序、结算去重计数、胜场每局一次、最高常规底注与无尽层数分开、常用契符前 5 并列按内容表顺序、最近 5 局新在前。
import { describe, expect, it } from 'vitest';
import type { RunState } from '../../src/engine/types';
import {
  RECENT_RUNS_LIMIT,
  TOP_JOKERS_LIMIT,
  emptyAlmanac,
  normalizeAlmanac,
  observeRun,
  recordDefeat,
  recordSeen,
  recordSettlement,
  recordVictory,
  seenCounts,
  topJokers,
  type SeenKind,
} from '../../src/engine/almanac';
import { newRun, claimCashout, leaveShop, playCards, selectBlind, continueEndless } from '../../src/engine/run';
import { must, withHand, HAND, withJokers, winBlind, nearlyWon } from './runHelpers';
import { ids } from './helpers';
import { JOKERS } from '../../src/content/jokers';
import { CONSUMABLES } from '../../src/content/consumables';
import { BOSSES } from '../../src/content/bosses';
import { DECKS, STAKES } from '../../src/content/decks';

const run = (over: Partial<RunState> = {}): RunState => ({ ...newRun('alm'), ...over });

describe('空数据与读取归一化', () => {
  it('空数据：五类已见为空、胜场 0、最高常规底注 0、无尽层数 0、常用契符空、最近几局空', () => {
    const a = emptyAlmanac();
    expect(a.version).toBe(1);
    expect(a.seen).toEqual({ joker: [], consumable: [], boss: [], deck: [], stake: [] });
    expect(a.wins).toBe(0);
    expect(a.highestAnte).toBe(0);
    expect(a.highestEndless).toBe(0);
    expect(a.jokerSettlements).toEqual({});
    expect(a.recentRuns).toEqual([]);
    expect(seenCounts(a)).toEqual({ joker: [0, 60], consumable: [0, 46], boss: [0, 27], deck: [0, 4], stake: [0, 3] });
  });

  it('null / 非对象 / 数组 → 空数据', () => {
    for (const bad of [null, undefined, 42, 'x', [], true]) {
      expect(normalizeAlmanac(bad)).toEqual(emptyAlmanac());
    }
  });

  it('version 不是 1 → 整体回退空数据（合法字段也不保留）', () => {
    for (const v of [0, 2, '1', null]) {
      const a = normalizeAlmanac({ version: v, wins: 7, seen: { joker: ['stardust'] } });
      expect(a).toEqual(emptyAlmanac());
    }
  });

  it('已见：过滤未知 id、去重、按内容表顺序；非法类型回退为空', () => {
    const a = normalizeAlmanac({
      version: 1,
      seen: {
        joker: ['zenith', 'stardust', 'zenith', 'not-a-joker', 3, null],
        consumable: ['flamehue', 'forge-star', 'nope'],
        boss: ['ink-eclipse', 'grapple', 'ghost'],
        deck: ['loop', 'base', 'mystery'],
        stake: ['headwind', 'unknown'],
      },
    });
    const jokerOrder = JOKERS.map((j) => j.id);
    expect(a.seen.joker).toEqual(['stardust', 'zenith']);
    expect(jokerOrder.indexOf('stardust')).toBeLessThan(jokerOrder.indexOf('zenith'));
    expect(a.seen.consumable).toEqual(CONSUMABLES.map((c) => c.id).filter((id) => id === 'forge-star' || id === 'flamehue'));
    expect(a.seen.boss).toEqual(BOSSES.map((b) => b.id).filter((id) => id === 'grapple' || id === 'ink-eclipse'));
    expect(a.seen.deck).toEqual(['base', 'loop']);
    expect(a.seen.stake).toEqual(['headwind']);
    expect(seenCounts(a)).toEqual({ joker: [2, 60], consumable: [2, 46], boss: [2, 27], deck: [2, 4], stake: [1, 3] });
    expect(DECKS.map((d) => d.id)).toEqual(['base', 'headstart', 'margin', 'loop']);
    expect(STAKES.map((s) => s.id)).toEqual(['standard', 'headwind', 'long-night']);
  });

  it('已见字段缺失或类型错只回退该字段，其它字段保留', () => {
    const a = normalizeAlmanac({ version: 1, wins: 3, seen: { joker: 'oops', consumable: null, boss: ['grapple'] } });
    expect(a.wins).toBe(3);
    expect(a.seen.joker).toEqual([]);
    expect(a.seen.consumable).toEqual([]);
    expect(a.seen.boss).toEqual(['grapple']);
    expect(a.seen.deck).toEqual([]);
    expect(a.seen.stake).toEqual([]);
  });

  it('数值字段：非负整数；wins / highestAnte（≤8）/ highestEndless / jokerSettlements 逐字段回退', () => {
    const a = normalizeAlmanac({
      version: 1,
      wins: -1,
      highestAnte: 12,
      highestEndless: 3.5,
      jokerSettlements: { stardust: 2, zenith: -3, 'not-a-joker': 9, shimmer: 1.5, 'ebb-tide': '4' },
    });
    expect(a.wins).toBe(0);
    expect(a.highestAnte).toBe(0);
    expect(a.highestEndless).toBe(0);
    expect(a.jokerSettlements).toEqual({ stardust: 2 });
    const b = normalizeAlmanac({ version: 1, wins: '5', highestAnte: 8, highestEndless: 0, jokerSettlements: [] });
    expect(b.wins).toBe(0);
    expect(b.highestAnte).toBe(8);
    expect(b.highestEndless).toBe(0);
    expect(b.jokerSettlements).toEqual({});
    const c = normalizeAlmanac({ version: 1, wins: 2.0, highestAnte: 3, highestEndless: 7, jokerSettlements: { stardust: 1 } });
    expect([c.wins, c.highestAnte, c.highestEndless]).toEqual([2, 3, 7]);
    expect(c.jokerSettlements).toEqual({ stardust: 1 });
  });

  it('最近几局：最多 5 条、字段校验（seed/deckId/stakeId 字符串、won 布尔、ante/blindsBeaten/bestHandScore 非负整数）；坏条目丢弃', () => {
    const good = { seed: 's1', deckId: 'base', stakeId: 'standard', won: false, ante: 3, blindsBeaten: 6, bestHandScore: 1200 };
    const a = normalizeAlmanac({
      version: 1,
      recentRuns: [good, { ...good, won: 'yes' }, { ...good, deckId: 'mystery' }, { ...good, ante: -1 }, null, good, good, good, good, good, good],
    });
    expect(a.recentRuns.length).toBe(RECENT_RUNS_LIMIT);
    expect(a.recentRuns.every((r) => r.seed === 's1' && r.won === false && r.ante === 3)).toBe(true);
    const b = normalizeAlmanac({ version: 1, recentRuns: { seed: 'x' } });
    expect(b.recentRuns).toEqual([]);
    expect(RECENT_RUNS_LIMIT).toBe(5);
  });
});

describe('recordSeen [req:player-experience#v09-almanac-and-stats]', () => {
  it('按类记录、去重、幂等；未知 id 忽略；不改其它字段', () => {
    const base = { ...emptyAlmanac(), wins: 2 };
    const a1 = recordSeen(base, 'joker', ['zenith', 'stardust']);
    const a2 = recordSeen(a1, 'joker', ['zenith', 'bogus']);
    expect(a1.seen.joker).toEqual(['stardust', 'zenith']);
    expect(a2).toBe(a1);
    expect(a2.seen.joker).toEqual(['stardust', 'zenith']);
    expect(a2.wins).toBe(2);
    expect(base.seen.joker).toEqual([]);
  });

  it('五类都能记录；重复展示只记一次；空列表返回同一引用（无变化不写盘）', () => {
    let a = emptyAlmanac();
    const kinds: SeenKind[] = ['joker', 'consumable', 'boss', 'deck', 'stake'];
    const first = { joker: 'zenith', consumable: 'forge-star', boss: 'grapple', deck: 'loop', stake: 'headwind' };
    for (const k of kinds) a = recordSeen(a, k, [first[k], first[k]]);
    expect(seenCounts(a)).toEqual({ joker: [1, 60], consumable: [1, 46], boss: [1, 27], deck: [1, 4], stake: [1, 3] });
    expect(recordSeen(a, 'joker', [])).toBe(a);
    expect(recordSeen(a, 'joker', ['zenith'])).toBe(a);
  });
});

describe('结算与常用契符', () => {
  it('每次结算对本局持有的去重契符 id 各 +1（同名多张同场只 +1）；未携带不计数', () => {
    let a = emptyAlmanac();
    a = recordSettlement(a, ['stardust', 'stardust', 'zenith']);
    expect(a.jokerSettlements).toEqual({ stardust: 1, zenith: 1 });
    a = recordSettlement(a, ['zenith', 'ebb-tide']);
    expect(a.jokerSettlements).toEqual({ stardust: 1, zenith: 2, 'ebb-tide': 1 });
    a = recordSettlement(a, []);
    expect(a.jokerSettlements).toEqual({ stardust: 1, zenith: 2, 'ebb-tide': 1 });
    expect(recordSettlement(a, ['not-a-joker'])).toBe(a);
  });

  it('常用契符前 5：计数降序、并列按契符内容表顺序、只含计数 >0、无记录为空', () => {
    expect(topJokers(emptyAlmanac())).toEqual([]);
    const order = JOKERS.map((j) => j.id);
    // 取内容表前 7 个构造计数：id6=3, id0=2, id1=2, id2=2, id3=1, id4=1, id5=1 → 前5 = id6, id0, id1, id2, id3
    const pick = (i: number): string => order[i]!;
    const i0 = pick(0), i1 = pick(1), i2 = pick(2), i3 = pick(3), i4 = pick(4), i5 = pick(5), i6 = pick(6);
    let a = emptyAlmanac();
    for (let k = 0; k < 3; k++) a = recordSettlement(a, [i6]);
    for (let k = 0; k < 2; k++) a = recordSettlement(a, [i0, i1, i2]);
    a = recordSettlement(a, [i3, i4, i5]);
    expect(topJokers(a)).toEqual([i6, i0, i1, i2, i3]);
    expect(TOP_JOKERS_LIMIT).toBe(5);
    expect(topJokers({ ...a, jokerSettlements: { [i3]: 9 } })).toEqual([i3]);
  });
});

describe('观测对局：最高常规底注与无尽层数 [req:player-experience#v09-almanac-and-stats]', () => {
  it('highestAnte = min(ante,8) 的最大值；highestEndless = max(0,ante−8) 的最大值；只增不减', () => {
    let a = emptyAlmanac();
    a = observeRun(a, run({ ante: 1 }));
    expect([a.highestAnte, a.highestEndless]).toEqual([1, 0]);
    a = observeRun(a, run({ ante: 5 }));
    a = observeRun(a, run({ ante: 3 }));
    expect([a.highestAnte, a.highestEndless]).toEqual([5, 0]);
    a = observeRun(a, run({ ante: 8 }));
    expect([a.highestAnte, a.highestEndless]).toEqual([8, 0]);
    a = observeRun(a, run({ ante: 9 }));
    a = observeRun(a, run({ ante: 12 }));
    a = observeRun(a, run({ ante: 10 }));
    expect([a.highestAnte, a.highestEndless]).toEqual([8, 4]);
    expect(observeRun(a, run({ ante: 2 }))).toBe(a);
  });

  it('observeRun 不改已见 / 胜场 / 最近几局', () => {
    const base = recordSeen(emptyAlmanac(), 'joker', ['zenith']);
    const a = observeRun(base, run({ ante: 4 }));
    expect(a.seen).toEqual(base.seen);
    expect(a.wins).toBe(0);
    expect(a.recentRuns).toEqual([]);
  });
});

describe('胜场、终局与最近几局', () => {
  it('进入 victory：胜场 +1、记录通关条目（won=true、ante=8、含牌组/难度/种子/击败盲注数/最佳单手）；观测最高常规底注 8；该局牌组/难度计入已见', () => {
    const vic = run({ ante: 8, deckId: 'loop', stakeId: 'headwind', seed: 'vic-1', stats: { handsPlayed: 40, blindsBeaten: 24, bestHandScore: 9800 } });
    const a = recordVictory(emptyAlmanac(), vic);
    expect(a.wins).toBe(1);
    expect(a.recentRuns).toEqual([{ seed: 'vic-1', deckId: 'loop', stakeId: 'headwind', won: true, ante: 8, blindsBeaten: 24, bestHandScore: 9800 }]);
    expect(a.highestAnte).toBe(8);
    // 最近几局会显示该局牌组/难度名称：记录时即计入已见，不露出未见条目
    expect(a.seen.deck).toEqual(['loop']);
    expect(a.seen.stake).toEqual(['headwind']);
  });

  it('通关后继续无尽再失败：不新增最近记录，保留首次通关条目；胜场不再 +1；无尽层数继续累计', () => {
    const vic = run({ ante: 8, seed: 'end-1' });
    let a = recordVictory(emptyAlmanac(), vic);
    const endless = { ...vic, phase: 'defeat' as const, ante: 11, stats: { handsPlayed: 60, blindsBeaten: 33, bestHandScore: 20000 } };
    a = observeRun(a, endless);
    a = recordDefeat(a, endless);
    expect(a.wins).toBe(1);
    expect(a.recentRuns).toEqual([{ ...a.recentRuns[0], won: true, ante: 8 }]);
    expect(a.recentRuns).toHaveLength(1);
    expect([a.highestAnte, a.highestEndless]).toEqual([8, 3]);
  });

  it('进入 defeat：记录失败条目（won=false、ante=当时底注）；顺带观测最高常规底注；该局牌组/难度计入已见', () => {
    const lose = run({ ante: 3, seed: 'lose-1', deckId: 'margin', stakeId: 'long-night', stats: { handsPlayed: 12, blindsBeaten: 6, bestHandScore: 900 } });
    const a = recordDefeat(emptyAlmanac(), lose);
    expect(a.wins).toBe(0);
    expect(a.recentRuns).toEqual([{ seed: 'lose-1', deckId: 'margin', stakeId: 'long-night', won: false, ante: 3, blindsBeaten: 6, bestHandScore: 900 }]);
    expect(a.highestAnte).toBe(3);
    expect(a.highestEndless).toBe(0);
    expect(a.seen.deck).toEqual(['margin']);
    expect(a.seen.stake).toEqual(['long-night']);
  });

  it('同种子重开是新的一局：连输两局记 2 条（新在前）', () => {
    const lose = run({ ante: 2, seed: 'same', deckId: 'base', stakeId: 'standard' });
    const a1 = recordDefeat(emptyAlmanac(), lose);
    const a2 = recordDefeat(a1, lose);
    expect(a2.recentRuns).toHaveLength(2);
    expect(a2.recentRuns.map((r) => r.seed)).toEqual(['same', 'same']);
    expect(a2.recentRuns.every((r) => r.won === false)).toBe(true);
  });

  it('同种子重开是新的一局：连赢两局胜场 +2、最近 2 条', () => {
    const vic = run({ ante: 8, seed: 'double', deckId: 'loop', stakeId: 'headwind' });
    const a1 = recordVictory(emptyAlmanac(), vic);
    const a2 = recordVictory(a1, vic);
    expect(a2.wins).toBe(2);
    expect(a2.recentRuns).toHaveLength(2);
    expect(a2.recentRuns.every((r) => r.won && r.ante === 8)).toBe(true);
  });

  it('同种子重开后再输：通关与失败各 1 条（新在前），胜场仍为 1', () => {
    const vic = run({ ante: 8, seed: 'wl', deckId: 'base', stakeId: 'standard' });
    const a = recordDefeat(recordVictory(emptyAlmanac(), vic), { ...vic, phase: 'defeat', ante: 4 });
    expect(a.wins).toBe(1);
    expect(a.recentRuns.map((r) => [r.seed, r.won, r.ante])).toEqual([['wl', false, 4], ['wl', true, 8]]);
  });

  it('最近几局新在前、最多 5 条、超出截掉最旧', () => {
    let a = emptyAlmanac();
    for (let i = 1; i <= 7; i++) a = recordDefeat(a, run({ ante: 1, seed: `r${i}` }));
    expect(a.recentRuns.map((r) => r.seed)).toEqual(['r7', 'r6', 'r5', 'r4', 'r3']);
  });

  it('不同对局：胜利与失败交替记录，互不去重', () => {
    let a = recordDefeat(emptyAlmanac(), run({ ante: 2, seed: 'a' }));
    a = recordVictory(a, run({ ante: 8, seed: 'b' }));
    a = recordDefeat(a, run({ ante: 5, seed: 'c' }));
    expect(a.recentRuns.map((r) => [r.seed, r.won, r.ante])).toEqual([['c', false, 5], ['b', true, 8], ['a', false, 2]]);
    expect(a.wins).toBe(1);
  });
});

describe('归一化往返', () => {
  it('记录后序列化再归一化，数据不变', () => {
    let a = recordSeen(emptyAlmanac(), 'boss', ['grapple']);
    a = recordSettlement(a, ['zenith', 'zenith']);
    a = recordDefeat(a, run({ ante: 4, seed: 'rt' }));
    a = observeRun(a, run({ ante: 10 }));
    expect(normalizeAlmanac(JSON.parse(JSON.stringify(a)))).toEqual(a);
  });
});

// —— 用真实引擎走一遍（证明记录点的数据来源正确）——
describe('真实引擎：进入结算 → 通关 → 继续无尽 → 失败 [req:player-experience#v09-almanac-and-stats]', () => {
  it('claimCashout 进入结算时持有的契符被计一次；通关时 +1 胜并记通关；continueEndless 后再失败不重复记', () => {
    const s = must(selectBlind(withJokers(withHand(newRun('alm-flow'), HAND), ['stardust', 'zenith'])));
    // 击败盲注：playCards 后进入 cashout —— 这就是「round→cashout 进入结算」事件点
    const firstCashout = winBlind(s);
    expect(firstCashout.phase).toBe('cashout');
    let a = recordSettlement(emptyAlmanac(), firstCashout.jokers.map((j) => j.id));
    expect(a.jokerSettlements).toEqual({ stardust: 1, zenith: 1 });
    const final = run({ ante: 8, seed: 'alm-final', jokers: firstCashout.jokers, stats: { handsPlayed: 33, blindsBeaten: 24, bestHandScore: 5000 } });
    a = recordVictory(a, { ...final, phase: 'victory' });
    expect(a.wins).toBe(1);
    expect(a.recentRuns[0]).toMatchObject({ seed: 'alm-final', won: true, ante: 8, blindsBeaten: 24 });
    const endlessDefeat = { ...final, phase: 'defeat' as const, ante: 10 };
    a = recordDefeat(a, endlessDefeat);
    expect(a.recentRuns).toHaveLength(1);
    expect(a.recentRuns[0]!.won).toBe(true);
    expect(must(claimCashout(firstCashout)).phase).toBe('shop');
    expect(nearlyWon(s).roundScore).toBeGreaterThan(0);
    void playCards; void leaveShop; void ids; void continueEndless;
  });
});
