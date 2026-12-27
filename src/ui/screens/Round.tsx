import { useEffect, useRef, useState } from 'react';
import type { Card, OwnedJoker } from '../../engine/types';
import { activeBossId, isCardDebuffed } from '../../engine/bosses';
import { evaluateHand } from '../../engine/handEvaluator';
import { baseValues } from '../../engine/scoring';
import { jokerScoreFlags } from '../../engine/jokers';
import { MAX_PLAY } from '../../content/constants';
import { contributionLabel, isDebuffedContribution } from '../../i18n/message';
import { BlindInfo, ScorePanel } from '../components/Info';
import { Hand } from '../components/Hand';
import { JokerRow } from '../components/JokerRow';
import { JokerDetail } from '../components/JokerDetail';
import { InstrumentRow } from '../components/InstrumentRow';
import { InstrumentDetail } from '../components/InstrumentDetail';
import { HandLevelsButton } from '../components/HandLevels';
import { DeckViewButton } from '../components/DeckView';
import { sortHandForDisplay } from '../handTools';
import { useHandSort } from '../useHandSort';
import { useAudio, useContent, useI18n, useT } from '../hooks';
import type { ScreenProps } from './Title';

const STEP_MS = 40;

export function RoundScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const [selected, setSelected] = useState<number[]>([]);
  const [openUid, setOpenUid] = useState<number | null>(null);
  const [openInst, setOpenInst] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const { sfx } = useAudio();
  const t = useT();
  const ct = useContent();
  const { locale } = useI18n();
  // 手牌显示顺序（纯界面偏好）：不改 run.hand、选中与计分顺序
  const sort = useHandSort();
  const shownHand = sortHandForDisplay(run.hand, sort.mode);
  const sortText = sort.mode === 'rank' ? t('handSortByRank') : t('handSortBySuit');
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
    setSelected((sel) => sel.filter((uid) => run.hand.some((c) => c.uid === uid)));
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

  // 青铃：强制牌始终在实际选牌集合里（不可取消、计入出牌/弃牌与预览），其余最多选到上限减一
  const forced = run.forcedCardUid !== null && run.hand.some((c) => c.uid === run.forcedCardUid) ? run.forcedCardUid : null;
  const maxExtra = forced ? MAX_PLAY - 1 : MAX_PLAY;
  const toggle = (uid: number) => {
    if (uid === forced) return;
    setLocalError(null);
    sfx('select');
    setSelected((sel) => {
      if (sel.includes(uid)) return sel.filter((x) => x !== uid);
      if (sel.length >= maxExtra) {
        setLocalError(t('maxSelected'));
        sfx('invalid');
        return sel;
      }
      return [...sel, uid];
    });
  };

  const selection = forced && !selected.includes(forced) ? [forced, ...selected] : selected;
  // 出牌后状态先更新、选择稍后才清空：这里只取仍在手里的牌，不抛错
  const selectedCards = selection
    .map((uid) => run.hand.find((c) => c.uid === uid))
    .filter((c): c is Card => c !== undefined);
  const preview = selectedCards.length > 0 ? evaluateHand(selectedCards, jokerScoreFlags(run.jokers)) : null;
  const shown = preview;
  const shownType = shown?.handType ?? last?.handType ?? null;
  const shownLevel = shownType ? run.handLevels[shownType] : null;
  const live = last && !last.rejected && step > 0 ? last.contributions[step - 1] : null;
  const level = shown ? run.handLevels[shown.handType] : 1;
  const chips = shown ? baseValues(shown.handType, level, boss).chips : live ? live.chipsAfter : 0;
  const mult = shown ? baseValues(shown.handType, level, boss).mult : live ? live.multAfter : 0;
  const animating = !!last && !last.rejected && step < total;
  const debuffed = (uid: number) => {
    const card = run.hand.find((c) => c.uid === uid);
    return card ? isCardDebuffed(card, boss, run.playedThisAnte, run.shadowFrondActive) : false;
  };

  return (
    <div className="round" data-testid="round-screen">
      <aside className="round-left">
        <BlindInfo run={run} compact />
        <section className="panel panel-jokers">
          <div className="row-between">
            <span className="small muted">{t('jokers')}</span>
            <span className="small muted" data-testid="joker-slots">
              {run.jokers.length} / {run.jokerLimit}
            </span>
          </div>
          <JokerRow jokers={run.jokers} limit={run.jokerLimit} canAdjust={!state.busy && !locked} onOpen={setOpenUid} />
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
      </aside>

      <main className="round-main">
        <ScorePanel run={run} />
        <section className="panel hand-eval" data-testid="hand-eval">
          <div className="hand-eval-row">
            <div>
              <div className="small muted">{t('handType')}</div>
              <div className="name" data-testid="hand-type">
                {shownType ? ct.label('hand', shownType) : '—'}
              </div>
              {shownLevel !== null && (
                <div className="small num hand-level" data-testid="hand-level">
                  Lv.{shownLevel}
                </div>
              )}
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
              <div className="small muted">{t('lastScore')}</div>
              <div className="hand-score num" data-testid="last-score">
                {last && (last.rejected || !animating) ? last.score : ''}
              </div>
            </div>
          </div>
          <div className="breakdown hand-eval-breakdown" data-testid="breakdown">
            {last?.rejected && <span className="contrib debuffed">{t('rejected')}</span>}
            {last &&
              !last.rejected &&
              last.contributions.slice(0, step).map((c, i) => (
                <span key={i} className={`contrib ${c.kind}${isDebuffedContribution(c) ? ' debuffed' : ''}`}>
                  {contributionLabel(locale, c)} {c.kind === 'xmult' ? `×${c.value}` : `+${c.value}`}
                </span>
              ))}
            {!last && <span className="small muted">{t('selectCards')}</span>}
          </div>
        </section>
        <div className="row-between hand-levels-row">
          <span className="small muted hand-meta">
            <span data-testid="hand-count">{t('handCount', { n: run.hand.length, max: run.handSize })}</span>
            <span className="num" data-testid="deck-count">
              {t('deckCount', { left: run.drawPile.length, total: run.deck.length })}
            </span>
          </span>
          <span className="row hand-tools">
            <DeckViewButton run={run} />
            <HandLevelsButton run={run} />
          </span>
        </div>
        <Hand cards={shownHand} selectedUids={new Set(selection)} forcedCardUid={forced} isDebuffed={debuffed} onToggle={toggle} />
      <section className="round-bottom">
        <div className="actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={selection.length === 0}
            onClick={() => actions.playCards(selection)}
            data-testid="play-hand"
          >
            {t('playHand')}
          </button>
          <button
            type="button"
            className="btn"
            disabled={selection.length === 0 || run.discardsLeft <= 0}
            onClick={() => actions.discardCards(selection)}
            data-testid="discard-cards"
          >
            {run.discardsLeft <= 0 ? t('discardsExhausted') : t('discard')}
          </button>
          <button
            type="button"
            className="btn hand-sort"
            onClick={sort.toggle}
            data-testid="hand-sort"
            data-mode={sort.mode}
            aria-label={t('handSortAria', { mode: sortText })}
          >
            {sortText}
          </button>
        </div>
        {localError && (
          <div className="notice" role="alert" data-testid="local-error">
            <span>{localError}</span>
            <button type="button" className="icon-btn" onClick={() => setLocalError(null)} aria-label={t('closeNotice')}>
              ×
            </button>
          </div>
        )}
      </section>
      </main>

      {open && (
        <JokerDetail
          joker={open}
          index={run.jokers.indexOf(open)}
          count={run.jokers.length}
          canAdjust={!state.busy && !locked}
          adjustBlockedReason={locked ? t('lockedBySunFruit') : state.busy ? t('busyAdjust') : null}
          onMove={(dir) => actions.reorderJoker(open.uid, dir)}
          onSell={() => {
            actions.sellJoker(open.uid);
            setOpenUid(null);
          }}
          onClose={() => setOpenUid(null)}
        />
      )}
      {openInst !== null && run.instruments.some((i) => i.uid === openInst) && (
        <InstrumentDetail
          run={run}
          uid={openInst}
          blockedReason={state.busy ? t('busyUseInstrument') : null}
          actions={actions}
          onClose={() => setOpenInst(null)}
        />
      )}
    </div>
  );
}
