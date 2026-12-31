import { Fragment, useEffect, useRef, useState } from 'react';
import type { Card } from '../../engine/types';
import { cardMarkEffect } from '../../i18n/cardMarkEffects';
import { PlayingCard } from './Card';
import { Peek } from './Peek';
import { useContent, useI18n, useT } from '../hooks';

export interface HandProps {
  cards: readonly Card[];
  /** 已选中的牌实例 */
  selectedUids: ReadonlySet<number>;
  forcedCardUid: number | null;
  isDebuffed: (uid: number) => boolean;
  onToggle: (uid: number) => void;
  /** 提示助手建议的牌（只加视觉标记，不改选中、不拦截点按） */
  hintUids?: ReadonlySet<number>;
}

export function Hand({ cards, selectedUids, forcedCardUid, isDebuffed, onToggle, hintUids }: HandProps) {
  const t = useT();
  // 8 张及以下走「单行」类：桌面不换行（放不下可横向滚动；手机块里改成换行平铺，每张 56×84 独立命中）；9–11 张桌面也换行
  const stacked = cards.length <= 8;
  // v0.9（守灯 / 辰枢把手牌上限抬到 13）：手机上 12 张显式三行 4+4+4、13 张 5+4+4——在第几张之后插入换行元素（.hand-break，
  // 桌面隐藏）。390 宽每行正好放 5 张，靠自然换行会得到 5+5+2 / 5+5+3；其它张数不插，既有 4+4 / 自然换行行为不变
  const breaksAfter = cards.length === 12 ? [4, 8] : cards.length === 13 ? [5, 9] : [];
  // 有牌离开手牌（弃牌后引擎会立刻补牌，数量可能不变，所以按 uid 判断）：
  // 整行做一次很短的「落定」淡入（只动 opacity，不改几何）；补进来的新牌各自走发牌淡入
  const previousUids = useRef<ReadonlySet<number> | null>(null);
  const [settling, setSettling] = useState(false);
  // 触屏滑动选牌：手指经过的未禁用牌按顺序选中；滑动过就吞掉松手时的那次点击（不会误触选 / 出牌）
  const swipe = useRef<{ x: number; y: number; moved: boolean; touched: Set<number> } | null>(null);
  const swallowClick = useRef(false);
  const uidAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest('.pcard');
    const id = el?.getAttribute('data-testid') ?? '';
    return id.startsWith('card-') ? Number(id.slice(5)) : null;
  };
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
      onPointerDown={(e) => {
        // 新一段手势开始：上一段滑动若没有产生 click（手指移动过，WebView 不派发 click），
        // 「吞点击」标记不能留到下一次真实点击（click 若有，早在上一段 pointerup 后就派发完了）
        swallowClick.current = false;
        if (e.pointerType !== 'touch') return;
        swipe.current = { x: e.clientX, y: e.clientY, moved: false, touched: new Set() };
      }}
      onPointerMove={(e) => {
        const s = swipe.current;
        if (!s || e.pointerType !== 'touch') return;
        if (!s.moved) {
          if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 12) return;
          s.moved = true;
        }
        const uid = uidAt(e.clientX, e.clientY);
        if (uid === null || s.touched.has(uid)) return;
        s.touched.add(uid);
        if (!selectedUids.has(uid) && uid !== forcedCardUid) onToggle(uid);
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== 'touch') return;
        if (swipe.current?.moved) swallowClick.current = true;
        swipe.current = null;
      }}
      onPointerCancel={() => {
        swipe.current = null;
      }}
      onClickCapture={(e) => {
        if (swallowClick.current) {
          swallowClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setSettling(false);
      }}
    >
      {cards.map((c, i) => {
        const card = (
          <PlayingCard
            key={c.uid}
            card={c}
            selected={selectedUids.has(c.uid) || c.uid === forcedCardUid}
            forced={c.uid === forcedCardUid}
            debuffed={isDebuffed(c.uid)}
            onClick={() => onToggle(c.uid)}
            blurOnPointerClick
            extraClass={hintUids?.has(c.uid) ? 'hinted' : undefined}
          />
        );
        // 带附魔 / 星印的牌：长按（触屏）/ 悬停或聚焦（桌面）可看效果说明，不阻挡选牌
        const node =
          !c.enh && !c.ed ? (
            card
          ) : (
          <Peek key={c.uid} testId={`peek-card-${c.uid}`} content={<CardPeekContent card={c} />}>
            {card}
          </Peek>
        );
        const brk = breaksAfter.includes(i + 1) ? <span className="hand-break" aria-hidden="true" /> : null;
        return brk ? (
          <Fragment key={c.uid}>
            {node}
            {brk}
          </Fragment>
        ) : (
          node
        );
      })}
    </div>
  );
}

/** 快览内容：附魔 / 星印的名称与效果（当前语言） */
function CardPeekContent({ card }: { card: Card }) {
  const ct = useContent();
  const { locale } = useI18n();
  return (
    <>
      {card.enh && (
        <div className="peek-desc" data-testid="peek-enh">
          <span className="peek-title">{ct.label('enhancement', card.enh)}</span>: {cardMarkEffect(locale, card.enh)}
        </div>
      )}
      {card.ed && (
        <div className="peek-desc" data-testid="peek-ed">
          <span className="peek-title">{ct.label('edition', card.ed)}</span>: {cardMarkEffect(locale, card.ed)}
        </div>
      )}
    </>
  );
}
