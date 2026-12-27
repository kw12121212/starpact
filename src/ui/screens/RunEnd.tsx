import { runSummary } from '../../engine/stats';
import { useT } from '../hooks';
import type { ScreenProps } from './Title';

export function RunEndScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const t = useT();
  const summary = runSummary(run);
  const won = run.phase === 'victory';
  return (
    <div className="center-page" data-testid="run-end" data-outcome={won ? 'victory' : 'defeat'}>
      <div aria-live="polite" data-testid="run-end-result">
        <h1>{won ? t('victory') : t('defeat')}</h1>
        <p className="muted">{won ? t('victoryBody') : t('defeatBody')}</p>
      </div>
      <section className="end-stats" data-testid="run-stats">
        <div className="stat">
          <div className="v">{summary.ante}</div>
          <div className="k">{t('anteReached')}</div>
        </div>
        <div className="stat">
          <div className="v">{summary.blindsBeaten}</div>
          <div className="k">{t('blindsBeaten')}</div>
        </div>
        <div className="stat">
          <div className="v num">{summary.bestHandScore}</div>
          <div className="k">{t('bestHand')}</div>
        </div>
        <div className="stat">
          <div className="v">{summary.seed}</div>
          <div className="k">{t('seed')}</div>
        </div>
      </section>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => actions.requestNewGame('')} data-testid="play-again">
          {t('playAgain')}
        </button>
        <button type="button" className="btn" onClick={() => actions.backToTitle()} data-testid="back-title">
          {t('backToTitle')}
        </button>
      </div>
    </div>
  );
}
