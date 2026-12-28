// 快览提示卡（v05-ux-polish-quick-peek）：桌面悬停或键盘聚焦已持有的契符 / 星仪、待售星券时，
// 在触发元素旁显示名称 / 稀有度或类别 / 效果 / 关键数值；移出或失焦即消失；点击或 Enter 仍打开完整详情。
// 不包一层 DOM（直接把事件处理注入触发元素），布局与现有几何断言不受影响；提示卡用 portal + fixed 定位，
// 优先放在触发元素上方，并避开主操作与顶栏；滚动或缩放时跟着重新定位，触发元素滚出视口才消失。
import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

const HOVER_QUERY = '(hover: hover) and (pointer: fine)';
const hoverListeners = new Set<() => void>();
let hoverBound = false;
function hoverCapable(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(HOVER_QUERY).matches;
}
function subscribeHover(listener: () => void): () => void {
  hoverListeners.add(listener);
  if (!hoverBound && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    hoverBound = true;
    window.matchMedia(HOVER_QUERY).addEventListener('change', () => {
      for (const l of hoverListeners) l();
    });
  }
  return () => {
    hoverListeners.delete(listener);
  };
}
export function useHoverCapable(): boolean {
  return useSyncExternalStore(subscribeHover, hoverCapable, () => false);
}

/** 提示卡不得压住的主操作与顶栏（按当前页面存在的元素算） */
const PROTECTED = [
  '[data-testid="top-bar"]',
  '[data-testid="play-hand"]',
  '[data-testid="blind-start"]',
  '[data-testid="leave-shop"]',
  '[data-testid="pack-skip"]',
  '[data-testid="cashout-confirm"]',
  '.shop-actions',
  '.blind-actions',
  '.action-bar',
];

const SHOW_DELAY_MS = 120;
/** 触屏长按多久出快览 */
const LONG_PRESS_MS = 400;
/** 触屏松手后快览再停留多久 */
const TOUCH_LINGER_MS = 1500;
const GAP = 8;
const EDGE = 8;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
const intersects = (a: Box, b: DOMRect): boolean =>
  Math.min(a.left + a.width, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.top + a.height, b.bottom) - Math.max(a.top, b.top) > 1;

/** 注入触发元素的事件处理（可被触发元素自己覆盖） */
export interface PeekTriggerProps {
  onMouseEnter?: (e: MouseEvent<HTMLElement>) => void;
  onMouseLeave?: (e: MouseEvent<HTMLElement>) => void;
  onFocus?: (e: FocusEvent<HTMLElement>) => void;
  onBlur?: (e: FocusEvent<HTMLElement>) => void;
  onPointerDown?: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp?: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel?: (e: ReactPointerEvent<HTMLElement>) => void;
  onContextMenu?: (e: MouseEvent<HTMLElement>) => void;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
}

export interface PeekProps {
  /** 触发元素（原生按钮 / 元素，或会把这几个事件 props 转发给按钮的组件） */
  children: ReactElement<PeekTriggerProps>;
  /** 快览内容（名称 / 稀有度或类别 / 效果 / 关键数值），随当前语言与状态更新 */
  content: ReactNode;
  testId?: string;
  /** 定位锚点：'button' 用事件目标里的按钮（默认）；'self' 用事件目标本身（如星券的整块信息） */
  anchor?: 'button' | 'self';
}

