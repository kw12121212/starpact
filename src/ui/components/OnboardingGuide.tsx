import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { loadSettings, patchSettings } from '../../platform/settings';
import { modalOpen } from '../hotkeys';
import { NO_INSETS, PANEL_GAP, SCROLL_SETTLE_MS, onboardingPanelTop, onboardingScrollDelta, onboardingTopEdge, unionSpan, type PanelPos, type VerticalSpan, type ViewportInsets } from '../onboardingLayout';
import { useApp, useT } from '../hooks';

/**
 * 吸底操作栏（fixed / sticky 贴在视口底部）占掉的视口高度（fix-v08-reverify N-01）：目标与面板都不该落进这块区域。
 * 桌面上 .blind-actions 在文档流里（position: static）不算。
 */
function stickyBottomInset(selector: string, viewportHeight: number): number {
  const bar = document.querySelector<HTMLElement>(selector);
  if (!bar) return 0;
  const pos = getComputedStyle(bar).position;
  if (pos !== 'fixed' && pos !== 'sticky') return 0;
  return Math.max(0, Math.round(viewportHeight - bar.getBoundingClientRect().top));
}

/** 引导的触发方式：none 不出现；new 首次玩家从标题页开始新局（只在底注 1 小盲）；replay 从帮助「重看引导」（任何选盲页） */
type Arm = 'none' | 'new' | 'replay';
let armed: Arm = 'none';
/** 「开始新游戏」时由标题页设置：只对没有活动存档的首次玩家生效（读一次即清） */
export function armOnboarding(): void {
  armed = 'new';
}
const replayListeners = new Set<() => void>();
let replayNonce = 0;
function emitReplay(): void {
  replayNonce += 1;
  for (const l of replayListeners) l();
}
/**
 * 重看引导（v0.8 V8-09，帮助弹层入口）：重置后，当前在选盲页就立即从第 1 步显示；
 * 不在选盲页则下次进入选盲页时显示。只改设置里的 onboardingSeen 与这里的内存标记，不碰存档 / RNG。
 */
export function replayOnboarding(): void {
  armed = 'replay';
  emitReplay();
}

const STEPS = [
  { text: 'onboardingStep1', short: 'onboardingShort1', targets: ['blind-info'] },
  { text: 'onboardingStep2', short: 'onboardingShort2', targets: ['skip-tag-panel'] },
  { text: 'onboardingStep3', short: 'onboardingShort3', targets: ['owned-jokers', 'instruments-panel'] },
  { text: 'onboardingStep4', short: 'onboardingShort4', targets: ['blind-start'] },
] as const;

const HIGHLIGHT_CLASS = 'onboarding-highlight';

/**
 * 首局引导（v05-ux-polish）：首次玩家（无活动存档、引导未完成 / 跳过）开始新局进入选盲页时出现，
 * 4 步、每步可跳过（跳过，Esc 也算跳过），高亮关键区域，不阻断页面操作、不强制任何动作。
 * 完成或跳过后把 onboardingSeen 增量写进设置；不进对局存档、不碰 RNG / 结算。
 * v0.8（V8-08 / V8-09 / V8-27）：面板按高亮目标的位置避让并把目标滚入视口；引导中点顶栏「?」或按 Esc 关帮助都不结束引导。
 */
