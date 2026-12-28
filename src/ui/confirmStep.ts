// 两段确认（v05-ux-polish）：出售契符 / 星仪、跳过盲注这类不可逆操作，
// 首次激活只进入待确认态，CONFIRM_WINDOW_MS 内再次确认才执行原动作；超时 / 取消 / 切视图 / 失焦 / Esc 复位。
// 纯逻辑、无 React 依赖：界面层用 useTwoStepConfirm 包一层，单测用假计时器验证计时与复位。
// 待确认态本身不写 store、不落盘、不碰随机数——它只是组件里的一次性标记。
export const CONFIRM_WINDOW_MS = 2500;

export interface ConfirmTimers {
  setTimeout(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

export interface TwoStepConfirm {
  /** 首次调用进入待确认态并返回 false；待确认态内再次调用复位并返回 true（表示「确认」）。 */
  request(): boolean;
  /** 复位到空闲态；幂等，空闲态下不再通知 */
  reset(): void;
  isPending(): boolean;
}

export function createTwoStepConfirm(onChange: (pending: boolean) => void, timers: ConfirmTimers, windowMs = CONFIRM_WINDOW_MS): TwoStepConfirm {
  let pending = false;
  let handle: unknown = null;
  const clearTimer = (): void => {
    if (handle !== null) {
      timers.clear(handle);
      handle = null;
    }
  };
  const reset = (): void => {
    clearTimer();
    if (pending) {
      pending = false;
      onChange(false);
    }
  };
  return {
    request(): boolean {
      if (pending) {
        reset();
        return true;
      }
      pending = true;
      onChange(true);
      handle = timers.setTimeout(reset, windowMs);
      return false;
    },
    reset,
    isPending: () => pending,
  };
}

/**
 * 两段确认组的失焦判定：焦点从组内一个控件移到组内另一个控件（如确认 → 取消）不算失焦，
 * 只有真正离开整组（relatedTarget 在组外或为 null）才复位——否则键盘 Tab 永远到不了「取消」。
 */
export function focusLeftGroup(current: EventTarget | null, next: EventTarget | null): boolean {
  const group = current as Node | null;
  if (!group || typeof group.contains !== 'function') return true;
  return !next || !group.contains(next as Node);
}

/** 浏览器默认计时器（window.setTimeout / clearTimeout） */
export const browserConfirmTimers: ConfirmTimers = {
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clear: (handle) => window.clearTimeout(handle as number),
};
