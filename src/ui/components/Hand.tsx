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
  // 8 张及以下叠放（每张露出的可点条 ≥44px，全部同屏可见）；9–11 张换成双行平铺
  const stacked = cards.length <= 8;
  return (
    <div className={`hand-row${stacked ? ' stacked' : ''}`} data-testid="hand" role="group" aria-label={t('handCards')} data-count={cards.length}>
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
