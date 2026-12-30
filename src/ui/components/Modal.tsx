import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { cssMotionMs } from '../motion';
import { snapshotForGhost, spawnModalGhost } from '../modalGhost';
import { useT } from '../hooks';

/** 弹层内部的「关闭」类按钮用它触发退场（而不是直接调父级 onClose），保证进出场的动效一致 */
const ModalCloseContext = createContext<(() => void) | null>(null);

export function useModalClose(): (() => void) | null {
  return useContext(ModalCloseContext);
}

export interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
  /** 加在遮罩上的额外类名（按弹层定制版式，如帮助的双栏） */
  className?: string;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * 可关闭弹层：右上角关闭按钮、Esc、点击遮罩均关闭。
 * 打开时把焦点移入弹层（第一个可操作控件），关闭后焦点回到打开它的控件。
 * 进场是弹层自身的淡入（时长随速度档）；退场不推迟卸载：关闭请求立即调用 onClose，
 * 同时留下一份纯视觉的残影做淡出（见 modalGhost），DOM 时序与焦点归位与从前一致。
 */
export function Modal({ title, onClose, children, testId, className }: ModalProps) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    spawnModalGhost(snapshotForGhost(box.current), cssMotionMs('--motion-ms-s'));
    onClose();
  }, [onClose]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!box.current) return;
      // 只处理最上层弹层（多层叠加时由 DOM 里最后一个遮罩负责）：Esc 只关最上层；
      // Tab 锁若也由下层拦截，会把上层弹层里的 Tab 变成「回到下层第一个」
      const overlays = document.querySelectorAll('.overlay:not(.ghost)');
      if (overlays[overlays.length - 1] !== box.current.parentElement) return;
      if (e.key === 'Escape') {
        close();
        return;
      }
      // 焦点锁：Tab / Shift+Tab 在弹层内循环，不逃逸到背景。
      // 焦点不在弹层内（被挪到 body 或背景控件）、或落在弹层里不在可 Tab 序列上的元素（如目录跳转后聚焦的 tabIndex=-1 小节）时，
      // 浏览器默认的「下一个」会走出弹层：一律拦下，Tab 到第一个、Shift+Tab 到最后一个
      if (e.key !== 'Tab') return;
      const items = Array.from(box.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      const active = document.activeElement as HTMLElement | null;
      if (items.length === 0) {
        // 没有可聚焦控件：焦点留在弹层容器上，不让 Tab 出去
        e.preventDefault();
        box.current.focus({ preventScroll: true });
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const index = active && box.current.contains(active) ? items.indexOf(active) : -1;
      if (index === -1) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && index === 0) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && index === items.length - 1) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = box.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? box.current)?.focus({ preventScroll: true });
    return () => {
      previous?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <ModalCloseContext.Provider value={close}>
      <div className={`overlay${className ? ` ${className}` : ''}`} onClick={close} data-testid={testId}>
        <div className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box} onClick={(e) => e.stopPropagation()}>
          <div className="row-between modal-head">
            <h2>{title}</h2>
            <button type="button" className="icon-btn" onClick={close} aria-label={t('close')} data-testid="modal-close">
              ×
            </button>
          </div>
          {children}
        </div>
      </div>
    </ModalCloseContext.Provider>
  );
}
