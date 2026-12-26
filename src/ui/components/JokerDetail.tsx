import type { OwnedJoker } from '../../engine/types';
import { jokerDef, sellPrice } from '../../content/jokers';
import { ART } from '../art/images';
import { Modal } from './Modal';
import { useContent, useT } from '../hooks';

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
          <button type="button" className="btn btn-danger" onClick={onSell} data-testid={`joker-sell-${joker.uid}`}>
            {t('sell')}
            {t('paren', { text: t('price', { n: sellPrice(def) }) })}
          </button>
        </>
      ) : (
        <p className="small muted" data-testid="joker-adjust-blocked">
          {adjustBlockedReason ?? t('adjustBlockedPhase')}
        </p>
      )}
    </Modal>
  );
}
