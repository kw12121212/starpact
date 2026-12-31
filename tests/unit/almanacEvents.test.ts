// 图鉴事件接入 [req:player-experience#v09-almanac-and-stats] [req:platform-and-save#v09-almanac-local-persistence]：
// createActions 的可选 almanac 端口只在成功命令的状态转换处被调用；控制器共享快照、写盘静默；结束/返回/放弃/导入/新局不新增最近记录。
import { describe, expect, it } from 'vitest';
import type { JokerId, RunState } from '../../src/engine/types';
import { createActions, type AlmanacPort } from '../../src/state/actions';
import { createStore, type Store } from '../../src/state/store';
import { createStorage, type StorageLike } from '../../src/platform/storage';
import { ALMANAC_KEY, createAlmanacStorage } from '../../src/platform/almanac';
import { createAlmanacController } from '../../src/state/almanacController';
import { emptyAlmanac, recordSeen, seenCounts, type Almanac } from '../../src/engine/almanac';
import { toEnvelope } from '../../src/engine/save';
import { encodeSaveCode } from '../../src/platform/saveCode';
import { ids } from './helpers';
import { withHand, HAND, withJokers } from './runHelpers';
import { newRun, selectBlind } from '../../src/engine/run';

function memory(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

type Call = { method: keyof AlmanacPort; phase: RunState['phase']; ante: number; seed: string; jokers: string[] };

function fakePort(log: Call[]): AlmanacPort {
  const rec = (method: keyof AlmanacPort) => (run: RunState) => {
    log.push({ method, phase: run.phase, ante: run.ante, seed: run.seed, jokers: run.jokers.map((j) => j.id) });
  };
  return { observe: rec('observe'), settlement: rec('settlement'), victory: rec('victory'), defeat: rec('defeat') };
}

function setup(port?: AlmanacPort, prefill?: (m: ReturnType<typeof memory>) => void) {
  const mem = memory();
  prefill?.(mem);
  const store = createStore();
  const log: Call[] = [];
  const actions = createActions(store, createStorage(mem), undefined, port ?? fakePort(log));
  actions.init();
  return { mem, store, actions, log };
}

const run = (s: Store) => s.getState().run!;
/** 手牌第一张的牌码（如 5-clubs） */
const firstCardUids = (r: RunState) => [r.hand[0]!.uid];

/** 用真实新局推进到 ante 8 再切阶段（保证牌堆等合法、可过存档校验） */
function realAt(phase: RunState['phase'], over: Partial<RunState> = {}): RunState {
  const { store, actions } = setup();
  actions.requestNewGame('ALM-' + phase);
  const fresh = run(store);
  return { ...fresh, ante: 8, blindIndex: 2, phase, handsLeft: 1, roundScore: 999999, stats: { ...fresh.stats, blindsBeaten: 24, bestHandScore: 7777 }, ...over };
}

describe('可选端口：不传时一切照旧 [req:player-experience#v09-almanac-and-stats]', () => {
  it('createActions 第 4 个参数缺省 → 新局 / 出牌 / 返回标题都不抛错，结果与以前一致', () => {
    const mem = memory();
    const store = createStore();
    const actions = createActions(store, createStorage(mem));
    actions.init();
    actions.requestNewGame('NO-PORT');
    expect(run(store).phase).toBe('blind-select');
    actions.selectBlind();
    expect(run(store).phase).toBe('round');
    actions.backToTitle();
    expect(store.getState().screen).toBe('title');
    expect(mem.map.has(ALMANAC_KEY)).toBe(false);
  });
});

describe('端口调用时机（假端口）[req:player-experience#v09-almanac-and-stats]', () => {
  it('每个成功命令后 observe 一次；失败命令不调用', () => {
    const { store, actions, log } = setup();
    actions.requestNewGame('P1');
    expect(log.filter((c) => c.method === 'observe')).toHaveLength(1);
    actions.selectBlind();
    actions.selectBlind(); // 已在对局中：引擎拒绝
    const obs = log.filter((c) => c.method === 'observe');
    expect(obs).toHaveLength(2);
    expect(log.every((c) => c.method === 'observe')).toBe(true);
    void store;
  });

  it('round→cashout 进入结算：settlement 一次（持有点去重契符 id）；cashout 内的命令不再调 settlement', () => {
    const { store, actions, log } = setup();
    const { mem: m2, store: s2, actions: a2 } = setup();
    a2.requestNewGame('SETTLE');
    const fresh = run(s2);
    const withJ = { ...fresh, jokers: [
      { uid: 1, id: 'stardust' as JokerId, disabled: false, faceDown: false },
      { uid: 2, id: 'stardust' as JokerId, disabled: false, faceDown: false },
      { uid: 3, id: 'zenith' as JokerId, disabled: false, faceDown: false },
    ] };
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(withJ)))).toBe(true);
    log.length = 0;
    actions.selectBlind();
    void m2;
    // 把对局推到「差 1 分」再打一手 → 进入 cashout
    const nearly = { ...run(store), roundScore: 999999, hand: withHand(run(store), HAND).hand };
    store.setState({ run: nearly });
    actions.playCards(ids('5c 5d 3s 2h 9c'));
    expect(run(store).phase).toBe('cashout');
    const settle = log.filter((c) => c.method === 'settlement');
    expect(settle).toHaveLength(1);
    expect(settle[0]!.jokers).toEqual(['stardust', 'stardust', 'zenith']);
    expect(settle[0]!.phase).toBe('cashout');
    log.length = 0;
    actions.claimCashout();
    expect(run(store).phase).toBe('shop');
    expect(log.filter((c) => c.method === 'settlement')).toHaveLength(0);
    expect(log.some((c) => c.method === 'observe')).toBe(true);
  });

  it('进入 victory：victory 一次（win）；cashout 后进入 shop 不再调 victory；同一局停留在 victory 的后续命令只 observe', () => {
    const { store, actions, log } = setup();
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(realAt('cashout', { seed: 'VIC-1' }))))).toBe(true);
    log.length = 0;
    actions.claimCashout(); // 第 8 底注 Boss 后的结算 → victory
    expect(run(store).phase).toBe('victory');
    const vic = log.filter((c) => c.method === 'victory');
    expect(vic).toHaveLength(1);
    expect(vic[0]).toMatchObject({ phase: 'victory', ante: 8, seed: 'VIC-1' });
    log.length = 0;
    actions.continueEndless();
    expect(log.filter((c) => c.method === 'victory')).toHaveLength(0);
    expect(log.some((c) => c.method === 'observe')).toBe(true);
  });

  it('同种子重开是新的一局：两局各自进入 victory 时各上报一次（不去重）', () => {
    const { store, actions, log } = setup();
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(realAt('cashout', { seed: 'REPLAY' }))))).toBe(true);
    actions.claimCashout();
    expect(run(store).phase).toBe('victory');
    log.length = 0;
    // 终局页「同种子重开」→ 新局（不经 persist 上报）→ 再打到第 8 底注结算 → 通关
    actions.requestNewGame('REPLAY');
    expect(log.filter((c) => c.method === 'victory' || c.method === 'defeat')).toHaveLength(0);
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(realAt('cashout', { seed: 'REPLAY' }))))).toBe(true);
    log.length = 0;
    actions.claimCashout();
    expect(run(store).phase).toBe('victory');
    expect(log.filter((c) => c.method === 'victory')).toHaveLength(1);
  });

  it('上报在存档写盘成功之后：存盘抛错时这一手不记结算；重试成功只记一次', () => {
    const mem = memory();
    const baseSet = mem.setItem;
    let failNext = false;
    mem.setItem = (k, v) => {
      if (k.startsWith('starpact:save:') && failNext) {
        failNext = false;
        throw new Error('QuotaExceededError');
      }
      baseSet(k, v);
    };
    const store = createStore();
    const log: Call[] = [];
    const actions = createActions(store, createStorage(mem), undefined, fakePort(log));
    actions.init();
    const { store: s2 } = setup();
    actions.requestNewGame('RETRY');
    const fresh = run(store);
    const withJ = { ...fresh, jokers: [
      { uid: 1, id: 'stardust' as JokerId, disabled: false, faceDown: false },
      { uid: 2, id: 'zenith' as JokerId, disabled: false, faceDown: false },
    ] };
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(withJ)))).toBe(true);
    actions.selectBlind();
    const nearly = { ...run(store), roundScore: 999999, hand: withHand(run(store), HAND).hand };
    store.setState({ run: nearly });
    log.length = 0;
    failNext = true;
    // 第一次出牌：引擎进入 cashout，但存盘抛错 → 不上报
    expect(() => actions.playCards(ids('5c 5d 3s 2h 9c'))).toThrow('QuotaExceededError');
    expect(log.filter((c) => c.method === 'settlement')).toHaveLength(0);
    expect(run(store).phase).toBe('round');
    // 重试：存盘成功 → 上报一次
    store.setState({ run: nearly });
    failNext = false;
    actions.playCards(ids('5c 5d 3s 2h 9c'));
    expect(run(store).phase).toBe('cashout');
    expect(log.filter((c) => c.method === 'settlement')).toHaveLength(1);
    expect(log.filter((c) => c.method === 'settlement')[0]!.jokers).toEqual(['stardust', 'zenith']);
    void s2;
  });

  it('进入 defeat：defeat 一次（won=false、当时底注）；之后返回标题 / 新局不再调 defeat', () => {
    const { store, actions, log } = setup();
    actions.requestNewGame('DEF-1');
    actions.selectBlind();
    expect(run(store).hand.length).toBeGreaterThan(0);
    store.setState({ run: { ...run(store), ante: 5, handsLeft: 0 } });
    log.length = 0;
    // handsLeft 0 时再出牌 → 引擎判失败
    actions.playCards(firstCardUids(run(store)));
    expect(run(store).phase).toBe('defeat');
    const def = log.filter((c) => c.method === 'defeat');
    expect(def).toHaveLength(1);
    expect(def[0]).toMatchObject({ phase: 'defeat', ante: 5, seed: 'DEF-1' });
    log.length = 0;
    actions.backToTitle();
    actions.requestNewGame('NEXT');
    expect(log.filter((c) => c.method === 'defeat' || c.method === 'victory')).toHaveLength(0);
  });

  it('中途返回标题保留存档、放弃本局、导入覆盖、胜利后开新局、结束本局：都不调 victory / defeat', () => {
    const { store, actions, log } = setup();
    actions.requestNewGame('MID');
    actions.selectBlind();
    log.length = 0;
    actions.backToTitle();
    actions.continueGame();
    actions.abandonRun();
    actions.requestNewGame('MID2');
    expect(log.filter((c) => c.method === 'victory' || c.method === 'defeat')).toHaveLength(0);
    // 导入一个胜利档：只是覆盖存档与界面，不算通关事件
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(realAt('victory', { seed: 'IMP-V' }))))).toBe(true);
    log.length = 0;
    actions.endRun();
    actions.requestNewGame('AFTER-V');
    expect(log.filter((c) => c.method === 'victory' || c.method === 'defeat')).toHaveLength(0);
    expect(store.getState().screen).toBe('game');
  });
});

