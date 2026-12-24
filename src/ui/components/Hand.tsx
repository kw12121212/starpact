import type { Card } from '../../engine/types';
import { PlayingCard } from './Card';

export interface HandProps {
  cards: readonly Card[];
  selectedIds: ReadonlySet<string>;
  forcedCardId: string | null;
  isDebuffed: (id: string) => boolean;
  onToggle: (id: string) => void;
}

export function Hand({ cards, selectedIds, forcedCardId, isDebuffed, onToggle }: HandProps) {
  return (
    <div className="hand-row" data-testid="hand" role="group" aria-label="手牌">
      {cards.map((c) => (
        <PlayingCard
          key={c.id}
          card={c}
          selected={selectedIds.has(c.id) || c.id === forcedCardId}
          forced={c.id === forcedCardId}
          debuffed={isDebuffed(c.id)}
          onClick={() => onToggle(c.id)}
        />
      ))}
    </div>
  );
}
