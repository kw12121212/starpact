import type { Card as CardT } from '../../engine/types';
import { cardFace, cardName, rankLabel } from '../../engine/cards';
import { SuitGlyph } from '../art/Suits';
import { ART } from '../art/images';

export interface CardProps {
  card: CardT;
  selected: boolean;
  debuffed: boolean;
  forced: boolean;
  onClick: () => void;
}

/** 一张扑克牌：左上点数 + 小花色，右下大花色；选中上浮 + 勾选；禁用灰化 + 标签；强制虚线框 */
export function PlayingCard({ card, selected, debuffed, forced, onClick }: CardProps) {
  const label = cardName(card);
  return (
    <button
      type="button"
      className={`pcard suit-${card.suit}${selected ? ' selected' : ''}${debuffed ? ' debuffed' : ''}${forced ? ' forced' : ''}`}
      data-testid={`card-${card.uid}`}
      data-face={cardFace(card.rank, card.suit)}
      aria-pressed={selected}
      aria-label={`${label}${debuffed ? '（禁用）' : ''}${forced ? '（强制选中）' : ''}`}
      onClick={onClick}
      style={{ backgroundImage: `url(${ART.cardFace})` }}
    >
      <span className="rank">{rankLabel(card.rank)}</span>
      <SuitGlyph suit={card.suit} className="suit-sm" />
      <SuitGlyph suit={card.suit} className="suit-big" />
      {selected && (
        <span className="check" aria-hidden="true">
          ✓
        </span>
      )}
      {forced && <span className="tag forced">强制</span>}
      {debuffed && <span className="tag">禁用</span>}
    </button>
  );
}
