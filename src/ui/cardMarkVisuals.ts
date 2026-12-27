// 9 类牌面标识（6 附魔 + 3 星印）的视觉身份（v05-ux-polish-card-readability）：
// 每类 = 内联图标 + 专属颜色 + 边框样式 / 底纹 的组合，两两不同（单测守卫），不只靠颜色或短缩写。
import type { CardMark } from '../i18n/cardMarks';

export type MarkBorder = 'solid' | 'dashed' | 'dotted' | 'double';
export type MarkTexture = 'none' | 'stripes' | 'dots' | 'grid';

export interface MarkVisual {
  /** 图标名（MarkGlyph 按它画内联 SVG） */
  glyph: string;
  /** 标识颜色（文字 / 边框 / 图标同色） */
  color: string;
  border: MarkBorder;
  texture: MarkTexture;
}

export const MARK_VISUALS: Record<CardMark, MarkVisual> = {
  'ember-core': { glyph: 'ember', color: '#ff8a5c', border: 'solid', texture: 'none' },
  'flow-tint': { glyph: 'wave', color: '#7cc7ff', border: 'dashed', texture: 'none' },
  myriad: { glyph: 'star', color: '#d9a7ff', border: 'double', texture: 'none' },
  'iron-star': { glyph: 'hex', color: '#b8c2d9', border: 'solid', texture: 'grid' },
  'gold-year': { glyph: 'coin', color: '#f0cf7a', border: 'dotted', texture: 'none' },
  glass: { glyph: 'diamond', color: '#9ef0e2', border: 'solid', texture: 'stripes' },
  'frost-mark': { glyph: 'snow', color: '#9fd8ff', border: 'dotted', texture: 'grid' },
  'flame-mark': { glyph: 'flame', color: '#ff6b6b', border: 'double', texture: 'stripes' },
  'rainbow-mark': { glyph: 'bars', color: '#ff9ad5', border: 'dashed', texture: 'dots' },
};

export const ALL_MARKS = Object.keys(MARK_VISUALS) as CardMark[];
