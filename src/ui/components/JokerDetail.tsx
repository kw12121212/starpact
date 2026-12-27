import { useId } from 'react';
import type { OwnedJoker } from '../../engine/types';
import { jokerDef, sellPrice } from '../../content/jokers';
import { ART } from '../art/images';
import { Modal } from './Modal';
import { useContent, useT } from '../hooks';
import { useTwoStepConfirm } from '../useTwoStepConfirm';

export interface JokerDetailProps {
  joker: OwnedJoker;
  index: number;
  count: number;
  canAdjust: boolean;
  adjustBlockedReason: string | null;
  onMove: (dir: -1 | 1) => void;
  onSell: () => void;
  onClose: () => void;
}

export function JokerDetail({ joker, index, count, canAdjust, adjustBlockedReason, onMove, onSell, onClose }: JokerDetailProps) {
  const t = useT();
  const ct = useContent();
  const sale = useTwoStepConfirm();
  const hintId = useId();
  const def = jokerDef(joker.id);
  const name = ct.name('joker', joker.id);
  const sellText = t('withReason', { text: t('sell'), reason: t('price', { n: sellPrice(def) }) });
  return (
    <Modal title={name} onClose={onClose} testId="joker-detail">
      <div className="row" style={{ gap: 14 }}>
        <img className="joker-detail-art" src={ART.joker(def.id)} alt={name} />
        <div>
          <span className={`rarity ${def.rarity}`}>{ct.label('rarity', def.rarity)}</span>
          <div className="small muted">{t('position', { index: index + 1, count })}</div>
        </div>
      </div>
      <p data-testid="joker-desc">{ct.desc('joker', joker.id)}</p>
      <p className="small muted">{sellText}</p>
      {joker.disabled && (
        <p className="small" style={{ color: 'var(--danger)' }}>
          {t('disabledByScarlet', { disabled: t('disabled') })}
        </p>
      )}
      {canAdjust ? (
        <>
          <div className="row wrap">
            <button type="button" className="btn btn-small" onClick={() => onMove(-1)} disabled={index === 0} data-testid={`joker-move-left-${joker.uid}`}>
              ← {t('moveLeft')}
            </button>
            <button type="button" className="btn btn-small" onClick={() => onMove(1)} disabled={index === count - 1} data-testid={`joker-move-right-${joker.uid}`}>
              {t('moveRight')} →
            </button>
          </div>
          {/* 两段确认：首次点击只进入待确认态（不改星币 / 持有），2.5 秒内再次点击才出售 */}
          <div className="confirm-group" data-testid="joker-sell-group" data-pending={sale.pending ? 'true' : 'false'}>
            <button
              type="button"
              className={`btn btn-danger${sale.pending ? ' confirm-active' : ''}`}
              onClick={() => {
                if (sale.confirm()) onSell();
              }}
              onBlur={() => sale.reset()}
              aria-describedby={sale.pending ? hintId : undefined}
              data-testid={`joker-sell-${joker.uid}`}
            >
              {sale.pending ? t('confirmSell') : t('sell')}
            {t('paren', { text: t('price', { n: sellPrice(def) }) })}
          </button>
            <span className="confirm-hint small" id={hintId} role="status" aria-live="polite">
              {sale.pending ? t('confirmSellHint', { s: '2.5' }) : ''}
            </span>
            {sale.pending && (
              <button type="button" className="btn" onClick={() => sale.reset()} data-testid={`joker-sell-cancel-${joker.uid}`}>
                {t('cancel')}
              </button>
            )}
          </div>
        </>
      ) : (
        <p className="small muted" data-testid="joker-adjust-blocked">
          {adjustBlockedReason ?? t('adjustBlockedPhase')}
        </p>
      )}
    </Modal>
  );
}
