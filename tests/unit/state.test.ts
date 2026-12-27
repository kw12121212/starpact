import { describe, expect, it } from 'vitest';
import { text } from './messageText';
import type { RunState } from '../../src/engine/types';
import { createActions } from '../../src/state/actions';
import { createStore, type Store } from '../../src/state/store';
import { BACKUP_KEY, createStorage, SAVE_KEY, type StorageLike } from '../../src/platform/storage';
import { parseSave, toEnvelope } from '../../src/engine/save';
import { encodeSaveCode } from '../../src/platform/saveCode';
import { targetScore } from '../../src/engine/bosses';
import { ids } from './helpers';
import { HAND, withHand, withInstruments, withJokers } from './runHelpers';

function memory(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

function setup(prefill?: (s: ReturnType<typeof memory>) => void) {
  const mem = memory();
  prefill?.(mem);
  const storage = createStorage(mem);
  const store = createStore();
  const actions = createActions(store, storage);
  actions.init();
  return { mem, storage, store, actions };
}

const run = (s: Store) => s.getState().run!;

describe('命令接线与自动保存', () => {
  it('新游戏 → 选盲 → 出牌：每步后本地都有存档且与内存一致', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('STAR42');
    expect(store.getState().screen).toBe('game');
    expect(store.getState().pendingNewGame).toBeNull();
    expect(parseSave(mem.map.get(SAVE_KEY) ?? '').ok).toBe(true);
    expect(store.getState().run?.seed).toBe('STAR42');
    actions.selectBlind();
    expect(store.getState().run?.phase).toBe('round');
    store.setState({ run: withHand(run(store), HAND) });
    actions.playCards(ids('5c 5d'));
    expect(store.getState().run?.roundScore).toBe(40);
    expect(store.getState().notice).toBeNull();
    const saved = parseSave(mem.map.get(SAVE_KEY) ?? '');
    expect(saved.ok && saved.value.run).toEqual(run(store));
    // 演出结束后（界面在演出完调用）才能弃牌
    actions.finishPresentation();
    actions.discardCards(ids('2c'));
    expect(store.getState().run?.discardsLeft).toBe(2);
    expect(parseSave(mem.map.get(SAVE_KEY) ?? '').ok ? true : false).toBe(true);
  });

  it('非法操作返回原因且不改状态与存档', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('ILLEGAL');
    actions.selectBlind();
    const before = mem.map.get(SAVE_KEY);
    const runBefore = run(store);
    actions.playCards([]);
    expect(text(store.getState().notice)).toContain('1–5');
    expect(store.getState().run).toBe(runBefore);
    expect(mem.map.get(SAVE_KEY)).toBe(before);
    actions.buyShopItem(0);
    expect(text(store.getState().notice)).toContain('商店');
    actions.dismissNotice();
    expect(store.getState().notice).toBeNull();
  });

  it('没有对局时操作给出提示', () => {
    const { store, actions } = setup();
    actions.selectBlind();
    expect(text(store.getState().notice)).toContain('没有进行中的对局');
    expect(actions.exportSaveCode()).toBeNull();
  });
});

describe('新游戏覆盖确认与继续', () => {
  it('有活动存档时新游戏需确认；取消不改存档；确认后覆盖', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('FIRST');
    actions.selectBlind();
    const before = mem.map.get(SAVE_KEY);
    actions.backToTitle();
    expect(store.getState().screen).toBe('title');
    expect(store.getState().hasSave).toBe(true);
    actions.requestNewGame('SECOND');
    expect(store.getState().screen).toBe('title');
    expect(store.getState().pendingNewGame?.seed).toBe('SECOND');
    expect(mem.map.get(SAVE_KEY)).toBe(before);
    actions.cancelNewGame();
    expect(store.getState().pendingNewGame).toBeNull();
    expect(mem.map.get(SAVE_KEY)).toBe(before);
    actions.requestNewGame('SECOND');
    actions.confirmNewGame();
    expect(store.getState().screen).toBe('game');
    expect(run(store).seed).toBe('SECOND');
    expect(store.getState().hasSave).toBe(true);
  });

  it('留空种子时自动生成并显示', () => {
    const { store, actions } = setup();
    actions.requestNewGame('  ');
    expect(run(store).seed.length).toBeGreaterThanOrEqual(6);
    expect(store.getState().hasSave).toBe(true);
  });

  it('继续：从存档恢复到最近保存的阶段', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('RESUME');
    actions.selectBlind();
    store.setState({ run: withHand(run(store), HAND) });
    actions.playCards(ids('5c 5d'));
    const snapshot = run(store);
    // 模拟刷新：全新 store 从同一存储初始化
    const fresh = setup((m) => {
      for (const [k, v] of mem.map) m.map.set(k, v);
    });
    expect(fresh.store.getState().hasSave).toBe(true);
    expect(fresh.store.getState().screen).toBe('title');
    fresh.actions.continueGame();
    expect(fresh.store.getState().screen).toBe('game');
    expect(run(fresh.store)).toEqual(snapshot);
  });

  it('存档损坏：标题提示，不显示继续', () => {
    const { store } = setup((m) => {
      m.map.set(SAVE_KEY, 'junk');
      m.map.set(BACKUP_KEY, 'junk2');
    });
    expect(store.getState().hasSave).toBe(false);
    expect(text(store.getState().loadMessage)).toContain('存档损坏');
  });

  it('主档损坏回退备份：可继续并提示', () => {
    const first = setup();
    first.actions.requestNewGame('BACKUP');
    const { store } = setup((m) => {
      m.map.set(SAVE_KEY, 'junk');
      m.map.set(BACKUP_KEY, first.mem.map.get(SAVE_KEY) ?? '');
    });
    expect(store.getState().hasSave).toBe(true);
    expect(text(store.getState().loadMessage)).toContain('备份');
  });
});

