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
      // Esc 只关最上层弹层（多层叠加时由 DOM 里最后一个遮罩处理）
      if (e.key === 'Escape') {
        const overlays = document.querySelectorAll('.overlay:not(.ghost)');
        if (overlays[overlays.length - 1] === box.current?.parentElement) close();
        return;
      }
      // 焦点锁：Tab / Shift+Tab 在弹层内循环，不逃逸到背景
      if (e.key !== 'Tab' || !box.current) return;
      const items = Array.from(box.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && (active === first || !box.current.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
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
          <div className="row-between">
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
