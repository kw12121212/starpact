import { useState } from 'react';
import type { OwnedJoker, RunState } from '../../engine/types';
import { activeBossId, discardsPerRoundFor, handSizeFor, handsPerRoundFor } from '../../engine/bosses';
import { ART } from '../art/images';
import { BlindInfo } from '../components/Info';
import { JokerRow } from '../components/JokerRow';
import { JokerDetail } from '../components/JokerDetail';
import { InstrumentRow } from '../components/InstrumentRow';
import { InstrumentDetail } from '../components/InstrumentDetail';
import { instrumentDetailNav, jokerDetailNav } from '../detailNav';
import { HandLevelsButton } from '../components/HandLevels';
import { useContent, useSeen, useT } from '../hooks';
import { useTwoStepConfirm } from '../useTwoStepConfirm';
import { focusLeftGroup } from '../confirmStep';
import type { ScreenProps } from './Title';

/** 本底注的两张星签：小/大盲注各一，显示图像、名称、效果与状态；当前盲注的待领取星签带跳过按钮，Boss 不显示跳过 */
function SkipTagPanel({ run, actions }: { run: RunState; actions: ScreenProps['actions'] }) {
  const t = useT();
  const c = useContent();
  const skip = useTwoStepConfirm();
  const statusText = { pending: t('tagPending'), claimed: t('tagClaimed'), forfeited: t('tagForfeited') } as const;
  return (
    <section className="panel tag-panel" data-testid="skip-tag-panel">
      <div className="small muted">{t('skipTag')}</div>
      <ul className="tag-list">
        {run.skipTags.map((tag) => {
          const current = run.blindIndex === tag.blindIndex;
          const skippable = current && tag.status === 'pending';
          const name = c.name('skipTag', tag.id);
          return (
            <li className="tag-row" key={tag.blindIndex} data-testid={`skip-tag-${tag.blindIndex}`} data-status={tag.status} data-current={current ? 'true' : 'false'}>
              <img className="tag-art" src={ART.tag(tag.id)} alt="" data-testid={`tag-art-${tag.blindIndex}`} />
              <div className="info">
                <strong>
                  <span className="small muted">{tag.blindIndex === 0 ? t('tagSmall') : t('tagBig')} · </span>
                  <span data-testid={`tag-name-${tag.blindIndex}`}>{name}</span>
                  <span className={`tag-status ${tag.status}`} data-testid={`tag-status-${tag.blindIndex}`}>
                    {statusText[tag.status]}
                  </span>
                </strong>
                <span className="desc" data-testid={`tag-desc-${tag.blindIndex}`}>
                  {c.desc('skipTag', tag.id)}
                </span>
              </div>
              {skippable && (
                // 两段确认：首次点击只进入待确认态（不跳过、不改星币 / 星签），2.5 秒内再次点击才跳过
                <div
                  className="confirm-group"
                  data-testid="skip-group"
                  data-pending={skip.pending ? 'true' : 'false'}
                  onBlur={(e) => {
                    if (focusLeftGroup(e.currentTarget, e.relatedTarget)) skip.reset();
                  }}
                >
                  <button
                    type="button"
                    className={`btn${skip.pending ? ' btn-danger confirm-active' : ''}`}
                    onClick={() => {
                      if (skip.confirm()) actions.skipBlind();
                    }}
                    data-testid="skip-blind"
                    aria-describedby={skip.pending ? 'skip-confirm-hint' : undefined}
                    aria-label={
                      skip.pending
                        ? t('skipBlindAria', { action: t('confirmSkip'), tag: name })
                        : t('skipBlindAria', { action: t('skipBlind'), tag: name })
                    }
                  >
                    {skip.pending ? t('confirmSkip') : t('skipBlind')}
                  </button>
                  {skip.pending && (
                    <>
                      <span className="confirm-hint small" id="skip-confirm-hint" role="status" aria-live="polite">
                        {t('confirmSkipHint', { s: '2.5' })}
                      </span>
                      <button type="button" className="btn" onClick={() => skip.reset()} data-testid="skip-cancel">
                        {t('cancel')}
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function BlindSelectScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const [openUid, setOpenUid] = useState<number | null>(null);
  const [openInst, setOpenInst] = useState<number | null>(null);
  const t = useT();
  const boss = activeBossId(run);
  const open = run.jokers.find((j) => j.uid === openUid) as OwnedJoker | undefined;
  const locked = run.jokers.some((j) => j.faceDown);
  return (
    <div className="center-page blind-select" data-testid="blind-select-screen">
      <h1>{t('chooseBlind')}</h1>
      <BlindInfo run={run} />
      <BlindProgress run={run} />
      <SkipTagPanel run={run} actions={actions} />
      <section className="panel" data-testid="round-preview">
        <dl className="kv">
          <dt>{t('handLimit')}</dt>
          <dd className="num" data-testid="preview-hand-size">
            {handSizeFor(run.jokers, boss, run.vouchers)}
          </dd>
          <dt>{t('handsLeft')}</dt>
          <dd className="num" data-testid="preview-hands">
            {t('timesSuffix', { n: handsPerRoundFor(run.jokers, boss, run.vouchers) })}
          </dd>
          <dt>{t('discardsLeft')}</dt>
          <dd className="num" data-testid="preview-discards">
            {t('timesSuffix', { n: discardsPerRoundFor(run.jokers, boss, run.vouchers) })}
          </dd>
        </dl>
      </section>
      <section className="panel panel-jokers" data-testid="owned-jokers">
        <div className="small muted">{t('jokers')}</div>
        <JokerRow jokers={run.jokers} limit={run.jokerLimit} canAdjust={!locked} onOpen={setOpenUid} />
      </section>
      <section className="panel panel-instruments" data-testid="instruments-panel">
        <div className="row-between">
          <span className="small muted">{t('instruments')}</span>
          <span className="small muted" data-testid="instrument-slots">
            {run.instruments.length} / {run.instrumentLimit}
          </span>
        </div>
        <InstrumentRow instruments={run.instruments} limit={run.instrumentLimit} onOpen={setOpenInst} />
      </section>
      <div className="row wrap blind-actions">
        <HandLevelsButton run={run} />
        <button type="button" className="btn btn-primary" onClick={() => actions.selectBlind()} data-testid="blind-start">
          {t('startBlind')}
        </button>
      </div>
      {open && (
        <JokerDetail
          joker={open}
          index={run.jokers.indexOf(open)}
          count={run.jokers.length}
          canAdjust={!locked}
          adjustBlockedReason={locked ? t('lockedBySunFruit') : null}
          onMove={(dir) => actions.reorderJoker(open.uid, dir)}
          onSell={() => {
            actions.sellJoker(open.uid);
            setOpenUid(null);
          }}
          onClose={() => setOpenUid(null)}
          nav={jokerDetailNav(run, openUid, setOpenUid)}
        />
      )}
      {openInst !== null && run.instruments.some((i) => i.uid === openInst) && (
        <InstrumentDetail run={run} uid={openInst} blockedReason={null} actions={actions} onClose={() => setOpenInst(null)} nav={instrumentDetailNav(run, openInst, setOpenInst)} />
      )}
    </div>
  );
}

/** 本底注三盲进度预览：小盲注 → 大盲注 → 星蚀，高亮当前盲注，星签挂在对应盲注上 */
function BlindProgress({ run }: { run: RunState }) {
  const t = useT();
  const ct = useContent();
  useSeen('boss', [run.bossId]); // 已见（v0.9）：选盲页展示本底注星蚀
  const tagAt = (blindIndex: number) => run.skipTags.find((tag) => tag.blindIndex === blindIndex);
  return (
    <ol className="blind-progress" data-testid="blind-progress" aria-label={t('blindProgress')}>
      {[0, 1, 2].map((i) => {
        const tag = i < 2 ? tagAt(i) : undefined;
        return (
          <li key={i} data-blind={i} data-current={run.blindIndex === i ? 'true' : 'false'} data-done={run.blindIndex > i ? 'true' : 'false'}>
            <span className="bp-name">{i === 2 ? `${t('bossBlind')} · ${ct.name('boss', run.bossId)}` : ct.label('blind', i === 0 ? 'small' : 'big')}</span>
            {tag && (
              <span className="bp-tag" data-testid={`blind-progress-tag-${i}`} data-status={tag.status}>
                {ct.name('skipTag', tag.id)}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
