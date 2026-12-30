import { describe, expect, it } from 'vitest';
import { cardFace } from '../../src/engine/cards';
import { playCards } from '../../src/engine/run';
import { createActions, type Actions } from '../../src/state/actions';
import { deriveHandPresentation, presentationHoldsRound } from '../../src/state/presentation';
import { createStore, type Store } from '../../src/state/store';
import { getMotionPrefs, setMotionPrefs } from '../../src/platform/motionPrefs';
import { parseSettings, patchSettings } from '../../src/platform/settings';
import { createStorage, SAVE_KEY, type StorageLike } from '../../src/platform/storage';
import { ids } from './helpers';
import { HAND, nearlyWon, startBossRound, startRound, withHand } from './runHelpers';

/** 距门槛只差 1 分、手牌固定的一局 */
function roundOneBelow() {
  return nearlyWon(withHand(startRound('PRESENT'), HAND));
}

// [req:player-experience#original-presentation]
describe('hand presentation snapshot (in-memory only)', () => {
  it('captures the played cards, the previous score and the outcome phase', () => {
    const before = roundOneBelow();
    const uids = ids('5c 5d');
    const result = playCards(before, uids);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const pres = deriveHandPresentation(before, result.state, uids);
    expect(pres).not.toBeNull();
    expect(pres!.played.map((c) => cardFace(c.rank, c.suit))).toEqual(['5-clubs', '5-diamonds']);
    expect(pres!.prevScore).toBe(before.roundScore);
    expect(pres!.prevHandsLeft).toBe(before.handsLeft);
    expect(pres!.outcome).toBe('cashout');
    expect(result.state.phase).toBe('cashout');
  });

  it('reports no outcome for an ordinary hand and null when nothing was played', () => {
    const before = withHand(startRound('PRESENT'), HAND);
    const uids = ids('5c 5d');
    const result = playCards(before, uids);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(deriveHandPresentation(before, result.state, uids)!.outcome).toBeNull();
    expect(deriveHandPresentation(before, result.state, [])).toBeNull();
  });

  it('holds the round screen while the snapshot exists for round / cashout / defeat only', () => {
    expect(presentationHoldsRound(null, { phase: 'round' })).toBe(false);
    const pres = { played: [], prevScore: 0, prevHandsLeft: 4, outcome: 'cashout' as const };
    expect(presentationHoldsRound(pres, { phase: 'round' })).toBe(true);
    expect(presentationHoldsRound(pres, { phase: 'cashout' })).toBe(true);
    expect(presentationHoldsRound(pres, { phase: 'defeat' })).toBe(true);
    expect(presentationHoldsRound(pres, { phase: 'shop' })).toBe(false);
    expect(presentationHoldsRound(pres, null)).toBe(false);
  });

  it('the snapshot never enters the save: the run carries no presentation fields', () => {
    const before = withHand(startRound('PRESENT'), HAND);
    const result = playCards(before, ids('5c 5d'));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(JSON.stringify(result.state)).not.toContain('prevScore');
    expect('presentation' in result.state).toBe(false);
  });
});

describe('motion preferences', () => {
  it('persist scoreSpeed and reducedMotion incrementally and reject invalid values', () => {
    setMotionPrefs({ scoreSpeed: 2, reducedMotion: 'on' });
    expect(getMotionPrefs()).toEqual({ scoreSpeed: 2, reducedMotion: 'on' });
    expect(parseSettings({ scoreSpeed: 3, reducedMotion: 'sometimes' })).toEqual(parseSettings({}));
    expect(parseSettings({ scoreSpeed: 4, reducedMotion: 'off' }).scoreSpeed).toBe(4);
    expect(parseSettings({ scoreSpeed: 4, reducedMotion: 'off' }).reducedMotion).toBe('off');
    const map = new Map<string, string>();
    const backend = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
    backend.setItem('starpact:settings:v1', JSON.stringify({ muted: true, future: 'keep' }));
    const next = patchSettings({ scoreSpeed: 4 }, backend);
    expect(next.scoreSpeed).toBe(4);
    expect(next.reducedMotion).toBe('system');
    expect(next.muted).toBe(true);
    expect(JSON.parse(map.get('starpact:settings:v1')!)).toEqual({ muted: true, future: 'keep', scoreSpeed: 4 });
    setMotionPrefs({ scoreSpeed: 1, reducedMotion: 'system' });
  });
});

