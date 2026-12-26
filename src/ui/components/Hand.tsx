import type { Card } from '../../engine/types';
import { PlayingCard } from './Card';
import { useT } from '../hooks';

export interface HandProps {
  cards: readonly Card[];
  /** 已选中的牌实例 */
  selectedUids: ReadonlySet<number>;
  forcedCardUid: number | null;
  isDebuffed: (uid: number) => boolean;
  onToggle: (uid: number) => void;
}

export function Hand({ cards, selectedUids, forcedCardUid, isDebuffed, onToggle }: HandProps) {
  const t = useT();
  return (
    <div className="hand-row" data-testid="hand" role="group" aria-label={t('handCards')}>
      {cards.map((c) => (
        <PlayingCard
          key={c.uid}
          card={c}
          selected={selectedUids.has(c.uid) || c.uid === forcedCardUid}
          forced={c.uid === forcedCardUid}
          debuffed={isDebuffed(c.uid)}
          onClick={() => onToggle(c.uid)}
        />
      ))}
    </div>
  );
}
