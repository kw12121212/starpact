import { useEffect, useRef, useState } from 'react';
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
  // 有牌离开手牌（弃牌后引擎会立刻补牌，数量可能不变，所以按 uid 判断）：
  // 整行做一次很短的「落定」淡入（只动 opacity，不改几何）；补进来的新牌各自走发牌淡入
  const previousUids = useRef<ReadonlySet<number> | null>(null);
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    const prev = previousUids.current;
    const current = new Set(cards.map((c) => c.uid));
    previousUids.current = current;
    if (prev && [...prev].some((uid) => !current.has(uid))) setSettling(true);
  }, [cards]);
  return (
    <div
      className={`hand-row${stacked ? ' stacked' : ''}${settling ? ' settling' : ''}`}
      data-testid="hand"
      role="group"
      aria-label={t('handCards')}
      data-count={cards.length}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setSettling(false);
      }}
    >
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