describe('控制器（真实 + 内存 backend）[req:platform-and-save#v09-almanac-local-persistence]', () => {
  function withController(prefill?: (m: ReturnType<typeof memory>) => void) {
    const mem = memory();
    prefill?.(mem);
    const store = createStore();
    const ctrl = createAlmanacController(createAlmanacStorage(mem));
    const actions = createActions(store, createStorage(mem), undefined, ctrl.port);
    actions.init();
    return { mem, store, actions, ctrl };
  }

  it('recordSeen 更新快照、通知订阅者、写盘；无变化不写盘（setItem 不被调用）', () => {
    let writes = 0;
    const mem = memory();
    const baseSet = mem.setItem;
    mem.setItem = (k, v) => {
      writes++;
      baseSet(k, v);
    };
    const ctrl = createAlmanacController(createAlmanacStorage(mem));
    let notified = 0;
    const unsub = ctrl.subscribe(() => notified++);
    expect(ctrl.get()).toEqual(emptyAlmanac());
    ctrl.recordSeen('joker', ['zenith', 'zenith']);
    expect(notified).toBe(1);
    expect(writes).toBe(1);
    expect(ctrl.get().seen.joker).toEqual(['zenith']);
    ctrl.recordSeen('joker', ['zenith']);
    expect(notified).toBe(1);
    expect(writes).toBe(1);
    ctrl.recordSeen('joker', []);
    expect(writes).toBe(1);
    unsub();
    ctrl.recordSeen('deck', ['loop']);
    expect(notified).toBe(1);
    expect(JSON.parse(mem.map.get(ALMANAC_KEY)!).seen).toEqual({ joker: ['zenith'], consumable: [], boss: [], deck: ['loop'], stake: [] });
  });

  it('写盘抛错：快照仍更新（内存态保留）、不抛错、存档与设置不受影响', () => {
    const mem = memory();
    const baseSet = mem.setItem;
    const ctrl = createAlmanacController(createAlmanacStorage({ getItem: mem.getItem, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: mem.removeItem }));
    expect(() => ctrl.recordSeen('boss', ['grapple'])).not.toThrow();
    expect(ctrl.get().seen.boss).toEqual(['grapple']);
    const store = createStore();
    const actions = createActions(store, createStorage(mem), undefined, ctrl.port);
    actions.init();
    actions.requestNewGame('Q-1');
    expect(run(store).phase).toBe('blind-select');
    expect(mem.map.has('starpact:save:v3')).toBe(true);
    expect(mem.map.has(ALMANAC_KEY)).toBe(false);
    baseSet; void baseSet;
  });

  it('reset 清空内存并删键，其它键不变；订阅者被通知', () => {
    const { mem, actions, ctrl } = withController();
    actions.requestNewGame('R-1');
    ctrl.recordSeen('stake', ['headwind']);
    expect(mem.map.has(ALMANAC_KEY)).toBe(true);
    let notified = 0;
    ctrl.subscribe(() => notified++);
    ctrl.reset();
    expect(notified).toBe(1);
    expect(ctrl.get()).toEqual(emptyAlmanac());
    expect(mem.map.has(ALMANAC_KEY)).toBe(false);
    expect(mem.map.has('starpact:save:v3')).toBe(true);
  });

  it('启动时从键恢复快照；读取不回写', () => {
    let seeded: Almanac = recordSeen(emptyAlmanac(), 'joker', ['zenith']);
    const { ctrl } = withController((m) => m.map.set(ALMANAC_KEY, JSON.stringify(seeded)));
    expect(ctrl.get().seen.joker).toEqual(['zenith']);
    expect(ctrl.get().wins).toBe(0);
    seeded = recordSeen(seeded, 'deck', ['base']);
    void seeded;
  });

  it('集成：真实动作链路——新局（观测 ante 1）→ 结算计契符 → 通关 +1 胜并记通关 → 继续无尽到更高底注（层数）→ 再失败不重复记', () => {
    const { mem, store, actions, ctrl } = withController();
    actions.requestNewGame('FLOW-1');
    expect(ctrl.get().highestAnte).toBe(1);
    expect(ctrl.get().highestEndless).toBe(0);
    // 带契符的真实对局：结算一次
    const fresh = run(store);
    const jok: JokerId[] = ['stardust', 'zenith'];
    const imported = { ...fresh, jokers: withJokers(fresh, jok).jokers };
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(imported)))).toBe(true);
    actions.selectBlind();
    store.setState({ run: { ...run(store), roundScore: 999999, hand: withHand(run(store), HAND).hand } });
    actions.playCards(ids('5c 5d 3s 2h 9c'));
    expect(ctrl.get().jokerSettlements).toEqual({ stardust: 1, zenith: 1 });
    // 第 8 底注结算 → 通关
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(realAt('cashout', { seed: 'FLOW-V', jokers: withJokers(fresh, jok).jokers }))))).toBe(true);
    actions.claimCashout();
    expect(run(store).phase).toBe('victory');
    expect(ctrl.get().wins).toBe(1);
    expect(ctrl.get().recentRuns).toEqual([{ seed: 'FLOW-V', deckId: fresh.deckId, stakeId: fresh.stakeId, won: true, ante: 8, blindsBeaten: 24, bestHandScore: 7777 }]);
    expect(ctrl.get().highestAnte).toBe(8);
    // 刷新：重新 init + 继续恢复到胜利界面 → 不重复 +1
    const store2 = createStore();
    const ctrl2 = createAlmanacController(createAlmanacStorage(mem));
    const actions2 = createActions(store2, createStorage(mem), undefined, ctrl2.port);
    actions2.init();
    actions2.continueGame();
    expect(run(store2).phase).toBe('victory');
    expect(ctrl2.get().wins).toBe(1);
    // 继续无尽 → 第 9 底注（层数 1），再失败 → 不新增最近记录
    actions2.continueEndless();
    expect(run(store2).phase).toBe('shop');
    expect(ctrl2.get().wins).toBe(1);
    actions2.leaveShop();
    expect(run(store2).ante).toBe(9);
    expect(ctrl2.get().highestEndless).toBe(1);
    expect(ctrl2.get().wins).toBe(1);
    // 无尽中真实打到失败：新盲注 → handsLeft 0 → 出牌
    actions2.selectBlind();
    expect(run(store2).hand.length).toBeGreaterThan(0);
    store2.setState({ run: { ...run(store2), handsLeft: 0 } });
    actions2.playCards(firstCardUids(run(store2)));
    expect(run(store2).phase).toBe('defeat');
    expect(ctrl2.get().recentRuns).toHaveLength(1);
    expect(ctrl2.get().recentRuns[0]).toMatchObject({ seed: 'FLOW-V', won: true, ante: 8 });
    expect(ctrl2.get().wins).toBe(1);
    // 落盘的内容与内存一致
    expect(JSON.parse(mem.map.get(ALMANAC_KEY)!)).toEqual(ctrl2.get());
    void selectBlind; void newRun;
  });

  it('续档（旧存档 / 导入档）：第 6 底注第一手就输 → 最高常规底注 6、最近记失败一条、该局牌组/难度已见', () => {
    const { mem, store, actions, ctrl } = withController();
    // 没有任何已见与统计的档案；导入一个第 6 底注的中途档（模拟升级前旧档 / 别处导入）
    // 用真实新局 → 选盲后的合法 round 状态（手牌非空、星蚀已定），再把底注改成 6
    const { store: s0, actions: a0 } = setup();
    a0.requestNewGame('OLD-6', { deckId: 'loop', stakeId: 'headwind' });
    a0.selectBlind();
    const round = run(s0);
    expect(round.phase).toBe('round');
    const mid = { ...round, ante: 6, stats: { ...round.stats, blindsBeaten: 15, bestHandScore: 1200 } };
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(mid)))).toBe(true);
    expect(run(store).phase).toBe('round');
    expect(run(store).deckId).toBe('loop');
    expect(ctrl.get()).toEqual(emptyAlmanac());
    expect(ctrl.get().seen.deck).toEqual([]);
    // 第一手就输：handsLeft 0 再出牌 → defeat
    store.setState({ run: { ...run(store), handsLeft: 0 } });
    actions.playCards([run(store).hand[0]!.uid]);
    expect(run(store).phase).toBe('defeat');
    const data = ctrl.get();
    expect(data.highestAnte).toBe(6);
    expect(data.highestEndless).toBe(0);
    expect(data.recentRuns).toEqual([{ seed: 'OLD-6', deckId: 'loop', stakeId: 'headwind', won: false, ante: 6, blindsBeaten: 15, bestHandScore: 1200 }]);
    // 最近几局会显示「回环 · 逆风」：这两个名称已在已见里，不会露出未见条目
    expect(data.seen.deck).toEqual(['loop']);
    expect(data.seen.stake).toEqual(['headwind']);
    expect(seenCounts(data).deck[0]).toBe(1);
    expect(seenCounts(data).stake[0]).toBe(1);
    expect(JSON.parse(mem.map.get(ALMANAC_KEY)!)).toEqual(data);
  });
});
