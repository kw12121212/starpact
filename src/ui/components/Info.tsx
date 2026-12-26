import type { RunState } from '../../engine/types';
import { activeBossId, blindReward, targetScore } from '../../engine/bosses';
import { bossDef } from '../../content/bosses';
import { MAX_ANTE } from '../../content/constants';
import { ART } from '../art/images';
import { useContent, useT, type ContentApi } from '../hooks';

/** 当前盲注名称：Boss 盲注显示「星蚀 · 名称」，小/大盲注显示盲注名（按当前语言） */
export function blindName(run: Pick<RunState, 'blindIndex' | 'bossId'>, t: ReturnType<typeof useT>, ct: ContentApi): string {
  return run.blindIndex === 2
    ? `${t('bossBlind')} · ${ct.name('boss', run.bossId)}`
    : ct.label('blind', run.blindIndex === 0 ? 'small' : 'big');
}

export function BlindInfo({ run, showBoss = true }: { run: RunState; showBoss?: boolean }) {
  const t = useT();
  const ct = useContent();
  const boss = bossDef(run.bossId);
  const inBoss = activeBossId(run) !== null;
  return (
    <>
      <section className="panel blind-info" data-testid="blind-info">
        <h2 data-testid="blind-name">{blindName(run, t, ct)}</h2>
        <dl className="kv">
          <dt>{t('ante')}</dt>
          <dd data-testid="ante">
            {run.ante} / {MAX_ANTE}
          </dd>
          <dt>{t('target')}</dt>
          <dd data-testid="target-score" className="num">
            {targetScore(run)}
          </dd>
          <dt>{t('reward')}</dt>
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
              <div className="small muted">{t('bossLabel')}</div>
              <strong data-testid="boss-name">{ct.name('boss', run.bossId)}</strong>
            </div>
          </div>
          <p className="small" style={{ margin: '6px 0 0' }}>
            <span data-testid="boss-desc">{ct.desc('boss', run.bossId)}</span>
            {!inBoss && <span className="muted">{t('bossOnlyHint')}</span>}
          </p>
        </section>
      )}
    </>
  );
}

export function ScorePanel({ run }: { run: RunState }) {
  const t = useT();
  return (
    <section className="panel score-panel" data-testid="score-panel">
      <div className="score-panel-grid">
        <div>
          <div className="small muted">{t('score')}</div>
          <div className="score-big num" data-testid="score-total">
            {run.roundScore}
          </div>
          <div className="score-target num">
            {t('target')} {targetScore(run)}
          </div>
        </div>
        <div className="counter">
          <span className="n num" data-testid="hands-left">
            {run.handsLeft}
          </span>
          <span className="l">{t('handsLeft')}</span>
        </div>
        <div className="counter">
          <span className="n num" data-testid="discards-left">
            {run.discardsLeft}
          </span>
          <span className="l">{t('discardsLeft')}</span>
        </div>
      </div>
      <div className="row-between" style={{ marginTop: 8 }}>
        <span className="num" data-testid="money">
          {t('money')} ${run.money}
        </span>
        <span className="small muted" data-testid="seed">
          {t('seed')} {run.seed}
        </span>
      </div>
    </section>
  );
}
