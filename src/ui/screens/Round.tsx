import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Card, OwnedJoker } from '../../engine/types';
import { activeBossId, isCardDebuffed, targetScore } from '../../engine/bosses';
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
import { instrumentDetailNav, jokerDetailNav } from '../detailNav';
import { HandLevelsButton } from '../components/HandLevels';
import { DeckViewButton } from '../components/DeckView';
import { PlayingCard } from '../components/Card';
import { sortHandForDisplay } from '../handTools';
import { computeHint } from '../hintTools';
import { useHandSort } from '../useHandSort';
import { modalOpen, registerRoundHotkeys, type RoundHotkeys } from '../hotkeys';
import { useReducedMotion, useScoreSpeed } from '../useMotionPrefs';
import { useAudio, useContent, useI18n, useT } from '../hooks';
import { LIMIT_HINT_MS, limitHintVisible, showsSelectCardsPlaceholder } from '../selectionHint';
import type { ScreenProps } from './Title';

/** 过关 / 失败最后一手：演出后无限停留，点「继续」或（无弹层、焦点不在控件上时）按 Enter / 空格才进入下一阶段 */
/** 首次对局的「选牌 → 出牌」轻提示只在本次界面会话里出现一次（v0.8 V8-27）：内存态，不写存档 / 设置 */
let firstHandTipDone = false;

