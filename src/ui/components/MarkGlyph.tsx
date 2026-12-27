import type { CardMark } from '../../i18n/cardMarks';
import { MARK_VISUALS } from '../cardMarkVisuals';

/** 牌面标识的内联图标：9 类各画一个不同的小图形（10×10，随标识颜色） */
export function MarkGlyph({ mark }: { mark: CardMark }) {
  const g = MARK_VISUALS[mark].glyph;
  const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg className="mark-glyph" viewBox="0 0 10 10" width="10" height="10" aria-hidden="true" focusable="false" data-glyph={g}>
      {g === 'ember' && <path d="M5 1.2 L8.8 8.8 H1.2 Z" fill="currentColor" />}
      {g === 'wave' && <path d="M1 6.5 Q2.5 2.5 4 6.5 T7 6.5 T10 6.5" {...stroke} />}
      {g === 'star' && <path d="M5 0.8 L6.2 3.6 L9.2 3.9 L7 5.9 L7.6 8.9 L5 7.4 L2.4 8.9 L3 5.9 L0.8 3.9 L3.8 3.6 Z" fill="currentColor" />}
      {g === 'hex' && <path d="M5 0.8 L8.8 3 V7 L5 9.2 L1.2 7 V3 Z" {...stroke} />}
      {g === 'coin' && (
        <>
          <circle cx="5" cy="5" r="4" {...stroke} />
          <circle cx="5" cy="5" r="1.4" fill="currentColor" />
        </>
      )}
      {g === 'diamond' && <path d="M5 0.6 L9.4 5 L5 9.4 L0.6 5 Z" fill="currentColor" />}
      {g === 'snow' && (
        <>
          <path d="M5 0.8 V9.2 M1.3 2.9 L8.7 7.1 M8.7 2.9 L1.3 7.1" {...stroke} />
        </>
      )}
      {g === 'flame' && <path d="M5.2 0.8 C6.6 3 8.6 4.2 7.4 7.6 C6.6 9.4 3.4 9.4 2.6 7.6 C2.2 5.6 4.4 4.4 4.2 2.6 C4.6 3.4 5.2 3.8 5.2 0.8 Z" fill="currentColor" />}
      {g === 'bars' && (
        <>
          <rect x="1" y="2" width="2" height="6" fill="currentColor" />
          <rect x="4" y="1" width="2" height="8" fill="currentColor" />
          <rect x="7" y="2.6" width="2" height="5" fill="currentColor" />
        </>
      )}
    </svg>
  );
}
