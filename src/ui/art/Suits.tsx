import type { Suit } from '../../engine/types';

/** 原创花色图形（SVG path），颜色由 CSS 变量控制 */
const SUIT_PATH: Record<Suit, string> = {
  spades:
    'M12 2C9.2 6.8 4 10 4 14.4 4 17 6 19 8.6 19c1.3 0 2.4-.5 3.1-1.4-.4 1.9-1.4 3.4-3.1 4.4h6.8c-1.7-1-2.7-2.5-3.1-4.4.7.9 1.8 1.4 3.1 1.4C18 19 20 17 20 14.4 20 10 14.8 6.8 12 2Z',
  hearts:
    'M12 21C5.2 15.4 2 11.8 2 8.1 2 5.1 4.3 2.8 7.2 2.8c2 0 3.8 1.1 4.8 2.7 1-1.6 2.8-2.7 4.8-2.7C19.7 2.8 22 5.1 22 8.1c0 3.7-3.2 7.3-10 12.9Z',
  diamonds:
    'M12 1.5c1.8 3.9 5.2 7.6 10 10.5-4.8 2.9-8.2 6.6-10 10.5-1.8-3.9-5.2-7.6-10-10.5 4.8-2.9 8.2-6.6 10-10.5Z',
  clubs:
    'M12 2a4.1 4.1 0 0 0-4.1 4.1c0 .9.3 1.7.8 2.4a4.1 4.1 0 1 0-1.5 7.2c1.3 0 2.4-.6 3.2-1.4-.4 1.9-1.3 3.3-2.9 4.2h9c-1.6-.9-2.5-2.3-2.9-4.2.8.8 1.9 1.4 3.2 1.4a4.1 4.1 0 1 0-1.5-7.2c.5-.7.8-1.5.8-2.4A4.1 4.1 0 0 0 12 2Z',
};

export function SuitGlyph({ suit, className }: { suit: Suit; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path d={SUIT_PATH[suit]} fill="currentColor" />
    </svg>
  );
}