export function RoundScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const [selected, setSelected] = useState<number[]>([]);
  // 已选满时又尝试选牌（第 6 张）的时刻：轻提示显示 1.5 秒（v0.8 V8-16）
  const [limitHintAt, setLimitHintAt] = useState<number | null>(null);
  // 初值就把「已有出牌记录的存档」「演出快照还挂着」排除掉，读旧档进对局页不会先闪一帧提示
  const [firstTip, setFirstTip] = useState(() => !firstHandTipDone && run.stats.handsPlayed === 0 && !state.presentation);
  const [openUid, setOpenUid] = useState<number | null>(null);
  const [openInst, setOpenInst] = useState<number | null>(null);
  // 读心确认态（纯界面瞬态）：不足 5 张时第一次点「出牌」只进入确认，不结算
  const [mindReadConfirm, setMindReadConfirm] = useState(false);
  const playButtonRef = useRef<HTMLButtonElement | null>(null);
  const mindReadCancelRef = useRef<HTMLButtonElement | null>(null);
  // 取消确认后把焦点还给「出牌」：要等操作栏重新挂载，所以记到下一次提交再移
  const focusPlayWhenClosed = useRef(false);
  const [step, setStep] = useState(0);
  // 提示助手（v06）：默认关、内存态（刷新回关、不写存档 / 设置）；纯只读派生，按 run 与选中缓存
  const [hintOpen, setHintOpen] = useState(false);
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
    }
  }, [run.roundScore, run.handsLeft, run.discardsLeft]);
  useEffect(() => {
    setSelected((sel) => sel.filter((uid) => run.hand.some((c) => c.uid === uid)));
  }, [run.hand]);
  // 选牌上限轻提示到时自动消失
  useEffect(() => {
    if (limitHintAt === null) return;
    const id = window.setTimeout(() => setLimitHintAt(null), LIMIT_HINT_MS);
    return () => window.clearTimeout(id);
  }, [limitHintAt]);
  // 首次对局提示：第一次出牌（或已有出牌记录的存档）后消失，本会话不再出现
  const presForTip = state.presentation;
  useEffect(() => {
    if (run.stats.handsPlayed > 0 || presForTip) {
      firstHandTipDone = true;
      setFirstTip(false);
    }
  }, [run.stats.handsPlayed, presForTip]);

  // —— 出牌演出：快照（打出的牌 + 旧总分）由 store 挂在阶段路由之上，这里逐条贡献推进 ——
  const total = last && !last.rejected ? last.contributions.length : 0;
  const pres = state.presentation;
  const speed = useScoreSpeed();
  const reduced = useReducedMotion();
  // 每步 220ms（1×），2× / 4× 更快；整手 ≤3s；减少动态时不分步
  const stepMs = total > 0 ? Math.min(220 / speed, 3000 / total) : 220;
  const [stage, setStage] = useState<'idle' | 'animating' | 'outcome'>('idle');
  const skip = useCallback(() => setStep(total), [total]);

  useEffect(() => {
    if (!pres) {
      setStage('idle');
      return;
    }
    setStage('animating');
    if (total === 0 || reduced) {
      // 没有可演示的贡献，或减少动态：直接到最终（过关 / 失败仍停留）
      setStep(total);
      return;
    }
    setStep(0);
    actions.setBusy(true);
    const id = window.setInterval(() => setStep((s) => Math.min(total, s + 1)), stepMs);
    return () => {
      window.clearInterval(id);
      actions.setBusy(false);
    };
  }, [pres, total, stepMs, reduced, actions]);

  // 演出完成：有过关 / 失败则停留后再交给下一阶段，否则直接结束（明细仍由 lastHand 展示）
  useEffect(() => {
    if (!pres) return;
    const finished = stage === 'animating' && (reduced || total === 0 || step >= total);
    if (!finished) return;
    actions.setBusy(false);
    if (pres.outcome) {
      setStage('outcome');
      return;
    }
    actions.finishPresentation();
  }, [pres, stage, step, total, reduced, actions]);

  // 过关 / 失败停留：无限期等玩家——只有点「继续」或在无弹层、焦点不在按钮 / 输入控件上时按 Enter / 空格才进入下一阶段
  // 空格 / 回车：演出中跳到最终，停留中立即继续（焦点在按钮 / 输入框上时不抢；有弹层打开时不推进——帮助 / 菜单里的 Enter 交给弹层）
  useEffect(() => {
    if (!pres) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (modalOpen()) return;
      const target = e.target as HTMLElement | null;
      if (target && ['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
      e.preventDefault();
      if (e.repeat) return;
      if (stage === 'outcome') actions.finishPresentation();
      else skip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pres, stage, skip, actions]);
  useEffect(() => {
    if (last && step >= total) actions.setBusy(false);
  }, [step, total, last, actions]);

  // 青铃：强制牌始终在实际选牌集合里（不可取消、计入出牌/弃牌与预览），其余最多选到上限减一
  const forced = run.forcedCardUid !== null && run.hand.some((c) => c.uid === run.forcedCardUid) ? run.forcedCardUid : null;
  const maxExtra = forced ? MAX_PLAY - 1 : MAX_PLAY;
  const toggle = (uid: number) => {
    if (uid === forced) return;
    // 选满：v0.8（V8-16）选满本身不提示；已选满又尝试选牌（第 6 张）只给无效音 + 1.5 秒轻提示，不改选择、不响选中音。
    // 判断与副作用都放在更新器之外（更新器保持纯净；StrictMode 下更新器会执行两次）
    if (!selected.includes(uid) && selected.length >= maxExtra) {
      sfx('invalid');
      setLimitHintAt(Date.now());
      return;
    }
    sfx('select');
    setSelected((sel) => (sel.includes(uid) ? sel.filter((x) => x !== uid) : [...sel, uid]));
  };

  const selection = forced && !selected.includes(forced) ? [forced, ...selected] : selected;
  // 提示派生：只在开关打开时计算，按 run 与选中缓存（8 张 218 / 11 张 1023 / 13 张 2379 个子集，毫秒级）
  const hint = useMemo(() => (hintOpen ? computeHint(run, selection) : null), [hintOpen, run, selection]);
  const hintUids = useMemo(() => new Set(hint?.highlight ?? []), [hint]);
  // 读心（Boss 盲注生效中）且所选 1–4 张：操作栏里预警，第一次点「出牌」只进入确认、不结算。
  // 纯界面瞬态：确认后仍走 actions.playCards，引擎照原规则判 0 分并扣次数
  const mindReadActive = activeBossId(run) === 'mind-read';
  const mindReadFew = mindReadActive && selection.length > 0 && selection.length < 5;
  const closeMindReadConfirm = (backToPlay: boolean) => {
    focusPlayWhenClosed.current = backToPlay;
    setMindReadConfirm(false);
  };
  // 选满 5 张或清空选择后，确认态随之失效
  useEffect(() => {
    if (!mindReadFew) setMindReadConfirm(false);
  }, [mindReadFew]);
  // 确认条替换了操作栏：出现时焦点移到「取消」，取消后回到「出牌」
  useEffect(() => {
    if (mindReadConfirm) {
      mindReadCancelRef.current?.focus({ preventScroll: true });
      return;
    }
    if (focusPlayWhenClosed.current) {
      focusPlayWhenClosed.current = false;
      playButtonRef.current?.focus({ preventScroll: true });
    }
  }, [mindReadConfirm]);
  useEffect(() => {
    if (!mindReadConfirm) return;
    const onKey = (e: KeyboardEvent) => {
      // 有弹层打开时，Escape 归弹层
      if (e.key === 'Escape' && !document.querySelector('.overlay')) closeMindReadConfirm(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mindReadConfirm]);
  // 全局快捷键（1–9/0 选牌、Enter 出牌、D 弃牌、S 排序）：处理函数读 ref，保证拿到最新状态
  const hotRef = useRef<RoundHotkeys>({ toggleAt: () => false, play: () => false, discard: () => false, sort: () => false });
  hotRef.current = {
    toggleAt: (i) => {
      const c = shownHand[i];
      if (!c || pres) return false;
      toggle(c.uid);
      return true;
    },
    play: () => {
      if (pres || mindReadConfirm) return false;
      requestPlay();
      return true;
    },
    discard: () => {
      if (pres || mindReadConfirm || selection.length === 0 || run.discardsLeft <= 0) return false;
      actions.discardCards(selection);
      return true;
    },
    sort: () => {
      sort.toggle();
      return true;
    },
  };
  useEffect(() => {
    registerRoundHotkeys({
      toggleAt: (i) => hotRef.current.toggleAt(i),
      play: () => hotRef.current.play(),
      discard: () => hotRef.current.discard(),
      sort: () => hotRef.current.sort(),
    });
    return () => registerRoundHotkeys(null);
  }, []);
  const requestPlay = () => {
    // 演出中不接单：快照未清时这一手还没演完（动作层同样会挡，这里是按钮层）
    if (pres) return;
    if (mindReadFew && !mindReadConfirm) {
      setMindReadConfirm(true);
      return;
    }
    closeMindReadConfirm(false);
    actions.playCards(selection);
  };
  // 出牌后状态先更新、选择稍后才清空：这里只取仍在手里的牌，不抛错
  const selectedCards = selection
    .map((uid) => run.hand.find((c) => c.uid === uid))
    .filter((c): c is Card => c !== undefined);
  const preview = selectedCards.length > 0 ? evaluateHand(selectedCards, jokerScoreFlags(run.jokers)) : null;
  // 演出期间牌型区保持刚打出的手（或占位），不提前显示下一张强制牌的预览（青铃）
  const shown = pres ? null : preview;
  const shownType = shown?.handType ?? last?.handType ?? null;
  const shownLevel = shownType ? run.handLevels[shownType] : null;
  const live = last && !last.rejected && step > 0 ? last.contributions[Math.min(step, total) - 1] : null;
  const level = shown ? run.handLevels[shown.handType] : 1;
  const chips = shown ? baseValues(shown.handType, level, boss).chips : live ? live.chipsAfter : 0;
  const mult = shown ? baseValues(shown.handType, level, boss).mult : live ? live.multAfter : 0;
  const animating = !!pres && !reduced && step < total;
  // 演出中显示到当前步为止的明细与滚增的总分；结束后（无快照）显示全部
  const shownSteps = pres ? step : total;
  const displayScore = pres && animating ? pres.prevScore + Math.round(((run.roundScore - pres.prevScore) * step) / total) : run.roundScore;
  const debuffed = (uid: number) => {
    const card = run.hand.find((c) => c.uid === uid);
    return card ? isCardDebuffed(card, boss, run.playedThisAnte, run.shadowFrondActive) : false;
  };

  // 是否显示「× 取消选中」（v0.8 起放在手牌工具行，与按钮渲染同一条件）
  const hasClear = selection.length > 0 && !pres;
  return (
    <div
      className="round"
      data-testid="round-screen"
      data-hand-rows={run.hand.length > 8 ? 'multi' : 'single'}
      data-stage={stage}
      data-mind-read={mindReadFew ? 'few' : undefined}
      onClick={() => {
        if (pres && stage === 'animating') skip();
      }}
    >
      <aside className="round-left">
        <BlindInfo run={run} compact />
        <section className="panel panel-jokers">
          <div className="row-between">
            <span className="small muted">{t('jokers')}</span>
            <span className="small muted" data-testid="joker-slots">
              {run.jokers.length} / {run.jokerLimit}
            </span>
          </div>
          <JokerRow
            jokers={run.jokers}
            limit={run.jokerLimit}
            canAdjust={!state.busy && !locked}
            onOpen={setOpenUid}
            highlightId={live?.source?.kind === 'joker' ? live.source.jokerId : null}
          />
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
        <ScorePanel run={run} displayScore={displayScore} />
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
              {mindReadFew && (
                <span className="preview-basic" data-testid="preview-basic">
                  <span aria-hidden="true">{t('previewBasic')}</span>
                  <span className="sr-only">{t('previewBasicAria')}</span>
                </span>
              )}
              <span className="chips" data-testid="chips">
                {chips}
              </span>
              <span className="x">×</span>
              <span className="mult" data-testid="mult">
                {mult}
              </span>
            </div>
            <div className="hand-last-score" style={{ textAlign: 'right' }} aria-live="polite">
              <div className="small muted">{t('lastScore')}</div>
              <div className="hand-score num" data-testid="last-score">
                {last && (last.rejected || !animating) ? last.score : ''}
              </div>
            </div>
          </div>
          <div className="breakdown-wrap">
          <div className="breakdown hand-eval-breakdown" data-testid="breakdown">
            {last?.rejected && <span className="contrib debuffed">{t('rejected')}</span>}
            {last &&
              !last.rejected &&
              last.contributions.slice(0, shownSteps).map((c, i) => (
                <span key={i} className={`contrib ${c.kind}${isDebuffedContribution(c) ? ' debuffed' : ''}`}>
                  {contributionLabel(locale, c)} {c.kind === 'xmult' ? `×${c.value}` : `+${c.value}`}
                </span>
              ))}
            {/* v0.8（V8-25）：已选牌后不再提示「点击手牌选择」 */}
            {/* fix-v08-reverify N-03：没出过牌时这一行始终占一行高——占位文字隐藏后行不塌陷，选第一张牌时整排手牌不再上移 17px */}
            {!last && (
              <span className="small muted hand-eval-slot">
                {firstTip && selection.length === 0 ? (
                  // v0.8（V8-27）/ N-04：首次对局的一句轻提示（会话内存态）——放在手牌上方的这一行里，不可点、不阻断、不压牌；
                  // 选牌后即隐藏，首次出牌后由上一手明细替代
                  <span className="first-hand-tip" role="status" data-testid="first-hand-tip">
                    {t('firstHandTip')}
                  </span>
                ) : showsSelectCardsPlaceholder(selection.length, !!last) ? (
                  t('selectCards')
                ) : (
                  '\u00a0'
                )}
              </span>
            )}
          </div>
          </div>
        </section>
        {/* 提示面板（v06）：固定浮层、不占文档流，挂在顶栏下方，避开手牌高亮区与吸底操作栏 */}
        {hint && (
          <div className="hint-panel" data-testid="hint-panel" role="region" aria-label={t('hintTitle')}>
            {/* v0.8（V8-21）：面板是浮层、会盖住计分区——当前累计分 / 目标 / 还差 N 分在面板里再给一遍 */}
            <p className="small num hint-score" data-testid="hint-score-gap">
              {t('hintScoreGap', { score: run.roundScore, target: targetScore(run), diff: Math.max(0, targetScore(run) - run.roundScore) })}
            </p>
            <div className="row-between">
              <strong>{t('hintTitle')}</strong>
              <button type="button" className="icon-btn" onClick={() => setHintOpen(false)} aria-label={t('close')} data-testid="hint-close">
                ×
              </button>
            </div>
            {hint.recommendation ? (
              <p className="hint-recommend" data-testid="hint-recommend">
                <span className="hint-tag">{t('hintRecommendLabel')}</span> {ct.label('hand', hint.recommendation.handType)} ·{' '}
                {t('hintChipsMult', { chips: hint.recommendation.chips, mult: hint.recommendation.mult, score: hint.recommendation.score })}
                <span className="small muted"> {t('hintReason')}</span>
              </p>
            ) : hint.mindReadShort ? (
              <p className="small" data-testid="hint-mind-read-short">
                {t('hintMindReadShort')}
              </p>
            ) : (
              // 手牌为空（最后几张全部打出后过关 / 失败停留，引擎补牌前返回；或牌堆抽空）：没有可提示的牌型，给空态而不是崩
              <p className="small muted" data-testid="hint-empty">
                {t('hintEmpty')}
              </p>
            )}
            {/* 没有候选就不渲染空的标题与列表 */}
            {hint.candidates.length > 0 && (
              <>
                <h4 className="small muted">{t('hintCandidates')}</h4>
                <ul className="hint-list" data-testid="hint-candidates">
                  {hint.candidates.map((c) => (
                    <li key={c.handType} data-hand={c.handType}>
                      <span className="hint-name">{ct.label('hand', c.handType)}</span>
                      <span className="num">{t('hintChipsMult', { chips: c.chips, mult: c.mult, score: c.score })}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {hint.selected && (
              <p className="small" data-testid="hint-selected">
                {t('hintSelected')}: {ct.label('hand', hint.selected.handType)} · {t('hintChipsMult', { chips: hint.selected.chips, mult: hint.selected.mult, score: hint.selected.score })}
              </p>
            )}
            {hint.baseOnly && (hint.recommendation !== null || hint.mindReadShort) && (
              <p className="small muted" data-testid="hint-base-note">
                {t('hintBaseNote')}
              </p>
            )}
          </div>
        )}
        <div className="row-between hand-levels-row">
          <span className="small muted hand-meta">
            <span data-testid="hand-count">{t('handCount', { n: run.hand.length, max: run.handSize })}</span>
            <span className="num" data-testid="deck-count">
              {t('deckCount', { left: run.drawPile.length, total: run.deck.length })}
            </span>
          </span>
          <span className="row hand-tools">
            <button
              type="button"
              className="btn btn-small hint-toggle"
              data-testid="hint-toggle"
              aria-pressed={hintOpen}
              aria-label={t('hintAria')}
              title={t('hintToggle')}
              onClick={() => setHintOpen((v) => !v)}
            >
              {t('hintToggle')}
            </button>
            <span className="small num selected-count" data-testid="selected-count" aria-label={t('selectedCount', { n: selection.length, max: MAX_PLAY })}>
              {selection.length}/{MAX_PLAY}
            </span>
            {/* v0.8（V8-03）：一键取消选中放在工具行、紧挨已选计数——底栏始终只有出牌 / 弃牌 / 排序三个等宽按钮，
                英文 360 / 390 选牌后 Play Hand 不再被挤窄而溢出。仍是 44px 圆形图标按钮（.icon-btn），不增加行高 */}
            {hasClear && (
              <button
                type="button"
                className="btn icon-btn clear-selection"
                onClick={() => {
                  setSelected([]);
                  sfx('select');
                }}
                aria-label={t('clearSelection')}
                title={t('clearSelection')}
                data-testid="clear-selection"
              >
                ×
              </button>
            )}
            <DeckViewButton run={run} />
            <HandLevelsButton run={run} />
          </span>
        </div>
        {/* v0.8（V8-16）：选满 5 张不提示；已选满又尝试选牌时，轻提示固定浮层、不占文档流，
            limitHintAt 在 LIMIT_HINT_MS 后由上面的定时器清掉 */}
        {!pres && limitHintVisible(selection.length, MAX_PLAY, limitHintAt) && (
          <div className="select-hint" role="status" data-testid="selection-hint">
            {t('maxSelected')}
          </div>
        )}
        {pres ? (
          <div className="hand-row stacked played-row" data-testid="played-row" role="group" aria-label={t('playedCards')}>
            {pres.played.map((c) => {
              const src = live?.source;
              const hit = !!src && (src.kind === 'hand' || (src.kind === 'card' && src.rank === c.rank && src.suit === c.suit));
              return (
                <PlayingCard
                  key={c.uid}
                  card={c}
                  selected={false}
                  forced={false}
                  debuffed={false}
                  onClick={() => undefined}
                  inert
                  extraClass={hit ? 'scoring' : 'played'}
                  testIdPrefix="played-card"
                />
              );
            })}
          </div>
        ) : (
          <Hand cards={shownHand} selectedUids={new Set(selection)} forcedCardUid={forced} isDebuffed={debuffed} onToggle={toggle} hintUids={hintUids} />
        )}
      <section className="round-bottom">
        {mindReadConfirm ? (
          <div className="mind-read-confirm" role="alert" data-testid="mind-read-confirm">
            <p className="mind-read-confirm-text">{t('mindReadConfirmText')}</p>
            <div className="row wrap mind-read-confirm-actions">
              <button type="button" className="btn" ref={mindReadCancelRef} onClick={() => closeMindReadConfirm(true)} data-testid="mind-read-cancel">
                {t('cancel')}
              </button>
              <button type="button" className="btn btn-danger" onClick={requestPlay} data-testid="mind-read-ok">
                {t('mindReadOk')}
              </button>
            </div>
          </div>
        ) : stage === 'outcome' && pres?.outcome ? (
          <div className={`outcome-banner ${pres.outcome}`} role="status" data-testid="outcome-banner" data-outcome={pres.outcome}>
            <div className="outcome-text">
              <strong>{pres.outcome === 'cashout' ? t('outcomeClear') : t('outcomeDefeat')}</strong>
              <span className="num" data-testid="outcome-summary">
                {pres.outcome === 'cashout'
                  ? t('outcomeSummaryClear', { score: last?.score ?? 0, total: run.roundScore, target: targetScore(run) })
                  : t('outcomeSummaryDefeat', {
                      score: last?.score ?? 0,
                      total: run.roundScore,
                      target: targetScore(run),
                      diff: Math.max(0, targetScore(run) - run.roundScore),
                    })}
              </span>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => actions.finishPresentation()} data-testid="outcome-continue">
              {t('continue')}
            </button>
          </div>
        ) : (
        <div className="actions">
          {/* 读心预警：操作栏里的一个 flex 项——桌面独占一行（出牌按钮正上方），手机占用排序按钮的位置（同一行，不占高度） */}
          {mindReadFew && !mindReadConfirm && (
            <div className="mind-read-warning" role="alert" data-testid="mind-read-warning">
              <span>{t('mindReadWarning')}</span>
            </div>
          )}
          <button
            type="button"
            className="btn btn-primary"
            ref={playButtonRef}
            disabled={!!pres || selection.length === 0}
            onClick={requestPlay}
            data-testid="play-hand"
          >
            {mindReadFew ? t('playScoresZero') : t('playHand')}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!!pres || selection.length === 0 || run.discardsLeft <= 0}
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
          nav={jokerDetailNav(run, openUid, setOpenUid)}
        />
      )}
      {openInst !== null && run.instruments.some((i) => i.uid === openInst) && (
        <InstrumentDetail
          run={run}
          uid={openInst}
          blockedReason={state.busy ? t('busyUseInstrument') : null}
          actions={actions}
          onClose={() => setOpenInst(null)} nav={instrumentDetailNav(run, openInst, setOpenInst)} />
      )}
    </div>
  );
}
