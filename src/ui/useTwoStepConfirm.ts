import { useCallback, useEffect, useMemo, useState } from 'react';
import { browserConfirmTimers, createTwoStepConfirm, type TwoStepConfirm } from './confirmStep';

export interface TwoStepConfirmState {
  /** 是否处于待确认态 */
  pending: boolean;
  /** 首次调用进入待确认态并返回 false；待确认态内再次调用返回 true（调用方此时才执行原动作） */
  confirm: TwoStepConfirm['request'];
  /** 复位（取消按钮、失焦、Esc、卸载时自动调用） */
  reset: () => void;
}

/**
 * 组件内的两段确认态。窗口失焦、按 Esc、组件卸载都会复位；
 * 调用方把 confirm() 的返回值当作「是否已二次确认」，只有为 true 时才调用原动作。
 */
export function useTwoStepConfirm(): TwoStepConfirmState {
  const [pending, setPending] = useState(false);
  const ctrl = useMemo(() => createTwoStepConfirm(setPending, browserConfirmTimers), []);
  const reset = useCallback(() => ctrl.reset(), [ctrl]);
  useEffect(() => {
    const onBlur = (): void => ctrl.reset();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') ctrl.reset();
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKey);
      ctrl.reset();
    };
  }, [ctrl]);
  return { pending, confirm: ctrl.request, reset };
}
