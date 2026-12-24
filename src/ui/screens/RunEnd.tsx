import { runSummary } from '../../engine/stats';
import { STR } from '../strings';
import type { ScreenProps } from './Title';

export function RunEndScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const summary = runSummary(run);
  const won = run.phase === 'victory';
  return (
    <div className="center-page" data-testid="run-end" data-outcome={won ? 'victory' : 'defeat'}>
      <h1>{won ? STR.victory : STR.defeat}</h1>
      <p className="muted">{won ? STR.victoryBody : STR.defeatBody}</p>
      <section className="end-stats" data-testid="run-stats">
        <div className="stat">
          <div className="v">{summary.ante}</div>
          <div className="k">{STR.anteReached}</div>
        </div>
        <div className="stat">
          <div className="v">{summary.blindsBeaten}</div>
          <div className="k">{STR.blindsBeaten}</div>
        </div>
        <div className="stat">
          <div className="v num">{summary.bestHandScore}</div>
          <div className="k">{STR.bestHand}</div>
        </div>
        <div className="stat">
          <div className="v">{summary.seed}</div>
          <div className="k">{STR.seed}</div>
        </div>
      </section>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => actions.requestNewGame('')} data-testid="play-again">
          {STR.playAgain}
        </button>
        <button type="button" className="btn" onClick={() => actions.backToTitle()} data-testid="back-title">
          {STR.backToTitle}
        </button>
      </div>
    </div>
  );
}
