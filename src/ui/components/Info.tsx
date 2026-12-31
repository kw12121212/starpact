import { useState } from 'react';
import type { RunState } from '../../engine/types';
import { activeBossId, blindReward, targetScore } from '../../engine/bosses';
import { bossDef } from '../../content/bosses';
import { FINAL_ANTE } from '../../content/antes';
import { ART } from '../art/images';
import { Modal } from './Modal';
import { Coin } from './Coin';
import { useContent, useSeen, useT, type ContentApi } from '../hooks';

/** 底注显示：1–8 为「n / 8」（通关进度）；无尽（9+）只显示「n」，不出现「9 / 8」这类越界格式 */
export function anteLabel(ante: number, total: number = FINAL_ANTE): string {
  return ante > total ? String(ante) : `${ante} / ${total}`;
}

/** 当前盲注名称：Boss 盲注显示「星蚀 · 名称」，小/大盲注显示盲注名（按当前语言） */
export function blindName(run: Pick<RunState, 'blindIndex' | 'bossId'>, t: ReturnType<typeof useT>, ct: ContentApi): string {
  return run.blindIndex === 2
    ? `${t('bossBlind')} · ${ct.name('boss', run.bossId)}`
    : ct.label('blind', run.blindIndex === 0 ? 'small' : 'big');
}

export interface BlindInfoProps {
  run: RunState;
  /** 对局页：手机上把星蚀块收成一行入口（桌面仍显示描述），点按打开详情 */
  compact?: boolean;
}

export function BlindInfo({ run, compact = false }: BlindInfoProps) {
  const t = useT();
  const ct = useContent();
  const [detailOpen, setDetailOpen] = useState(false);
  // 对局页的星蚀面板（含点开的星蚀详情）显示了星蚀名称 / 说明：计入已见
  useSeen('boss', [run.bossId]);
  const boss = bossDef(run.bossId);
  const inBoss = activeBossId(run) !== null;
  const bossName = ct.name('boss', run.bossId);
  return (
    <>
      <section className="panel blind-info" data-testid="blind-info">
        <h2 data-testid="blind-name">{blindName(run, t, ct)}</h2>
        <dl className="kv">
          <dt>{t('ante')}</dt>
          <dd data-testid="ante">{anteLabel(run.ante)}</dd>
          {/* 对局页的目标分数由计分面板显示（只留一处）；这里只在选盲页出现 */}
          <div className="kv-target" data-testid="blind-target-row">
            <dt>{t('target')}</dt>
            <dd data-testid="target-score" className="num">
              {targetScore(run)}
            </dd>
          </div>
          <dt>{t('reward')}</dt>
          <dd data-testid="blind-reward" className="num">
            ${blindReward(run)}
          </dd>
        </dl>
      </section>
      {/* 星蚀块是入口：整块可点（≥44×44），点按打开完整说明 */}
      <button
        type="button"
        className={`panel boss-panel${compact ? ' compact' : ''}`}
        data-testid="boss-panel"
        data-active={inBoss ? 'true' : 'false'}
        onClick={() => setDetailOpen(true)}
        aria-label={t('bossDetailAria', { name: bossName })}
      >
        <span className="boss-head">
          <img className="boss-art" src={ART.boss(boss.id)} alt="" data-testid="boss-art" />
          <span className="boss-head-text">
            <span className="small muted">{t('bossLabel')}</span>
            <strong data-testid="boss-name">{bossName}</strong>
          </span>
        </span>
        <span className="small boss-desc-row">
          <span data-testid="boss-desc">{ct.desc('boss', run.bossId)}</span>
          {!inBoss && <span className="muted">{t('bossOnlyHint')}</span>}
        </span>
      </button>
      {detailOpen && (
        <Modal title={bossName} onClose={() => setDetailOpen(false)} testId="boss-detail">
          <div className="row" style={{ gap: 14 }}>
            <img className="joker-detail-art" src={ART.boss(boss.id)} alt="" />
            <p className="small muted" data-testid="boss-detail-state">
              {inBoss ? t('bossActiveNow') : t('bossOnlyHint')}
            </p>
          </div>
          <p data-testid="boss-detail-desc">{ct.desc('boss', run.bossId)}</p>
        </Modal>
      )}
    </>
  );
}

export function ScorePanel({ run, displayScore }: { run: RunState; displayScore?: number }) {
  const t = useT();
  return (
    <section className="panel score-panel" data-testid="score-panel">
      <div className="score-panel-grid">
        <div>
          <div className="small muted">{t('score')}</div>
          <div className="score-big num" data-testid="score-total">
            <span key={displayScore ?? run.roundScore} className="score-flash">
              {displayScore ?? run.roundScore}
            </span>
          </div>
          <div className="score-target num" data-testid="score-target">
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
      <div className="row-between score-meta">
        <Coin value={run.money} label={t('money')} />
        <span className="small muted" data-testid="seed">
          {t('seed')} {run.seed}
        </span>
      </div>
      {/* 分数 / 目标进度：4–6px 细条内嵌在面板底部，不增加面板高度 */}
      <div className="score-progress" data-testid="score-progress" aria-hidden="true">
        <span style={{ width: `${Math.min(100, Math.round((run.roundScore / Math.max(1, targetScore(run))) * 100))}%` }} />
      </div>
    </section>
  );
}
