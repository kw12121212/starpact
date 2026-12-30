// [req:platform-and-save#autosave-and-resume] [req:player-experience#cashout-and-end-screens]
// 胜利页存档生命周期（v0.7）：进入 victory 保留活动存档；刷新/重开恢复到胜利界面；继续无尽 → 第 8 底注后商店并自动保存；
// 结束本局 / 返回标题 / 新游戏 / 同种子重开才清档；失败仍立即清档。
import { describe, expect, it } from 'vitest';
import type { RunState } from '../../src/engine/types';
import { createActions, isRunOver } from '../../src/state/actions';
import { createStore, type Store } from '../../src/state/store';
import { BACKUP_KEY, createStorage, SAVE_KEY, type StorageLike } from '../../src/platform/storage';
import { parseSave, toEnvelope } from '../../src/engine/save';
import { encodeSaveCode } from '../../src/platform/saveCode';
import { runStageLabel } from '../../src/ui/components/SaveCodeDialog';

function memory(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

function setup(prefill?: (m: ReturnType<typeof memory>) => void) {
  const mem = memory();
  prefill?.(mem);
  const store = createStore();
  const actions = createActions(store, createStorage(mem));
  actions.init();
  return { mem, store, actions };
}

const run = (s: Store) => s.getState().run!;

/** 一个合法、可被 v3 校验通过的第 8 底注结算状态（用真实新局推进到 ante 8 再切阶段，保证牌堆等合法） */
function realAnte8Cashout(): RunState {
  const { store, actions } = setup();
  actions.requestNewGame('WIN8');
  const fresh = run(store);
  return { ...fresh, ante: 8, blindIndex: 2, phase: 'cashout', handsLeft: 1, roundScore: 999999, stats: { ...fresh.stats, blindsBeaten: 24 } };
}

describe('胜利页存档生命周期 [req:platform-and-save#autosave-and-resume]', () => {
  it('进入胜利界面保留活动存档（不清档），isRunOver(victory) 不再视为「已结束的存档」', () => {
    const { mem, store, actions } = setup();
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(realAnte8Cashout())))).toBe(true);
    expect(run(store).phase).toBe('cashout');
    actions.claimCashout();
    expect(run(store).phase).toBe('victory');
    expect(store.getState().hasSave).toBe(true);
    expect(mem.map.has(SAVE_KEY)).toBe(true);
    expect(parseSave(mem.map.get(SAVE_KEY) ?? '').ok).toBe(true);
    // 失败仍然视为结束
    expect(isRunOver({ ...run(store), phase: 'defeat' })).toBe(true);
  });

  it('胜利界面刷新 / 重开：init 后仍有「继续」，继续回到胜利界面（可继续无尽或结束）', () => {
    const { mem, store, actions } = setup();
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(realAnte8Cashout())))).toBe(true);
    actions.claimCashout();
    expect(run(store).phase).toBe('victory');
    // 模拟刷新：新建 store/actions 读同一存储
    const store2 = createStore();
    const actions2 = createActions(store2, createStorage(mem));
    actions2.init();
    expect(store2.getState().hasSave).toBe(true);
    expect(store2.getState().screen).toBe('title');
    actions2.continueGame();
    expect(store2.getState().screen).toBe('game');
    expect(run(store2).phase).toBe('victory');
    expect(store2.getState().hasSave).toBe(true);
  });

  it('继续无尽：进入第 8 底注后的商店（ante 8 / blindIndex 2 / phase shop）并自动保存；之后离开商店进入第 9 底注', () => {
    const { mem, store, actions } = setup();
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(realAnte8Cashout())))).toBe(true);
    actions.claimCashout();
    const before = run(store);
    expect(typeof actions.continueEndless).toBe('function');
    actions.continueEndless();
    const after = run(store);
    expect(after.phase).toBe('shop');
    expect([after.ante, after.blindIndex]).toEqual([8, 2]);
    expect(after.money).toBe(before.money);
    expect(after.stats.blindsBeaten).toBe(before.stats.blindsBeaten);
    expect(after.shop).not.toBeNull();
    expect(store.getState().hasSave).toBe(true);
    const saved = parseSave(mem.map.get(SAVE_KEY) ?? '');
    expect(saved.ok && saved.value.run.phase === 'shop' && saved.value.run.ante === 8).toBe(true);
    actions.leaveShop();
    expect([run(store).ante, run(store).blindIndex, run(store).phase]).toEqual([9, 0, 'blind-select']);
  });

  it('胜利界面选「结束本局」/ 返回标题：清理活动存档，标题不再显示继续', () => {
    for (const act of ['endRun', 'backToTitle'] as const) {
      const { mem, store, actions } = setup();
      expect(actions.importSaveCode(encodeSaveCode(toEnvelope(realAnte8Cashout())))).toBe(true);
      actions.claimCashout();
      expect(run(store).phase).toBe('victory');
      expect(store.getState().hasSave).toBe(true);
      if (act === 'endRun') {
        expect(typeof actions.endRun).toBe('function');
        actions.endRun();
      } else {
        actions.backToTitle();
      }
      expect([store.getState().screen, store.getState().hasSave, store.getState().run]).toEqual(['title', false, null]);
      expect(mem.map.has(SAVE_KEY)).toBe(false);
      expect(mem.map.has(BACKUP_KEY)).toBe(false);
    }
  });

  it('胜利界面「新游戏」/「同种子重开」：直接开新局覆盖旧档（无确认弹层、无残留 pending），同种子重开沿用原牌组 / 难度', () => {
    const { mem, store, actions } = setup();
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope({ ...realAnte8Cashout(), deckId: 'loop', stakeId: 'headwind' })))).toBe(true);
    actions.claimCashout();
    expect(run(store).phase).toBe('victory');
    expect(store.getState().hasSave).toBe(true);
    // 同种子重开（终局页 run-end-restart-seed）：胜利界面没有覆盖确认弹层，必须直接开新局
    actions.requestNewGame('WIN8', { deckId: 'loop', stakeId: 'headwind' });
    expect(store.getState().pendingNewGame).toBeNull();
    expect(store.getState().screen).toBe('game');
    expect(run(store).seed).toBe('WIN8');
    expect(run(store).ante).toBe(1);
    expect(run(store).phase).toBe('blind-select');
    expect([run(store).deckId, run(store).stakeId]).toEqual(['loop', 'headwind']);
    const saved = parseSave(mem.map.get(SAVE_KEY) ?? '');
    expect(saved.ok && saved.value.run.phase === 'blind-select' && saved.value.run.ante === 1 && saved.value.run.deckId === 'loop').toBe(true);
    // 「新游戏」（play-again）：再回胜利界面点它，随机种子、同样直接开新局
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope({ ...realAnte8Cashout(), seed: 'WIN8' })))).toBe(true);
    actions.claimCashout();
    expect(run(store).phase).toBe('victory');
    actions.requestNewGame('');
    expect(store.getState().pendingNewGame).toBeNull();
    expect(store.getState().screen).toBe('game');
    expect(run(store).phase).toBe('blind-select');
    expect(run(store).ante).toBe(1);
    expect(run(store).seed.length).toBeGreaterThan(0);
    expect(run(store).seed).not.toBe('WIN8');
  });

  it('标题页有活动存档（非胜利界面）时「新游戏」仍走既有覆盖确认，取消不改存档', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('KEEPME');
    const before = mem.map.get(SAVE_KEY);
    actions.backToTitle();
    actions.requestNewGame('FRESH');
    expect(store.getState().pendingNewGame?.seed).toBe('FRESH');
    expect(run(store).seed).toBe('KEEPME');
    actions.cancelNewGame();
    expect(store.getState().pendingNewGame).toBeNull();
    expect(run(store).seed).toBe('KEEPME');
    expect(mem.map.get(SAVE_KEY)).toBe(before);
  });

  it('失败仍立即清理活动存档（不变）', () => {
    const { mem, store, actions } = setup();
    actions.requestNewGame('LOSE9');
    actions.selectBlind();
    store.setState({ run: { ...run(store), handsLeft: 1 } });
    const hand = run(store).hand;
    actions.playCards([hand[0]!.uid]);
    expect(run(store).phase).toBe('defeat');
    expect(store.getState().hasSave).toBe(false);
    expect(mem.map.has(SAVE_KEY)).toBe(false);
  });
});

