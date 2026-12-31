import type { JokerId, Rarity } from '../engine/types';

export interface JokerDef {
  id: JokerId;
  name: string;
  rarity: Rarity;
  /** 商店买价 */
  cost: number;
  desc: string;
}

export const RARITY_NAME: Record<Rarity, string> = {
  common: '普通',
  uncommon: '少见',
  rare: '稀有',
};

/** 60 张原创契符：普通 31 / 少见 20 / 稀有 9（v0.7 新增 6 张；v0.9 新增 16 张） */
export const JOKERS: readonly JokerDef[] = [
  // 普通
  { id: 'stardust', name: '星屑', rarity: 'common', cost: 2, desc: '+4 倍率。' },
  { id: 'gravel', name: '砾石', rarity: 'common', cost: 3, desc: '+50 筹码。' },
  {
    id: 'twin-star',
    name: '双星',
    rarity: 'common',
    cost: 4,
    desc: '打出的牌型含一对时，+8 倍率。',
  },
  {
    id: 'tri-glow',
    name: '三辉',
    rarity: 'common',
    cost: 5,
    desc: '打出的牌型含三条时，+12 倍率。',
  },
  {
    id: 'prism',
    name: '棱镜',
    rarity: 'common',
    cost: 4,
    desc: '打出的牌不超过 3 张时，+15 倍率。',
  },
  {
    id: 'afterglow',
    name: '余晖',
    rarity: 'common',
    cost: 4,
    desc: '本轮已无剩余弃牌时，+15 倍率。',
  },
  {
    id: 'stockpile',
    name: '蓄势',
    rarity: 'common',
    cost: 4,
    desc: '每剩余 1 次弃牌，+30 筹码。',
  },
  {
    id: 'spatter',
    name: '溅射',
    rarity: 'common',
    cost: 3,
    desc: '打出的所有牌都参与计分。',
  },
  {
    id: 'ember-heart',
    name: '炽心',
    rarity: 'common',
    cost: 5,
    desc: '每张计分的红桃牌，+3 倍率。',
  },
  {
    id: 'dusk-blade',
    name: '暮刃',
    rarity: 'common',
    cost: 5,
    desc: '每张计分的黑桃牌，+3 倍率。',
  },
  {
    id: 'gilt',
    name: '鎏金',
    rarity: 'common',
    cost: 5,
    desc: '每张计分的方片牌，+3 倍率。',
  },
  {
    id: 'root-cudgel',
    name: '蔓杖',
    rarity: 'common',
    cost: 5,
    desc: '每张计分的梅花牌，+3 倍率。',
  },
  {
    id: 'even-cadence',
    name: '偶律',
    rarity: 'common',
    cost: 4,
    desc: '每张计分的偶数牌（2/4/6/8/10），+4 倍率。',
  },
  {
    id: 'odd-cadence',
    name: '奇律',
    rarity: 'common',
    cost: 4,
    desc: '每张计分的奇数牌（A/3/5/7/9），+31 筹码。',
  },
  { id: 'guise', name: '假面', rarity: 'common', cost: 4, desc: '每张计分的人头牌（J/Q/K），+30 筹码。' },
  { id: 'grin', name: '笑颜', rarity: 'common', cost: 4, desc: '每张计分的人头牌（J/Q/K），+5 倍率。' },
  { id: 'coffer', name: '聚宝', rarity: 'common', cost: 5, desc: '回合结束时获得 $4。' },
  // 普通（v0.3 新增）
  { id: 'polish', name: '润色', rarity: 'common', cost: 5, desc: '每张带附魔的计分牌，+20 筹码。' },
  { id: 'inscription', name: '铭印', rarity: 'common', cost: 5, desc: '每张带星印的计分牌，+4 倍率。' },
  { id: 'short-chapter', name: '短章', rarity: 'common', cost: 5, desc: '打出的牌不超过 2 张时，+60 筹码。' },
  { id: 'dawn-dew', name: '朝露', rarity: 'common', cost: 6, desc: '本回合首次有效计分的出牌，+10 倍率。' },
  // 普通（v0.7 新增）
  { id: 'first-light', name: '初光', rarity: 'common', cost: 4, desc: '本回合首次有效计分的出牌，+30 筹码。' },
  { id: 'seven-star', name: '七辰', rarity: 'common', cost: 4, desc: '每张计分的点数 7 牌，+40 筹码。' },
  { id: 'star-keeper', name: '藏星', rarity: 'common', cost: 5, desc: '留牌阶段，每张带星印的留牌 +5 倍率。' },
  // 普通（v0.9 新增）
  { id: 'ebb-tide', name: '落潮', rarity: 'common', cost: 5, desc: '本轮已无剩余弃牌时，+90 筹码。' },
  { id: 'cinder-keep', name: '拾烬', rarity: 'common', cost: 4, desc: '本轮使用过弃牌时，回合结束获得 $2。' },
  { id: 'star-etch', name: '星纹', rarity: 'common', cost: 5, desc: '每张带星印的计分牌，+25 筹码。' },
  { id: 'shimmer', name: '流光', rarity: 'common', cost: 5, desc: '每张带附魔的计分牌，+2 倍率。' },
  { id: 'one-hue', name: '独色', rarity: 'common', cost: 5, desc: '打出的牌全部为同一花色时，+70 筹码（被禁用的牌仍计入，万华视为任一花色）。' },
  { id: 'zenith', name: '元辰', rarity: 'common', cost: 4, desc: '每张计分的 A 牌，+35 筹码。' },
  { id: 'afternote', name: '余音', rarity: 'common', cost: 5, desc: '本回合此前已打出同名牌型时，+60 筹码。' },
  // 少见
  { id: 'echo', name: '回响', rarity: 'uncommon', cost: 7, desc: '本回合此前已打出同名牌型时，倍率 ×3。' },
  {
    id: 'night-veil',
    name: '夜帷',
    rarity: 'uncommon',
    cost: 7,
    desc: '留牌全为黑桃或梅花且至少 1 张时，倍率 ×3。',
  },
  {
    id: 'fourfold',
    name: '四芒',
    rarity: 'uncommon',
    cost: 5,
    desc: '顺子与同花可由 4 张牌组成。',
  },
  { id: 'byway', name: '曲径', rarity: 'uncommon', cost: 5, desc: '顺子允许跳过 1 个点数。' },
  {
    id: 'mayhem',
    name: '混沌',
    rarity: 'uncommon',
    cost: 6,
    desc: '每家商店第 1 次重摇免费，且不使后续重摇涨价。',
  },
  {
    id: 'hoard',
    name: '积存',
    rarity: 'uncommon',
    cost: 6,
    desc: '本轮未使用过弃牌时，回合结束每剩余 1 次弃牌获得 $2。',
  },
  {
    id: 'nine-sky',
    name: '九霄',
    rarity: 'uncommon',
    cost: 6,
    desc: '回合结束时，牌组中每张点数 9 的牌获得 $1。',
  },
  {
    id: 'flower-vase',
    name: '花器',
    rarity: 'uncommon',
    cost: 7,
    desc: '打出的牌包含全部四种花色时，倍率 ×3。',
  },
  {
    id: 'minstrel',
    name: '行吟',
    rarity: 'uncommon',
    cost: 6,
    desc: '手牌上限 +2，每轮出牌次数 -1。',
  },
  // 少见（v0.3 新增）
  { id: 'star-weave', name: '织星', rarity: 'uncommon', cost: 7, desc: '本回合此前已打出至少 2 种不同牌型时，倍率 ×2。' },
  { id: 'lone-stake', name: '孤注', rarity: 'uncommon', cost: 7, desc: '打出的牌恰好 1 张时，倍率 ×4。' },
  { id: 'star-interest', name: '星利', rarity: 'uncommon', cost: 6, desc: '进入结算时若持有至少 $10，获得 $2。' },
  // 少见（v0.7 新增）
  { id: 'twin-flow', name: '双流', rarity: 'uncommon', cost: 6, desc: '打出的牌同时含红桃与方片时，倍率 ×2（万华视为任一花色）。' },
  { id: 'many-hues', name: '异彩', rarity: 'uncommon', cost: 6, desc: '本回合此前已打出至少 2 种不同牌型时，+40 筹码。' },
  // 少见（v0.9 新增）
  { id: 'lampkeeper', name: '守灯', rarity: 'uncommon', cost: 6, desc: '手牌上限 +1。' },
  { id: 'twin-reflection', name: '对影', rarity: 'uncommon', cost: 6, desc: '打出的牌型恰为两对时，倍率 ×2。' },
  { id: 'linked-pearls', name: '连珠', rarity: 'uncommon', cost: 6, desc: '打出的牌型为顺子或同花顺时，倍率 ×2。' },
  { id: 'abiding-light', name: '长存', rarity: 'uncommon', cost: 6, desc: '每剩余 1 次弃牌，+2 倍率。' },
  { id: 'nurture', name: '养星', rarity: 'uncommon', cost: 6, desc: '留牌阶段，每张带附魔的留牌 +15 筹码。' },
  { id: 'all-adorned', name: '全饰', rarity: 'uncommon', cost: 7, desc: '打出的牌全部带附魔时，倍率 ×2（被禁用的牌仍计入）。' },
  // 稀有
  { id: 'corona', name: '日冕', rarity: 'rare', cost: 8, desc: '打出的牌型含一对时，倍率 ×2。' },
  { id: 'eclipse', name: '蚀', rarity: 'rare', cost: 8, desc: '打出的牌型含三条时，倍率 ×3。' },
  {
    id: 'crown',
    name: '王冠',
    rarity: 'rare',
    cost: 8,
    desc: '留牌阶段，手中每张 K 使倍率 ×1.5。',
  },
  {
    id: 'reprise',
    name: '连章',
    rarity: 'rare',
    cost: 8,
    desc: '第一张计分牌额外触发 2 次。',
  },
  // 稀有（v0.3 新增）
  { id: 'resonance', name: '共鸣', rarity: 'rare', cost: 8, desc: '打出的牌型当前等级至少 3 时，倍率 ×3。' },
  // 稀有（v0.7 新增）
  { id: 'star-vault', name: '星穹', rarity: 'rare', cost: 8, desc: '打出的牌型当前等级至少 3 时，+50 倍率。' },
  // 稀有（v0.9 新增）
  { id: 'celestial-pivot', name: '辰枢', rarity: 'rare', cost: 8, desc: '手牌上限 +1，每轮出牌次数 +1。' },
  { id: 'starcrown', name: '星冕', rarity: 'rare', cost: 8, desc: '每张带星印的计分牌，倍率 ×1.5。' },
  { id: 'nightfall', name: '尽夜', rarity: 'rare', cost: 8, desc: '本轮已无剩余弃牌时，倍率 ×2。' },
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
