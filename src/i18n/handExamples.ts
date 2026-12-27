// 12 种牌型的示例牌（帮助弹层用）：两种语言同一套牌面记号（点数 + 花色符号），键集合由单测守卫。
import type { HandTypeId } from '../engine/types';
import type { Locale } from './types';

const EXAMPLES: Record<HandTypeId, string> = {
  'flush-five': 'A♠ A♠ A♠ A♠ A♠',
  'flush-house': 'K♥ K♥ K♥ Q♥ Q♥',
  'five-of-a-kind': 'A♠ A♥ A♣ A♦ A★',
  'straight-flush': '5♠ 6♠ 7♠ 8♠ 9♠',
  'four-of-a-kind': '7♠ 7♥ 7♣ 7♦ K♠',
  'full-house': 'J♠ J♥ J♣ 4♦ 4♠',
  flush: '2♣ 5♣ 8♣ J♣ K♣',
  straight: '4♠ 5♥ 6♣ 7♦ 8♠',
  'three-of-a-kind': '9♠ 9♥ 9♣ A♦ K♠',
  'two-pair': 'Q♠ Q♥ 3♣ 3♦ A♠',
  pair: '10♠ 10♥ A♣ 7♦ 4♠',
  'high-card': 'A♠ J♥ 8♣ 5♦ 2♠',
};

export function handExample(_locale: Locale, id: HandTypeId): string {
  return EXAMPLES[id];
}

export const HAND_EXAMPLES = EXAMPLES;