describe('标题进度摘要在胜利界面存档上可读 [req:player-experience#v07-run-options-ui]', () => {
  it('runStageLabel 对 victory 存档给出可读阶段（不抛错、非空）', () => {
    const s = realAnte8Cashout();
    const victory = { ...s, phase: 'victory' as const };
    const label = runStageLabel(victory, ((k: string) => k) as never, { label: () => '', name: () => '', desc: () => '', text: () => ({ name: '', desc: '' }), card: () => '' } as never);
    expect(typeof label).toBe('string');
    expect(label.length).toBeGreaterThan(0);
  });
});

describe('无尽界面显示 [req:player-experience#v07-endless-ui]', () => {
  it('底注显示：1–8 为「n / 8」，9+ 只显示数字（不出现「9 / 8」）', async () => {
    const { anteLabel } = await import('../../src/ui/components/Info');
    expect(anteLabel(1)).toBe('1 / 8');
    expect(anteLabel(8)).toBe('8 / 8');
    expect(anteLabel(9)).toBe('9');
    expect(anteLabel(12)).toBe('12');
    expect(anteLabel(100)).toBe('100');
  });

  it('继续无尽 / 结束本局 双语键齐全且非空', async () => {
    const { UI_TEXTS } = await import('../../src/i18n/uiTexts');
    for (const key of ['continueEndless', 'endRun'] as const) {
      expect(UI_TEXTS['zh-CN'][key].length).toBeGreaterThan(0);
      expect(UI_TEXTS.en[key].length).toBeGreaterThan(0);
    }
  });
});

