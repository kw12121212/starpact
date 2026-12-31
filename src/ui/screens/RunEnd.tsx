import { useState } from 'react';
import { runSummary } from '../../engine/stats';
import { targetScore } from '../../engine/bosses';
import { JokerCardView } from '../components/JokerRow';
import { useContent, useSeen, useT } from '../hooks';
import type { ScreenProps } from './Title';

/** 复制种子：优先剪贴板 API，失败时回退到选中文本；返回是否成功 */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand?.('copy') ?? false;
      el.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * 终局复盘：胜负用不同标题 / 配色 / 动效区分；列出到达底注、击败盲注数、最佳单次得分（run.stats.bestHandScore）、
 * 种子、最终契符缩略条与本底注星蚀；失败时显示本局得分 / 目标与差额。支持一键复制种子与同种子重开
 * （走现有新局流程，同一种子得到确定性起手）。全部由当前 run 派生，不改存档 / 随机序列。
 */
export function RunEndScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const t = useT();
  const ct = useContent();
  // 终局页显示本局星蚀的名称与说明：计入已见
  useSeen('boss', [run.bossId]);
  const summary = runSummary(run);
  const won = run.phase === 'victory';
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'fail'>('idle');
  const target = targetScore(run);
  const gap = Math.max(0, target - run.roundScore);
  return (
    <div className="center-page" data-testid="run-end" data-outcome={won ? 'victory' : 'defeat'}>
      <div aria-live="polite" data-testid="run-end-result">
        <h1>{won ? t('victory') : t('defeat')}</h1>
        <p className="muted">{won ? t('victoryBody') : t('defeatBody')}</p>
        {!won && (
          <p className="num" data-testid="run-end-gap">
            {t('defeatGap', { score: run.roundScore, target, gap })}
          </p>
        )}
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
          <div className="v num" data-testid="run-end-best">
            {summary.bestHandScore}
          </div>
          <div className="k">{t('bestHand')}</div>
        </div>
        <div className="stat">
          <div className="v">{summary.seed}</div>
          <div className="k">{t('seed')}</div>
        </div>
      </section>
      <section className="panel run-end-extra">
        <div className="small muted">{t('finalSigils')}</div>
        {run.jokers.length > 0 ? (
          <div className="joker-row run-end-jokers" data-testid="run-end-jokers" role="list" data-slots={run.jokers.length}>
            {run.jokers.map((j) => (
              <JokerCardView key={j.uid} joker={j} interactive={false} />
            ))}
          </div>
        ) : (
          <span className="small muted" data-testid="run-end-jokers">
            {t('noSigils')}
          </span>
        )}
        <div className="small" data-testid="run-end-eclipse">
          {t('bossLabel')} · {ct.name('boss', run.bossId)}
          <span className="muted"> · {ct.desc('boss', run.bossId)}</span>
        </div>
      </section>
      {/* v0.8（V8-33）：按主次分组——胜利页「继续无尽」是唯一主按钮（与「结束本局」一组）；
          其余入口（再来一局 / 同种子重开 / 返回标题 / 复制种子）归次级组，排在后面，不与主操作混淆 */}
      {won && (
        <div className="row" data-testid="run-end-endless">
          <button type="button" className="btn btn-primary" onClick={() => actions.continueEndless()} data-testid="run-end-continue-endless">
            {t('continueEndless')}
          </button>
          <button type="button" className="btn" onClick={() => actions.endRun()} data-testid="run-end-end-run">
            {t('endRun')}
          </button>
        </div>
      )}
      <div className="row wrap run-end-secondary" data-testid="run-end-secondary">
        {/* 失败页「再来一局」是主按钮（既有）；胜利页主按钮只有「继续无尽」 */}
        <button type="button" className={won ? 'btn' : 'btn btn-primary'} onClick={() => actions.requestNewGame('')} data-testid="play-again">
          {t('playAgain')}
        </button>
        <button type="button" className="btn" onClick={() => actions.requestNewGame(run.seed, { deckId: run.deckId, stakeId: run.stakeId })} data-testid="run-end-restart-seed">
          {t('restartSeed')}
        </button>
        <button type="button" className="btn" onClick={() => actions.backToTitle()} data-testid="back-title">
          {t('backToTitle')}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            void copyText(run.seed).then((ok) => setCopyState(ok ? 'ok' : 'fail'));
          }}
          data-testid="run-end-copy-seed"
        >
          {t('copySeed')}
        </button>
      </div>
      <p className="small" role="status" data-testid="run-end-copy-state" data-state={copyState}>
        {copyState === 'ok' ? t('copySeedOk') : copyState === 'fail' ? t('copySeedFail', { seed: run.seed }) : ''}
      </p>
    </div>
  );
}