describe('导出与导入', () => {
  it('导出存档码；清空后导入恢复同一对局', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('CODE');
    actions.selectBlind();
    const code = actions.exportSaveCode();
    expect(code).toMatch(/^STARPACT1:/);
    mem.map.clear();
    expect(actions.importSaveCode(code as string)).toBe(true);
    expect(store.getState().screen).toBe('game');
    expect(run(store).seed).toBe('CODE');
    expect(store.getState().hasSave).toBe(true);
    expect(parseSave(mem.map.get(SAVE_KEY) ?? '').ok).toBe(true);
  });

  it('导入非法存档码：提示失败，当前对局与存档不变', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('KEEPME');
    const before = mem.map.get(SAVE_KEY);
    expect(actions.importSaveCode('nope')).toBe(false);
    expect(text(store.getState().notice)).toContain('导入失败');
    expect(run(store).seed).toBe('KEEPME');
    expect(mem.map.get(SAVE_KEY)).toBe(before);
  });
});

describe('终局清理', () => {
  it('导入已结束的对局：只展示终局，不留活动存档，再来一局不需覆盖确认', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('ENDED');
    const ended: RunState = { ...run(store), phase: 'defeat' };
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(ended)))).toBe(true);
    expect(run(store).phase).toBe('defeat');
    expect(store.getState().hasSave).toBe(false);
    expect(mem.map.get(SAVE_KEY)).toBeUndefined();
    actions.requestNewGame('FRESH');
    expect(store.getState().pendingNewGame).toBeNull();
    expect(store.getState().screen).toBe('game');
    expect(run(store).seed).toBe('FRESH');
  });

  it('胜利或失败后清理活动存档，返回标题不显示继续', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('LOSE');
    actions.selectBlind();
    store.setState({ run: { ...run(store), handsLeft: 1 } });
    store.setState({ run: withHand(run(store), HAND) });
    actions.playCards(ids('2c'));
    expect(run(store).phase).toBe('defeat');
    expect(store.getState().hasSave).toBe(false);
    expect(mem.map.has(SAVE_KEY)).toBe(false);
    expect(mem.map.has(BACKUP_KEY)).toBe(false);
    actions.backToTitle();
    expect([store.getState().screen, store.getState().hasSave, store.getState().run]).toEqual(['title', false, null]);
  });

  it('击败盲注 → 结算 → 商店全程保存', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('SHOPFLOW');
    actions.selectBlind();
    store.setState({ run: withHand({ ...run(store), roundScore: targetScore(run(store)) - 1 }, HAND) });
    actions.playCards(ids('5c 5d'));
    expect(run(store).phase).toBe('cashout');
    actions.claimCashout();
    expect(run(store).phase).toBe('shop');
    expect(store.getState().hasSave).toBe(true);
    expect(parseSave(mem.map.get(SAVE_KEY) ?? '').ok).toBe(true);
    actions.rerollShop();
    expect(run(store).shop?.paidRerolls).toBe(1);
    actions.leaveShop();
    expect([run(store).phase, run(store).blindIndex]).toEqual(['blind-select', 1]);
  });
});

describe('计分进行中锁定契符操作', () => {
  it('busy 时出售与调序被拒绝；解除后可调序并持久化', () => {
    const { store, actions } = setup();
    actions.requestNewGame('BUSY');
    actions.selectBlind();
    store.setState({ run: withJokers(run(store), ['stardust', 'gravel']) });
    actions.setBusy(true);
    actions.sellJoker(1);
    expect(text(store.getState().notice)).toContain('计分进行中');
    expect(run(store).jokers).toHaveLength(2);
    actions.reorderJoker(1, 1);
    expect(text(store.getState().notice)).toContain('计分进行中');
    actions.setBusy(false);
    actions.reorderJoker(1, 1);
    expect(run(store).jokers.map((j) => j.id)).toEqual(['gravel', 'stardust']);
    expect(actions.hasJoker('stardust')).toBe(true);
  });
});

describe('音效钩子与星仪使用返回值', () => {
  function setupWithSfx() {
    const mem = memory();
    const played: string[] = [];
    const store = createStore();
    const actions = createActions(store, createStorage(mem), { play: (n) => void played.push(n) });
    actions.init();
    return { mem, store, actions, played };
  }

  it('成功命令触发对应音效；被拒触发 invalid；败局触发 defeat', () => {
    const { mem, store, actions, played } = setupWithSfx();
    actions.requestNewGame('STAR42');
    actions.selectBlind();
    store.setState({ run: withHand(run(store), HAND) });
    actions.playCards(ids('5c 5d'));
    actions.finishPresentation();
    actions.playCards([999999]);
    expect(actions.useInstrument(42)).toBe(false);
    store.setState({ run: withInstruments(run(store), ['lone-star']) });
    expect(actions.useInstrument(1)).toBe(true);
    expect(played).toEqual(['select', 'select', 'play', 'invalid', 'invalid', 'use-instrument']);
    // 最后一手出单牌没达标：败局，清空活动存档并播 defeat
    store.setState({ run: { ...withHand(run(store), HAND), handsLeft: 1, roundScore: 0 } });
    actions.playCards(ids('9c'));
    expect(run(store).phase).toBe('defeat');
    expect(mem.map.has(SAVE_KEY)).toBe(false);
    expect(played.at(-1)).toBe('defeat');
  });

  it('不传音效端口时一切照常（静默）', () => {
    const { store, actions } = setup();
    actions.requestNewGame('STAR42');
    actions.selectBlind();
    expect(store.getState().screen).toBe('game');
  });
});