describe('终局页不露局内菜单 [req:player-experience#v07-endless-ui] [req:platform-and-save#autosave-and-resume]', () => {
  async function isInRunOf(store: Store) {
    const { isInRun } = await import('../../src/ui/components/RunMenu');
    return isInRun(store.getState());
  }

  it('胜利界面 isInRun=false（无 ☰ / ?）；defeat 停留期（演出快照未点继续）仍为 true；进入 defeat 终局页后 false', async () => {
    const { store, actions } = setup();
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(realAnte8Cashout())))).toBe(true);
    actions.claimCashout();
    expect(run(store).phase).toBe('victory');
    expect(await isInRunOf(store)).toBe(false);
    // 失败：最后一手打完后的停留期（presentation 挂在 defeat 上）仍算局内；点「继续」进入终局页后不算
    const { store: s2, actions: a2 } = setup();
    a2.requestNewGame('LOSEMENU');
    a2.selectBlind();
    s2.setState({ run: { ...run(s2), handsLeft: 1 } });
    const uid = run(s2).hand[0]!.uid;
    a2.playCards([uid]);
    expect(run(s2).phase).toBe('defeat');
    expect(s2.getState().presentation).not.toBeNull();
    expect(await isInRunOf(s2)).toBe(true);
    a2.finishPresentation();
    expect(s2.getState().presentation).toBeNull();
    expect(await isInRunOf(s2)).toBe(false);
  });

  it('从胜利界面经菜单「保存并返回标题」不会误删档：胜利页本无菜单；直接调用 saveNow 后 backToTitle 按既有口径清档（玩家显式返回）', async () => {
    const { store, actions } = setup();
    expect(actions.importSaveCode(encodeSaveCode(toEnvelope(realAnte8Cashout())))).toBe(true);
    actions.claimCashout();
    expect(await isInRunOf(store)).toBe(false);
    actions.saveNow();
    expect(store.getState().hasSave).toBe(true);
    expect(run(store).phase).toBe('victory');
  });
});
