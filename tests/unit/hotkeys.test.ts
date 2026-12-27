// 全局快捷键的判定：有弹层 / 输入控件 / 非对局页 / 修饰键时不触发；Enter 与 H / L 还让位给按钮与链接。
import { describe, expect, it } from 'vitest';
import { resolveHotkey } from '../../src/ui/hotkeys';

const key = (k: string, over: Partial<Parameters<typeof resolveHotkey>[0]> = {}) => ({ key: k, defaultPrevented: false, metaKey: false, ctrlKey: false, altKey: false, ...over });
const ctx = (over: Partial<Parameters<typeof resolveHotkey>[1]> = {}) => ({ modal: false, editable: false, interactive: false, round: true, ...over });

describe('resolveHotkey', () => {
  it('in a round with the focus on the page: digits, Enter, D and S map to the game actions', () => {
    for (const k of ['1', '5', '9', '0']) expect(resolveHotkey(key(k), ctx())).toBe('digit');
    expect(resolveHotkey(key('Enter'), ctx())).toBe('play');
    expect(resolveHotkey(key('d'), ctx())).toBe('discard');
    expect(resolveHotkey(key('S'), ctx())).toBe('sort');
  });

  it('outside a round only H and L respond; with a dialog open nothing does', () => {
    expect(resolveHotkey(key('1'), ctx({ round: false }))).toBeNull();
    expect(resolveHotkey(key('Enter'), ctx({ round: false }))).toBeNull();
    expect(resolveHotkey(key('d'), ctx({ round: false }))).toBeNull();
    expect(resolveHotkey(key('h'), ctx({ round: false }))).toBe('help');
    expect(resolveHotkey(key('L'), ctx({ round: false }))).toBe('levels');
    for (const k of ['1', 'Enter', 'd', 's', 'h', 'l', 'Escape']) expect(resolveHotkey(key(k), ctx({ modal: true })), k).toBeNull();
  });

  it('Enter and H / L yield to a focused button or link; D / S / digits still work there', () => {
    expect(resolveHotkey(key('Enter'), ctx({ interactive: true }))).toBeNull();
    expect(resolveHotkey(key('h'), ctx({ interactive: true }))).toBeNull();
    expect(resolveHotkey(key('l'), ctx({ interactive: true }))).toBeNull();
    expect(resolveHotkey(key('d'), ctx({ interactive: true }))).toBe('discard');
    expect(resolveHotkey(key('3'), ctx({ interactive: true }))).toBe('digit');
  });

  it('an editable focus, Escape and modifier combos never trigger a shortcut', () => {
    for (const k of ['1', 'Enter', 'd', 's', 'h', 'l']) expect(resolveHotkey(key(k), ctx({ editable: true })), k).toBeNull();
    expect(resolveHotkey(key('Escape'), ctx())).toBeNull();
    expect(resolveHotkey(key('d', { ctrlKey: true }), ctx())).toBeNull();
    expect(resolveHotkey(key('h', { metaKey: true }), ctx())).toBeNull();
    expect(resolveHotkey(key('s', { defaultPrevented: true }), ctx())).toBeNull();
  });
});
