import { useLayoutEffect, type CSSProperties } from 'react';
import { AppProvider, useApp, useT } from './hooks';
import { Notice } from './components/Notice';
import { TitleScreen } from './screens/Title';
import { BlindSelectScreen } from './screens/BlindSelect';
import { RoundScreen } from './screens/Round';
import { CashOutScreen } from './screens/CashOut';
import { ShopScreen } from './screens/Shop';
import { RunEndScreen } from './screens/RunEnd';
import { MuteToggle } from './components/MuteToggle';
import { isInRun, RunMenu, RunMenuButton, useRunMenu } from './components/RunMenu';
import { presentationHoldsRound } from '../state/presentation';
import { motionMsFor, motionShortMsFor } from './motion';
import { useReducedMotion, useScoreSpeed } from './useMotionPrefs';
import { ModalGhostLayer } from './modalGhost';
import { HelpDialog } from './components/HelpDialog';
import { OPEN_HELP } from './hotkeys';
import { OnboardingGuide } from './components/OnboardingGuide';
import { useGlobalHotkeys } from './hotkeys';
import { screenScrollKey } from './screenScroll';

function Game() {
  const { state, actions } = useApp();
  const run = state.run;
  // v0.8（V8-11）：切屏（标题 ↔ 局内、阶段之间，如离开商店进入选盲页）滚回顶部，当前盲注 / 目标可见；
  // 同一阶段内键不变，不打断玩家当前滚动。用 layout effect：先于首局引导（passive effect）把目标滚入视口
  const scrollKey = screenScrollKey(state);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [scrollKey]);
  if (state.screen === 'game' && run) {
    // 出牌演出快照挂在阶段路由之上：过关 / 失败的最后一手先在对局页演完并停留
    if (presentationHoldsRound(state.presentation, run)) return <RoundScreen state={state} actions={actions} />;
    switch (run.phase) {
      case 'blind-select':
        return <BlindSelectScreen state={state} actions={actions} />;
      case 'round':
        return <RoundScreen state={state} actions={actions} />;
      case 'cashout':
        return <CashOutScreen state={state} actions={actions} />;
      case 'shop':
      case 'pack':
        return <ShopScreen state={state} actions={actions} />;
      case 'victory':
      case 'defeat':
        return <RunEndScreen state={state} actions={actions} />;
    }
  }
  return <TitleScreen state={state} actions={actions} />;
}

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

/**
 * 外壳：顶栏（局内菜单入口 + 各主屏常显的静音开关）→ 提示条 → 局内菜单弹层 → 当前屏。
 * 顶栏与提示条都在文档流里：菜单入口、静音开关与提示条的「×」互不重叠。
 * 全站动效的时长与开关挂在根节点上：--motion-ms / --motion-ms-s 随计分速度 1×/2×/4× 缩短，
 * data-reduce-motion 为 true（设置「开」或跟随系统）时位移 / 缩放 / 闪烁类动效整体关闭，只留极短的淡入淡出。
 */
function Shell() {
  const { state, actions } = useApp();
  const t = useT();
  const inRun = isInRun(state);
  const menu = useRunMenu(inRun);
  // 全局快捷键：对局页 1–9/0、Enter、D、S；任意页 H / L；Esc 归弹层
  useGlobalHotkeys(true);
  const speed = useScoreSpeed();
  const reduced = useReducedMotion();
  // 减少动态：时长也收到最短（80ms / 60ms），且 CSS 侧把位移 / 缩放 / 翻转 / 光晕类换成淡入或关闭
  const motionStyle = {
    '--motion-ms': `${reduced ? 80 : motionMsFor(speed)}ms`,
    '--motion-ms-s': `${reduced ? 60 : motionShortMsFor(speed)}ms`,
  } as CSSProperties;
  return (
    <div className="app" data-motion-speed={speed} data-reduce-motion={reduced ? 'true' : 'false'} style={motionStyle}>
      <header className="top-bar" data-testid="top-bar">
        {inRun && <RunMenuButton open={menu.view !== null} onOpen={menu.openMenu} buttonRef={menu.buttonRef} />}
        {inRun && (
          <button
            type="button"
            className="icon-btn help-top"
            aria-label={t('helpEntry')}
            title={t('helpEntry')}
            data-testid="help-top"
            data-help-trigger="true"
            onClick={() => window.dispatchEvent(new Event(OPEN_HELP))}
          >
            <span aria-hidden="true">?</span>
          </button>
        )}
        <MuteToggle />
      </header>
      <Notice message={state.notice} run={state.run} onDismiss={() => actions.dismissNotice()} />
      {inRun && menu.view !== null && (
        <RunMenu actions={actions} view={menu.view} onNavigate={menu.setView} onClose={menu.closeMenu} saveActive={state.run?.phase !== 'defeat'} />
      )}
      <ModalGhostLayer />
      <HelpDialog />
      <OnboardingGuide />
      <Game />
    </div>
  );
}
