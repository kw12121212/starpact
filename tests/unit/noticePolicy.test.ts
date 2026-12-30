// 全局提示 Toast 的判定（noticePolicy）与动作层的错误提示行为：错误保留到关闭或成功操作、同一错误不堆叠、
// 成功类提示才自动消失。UI 层所有按钮都先校验再放行（出牌 / 弃牌 / 购买 / 导出 / 导入），玩家正常操作触发不了错误 Toast，
// 错误路径是防御层——这里用动作层 + 假存储直接驱动真实命令来覆盖它。
import { describe, expect, it } from 'vitest';
import { msg } from '../../src/i18n/messageCore';
import { createActions, type Actions } from '../../src/state/actions';
import { createStore, type Store } from '../../src/state/store';
import { createStorage, type StorageLike } from '../../src/platform/storage';
import { AUTO_DISMISS_MS, errorDismissesOnRunChange, isTransientNotice, noticeRole, noticeSignature, TRANSIENT_KEYS } from '../../src/ui/noticePolicy';

function memory(): StorageLike {
  const map = new Map<string, string>();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}
function setup(): { store: Store; actions: Actions } {
  const store = createStore();
  const actions = createActions(store, createStorage(memory()));
  actions.init();
  actions.requestNewGame('NOTICE');
  actions.selectBlind();
  return { store, actions };
}

describe('notice policy (pure)', () => {
  it('only success notices auto-dismiss; errors never do', () => {
    for (const key of TRANSIENT_KEYS) expect(isTransientNotice(msg(key as never)), key).toBe(true);
    expect(AUTO_DISMISS_MS).toBe(3000);
    for (const key of ['select.not-in-hand', 'shop.no-money', 'save.import-failed', 'joker.busy-sell', 'instrument.sell-phase']) {
      expect(isTransientNotice(msg(key as never)), key).toBe(false);
    }
    expect(isTransientNotice(null)).toBe(false);
  });

  it('the same text is the same notice (no stacking, no timer reset); different params are a new one', () => {
    const a = msg('shop.no-money', { cost: 5 });
    expect(noticeSignature(a)).toBe(noticeSignature(msg('shop.no-money', { cost: 5 })));
    expect(noticeSignature(a)).not.toBe(noticeSignature(msg('shop.no-money', { cost: 6 })));
    expect(noticeSignature(null)).toBeNull();
  });

  it('an error is dismissed when the run changes (a successful action), and only then', () => {
    const err = msg('select.not-in-hand');
    const run = { money: 4 };
    expect(errorDismissesOnRunChange(err, run, run)).toBe(false);
    expect(errorDismissesOnRunChange(err, { ...run }, run)).toBe(true);
    // 成功类提示不走这条：由计时器收起
    const ok = msg('skip.success', { tag: 'glean', message: msg('tag.gain-money', { amount: 4 }) });
    expect(errorDismissesOnRunChange(ok, { ...run }, run)).toBe(false);
    expect(errorDismissesOnRunChange(null, { ...run }, run)).toBe(false);
  });

  it('errors are assertive alerts, success notices are polite status', () => {
    expect(noticeRole(msg('select.not-in-hand'))).toEqual({ kind: 'error', role: 'alert', live: 'assertive' });
    expect(noticeRole(msg('save.import-ok'))).toEqual({ kind: 'info', role: 'status', live: 'polite' });
  });
});

describe('error notices at the action layer (real commands, in-memory store)', () => {
  it('a failing command raises one error notice; the same failure again does not stack; a successful command clears it', () => {
    const { store, actions } = setup();
    expect(store.getState().notice).toBeNull();
    // 真实失败：选的牌不在手里
    actions.playCards([999]);
    const first = store.getState().notice;
    expect(first).not.toBeNull();
    expect(first!.key).toBe('select.not-in-hand');
    expect(noticeRole(first!).kind).toBe('error');
    expect(isTransientNotice(first)).toBe(false);
    // 同一错误再触发：仍是同一条（状态里只有一个 notice 槽位，同签名）
    actions.playCards([999]);
    const second = store.getState().notice;
    expect(noticeSignature(second)).toBe(noticeSignature(first));
    // 没有成功的操作：对局没变，错误保留（不会因为时间过去而消失）
    expect(errorDismissesOnRunChange(second, store.getState().run, store.getState().run)).toBe(false);
    // 成功的操作（弃一张真的手牌）改变对局状态：错误收起
    const uid = store.getState().run!.hand[0]!.uid;
    actions.discardCards([uid]);
    expect(store.getState().notice).toBeNull();
    expect(store.getState().run!.discardsUsed).toBe(1);
  });

  it('the player can close an error by hand', () => {
    const { store, actions } = setup();
    actions.playCards([999]);
    expect(store.getState().notice).not.toBeNull();
    actions.dismissNotice();
    expect(store.getState().notice).toBeNull();
  });

  it('a success notice replaces an error and is transient', () => {
    const { store, actions } = setup();
    actions.playCards([999]);
    expect(isTransientNotice(store.getState().notice)).toBe(false);
    // 进入对局时小盲注的星签已被没收：把局面推到下一道（大盲注的星签仍待领）的选盲页再跳过，成功提示替换错误
    store.setState({ run: { ...store.getState().run!, phase: 'blind-select', blindIndex: 1 } });
    actions.skipBlind();
    const notice = store.getState().notice;
    expect(notice?.key).toBe('skip.success');
    expect(isTransientNotice(notice)).toBe(true);
    expect(noticeRole(notice!).role).toBe('status');
  });
});

describe('界面层直接给提示 [req:v08-help-onboarding-and-feedback]', () => {
  it('showNotice 把结构化消息放进 notice（v0.8 V8-09：帮助里「重看引导」的短提示），dismissNotice 清掉；该提示 3 秒自动消失', () => {
    const { store, actions } = setup();
    actions.showNotice('onboarding.reset-later');
    expect(store.getState().notice).toEqual(msg('onboarding.reset-later'));
    expect(isTransientNotice(store.getState().notice), '短提示自动消失').toBe(true);
    expect(noticeRole(store.getState().notice!).role).toBe('status');
    actions.dismissNotice();
    expect(store.getState().notice).toBeNull();
  });
});
