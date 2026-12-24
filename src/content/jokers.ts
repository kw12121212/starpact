import type { JokerId, Rarity } from '../engine/types';

export interface JokerDef {
  id: JokerId;
  name: string;
  rarity: Rarity;
  /** 商店买价 */
  cost: number;
  desc: string;
  /** 原创图形的键，对应 ui/art 中的 SVG */
  glyph: string;
}

export const RARITY_NAME: Record<Rarity, string> = {
  common: '普通',
  uncommon: '少见',
  rare: '稀有',
};

/** 30 张原创契符：普通 17 / 少见 9 / 稀有 4 */
export const JOKERS: readonly JokerDef[] = [
  // 普通
  { id: 'stardust', name: '星屑', rarity: 'common', cost: 2, desc: '+4 倍率。', glyph: 'dust' },
  { id: 'gravel', name: '砾石', rarity: 'common', cost: 3, desc: '+50 筹码。', glyph: 'gravel' },
  {
    id: 'twin-star',
    name: '双星',
    rarity: 'common',
    cost: 4,
    desc: '打出的牌型含一对时，+8 倍率。',
    glyph: 'twin',
  },
  {
    id: 'tri-glow',
    name: '三辉',
    rarity: 'common',
    cost: 5,
    desc: '打出的牌型含三条时，+12 倍率。',
    glyph: 'triad',
  },
  {
    id: 'prism',
    name: '棱镜',
    rarity: 'common',
    cost: 4,
    desc: '打出的牌不超过 3 张时，+15 倍率。',
    glyph: 'prism',
  },
  {
    id: 'afterglow',
    name: '余晖',
    rarity: 'common',
    cost: 4,
    desc: '本轮已无剩余弃牌时，+15 倍率。',
    glyph: 'afterglow',
  },
  {
    id: 'stockpile',
    name: '蓄势',
    rarity: 'common',
    cost: 4,
    desc: '每剩余 1 次弃牌，+30 筹码。',
    glyph: 'stack',
  },
  {
    id: 'spatter',
    name: '溅射',
    rarity: 'common',
    cost: 3,
    desc: '打出的所有牌都参与计分。',
    glyph: 'spatter',
  },
  {
    id: 'ember-heart',
    name: '炽心',
    rarity: 'common',
    cost: 5,
    desc: '每张计分的红桃牌，+3 倍率。',
    glyph: 'heart',
  },
  {
    id: 'dusk-blade',
    name: '暮刃',
    rarity: 'common',
    cost: 5,
    desc: '每张计分的黑桃牌，+3 倍率。',
    glyph: 'blade',
  },
  {
    id: 'gilt',
    name: '鎏金',
    rarity: 'common',
    cost: 5,
    desc: '每张计分的方片牌，+3 倍率。',
    glyph: 'diamond',
  },
  {
    id: 'root-cudgel',
    name: '蔓杖',
    rarity: 'common',
    cost: 5,
    desc: '每张计分的梅花牌，+3 倍率。',
    glyph: 'club',
  },
  {
    id: 'even-cadence',
    name: '偶律',
    rarity: 'common',
    cost: 4,
    desc: '每张计分的偶数牌（2/4/6/8/10），+4 倍率。',
    glyph: 'even',
  },
  {
    id: 'odd-cadence',
    name: '奇律',
    rarity: 'common',
    cost: 4,
    desc: '每张计分的奇数牌（A/3/5/7/9），+31 筹码。',
    glyph: 'odd',
  },
  { id: 'guise', name: '假面', rarity: 'common', cost: 4, desc: '每张计分的人头牌（J/Q/K），+30 筹码。', glyph: 'mask' },
  { id: 'grin', name: '笑颜', rarity: 'common', cost: 4, desc: '每张计分的人头牌（J/Q/K），+5 倍率。', glyph: 'grin' },
  { id: 'coffer', name: '聚宝', rarity: 'common', cost: 5, desc: '回合结束时获得 $4。', glyph: 'chest' },
  // 少见
  { id: 'echo', name: '回响', rarity: 'uncommon', cost: 7, desc: '本回合此前已打出同名牌型时，倍率 ×3。', glyph: 'echo' },
  {
    id: 'night-veil',
    name: '夜帷',
    rarity: 'uncommon',
    cost: 7,
    desc: '留牌全为黑桃或梅花且至少 1 张时，倍率 ×3。',
    glyph: 'veil',
  },
  {
    id: 'fourfold',
    name: '四指',
    rarity: 'uncommon',
    cost: 5,
    desc: '顺子与同花可由 4 张牌组成。',
    glyph: 'four',
  },
  { id: 'byway', name: '捷径', rarity: 'uncommon', cost: 5, desc: '顺子允许跳过 1 个点数。', glyph: 'bypass' },
  {
    id: 'mayhem',
    name: '混沌',
    rarity: 'uncommon',
    cost: 6,
    desc: '每家商店第 1 次重摇免费，且不使后续重摇涨价。',
    glyph: 'mayhem',
  },
  {
    id: 'hoard',
    name: '积存',
    rarity: 'uncommon',
    cost: 6,
    desc: '本轮未使用过弃牌时，回合结束每剩余 1 次弃牌获得 $2。',
    glyph: 'hoard',
  },
  {
    id: 'nine-sky',
    name: '九霄',
    rarity: 'uncommon',
    cost: 6,
    desc: '回合结束时，牌组中每张点数 9 的牌获得 $1。',
    glyph: 'cloud',
  },
  {
    id: 'flower-vase',
    name: '花器',
    rarity: 'uncommon',
    cost: 7,
    desc: '打出的牌包含全部四种花色时，倍率 ×3。',
    glyph: 'vase',
  },
  {
    id: 'minstrel',
    name: '行吟',
    rarity: 'uncommon',
    cost: 6,
    desc: '手牌上限 +2，每轮出牌次数 -1。',
    glyph: 'lute',
  },
  // 稀有
  { id: 'corona', name: '日冕', rarity: 'rare', cost: 8, desc: '打出的牌型含一对时，倍率 ×2。', glyph: 'corona' },
  { id: 'eclipse', name: '蚀', rarity: 'rare', cost: 8, desc: '打出的牌型含三条时，倍率 ×3。', glyph: 'eclipse' },
  {
    id: 'crown',
    name: '王冠',
    rarity: 'rare',
    cost: 8,
    desc: '留牌阶段，手中每张 K 使倍率 ×1.5。',
    glyph: 'crown',
  },
  {
    id: 'reprise',
    name: '连章',
    rarity: 'rare',
    cost: 8,
    desc: '第一张计分牌额外触发 2 次。',
    glyph: 'reprise',
  },
];

const JOKER_BY_ID = new Map(JOKERS.map((j) => [j.id, j]));

export function jokerDef(id: JokerId): JokerDef {
  const def = JOKER_BY_ID.get(id);
  if (!def) {
    throw new Error(`未知契符：${id}`);
  }
  return def;
}

export function isJokerId(value: unknown): value is JokerId {
  return typeof value === 'string' && JOKER_BY_ID.has(value as JokerId);
}

/** 售价 = max(1, floor(买价 / 2)) */
export function sellPrice(def: JokerDef): number {
  return Math.max(1, Math.floor(def.cost / 2));
}