export function Peek({ children, content, testId = 'peek', anchor = 'button' }: PeekProps) {
  const id = useId();
  const hover = useHoverCapable();
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [version, setVersion] = useState(0);
  const pop = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  const touchTimer = useRef<number | null>(null);
  /** 长按出快览后的那次松手点击不当作选牌 / 打开 */
  const swallowClick = useRef(false);
  const clearTimer = (): void => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };
  const clearTouchTimer = (): void => {
    if (touchTimer.current !== null) {
      window.clearTimeout(touchTimer.current);
      touchTimer.current = null;
    }
  };
  const hide = (): void => {
    clearTimer();
    clearTouchTimer();
    setTrigger(null);
    setBox(null);
  };
  const anchorOf = (e: { currentTarget: HTMLElement; target: EventTarget | null }): HTMLElement | null =>
    anchor === 'self' ? e.currentTarget : ((e.target as HTMLElement | null)?.closest?.('button') ?? null);

  // 定位：上方优先；上下两个候选里选不压主操作 / 顶栏的那个；触发元素滚出视口则收起
  useLayoutEffect(() => {
    if (!trigger || !pop.current) return;
    const r = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (r.bottom <= 0 || r.top >= vh) {
      hide();
      return;
    }
    const pw = pop.current.offsetWidth;
    const ph = pop.current.offsetHeight;
    const left = Math.max(EDGE, Math.min(r.left + r.width / 2 - pw / 2, vw - pw - EDGE));
    const above: Box = { left, top: r.top - ph - GAP, width: pw, height: ph };
    const below: Box = { left, top: r.bottom + GAP, width: pw, height: ph };
    const protectedRects = PROTECTED.flatMap((sel) => Array.from(document.querySelectorAll(sel)).map((el) => el.getBoundingClientRect()));
    const fits = (b: Box) => b.top >= EDGE && b.top + b.height <= vh - EDGE;
    const clashes = (b: Box) => protectedRects.some((p) => intersects(b, p)) || intersects(b, r);
    const chosen = fits(above) && !clashes(above) ? above : fits(below) && !clashes(below) ? below : fits(above) ? above : below;
    setBox(chosen);
    // 可访问关联：触发元素指向这张提示卡
    trigger.setAttribute('aria-describedby', id);
  }, [trigger, content, version, id]);

  useEffect(() => {
    if (!trigger) return;
    const reposition = (): void => setVersion((v) => v + 1);
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') hide();
    };
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    window.addEventListener('keydown', onKey);
    return () => {
      if (trigger.getAttribute('aria-describedby') === id) trigger.removeAttribute('aria-describedby');
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
      window.removeEventListener('keydown', onKey);
      setBox(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger, id]);

  const element = children as ReactElement<PeekTriggerProps>;
  const injected: PeekTriggerProps = {
    onMouseEnter: (e) => {
      element.props.onMouseEnter?.(e);
      if (!hover) return;
      const el = anchorOf(e);
      clearTimer();
      if (!el) return;
      timer.current = window.setTimeout(() => {
        clearTimer();
        setTrigger(el);
      }, SHOW_DELAY_MS);
    },
    onMouseLeave: (e) => {
      element.props.onMouseLeave?.(e);
      hide();
    },
    onFocus: (e) => {
      element.props.onFocus?.(e);
      const el = anchorOf(e);
      // anchor="self" 时触发元素是容器（如星券的 .info），真正获得焦点的是容器里的按钮：
      // 按事件目标判断 :focus-visible，定位锚点仍用 el
      const target = e.target as HTMLElement | null;
      if (el && target && typeof target.matches === 'function' && target.matches(':focus-visible')) {
        clearTimer();
        setTrigger(el);
      }
    },
    onBlur: (e) => {
      element.props.onBlur?.(e);
      hide();
    },
    // 触屏长按出快览；短按仍是普通点击（选牌不受影响）
    onPointerDown: (e) => {
      element.props.onPointerDown?.(e);
      // 新一段手势开始：上一次长按若没有产生 click（WebView 对长按 / 拖动不派发 click），
      // 「吞点击」标记不能留到下一次真实点击（与 Hand.tsx 同一处理）
      swallowClick.current = false;
      if (e.pointerType !== 'touch') return;
      const el = anchorOf(e);
      if (!el) return;
      clearTouchTimer();
      touchTimer.current = window.setTimeout(() => {
        touchTimer.current = null;
        swallowClick.current = true;
        setTrigger(el);
      }, LONG_PRESS_MS);
    },
    onPointerUp: (e) => {
      element.props.onPointerUp?.(e);
      if (touchTimer.current !== null) {
        clearTouchTimer();
        return;
      }
      if (trigger) window.setTimeout(() => setTrigger((cur) => (cur === trigger ? null : cur)), TOUCH_LINGER_MS);
    },
    onPointerCancel: (e) => {
      element.props.onPointerCancel?.(e);
      clearTouchTimer();
      // 手势被系统接管而中止：不会再有 click，陈旧的「吞点击」标记一并清掉
      swallowClick.current = false;
    },
    onContextMenu: (e) => {
      element.props.onContextMenu?.(e);
      // 长按不弹系统的文字选择 / 菜单
      e.preventDefault();
    },
    onClick: (e) => {
      if (swallowClick.current) {
        swallowClick.current = false;
        e.preventDefault();
        return;
      }
      element.props.onClick?.(e);
    },
  };
  const triggerElement = isValidElement<PeekTriggerProps>(children) ? cloneElement(children, injected) : children;

  return (
    <>
      {triggerElement}
      {trigger &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="peek"
            role="tooltip"
            id={id}
            data-testid={testId}
            ref={pop}
            style={box ? { left: box.left, top: box.top } : { left: 0, top: 0, visibility: 'hidden' }}
          >
            {content}
          </div>,
          document.body,
        )}
    </>
  );
}
