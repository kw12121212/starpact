import { AppProvider, useApp } from './hooks';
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

function Game() {
  const { state, actions } = useApp();
  const run = state.run;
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
 */
function Shell() {
  const { state, actions } = useApp();
  const inRun = isInRun(state);
  const menu = useRunMenu(inRun);
  return (
    <div className="app">
      <header className="top-bar" data-testid="top-bar">
        {inRun && <RunMenuButton open={menu.view !== null} onOpen={menu.openMenu} buttonRef={menu.buttonRef} />}
        <MuteToggle />
      </header>
      <Notice message={state.notice} onDismiss={() => actions.dismissNotice()} />
      {inRun && menu.view !== null && (
        <RunMenu actions={actions} view={menu.view} onNavigate={menu.setView} onClose={menu.closeMenu} />
      )}
      <Game />
    </div>
  );
}
