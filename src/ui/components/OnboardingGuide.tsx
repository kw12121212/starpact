import { useEffect, useRef, useState } from 'react';
import { loadSettings, patchSettings } from '../../platform/settings';
import { useApp, useT } from '../hooks';

/** 「开始新游戏」时由标题页设置：只对没有活动存档的首次玩家生效（读一次即清） */
let armed = false;
export function armOnboarding(): void {
  armed = true;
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
 * 3–5 步、每步可跳过（上一步 / 下一步 / 跳过，Esc 也算跳过），高亮关键区域，不阻断页面操作、不强制任何动作。
 * 完成或跳过后把 onboardingSeen 增量写进设置；不进对局存档、不碰 RNG / 结算。
 */
export function OnboardingGuide() {
  const { state } = useApp();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [finished, setFinished] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);
  const run = state.run;
  const eligible =
    armed &&
    state.screen === 'game' &&
    run !== null &&
    run.phase === 'blind-select' &&
    run.ante === 1 &&
    run.blindIndex === 0 &&
    !finished;

  useEffect(() => {
    if (!eligible) return;
    armed = false;
    // 老玩家（引导已看过 / 跳过）不再出现
    if (loadSettings().onboardingSeen) {
      setFinished(true);
      return;
    }
    setOpen(true);
    setStep(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligible]);

  // 高亮当前步骤的目标区域
  useEffect(() => {
    if (!open) return;
    const els = STEPS[step]!.targets.flatMap((id) => Array.from(document.querySelectorAll(`[data-testid="${id}"]`)));
    for (const el of els) el.classList.add(HIGHLIGHT_CLASS);
    nextRef.current?.focus({ preventScroll: true });
    return () => {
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
      if (e.key === 'Escape') finish();
    };
    // 面板外的任何按下都算跳过：不阻断页面操作
    const onPointerDown = (e: PointerEvent): void => {
      const target = e.target as Node | null;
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
    <div className="onboarding-panel" role="dialog" aria-label={t('onboardingTitle')} data-testid="onboarding" data-step={step + 1}>
      <div className="row-between onboarding-head">
        <strong>{t('onboardingTitle')}</strong>
        <span className="small muted" data-testid="onboarding-step">
          {t('onboardingStep', { i: step + 1, n: STEPS.length })}
        </span>
      </div>
      <div className="onboarding-body">
      <p data-testid="onboarding-text">
        <span className="ob-step small muted">{t('onboardingStep', { i: step + 1, n: STEPS.length })}</span>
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
