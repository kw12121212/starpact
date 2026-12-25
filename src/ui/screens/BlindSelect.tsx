import { useState } from 'react';
import type { OwnedJoker, RunState } from '../../engine/types';
import { activeBossId, discardsPerRoundFor, handSizeFor, handsPerRoundFor } from '../../engine/bosses';
import { skipTagDef } from '../../content/skipTags';
import { ART } from '../art/images';
import { BlindInfo } from '../components/Info';
import { JokerRow } from '../components/JokerRow';
import { JokerDetail } from '../components/JokerDetail';
import { InstrumentRow } from '../components/InstrumentRow';
import { InstrumentDetail } from '../components/InstrumentDetail';
import { HandLevelsButton } from '../components/HandLevels';
import { STR } from '../strings';
import type { ScreenProps } from './Title';

const TAG_STATUS_TEXT = { pending: STR.tagPending, claimed: STR.tagClaimed, forfeited: STR.tagForfeited } as const;

/** 本底注的两张星签：小/大盲注各一，显示图像、名称、效果与状态；当前盲注的待领取星签带跳过按钮，Boss 不显示跳过 */
function SkipTagPanel({ run, actions }: { run: RunState; actions: ScreenProps['actions'] }) {
  return (
    <section className="panel tag-panel" data-testid="skip-tag-panel">
      <div className="small muted">{STR.skipTag}</div>
      <ul className="tag-list">
        {run.skipTags.map((tag) => {
          const def = skipTagDef(tag.id);
          const current = run.blindIndex === tag.blindIndex;
          const skippable = current && tag.status === 'pending';
          return (
            <li className="tag-row" key={tag.blindIndex} data-testid={`skip-tag-${tag.blindIndex}`} data-status={tag.status} data-current={current ? 'true' : 'false'}>
              <img className="tag-art" src={ART.tag(tag.id)} alt="" loading="lazy" data-testid={`tag-art-${tag.blindIndex}`} />
              <div className="info">
                <strong>
                  <span className="small muted">{tag.blindIndex === 0 ? STR.tagSmall : STR.tagBig} · </span>
                  <span data-testid={`tag-name-${tag.blindIndex}`}>{def.name}</span>
                  <span className={`tag-status ${tag.status}`} data-testid={`tag-status-${tag.blindIndex}`}>
                    {TAG_STATUS_TEXT[tag.status]}
                  </span>
                </strong>
                <span className="desc" data-testid={`tag-desc-${tag.blindIndex}`}>
                  {def.desc}
                </span>
              </div>
              {skippable && (
                <button type="button" className="btn btn-primary" onClick={() => actions.skipBlind()} data-testid="skip-blind" aria-label={`${STR.skipBlind}：获得${def.name}`}>
                  {STR.skipBlind}
                </button>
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
  const boss = activeBossId(run);
  const open = run.jokers.find((j) => j.uid === openUid) as OwnedJoker | undefined;
  const locked = run.jokers.some((j) => j.faceDown);
  return (
    <div className="center-page" data-testid="blind-select-screen">
      <h1>选择盲注</h1>
      <BlindInfo run={run} />
      <SkipTagPanel run={run} actions={actions} />
      <section className="panel" data-testid="round-preview">
        <dl className="kv">
          <dt>手牌上限</dt>
          <dd className="num" data-testid="preview-hand-size">
            {handSizeFor(run.jokers, boss, run.vouchers)}
          </dd>
          <dt>{STR.handsLeft}</dt>
          <dd className="num" data-testid="preview-hands">
            {handsPerRoundFor(run.jokers, boss, run.vouchers)} 次
          </dd>
          <dt>{STR.discardsLeft}</dt>
          <dd className="num" data-testid="preview-discards">
            {discardsPerRoundFor(run.jokers, boss, run.vouchers)} 次
          </dd>
        </dl>
      </section>
      <section className="panel panel-jokers">
        <div className="small muted">{STR.jokers}</div>
        <JokerRow jokers={run.jokers} limit={run.jokerLimit} canAdjust={!locked} onOpen={setOpenUid} />
      </section>
      <section className="panel panel-instruments" data-testid="instruments-panel">
        <div className="row-between">
          <span className="small muted">{STR.instruments}</span>
          <span className="small muted" data-testid="instrument-slots">
            {run.instruments.length} / {run.instrumentLimit}
          </span>
        </div>
        <InstrumentRow instruments={run.instruments} limit={run.instrumentLimit} onOpen={setOpenInst} />
      </section>
      <div className="row wrap">
        <HandLevelsButton run={run} />
      </div>
      <button type="button" className="btn btn-primary" onClick={() => actions.selectBlind()} data-testid="blind-start">
        {STR.startBlind}
      </button>
      {open && (
        <JokerDetail
          joker={open}
          index={run.jokers.indexOf(open)}
          count={run.jokers.length}
          canAdjust={!locked}
          adjustBlockedReason={locked ? '曜果：契符翻面中，不能查看、调序或出售' : null}
          onMove={(dir) => actions.reorderJoker(open.uid, dir)}
          onSell={() => {
            actions.sellJoker(open.uid);
            setOpenUid(null);
          }}
          onClose={() => setOpenUid(null)}
        />
      )}
      {openInst !== null && run.instruments.some((i) => i.uid === openInst) && (
        <InstrumentDetail run={run} uid={openInst} blockedReason={null} actions={actions} onClose={() => setOpenInst(null)} />
      )}
    </div>
  );
}
