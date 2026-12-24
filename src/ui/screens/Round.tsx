import { useEffect, useRef, useState } from 'react';
import type { OwnedJoker } from '../../engine/types';
import { activeBossId, isCardDebuffed, targetScore } from '../../engine/bosses';
import { cardsByIds, evaluateHand } from '../../engine/handEvaluator';
import { baseValues } from '../../engine/scoring';
import { jokerScoreFlags } from '../../engine/jokers';
import { handDef } from '../../content/hands';
import { MAX_PLAY } from '../../content/constants';
import { BlindInfo, ScorePanel } from '../components/Info';
import { Hand } from '../components/Hand';
import { JokerRow } from '../components/JokerRow';
import { JokerDetail } from '../components/JokerDetail';
import { STR } from '../strings';
import type { ScreenProps } from './Title';

const STEP_MS = 40;

export function RoundScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const [selected, setSelected] = useState<string[]>([]);
  const [openUid, setOpenUid] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const last = run.lastHand;
  const boss = activeBossId(run);
  const open = run.jokers.find((j) => j.uid === openUid) as OwnedJoker | undefined;
  const locked = run.jokers.some((j) => j.faceDown);

  // 出牌/弃牌后清空选择；手里已没有的牌从选择中移除
  const prev = useRef({ score: run.roundScore, hands: run.handsLeft, discards: run.discardsLeft });
  useEffect(() => {
    if (prev.current.score !== run.roundScore || prev.current.hands !== run.handsLeft || prev.current.discards !== run.discardsLeft) {
      prev.current = { score: run.roundScore, hands: run.handsLeft, discards: run.discardsLeft };
      setSelected([]);
      setLocalError(null);
    }
  }, [run.roundScore, run.handsLeft, run.discardsLeft]);
  useEffect(() => {
    setSelected((sel) => sel.filter((id) => run.hand.some((c) => c.id === id)));
  }, [run.hand]);

  // 计分演示：贡献逐条出现，期间禁止出售/调序
  const total = last && !last.rejected ? last.contributions.length : 0;
  useEffect(() => {
    setStep(0);
    if (!last || total === 0) {
      actions.setBusy(false);
      return;
    }
    actions.setBusy(true);
    const id = window.setInterval(() => setStep((s) => Math.min(total, s + 1)), STEP_MS);
    return () => {
      window.clearInterval(id);
      actions.setBusy(false);
    };
  }, [last, total, actions]);
  useEffect(() => {
    if (last && step >= total) actions.setBusy(false);
  }, [step, total, last, actions]);

  const toggle = (id: string) => {
    if (run.forcedCardId === id) return;
    setLocalError(null);
    setSelected((sel) => {
      if (sel.includes(id)) return sel.filter((x) => x !== id);
      if (sel.length >= MAX_PLAY) {
        setLocalError(STR.maxSelected);
        return sel;
      }
      return [...sel, id];
    });
  };

  const selectedCards = cardsByIds(run.hand, selected);
  const preview = selectedCards.length > 0 ? evaluateHand(selectedCards, jokerScoreFlags(run.jokers)) : null;
  const shown = preview;
  const shownType = shown?.handType ?? last?.handType ?? null;
  const live = last && !last.rejected && step > 0 ? last.contributions[step - 1] : null;
  const chips = shown ? baseValues(shown.handType, boss).chips : live ? live.chipsAfter : 0;
  const mult = shown ? baseValues(shown.handType, boss).mult : live ? live.multAfter : 0;
  const animating = !!last && !last.rejected && step < total;
  const debuffed = (id: string) => {
    const card = run.hand.find((c) => c.id === id);
    return card ? isCardDebuffed(card, boss, run.playedThisAnte, run.verdantActive) : false;
  };

  return (
    <div className="round" data-testid="round-screen">
      <aside className="round-left">
        <BlindInfo run={run} />
        <section className="panel panel-jokers">
          <div className="row-between">
            <span className="small muted">{STR.jokers}</span>
            <span className="small muted" data-testid="joker-slots">
              {run.jokers.length} / {run.jokerLimit}
            </span>
          </div>
          <JokerRow jokers={run.jokers} limit={run.jokerLimit} canAdjust={!state.busy && !locked} onOpen={setOpenUid} />
        </section>
      </aside>

      <main className="round-main">
        <ScorePanel run={run} />
        <section className="panel hand-eval" data-testid="hand-eval">
          <div className="hand-eval-row">
            <div>
              <div className="small muted">{STR.handType}</div>
              <div className="name" data-testid="hand-type">
                {shownType ? handDef(shownType).name : '—'}
              </div>
            </div>
            <div className="chips-mult num">
              <span className="chips" data-testid="chips">
                {chips}
              </span>
              <span className="x">×</span>
              <span className="mult" data-testid="mult">
                {mult}
              </span>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="small muted">{STR.lastScore}</div>
              <div className="hand-score num" data-testid="last-score">
                {last && (last.rejected || !animating) ? last.score : ''}
              </div>
            </div>
          </div>
          <div className="breakdown" data-testid="breakdown" style={{ marginTop: 8 }}>
            {last?.rejected && <span className="contrib debuffed">{STR.rejected}</span>}
            {last &&
              !last.rejected &&
              last.contributions.slice(0, step).map((c, i) => (
                <span key={i} className={`contrib ${c.kind}${c.label.includes('禁用') ? ' debuffed' : ''}`}>
                  {c.label} {c.kind === 'xmult' ? `×${c.value}` : `+${c.value}`}
                </span>
              ))}
            {!last && <span className="small muted">{STR.selectCards}</span>}
          </div>
        </section>
        <Hand cards={run.hand} selectedIds={new Set(selected)} forcedCardId={run.forcedCardId} isDebuffed={debuffed} onToggle={toggle} />
      </main>

      <section className="round-bottom">
        <div className="actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={selected.length === 0}
            onClick={() => actions.playCards(selected)}
            data-testid="play-hand"
          >
            {STR.playHand}
          </button>
          <button
            type="button"
            className="btn"
            disabled={selected.length === 0 || run.discardsLeft <= 0}
            onClick={() => actions.discardCards(selected)}
            data-testid="discard-cards"
          >
            {STR.discard}
          </button>
          <span className="small muted num" data-testid="target-inline">
            {STR.target} {targetScore(run)}
          </span>
        </div>
        {localError && (
          <div className="notice" role="alert" data-testid="local-error">
            <span>{localError}</span>
            <button type="button" className="icon-btn" onClick={() => setLocalError(null)} aria-label="关闭提示">
              ×
            </button>
          </div>
        )}
      </section>

      {open && (
        <JokerDetail
          joker={open}
          index={run.jokers.indexOf(open)}
          count={run.jokers.length}
          canAdjust={!state.busy && !locked}
          adjustBlockedReason={locked ? '曜果：契符翻面中，不能查看、调序或出售' : state.busy ? '计分进行中，暂不能调整契符' : null}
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
