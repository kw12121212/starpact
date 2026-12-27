import { AppProvider, useApp } from './hooks';
import { Notice } from './components/Notice';
import { TitleScreen } from './screens/Title';
import { BlindSelectScreen } from './screens/BlindSelect';
import { RoundScreen } from './screens/Round';
import { CashOutScreen } from './screens/CashOut';
import { ShopScreen } from './screens/Shop';
import { RunEndScreen } from './screens/RunEnd';
import { MuteToggle } from './components/MuteToggle';

function Game() {
  const { state, actions } = useApp();
  const run = state.run;
  if (state.screen === 'game' && run) {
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
 * 外壳：顶栏（各主屏常显的静音开关）→ 提示条 → 当前屏。
 * 顶栏与提示条都在文档流里：静音开关不再悬浮压住提示条的「×」，二者互不重叠。
 */
function Shell() {
  const { state, actions } = useApp();
  return (
    <div className="app">
      <header className="top-bar" data-testid="top-bar">
        <MuteToggle />
      </header>
      <Notice message={state.notice} onDismiss={() => actions.dismissNotice()} />
      <Game />
    </div>
  );
}