export function OnboardingGuide() {
  const { state } = useApp();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [finished, setFinished] = useState(false);
  // 手机：面板的纵向位置（贴顶或目标正下方）；桌面固定在底部（null）
  const [placement, setPlacement] = useState<{ pos: PanelPos; top: number } | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const run = state.run;
  // 「重看引导」通过外部标记通知：nonce 变化就重置完成态，交回 eligible 效果重新打开；若此时正开着引导，直接回到第 1 步
  const replayTick = useSyncExternalStore(
    (cb) => {
      replayListeners.add(cb);
      return () => replayListeners.delete(cb);
    },
    () => replayNonce,
  );
  const eligible =
    armed !== 'none' &&
    state.screen === 'game' &&
    run !== null &&
    run.phase === 'blind-select' &&
    (armed === 'replay' || (run.ante === 1 && run.blindIndex === 0)) &&
    !finished;

  useEffect(() => {
    if (!eligible) return;
    armed = 'none';
    // 老玩家（引导已看过 / 跳过）不再出现
    if (loadSettings().onboardingSeen) {
      setFinished(true);
      return;
    }
    setOpen(true);
    setStep(0);
    // replayTick：重看发生时引导已经开着（仍 eligible）也要把布置消费掉，不让 armed 残留到下一次选盲页
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligible, replayTick]);
  useEffect(() => {
    if (replayTick === 0) return;
    setFinished(false);
    setStep(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayTick]);

  // 高亮当前步骤的目标区域，并让面板避让目标（v0.8 V8-08）：
  // 手机上面板默认贴顶栏下方，目标会被挡住时放到目标正下方（绝不放到底部——那里是「开始对局」）；再把目标滚进视口。
  // fix-v08-reverify N-01：① 顶栏滚出屏幕后面板起点不为负（否则整块跑到视口上方）；② 滚动修正扣掉吸底操作栏的高度，
  // 目标（比如中文第 3 步的契符空槽）不再被底栏盖住；目标自己就在底栏里（第 4 步「开始对局」）时不用让位。
  // v0.9 R-02：③ 一步有多个目标（第 3 步契符 + 星仪）时按并集避让，两个区域都要不被压、不被底栏盖；
  // ④ 步骤前进 / 回退后触发的平滑滚动停稳（scrollend；无 scrollend 的旧内核如 WebView 91 用定长 + rAF 兜底）后
  //    重新测量目标与面板并再定位 / 再滚（最多 3 轮）——回退时目标位置已随上次滚动改变，不重算会压目标。
  useEffect(() => {
    if (!open) return;
    const els = STEPS[step]!.targets.flatMap((id) => Array.from(document.querySelectorAll(`[data-testid="${id}"]`)));
    for (const el of els) el.classList.add(HIGHLIGHT_CLASS);
    nextRef.current?.focus({ preventScroll: true });
    let raf = 0;
    let cancelled = false;
    let settleTimer = 0;
    let rounds = 0;
    const isMobile = (): boolean => window.matchMedia('(max-width: 900px)').matches;
    const hasScrollEnd = (): boolean => 'onscrollend' in document;
    const onScrollEnd = (): void => measure(true);

    /** 测量当前步骤全部目标的并集 → 面板定位 → 算滚动量；仍需滚动就发起平滑滚动，停稳后再来一轮 */
    const measure = (afterScroll: boolean): void => {
      if (cancelled) return;
      const span = unionSpan(els.map((el) => el.getBoundingClientRect()));
      if (!span) return;
      const vh = window.innerHeight;
      const panelEl = document.querySelector('.onboarding-panel');
      const panelHeight = panelEl?.getBoundingClientRect().height || 110;
      const inBar = els.some((el) => el.closest('.blind-actions'));
      const insets: ViewportInsets = inBar ? NO_INSETS : { top: 0, bottom: stickyBottomInset('.blind-actions', vh) };
      if (isMobile()) {
        const barBottom = onboardingTopEdge(document.querySelector('.top-bar')?.getBoundingClientRect().bottom ?? 0);
        setPlacement(onboardingPanelTop(span, panelHeight, vh, barBottom + PANEL_GAP, insets));
      } else setPlacement(null);
      // 等面板按新位置渲染后再量，算出还需要的滚动量
      raf = requestAnimationFrame(() => {
        if (cancelled) return;
        const panelEl = document.querySelector('.onboarding-panel');
        const panel = panelEl ? panelEl.getBoundingClientRect() : null;
        const now = unionSpan(els.map((el) => el.getBoundingClientRect())) as VerticalSpan | null;
        if (!now) return;
        const panelSpan = panel ? { top: panel.top - PANEL_GAP, bottom: panel.bottom + PANEL_GAP } : null;
        const delta = onboardingScrollDelta(now, panelSpan, vh, insets);
        if (Math.abs(delta) > 0.5 && rounds < 3) {
          rounds += 1;
          window.scrollBy({ top: delta, behavior: 'smooth' });
          if (hasScrollEnd()) window.addEventListener('scrollend', onScrollEnd, { once: true });
          // 无 scrollend 的旧内核（WebView 91）：定长等待 + rAF 兜底；有 scrollend 时也留这个兜底（scrollend 偶尔不触发）
          window.clearTimeout(settleTimer);
          settleTimer = window.setTimeout(() => {
            if (!cancelled) requestAnimationFrame(() => measure(true));
          }, SCROLL_SETTLE_MS);
        }
        void afterScroll;
      });
    };
    if (els.length > 0) measure(false);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(settleTimer);
      window.removeEventListener('scrollend', onScrollEnd);
      for (const el of els) el.classList.remove(HIGHLIGHT_CLASS);
    };
  }, [open, step]);

  const finish = (): void => {
    patchSettings({ onboardingSeen: true });
    setOpen(false);
    setFinished(true);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      // 帮助等弹层打开时 Esc 归弹层（v0.8 V8-09），引导留在原步骤
      if (e.key === 'Escape' && !modalOpen()) finish();
    };
    // 面板外的任何按下都算跳过：不阻断页面操作；
    // 例外（v0.8 V8-09）：打开帮助的入口（顶栏「?」）与帮助弹层里的按下不算——帮助开 / 关后回到原步骤继续
    const onPointerDown = (e: PointerEvent): void => {
      const target = e.target as Element | null;
      if (target instanceof Element && target.closest('[data-help-trigger]')) return;
      if (document.querySelector('.help-overlay')) return;
      if (target && !e.composedPath().some((n) => n instanceof Element && n.classList?.contains('onboarding-panel'))) finish();
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 离开选盲页（比如直接开始对局）就收起，不跟着进对局
  const phase = run?.phase ?? null;
  useEffect(() => {
    if (open && phase !== 'blind-select') finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, open]);

  if (!open) return null;
  const last = step === STEPS.length - 1;
  return (
    <div
      className="onboarding-panel"
      role="dialog"
      aria-label={t('onboardingTitle')}
      data-testid="onboarding"
      data-step={step + 1}
      data-pos={placement?.pos ?? 'bottom'}
      style={placement ? { top: placement.top, bottom: 'auto' } : undefined}
    >
      <div className="row-between onboarding-head">
        <strong>{t('onboardingTitle')}</strong>
        <span className="small muted" data-testid="onboarding-step">
          {t('onboardingStep', { i: step + 1, n: STEPS.length })}
        </span>
      </div>
      <div className="onboarding-body">
      <p data-testid="onboarding-text">
        <span className="ob-step small muted">{t('onboardingStep', { i: step + 1, n: STEPS.length })}</span>{' '}
        <span className="ob-long">{t(STEPS[step]!.text)}</span>
        <span className="ob-short">{t(STEPS[step]!.short)}</span>
      </p>
      <div className="row onboarding-actions">
        <button type="button" className="btn btn-small" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} data-testid="onboarding-back">
          {t('onboardingBack')}
        </button>
        <button
          type="button"
          className="btn btn-small btn-primary"
          ref={nextRef}
          onClick={() => {
            if (last) finish();
            else setStep((s) => s + 1);
          }}
          data-testid="onboarding-next"
        >
          {last ? t('onboardingDone') : t('onboardingNext')}
        </button>
        <button type="button" className="btn btn-small btn-ghost" onClick={finish} data-testid="onboarding-skip">
          {t('onboardingSkip')}
        </button>
      </div>
      </div>
    </div>
  );
}
