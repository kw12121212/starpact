// 两段确认的纯逻辑：首次进入待确认、2.5 秒窗口内再次确认、超时 / 取消复位，且复位不产生副作用。
import { describe, expect, it } from 'vitest';
import { CONFIRM_WINDOW_MS, createTwoStepConfirm, focusLeftGroup, type ConfirmTimers } from '../../src/ui/confirmStep';

/** 假计时器：手动推进时间，记录是否安排过复位以及是否被取消 */
function fakeTimers() {
  let now = 0;
  const queue: { at: number; fn: () => void; id: number }[] = [];
  let nextId = 1;
  const timers: ConfirmTimers = {
    setTimeout: (fn, ms) => {
      const id = nextId++;
      queue.push({ at: now + ms, fn, id });
      return id;
    },
    clear: (handle) => {
      const i = queue.findIndex((t) => t.id === handle);
      if (i >= 0) queue.splice(i, 1);
    },
  };
  return {
    timers,
    advance(ms: number) {
      now += ms;
      for (const t of queue.filter((x) => x.at <= now).sort((a, b) => a.at - b.at)) {
        queue.splice(queue.indexOf(t), 1);
        t.fn();
      }
    },
    scheduled: () => queue.length,
  };
}

describe('two-step confirm', () => {
  it('first request only arms the pending state; the second request inside the window confirms', () => {
    const clock = fakeTimers();
    const changes: boolean[] = [];
    const c = createTwoStepConfirm((p) => changes.push(p), clock.timers);
    expect(c.request()).toBe(false);
    expect(c.isPending()).toBe(true);
    expect(changes).toEqual([true]);
    expect(clock.scheduled()).toBe(1);
    clock.advance(CONFIRM_WINDOW_MS - 1);
    expect(c.request()).toBe(true);
    expect(c.isPending()).toBe(false);
    expect(changes).toEqual([true, false]);
    expect(clock.scheduled()).toBe(0);
  });

  it('the window is 2.5 s: one ms before it the state is still pending, at 2.5 s it resets on its own', () => {
    expect(CONFIRM_WINDOW_MS).toBe(2500);
    const clock = fakeTimers();
    const changes: boolean[] = [];
    const c = createTwoStepConfirm((p) => changes.push(p), clock.timers);
    c.request();
    clock.advance(2499);
    expect(c.isPending()).toBe(true);
    clock.advance(1);
    expect(c.isPending()).toBe(false);
    expect(changes).toEqual([true, false]);
    // 超时后再点是「第一次」，不是确认
    expect(c.request()).toBe(false);
  });

  it('reset cancels the timer, is idempotent and never notifies from the idle state', () => {
    const clock = fakeTimers();
    const changes: boolean[] = [];
    const c = createTwoStepConfirm((p) => changes.push(p), clock.timers);
    c.reset();
    expect(changes).toEqual([]);
    c.request();
    c.reset();
    c.reset();
    expect(changes).toEqual([true, false]);
    expect(clock.scheduled()).toBe(0);
    clock.advance(10_000);
    expect(changes).toEqual([true, false]);
    expect(c.request()).toBe(false);
  });

  it('a confirmed request after a timeout starts a fresh window', () => {
    const clock = fakeTimers();
    const c = createTwoStepConfirm(() => undefined, clock.timers);
    c.request();
    clock.advance(CONFIRM_WINDOW_MS);
    expect(c.request()).toBe(false);
    clock.advance(CONFIRM_WINDOW_MS / 2);
    expect(c.request()).toBe(true);
    expect(clock.scheduled()).toBe(0);
  });

  it('two independent controls do not share state', () => {
    const clock = fakeTimers();
    const a = createTwoStepConfirm(() => undefined, clock.timers);
    const b = createTwoStepConfirm(() => undefined, clock.timers);
    a.request();
    expect(a.isPending()).toBe(true);
    expect(b.isPending()).toBe(false);
    expect(b.request()).toBe(false);
    expect(a.request()).toBe(true);
    expect(b.isPending()).toBe(true);
  });
});

describe('focusLeftGroup', () => {
  // 假的焦点目标：只需要 contains 语义（vitest 跑在 node 环境，没有真实 DOM）
  const confirm = { tag: 'confirm' };
  const cancel = { tag: 'cancel' };
  const outside = { tag: 'outside' };
  const inside = { contains: (n: unknown) => n === cancel || n === confirm };
  const target = (o: object): EventTarget => o as unknown as EventTarget;

  it('keeps the pending state when focus moves between controls inside the group (confirm → cancel)', () => {
    expect(focusLeftGroup(target(inside), target(cancel))).toBe(false);
    expect(focusLeftGroup(target(inside), target(confirm))).toBe(false);
  });

  it('resets when focus leaves the group or goes nowhere (body / window)', () => {
    expect(focusLeftGroup(target(inside), target(outside))).toBe(true);
    expect(focusLeftGroup(target(inside), null)).toBe(true);
    expect(focusLeftGroup(null, target(cancel))).toBe(true);
    expect(focusLeftGroup(target({}), target(cancel))).toBe(true);
  });
});