describe('presentation re-entry and cleanup (action layer)', () => {
  function memory(): StorageLike & { map: Map<string, string> } {
    const map = new Map<string, string>();
    return {
      map,
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => void map.set(k, v),
      removeItem: (k) => void map.delete(k),
    };
  }
  function setup() {
    const mem = memory();
    const store = createStore();
    const actions = createActions(store, createStorage(mem));
    actions.init();
    return { mem, store, actions };
  }
  /** 新游戏 → 选盲 → 固定手牌 → 出一对（演出快照由此产生） */
  function playOneHand(store: Store, actions: Actions, seed = 'STAR42'): void {
    actions.requestNewGame(seed);
    actions.selectBlind();
    store.setState({ run: withHand(store.getState().run!, HAND) });
    actions.playCards(ids('5c 5d'));
    expect(store.getState().presentation).not.toBeNull();
  }

  it('ignores playCards and discardCards while a hand presentation exists; resumes once it is finished', () => {
    const { mem, store, actions } = setup();
    playOneHand(store, actions);
    const s = store.getState();
    expect(s.run?.handsLeft).toBe(3);
    const runJson = JSON.stringify(s.run);
    const saved = mem.map.get(SAVE_KEY);
    const pres = s.presentation;
    // 演出中：第二手与弃牌都不得结算——对局、存档、快照三者都不变
    actions.playCards(ids('3s 2h'));
    actions.discardCards(ids('9c'));
    const after = store.getState();
    expect(after.presentation).toBe(pres);
    expect(JSON.stringify(after.run)).toBe(runJson);
    expect(mem.map.get(SAVE_KEY)).toBe(saved);
    // 演出结束后动作恢复
    actions.finishPresentation();
    expect(store.getState().presentation).toBeNull();
    actions.discardCards(ids('9c'));
    expect(store.getState().run?.discardsLeft).toBe(2);
  });

  it('under Blue Chime the engine forces a new card right after a hand; a second play / discard during the presentation is still rejected', () => {
    const { store, actions } = setup();
    actions.requestNewGame('STAR42');
    // 换成固定手牌后把强制牌指到手里的一张（J♦）：青铃要求每手都带上它
    const round = withHand(startBossRound('blue-chime'), HAND);
    const forced = round.hand.find((c) => cardFace(c.rank, c.suit) === 'J-diamonds')!.uid;
    store.setState({ run: { ...round, forcedCardUid: forced } });
    expect(forced).not.toBeNull();
    actions.playCards([...ids('5c 5d'), forced]);
    const s = store.getState();
    expect(s.presentation).not.toBeNull();
    const nextForced = s.run!.forcedCardUid!;
    expect(nextForced).not.toBeNull();
    expect(s.run!.hand.some((c) => c.uid === nextForced)).toBe(true);
    expect(nextForced).not.toBe(forced);
    const { handsLeft, discardsLeft } = s.run!;
    const handSize = s.run!.hand.length;
    // 连点快进：用新的强制牌再出一次、或把它弃掉——都无效（按钮之外动作层也挡）
    actions.playCards([nextForced]);
    actions.discardCards([nextForced]);
    expect(store.getState().run?.handsLeft).toBe(handsLeft);
    expect(store.getState().run?.discardsLeft).toBe(discardsLeft);
    expect(store.getState().run?.hand.length).toBe(handSize);
    expect(store.getState().presentation).toBe(s.presentation);
  });

  it('every leave / re-entry transition clears the presentation and busy flags', () => {
    // 演出中「放弃本局」→ 新游戏：旧局的快照不得劫持新局
    {
      const { store, actions } = setup();
      playOneHand(store, actions);
      store.setState({ busy: true });
      actions.abandonRun();
      expect(store.getState()).toMatchObject({ screen: 'title', presentation: null, busy: false, hasSave: false });
      actions.requestNewGame('STAR43');
      expect(store.getState()).toMatchObject({ screen: 'game', presentation: null, busy: false });
      expect(store.getState().run?.seed).toBe('STAR43');
    }
    // 演出中「保存并返回标题」→ 继续：续局不带快照
    {
      const { store, actions } = setup();
      playOneHand(store, actions);
      store.setState({ busy: true });
      actions.backToTitle();
      expect(store.getState()).toMatchObject({ screen: 'title', presentation: null, busy: false, hasSave: true });
      actions.continueGame();
      expect(store.getState()).toMatchObject({ screen: 'game', presentation: null, busy: false });
      expect(store.getState().run?.phase).toBe('round');
    }
    // 有活动存档时请求新游戏 → 确认 → 新局从干净的表现层开始
    {
      const { store, actions } = setup();
      playOneHand(store, actions);
      store.setState({ busy: true });
      actions.requestNewGame('STAR44');
      expect(store.getState().pendingNewGame).not.toBeNull();
      actions.confirmNewGame();
      expect(store.getState()).toMatchObject({ screen: 'game', presentation: null, busy: false });
      expect(store.getState().run?.seed).toBe('STAR44');
    }
    // 导入存档码
    {
      const { store, actions } = setup();
      playOneHand(store, actions);
      const code = actions.exportSaveCode();
      expect(code).not.toBeNull();
      store.setState({ busy: true });
      expect(actions.importSaveCode(code!)).toBe(true);
      expect(store.getState()).toMatchObject({ screen: 'game', presentation: null, busy: false });
    }
    // 重新 init（刷新 / 重启）
    {
      const { store, actions } = setup();
      playOneHand(store, actions);
      store.setState({ busy: true });
      actions.init();
      expect(store.getState()).toMatchObject({ screen: 'title', presentation: null, busy: false });
    }
  });
});
