// 全局键盘快捷键（v05-ux-polish-keyboard-and-focus）。
// 对局页：1–9 / 0 选牌、Enter 出牌、D 弃牌、S 切换排序（由 RoundScreen 注册实际处理，未注册时按键无效）；
// 任意页：H 打开玩法说明、L 打开牌型等级（通过窗口事件交给当前挂载的组件），Esc 归弹层 / 提示自己处理。
// 有弹层打开时一律不触发游戏快捷键；焦点在输入控件 / 可编辑区时不触发；Enter 与 H / L 还要求焦点不在按钮 / 链接上。
import { useEffect } from 'react';

export interface RoundHotkeys {
  /** 选择 / 取消第 index 张手牌（0 起） */
  toggleAt(index: number): boolean;
  /** 出牌；返回是否已处理（演出中 / 读心确认态不处理） */
  play(): boolean;
  /** 弃牌；返回是否已处理（无选择或无弃牌次数时不处理） */
  discard(): boolean;
  /** 切换手牌排序 */
  sort(): boolean;
}

let roundHandler: RoundHotkeys | null = null;

/** 对局页挂载时注册、卸载时清掉；非对局页不注册，所以数字键 / Enter / D / S 在别的页面无效 */
export function registerRoundHotkeys(handler: RoundHotkeys | null): void {
  roundHandler = handler;
}

export const OPEN_HELP = 'starpact:open-help';
export const OPEN_HAND_LEVELS = 'starpact:open-hand-levels';

const EDITABLE = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
const INTERACTIVE = 'button, a, [role="button"]';

/** 当前是否有弹层 / 菜单打开（退场残影不算） */
export function modalOpen(): boolean {
  return typeof document !== 'undefined' && document.querySelector('.overlay:not(.ghost)') !== null;
}

/** 按键上下文：焦点是否在可编辑区 / 可交互控件上 */
export function focusContext(): { editable: boolean; interactive: boolean } {
  const a = typeof document !== 'undefined' ? document.activeElement : null;
  if (!a || a === document.body) return { editable: false, interactive: false };
  const el = a as HTMLElement;
  return { editable: el.isContentEditable || !!el.closest(EDITABLE), interactive: !!el.closest(INTERACTIVE) };
}

/** 判断一次 keydown 是否该由游戏快捷键处理，并返回要执行的动作；不处理时返回 null */
export function resolveHotkey(
  e: Pick<KeyboardEvent, 'key' | 'defaultPrevented' | 'metaKey' | 'ctrlKey' | 'altKey'>,
  ctx: { modal: boolean; editable: boolean; interactive: boolean; round: boolean },
): 'help' | 'levels' | 'digit' | 'play' | 'discard' | 'sort' | null {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return null;
  if (e.key === 'Escape' || ctx.modal) return null;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (key === 'h') return ctx.editable || ctx.interactive ? null : 'help';
  if (key === 'l') return ctx.editable || ctx.interactive ? null : 'levels';
  if (!ctx.round || ctx.editable) return null;
  if (/^[0-9]$/.test(e.key)) return 'digit';
  if (e.key === 'Enter') return ctx.interactive ? null : 'play';
  if (key === 'd') return 'discard';
  if (key === 's') return 'sort';
  return null;
}

/** 在应用外壳上挂全局快捷键 */
export function useGlobalHotkeys(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent): void => {
      const ctx = { ...focusContext(), modal: modalOpen(), round: roundHandler !== null };
      const action = resolveHotkey(e, ctx);
      if (!action) return;
      const handler = roundHandler;
      switch (action) {
        case 'help':
          e.preventDefault();
          window.dispatchEvent(new Event(OPEN_HELP));
          return;
        case 'levels':
          e.preventDefault();
          window.dispatchEvent(new Event(OPEN_HAND_LEVELS));
          return;
        case 'digit':
          if (handler?.toggleAt(e.key === '0' ? 9 : Number(e.key) - 1)) e.preventDefault();
          return;
        case 'play':
          if (handler?.play()) e.preventDefault();
          return;
        case 'discard':
          if (handler?.discard()) e.preventDefault();
          return;
        case 'sort':
          if (handler?.sort()) e.preventDefault();
          return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
