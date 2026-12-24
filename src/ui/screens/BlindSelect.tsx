import { useState } from 'react';
import type { OwnedJoker } from '../../engine/types';
import { activeBossId, handSizeFor, handsPerRoundFor } from '../../engine/bosses';
import { DISCARDS_PER_ROUND } from '../../content/constants';
import { BlindInfo } from '../components/Info';
import { JokerRow } from '../components/JokerRow';
import { JokerDetail } from '../components/JokerDetail';
import { STR } from '../strings';
import type { ScreenProps } from './Title';

export function BlindSelectScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const [openUid, setOpenUid] = useState<number | null>(null);
  const boss = activeBossId(run);
  const open = run.jokers.find((j) => j.uid === openUid) as OwnedJoker | undefined;
  const locked = run.jokers.some((j) => j.faceDown);
  return (
    <div className="center-page" data-testid="blind-select-screen">
      <h1>选择盲注</h1>
      <BlindInfo run={run} />
      <section className="panel" data-testid="round-preview">
        <dl className="kv">
          <dt>手牌上限</dt>
          <dd className="num" data-testid="preview-hand-size">
            {handSizeFor(run.jokers, boss)}
          </dd>
          <dt>{STR.handsLeft}</dt>
          <dd className="num" data-testid="preview-hands">
            {handsPerRoundFor(run.jokers, boss)} 次
          </dd>
          <dt>{STR.discardsLeft}</dt>
          <dd className="num" data-testid="preview-discards">
            {DISCARDS_PER_ROUND} 次
          </dd>
        </dl>
      </section>
      <section className="panel panel-jokers">
        <div className="small muted">{STR.jokers}</div>
        <JokerRow jokers={run.jokers} limit={run.jokerLimit} canAdjust={!locked} onOpen={setOpenUid} />
      </section>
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
    </div>
  );
}
