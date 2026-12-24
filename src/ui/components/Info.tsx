import type { RunState } from '../../engine/types';
import { activeBossId, blindReward, targetScore } from '../../engine/bosses';
import { bossDef } from '../../content/bosses';
import { blindDef } from '../../content/antes';
import { MAX_ANTE } from '../../content/constants';
import { ART } from '../art/images';
import { STR } from '../strings';

export function blindName(run: Pick<RunState, 'blindIndex' | 'bossId'>): string {
  return run.blindIndex === 2 ? `${STR.bossBlind} · ${bossDef(run.bossId).name}` : blindDef(run.blindIndex).name;
}

export function BlindInfo({ run, showBoss = true }: { run: RunState; showBoss?: boolean }) {
  const boss = bossDef(run.bossId);
  const inBoss = activeBossId(run) !== null;
  return (
    <>
      <section className="panel blind-info" data-testid="blind-info">
        <h2 data-testid="blind-name">{blindName(run)}</h2>
        <dl className="kv">
          <dt>{STR.ante}</dt>
          <dd data-testid="ante">
            {run.ante} / {MAX_ANTE}
          </dd>
          <dt>{STR.target}</dt>
          <dd data-testid="target-score" className="num">
            {targetScore(run)}
          </dd>
          <dt>{STR.reward}</dt>
          <dd data-testid="blind-reward" className="num">
            ${blindReward(run)}
          </dd>
        </dl>
      </section>
      {showBoss && (
        <section className="panel boss-panel" data-testid="boss-panel">
          <div className="boss-head">
            <img className="boss-art" src={ART.boss(boss.id)} alt="" data-testid="boss-art" />
            <div>
              <div className="small muted">{STR.bossLabel}</div>
              <strong data-testid="boss-name">{boss.name}</strong>
            </div>
          </div>
          <p className="small" style={{ margin: '6px 0 0' }}>
            <span data-testid="boss-desc">{boss.desc}</span>
            {!inBoss && <span className="muted">（仅 Boss 盲注生效）</span>}
          </p>
        </section>
      )}
    </>
  );
}

export function ScorePanel({ run }: { run: RunState }) {
  return (
    <section className="panel score-panel" data-testid="score-panel">
      <div className="score-panel-grid">
        <div>
          <div className="small muted">{STR.score}</div>
          <div className="score-big num" data-testid="score-total">
            {run.roundScore}
          </div>
          <div className="score-target num">
            {STR.target} {targetScore(run)}
          </div>
        </div>
        <div className="counter">
          <span className="n num" data-testid="hands-left">
            {run.handsLeft}
          </span>
          <span className="l">{STR.handsLeft}</span>
        </div>
        <div className="counter">
          <span className="n num" data-testid="discards-left">
            {run.discardsLeft}
          </span>
          <span className="l">{STR.discardsLeft}</span>
        </div>
      </div>
      <div className="row-between" style={{ marginTop: 8 }}>
        <span className="num" data-testid="money">
          {STR.money} ${run.money}
        </span>
        <span className="small muted" data-testid="seed">
          {STR.seed} {run.seed}
        </span>
      </div>
    </section>
  );
}
