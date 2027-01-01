import { useEffect, useId, useState } from 'react';
import type { RunState } from '../../engine/types';
import { consumableDef, consumableSellPrice } from '../../content/consumables';
import { consumableUsableInPhase, targetError } from '../../engine/consumables';
import { activeBossId } from '../../engine/bosses';
import { ART } from '../art/images';
import { Modal } from './Modal';
import { PlayingCard } from './Card';
import { useContent, useMessage, useSeen, useT, type Actions } from '../hooks';
import { useTwoStepConfirm } from '../useTwoStepConfirm';
import { focusLeftGroup } from '../confirmStep';
import type { DetailNav } from '../detailNav';
import { DetailNavRow } from './JokerDetail';

export interface InstrumentDetailProps {
  run: RunState;
  uid: number;
  /** 外部阻断原因（计分进行中 / 开匣中等）；null 表示不阻断 */
  blockedReason: string | null;
  actions: Actions;
  onClose: () => void;
  /** 相邻项导航（v05-ux-polish）：有多个星仪时可切到上一个 / 下一个并显示位置 */
  nav: DetailNav | undefined;
}

/** 星仪详情：图、类别、效果、售价；可使用（需要手牌目标时先进入目标选择）或出售 */
export function InstrumentDetail({ run, uid, blockedReason, actions, onClose, nav }: InstrumentDetailProps) {
  const inst = run.instruments.find((i) => i.uid === uid);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const sale = useTwoStepConfirm();
  const hintId = useId();
  // 切到相邻项：目标选择与待确认态不跨项保留
  useEffect(() => {
    setPicking(false);
    setPicked([]);
    sale.reset();
  }, [uid, sale.reset]);
  const t = useT();
  const ct = useContent();
  const m = useMessage();
  useSeen('consumable', inst ? [inst.id] : []); // 已见（v0.9）
  if (!inst) return null;
  const def = consumableDef(inst.id);
  const name = ct.name('consumable', inst.id);
  const price = consumableSellPrice(def.cost);
  const phaseReason = consumableUsableInPhase(def, run.phase, activeBossId(run));
  const needTargets = def.targets !== null;
  const noHand = needTargets && run.hand.length === 0;
  const useBlocked = blockedReason ?? (phaseReason ? m(phaseReason) : null) ?? (noHand ? t('noHandToTarget') : null);
  const pickError = def.targets ? targetError(run, def, picked) : null;
  const pickErrorText = pickError ? m(pickError) : null;
  const pickText = def.targets ? t('targetPick', { min: def.targets.min, max: def.targets.max }) : '';

  const use = () => {
    if (useBlocked) return;
    if (needTargets) {
      setPicked([]);
      setPicking(true);
      return;
    }
    if (actions.useInstrument(uid)) onClose();
  };
  const togglePick = (cardUid: number) => {
    if (!def.targets) return;
    setPicked((sel) => {
      if (sel.includes(cardUid)) return sel.filter((x) => x !== cardUid);
      if (sel.length >= def.targets!.max) return sel;
      return [...sel, cardUid];
    });
  };
  const confirmPick = () => {
    if (pickErrorText) return;
    // 引擎接受才关闭；被拒时原因显示在全局提示里，界面保持以便重选
    if (actions.useInstrument(uid, picked)) {
      setPicking(false);
      onClose();
    }
  };

  return (
    <Modal title={name} onClose={onClose} testId="instrument-detail">
      <div className="row" style={{ gap: 14 }}>
        <img className="joker-detail-art" src={ART.consumable(def.id)} alt={name} />
        <div>
          <span className="rarity uncommon">{ct.label('consumableKind', def.kind)}</span>
          <div className="small muted">{t('withReason', { text: t('sell'), reason: t('price', { n: price }) })}</div>
        </div>
      </div>
      <p data-testid="instrument-desc">{ct.desc('consumable', inst.id)}</p>
      {useBlocked && (
        <p className="small" style={{ color: 'var(--danger)' }} data-testid="instrument-use-blocked">
          {useBlocked}
        </p>
      )}
      {picking && def.targets ? (
        <div className="target-picker" data-testid="target-picker">
          <p className="small muted" data-testid="target-picker-count">
            {t('targetPickSelected', { pick: pickText, count: picked.length })}
          </p>
          <div className="hand-row target-hand" role="group" aria-label={pickText}>
            {run.hand.map((c) => (
              <PlayingCard
                key={c.uid}
                card={c}
                selected={picked.includes(c.uid)}
                debuffed={false}
                forced={false}
                onClick={() => togglePick(c.uid)}
              />
            ))}
          </div>
          {pickErrorText && picked.length > 0 && (
            <p className="small" style={{ color: 'var(--danger)' }} data-testid="target-picker-error">
              {pickErrorText}
            </p>
          )}
          <div className="row wrap">
            <button type="button" className="btn" onClick={() => setPicking(false)} data-testid="target-cancel">
              {t('cancel')}
            </button>
            <button type="button" className="btn btn-primary" onClick={confirmPick} disabled={pickErrorText !== null} data-testid="target-confirm">
              {t('confirm')}
            </button>
          </div>
        </div>
      ) : (
        <div className="row wrap">
          <button type="button" className="btn btn-primary" onClick={use} disabled={useBlocked !== null} data-testid="instrument-use">
            {t('use')}
          </button>
          {/* 两段确认：首次点击只进入待确认态，2.5 秒内再次点击才出售 */}
          <div
            className="confirm-group"
            data-testid="instrument-sell-group"
            data-pending={sale.pending ? 'true' : 'false'}
            onBlur={(e) => {
              if (focusLeftGroup(e.currentTarget, e.relatedTarget)) sale.reset();
            }}
          >
            <button
              type="button"
              className={`btn btn-danger${sale.pending ? ' confirm-active' : ''}`}
              onClick={() => {
                if (sale.confirm()) actions.sellInstrument(uid);
              }}
              aria-describedby={sale.pending ? hintId : undefined}
              data-testid={`instrument-sell-${uid}`}
            >
              {sale.pending ? t('confirmSell') : t('sell')}
              {t('priceParen', { text: t('price', { n: price }) })}
            </button>
            <span className="confirm-hint small" id={hintId} role="status" aria-live="polite">
              {sale.pending ? t('confirmSellHint', { s: '2.5' }) : ''}
            </span>
            {sale.pending && (
              <button type="button" className="btn" onClick={() => sale.reset()} data-testid={`instrument-sell-cancel-${uid}`}>
                {t('cancel')}
              </button>
            )}
          </div>
        </div>
      )}
      {nav && <DetailNavRow nav={nav} />}
    </Modal>
  );
}
