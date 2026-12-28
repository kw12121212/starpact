// 附魔 / 星印的效果说明（v05-ux-polish-card-readability）：长按 / 悬停 / 聚焦牌面时显示。
// 文案只描述引擎里的实际规则（src/engine/cardMods.ts），两种语言键集合一致（单测守卫）。
import type { Edition, Enhancement } from '../engine/types';
import type { CardMark } from './cardMarks';
import type { Locale } from './types';

export const CARD_MARK_EFFECT: Record<Locale, Record<CardMark, string>> = {
  'zh-CN': {
    'ember-core': '计分时 +30 筹码。',
    'flow-tint': '计分时 +4 倍率。',
    myriad: '万能花色：可当作任意花色组成牌型。',
    'iron-star': '留在手中不打出时，计分 ×1.5 倍率。',
    'gold-year': '击破盲注时仍留在手中：+$3 星币。',
    glass: '计分时 ×2 倍率；参与计分后有 1/4 几率碎裂、从牌组移除。',
    'frost-mark': '计分时 +50 筹码。',
    'flame-mark': '计分时 +10 倍率。',
    'rainbow-mark': '计分时 ×1.5 倍率。',
  },
  en: {
    'ember-core': '+30 Chips when scored.',
    'flow-tint': '+4 Mult when scored.',
    myriad: 'Every suit: counts as any suit for hand types.',
    'iron-star': '×1.5 Mult while held in hand and not played.',
    'gold-year': 'Still in hand when the blind is cleared: +$3.',
    glass: '×2 Mult when scored; after scoring it has a 1 in 4 chance to break and leave your deck.',
    'frost-mark': '+50 Chips when scored.',
    'flame-mark': '+10 Mult when scored.',
    'rainbow-mark': '×1.5 Mult when scored.',
  },
};

export function cardMarkEffect(locale: Locale, mark: CardMark): string {
  return CARD_MARK_EFFECT[locale][mark];
}

export type { Edition, Enhancement };
