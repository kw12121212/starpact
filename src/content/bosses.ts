import type { BossId } from '../engine/types';

export interface BossDef {
  id: BossId;
  name: string;
  desc: string;
  /** 最早出现的底注 */
  minAnte: number;
  /** 终局 Boss 只在底注 8 出现 */
  isFinal: boolean;
  /** 目标分数倍率 */
  reqMult: number;
  reward: number;
  /** 原创图形的键，对应 ui/art 中的 SVG */
  glyph: string;
}

/** 16 个星蚀：11 个常规 + 5 个终局 */
export const BOSSES: readonly BossDef[] = [
  // 底注 1 起
  {
    id: 'grapple',
    name: '钩影',
    desc: '每打出一手牌并补牌后，随机弃掉最多 2 张手牌，不补回。',
    minAnte: 1,
    isFinal: false,
    reqMult: 2,
    reward: 5,
    glyph: 'hook',
  },
  { id: 'flame-sever', name: '断焰', desc: '所有红桃牌被禁用。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5, glyph: 'flame' },
  { id: 'dim-gold', name: '黯金', desc: '所有方片牌被禁用。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5, glyph: 'coin' },
  { id: 'withered-vine', name: '枯藤', desc: '所有梅花牌被禁用。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5, glyph: 'vine' },
  { id: 'black-thorn', name: '黑棘', desc: '所有黑桃牌被禁用。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5, glyph: 'thorn' },
  {
    id: 'mind-read',
    name: '读心',
    desc: '必须打出恰好 5 张牌才计分；少于 5 张的出牌得 0 分，且消耗 1 次出牌。',
    minAnte: 1,
    isFinal: false,
    reqMult: 2,
    reward: 5,
    glyph: 'eye',
  },
  { id: 'shackle', name: '镣铐', desc: '手牌上限 -1。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5, glyph: 'chain' },
  {
    id: 'old-scar',
    name: '旧痕',
    desc: '本底注中此前打出过的牌，在本盲注中被禁用。',
    minAnte: 1,
    isFinal: false,
    reqMult: 2,
    reward: 5,
    glyph: 'scar',
  },
  // 底注 2 起
  { id: 'rampart', name: '壁垒', desc: '目标分数 ×4。', minAnte: 2, isFinal: false, reqMult: 4, reward: 5, glyph: 'wall' },
  {
    id: 'silver-pin',
    name: '银针',
    desc: '本轮只能出牌 1 次，目标分数 ×1。',
    minAnte: 2,
    isFinal: false,
    reqMult: 1,
    reward: 5,
    glyph: 'pin',
  },
  {
    id: 'crystal-etch',
    name: '晶蚀',
    desc: '牌型基础筹码与基础倍率减半（向上取整）。',
    minAnte: 2,
    isFinal: false,
    reqMult: 2,
    reward: 5,
    glyph: 'crystal',
  },
  // 终局（底注 8）
  {
    id: 'sun-fruit',
    name: '曜果',
    desc: '进入时随机打乱契符顺序并全部翻面；效果仍生效，击败后翻回。',
    minAnte: 8,
    isFinal: true,
    reqMult: 2,
    reward: 8,
    glyph: 'fruit',
  },
  {
    id: 'shadow-frond',
    name: '幽叶',
    desc: '所有扑克牌被禁用，直到卖出 1 张契符。',
    minAnte: 8,
    isFinal: true,
    reqMult: 2,
    reward: 8,
    glyph: 'frond',
  },
  {
    id: 'amethyst-colossus',
    name: '紫晶巨像',
    desc: '目标分数 ×6。',
    minAnte: 8,
    isFinal: true,
    reqMult: 6,
    reward: 8,
    glyph: 'colossus',
  },
  {
    id: 'scarlet-core',
    name: '绯心',
    desc: '每手牌随机禁用 1 张契符，直到该手结束。',
    minAnte: 8,
    isFinal: true,
    reqMult: 2,
    reward: 8,
    glyph: 'core',
  },
  {
    id: 'blue-chime',
    name: '青铃',
    desc: '始终强制选中 1 张手牌；出牌与弃牌都必须包含它。',
    minAnte: 8,
    isFinal: true,
    reqMult: 2,
    reward: 8,
    glyph: 'bell',
  },
];

const BOSS_BY_ID = new Map(BOSSES.map((b) => [b.id, b]));

export function bossDef(id: BossId): BossDef {
  const def = BOSS_BY_ID.get(id);
  if (!def) {
    throw new Error(`未知星蚀：${id}`);
  }
  return def;
}

export function isBossId(value: unknown): value is BossId {
  return typeof value === 'string' && BOSS_BY_ID.has(value as BossId);
}
