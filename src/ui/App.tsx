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

function Shell() {
  const { state, actions } = useApp();
  return (
    <div className="app">
      <Notice message={state.notice} onDismiss={() => actions.dismissNotice()} />
      <MuteToggle />
      <Game />
    </div>
  );
}
