import type { OwnedJoker } from '../../engine/types';
import { RARITY_NAME, jokerDef, sellPrice } from '../../content/jokers';
import { ART } from '../art/images';
import { Modal } from './Modal';
import { STR } from '../strings';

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
  const def = jokerDef(joker.id);
  return (
    <Modal title={def.name} onClose={onClose} testId="joker-detail">
      <div className="row" style={{ gap: 14 }}>
        <img className="joker-detail-art" src={ART.joker(def.id)} alt={def.name} />
        <div>
          <span className={`rarity ${def.rarity}`}>{RARITY_NAME[def.rarity]}</span>
          <div className="small muted">
            位置 {index + 1} / {count}
          </div>
        </div>
      </div>
      <p data-testid="joker-desc">{def.desc}</p>
      <p className="small muted">
        {STR.sell}：$ {sellPrice(def)}
      </p>
      {joker.disabled && (
        <p className="small" style={{ color: 'var(--danger)' }}>
          {STR.disabled}：绯心使这张契符本手不生效
        </p>
      )}
      {canAdjust ? (
        <>
          <div className="row wrap">
            <button type="button" className="btn btn-small" onClick={() => onMove(-1)} disabled={index === 0} data-testid={`joker-move-left-${joker.uid}`}>
              ← {STR.moveLeft}
            </button>
            <button type="button" className="btn btn-small" onClick={() => onMove(1)} disabled={index === count - 1} data-testid={`joker-move-right-${joker.uid}`}>
              {STR.moveRight} →
            </button>
          </div>
          <button type="button" className="btn btn-danger" onClick={onSell} data-testid={`joker-sell-${joker.uid}`}>
            {STR.sell}（$ {sellPrice(def)}）
          </button>
        </>
      ) : (
        <p className="small muted" data-testid="joker-adjust-blocked">
          {adjustBlockedReason ?? '当前阶段不能调整契符'}
        </p>
      )}
    </Modal>
  );
}
