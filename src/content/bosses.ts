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
}

/** 27 个星蚀：22 个常规 + 5 个终局（v0.7 新增 叠嶂 / 红蚀 / 重枷；v0.9 新增 墨蚀 / 偶蚀 / 短昼 / 断流） */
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
  },
  { id: 'flame-sever', name: '断焰', desc: '所有红桃牌被禁用。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5 },
  { id: 'dim-gold', name: '黯金', desc: '所有方片牌被禁用。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5 },
  { id: 'withered-vine', name: '枯藤', desc: '所有梅花牌被禁用。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5 },
  { id: 'black-thorn', name: '黑棘', desc: '所有黑桃牌被禁用。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5 },
  {
    id: 'mind-read',
    name: '读心',
    desc: '必须打出恰好 5 张牌才计分；少于 5 张的出牌得 0 分，且消耗 1 次出牌。',
    minAnte: 1,
    isFinal: false,
    reqMult: 2,
    reward: 5,
  },
  { id: 'shackle', name: '星枷', desc: '手牌上限 -1。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5 },
  {
    id: 'old-scar',
    name: '旧痕',
    desc: '本底注中此前打出过的牌，在本盲注中被禁用。',
    minAnte: 1,
    isFinal: false,
    reqMult: 2,
    reward: 5,
  },
  // 底注 1 起（v0.7 新增）
  { id: 'red-eclipse', name: '红蚀', desc: '所有红色花色（红桃与方片）牌被禁用；万华同样被禁用。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5 },
  // 底注 1 起（v0.9 新增）
  { id: 'ink-eclipse', name: '墨蚀', desc: '所有黑色花色（黑桃与梅花）牌被禁用；万华同样被禁用。', minAnte: 1, isFinal: false, reqMult: 2, reward: 5 },
  // 底注 2 起
  { id: 'rampart', name: '壁垒', desc: '目标分数 ×4。', minAnte: 2, isFinal: false, reqMult: 4, reward: 5 },
  {
    id: 'silver-pin',
    name: '银针',
    desc: '本轮只能出牌 1 次，目标分数 ×1。',
    minAnte: 2,
    isFinal: false,
    reqMult: 1,
    reward: 5,
  },
  {
    id: 'crystal-etch',
    name: '晶蚀',
    desc: '牌型基础筹码与基础倍率减半（向上取整）。',
    minAnte: 2,
    isFinal: false,
    reqMult: 2,
    reward: 5,
  },
  // 底注 2 起（v0.3 新增）
  {
    id: 'dark-lamp',
    name: '暗灯',
    desc: '所有人头牌（J/Q/K）被禁用。',
    minAnte: 2,
    isFinal: false,
    reqMult: 2,
    reward: 5,
  },
  {
    id: 'star-leak',
    name: '漏星',
    desc: '每次出牌结算后若星币大于 0，立即失去 $1（包括击破盲注的那一手）。',
    minAnte: 2,
    isFinal: false,
    reqMult: 2,
    reward: 5,
  },
  // 底注 2 起（v0.7 新增）
  { id: 'stacked-ridges', name: '叠嶂', desc: '目标分数 ×3。', minAnte: 2, isFinal: false, reqMult: 3, reward: 5 },
  { id: 'heavy-shackle', name: '重枷', desc: '手牌上限 -2。', minAnte: 2, isFinal: false, reqMult: 2, reward: 5 },
  // 底注 2 起（v0.9 新增）
  { id: 'even-eclipse', name: '偶蚀', desc: '所有偶数点数牌（2/4/6/8/10）被禁用。', minAnte: 2, isFinal: false, reqMult: 2, reward: 5 },
  // 底注 3 起（v0.3 新增）
  {
    id: 'mute-rite',
    name: '封仪',
    desc: '对局阶段不能使用星仪（选盲阶段仍可使用，出售不受影响）。',
    minAnte: 3,
    isFinal: false,
    reqMult: 2,
    reward: 5,
  },
  {
    id: 'silent-echo',
    name: '绝响',
    desc: '本轮弃牌次数固定为 0（回旋券不生效）。',
    minAnte: 3,
    isFinal: false,
    reqMult: 2,
    reward: 5,
  },
  // 底注 3 起（v0.9 新增）
  {
    id: 'brief-day',
    name: '短昼',
    desc: '本轮只能出牌 2 次，目标分数 ×2（回环牌组 / 续战券 / 行吟 / 辰枢均不生效；续时仍可使用）。',
    minAnte: 3,
    isFinal: false,
    reqMult: 2,
    reward: 5,
  },
  {
    id: 'severed-flow',
    name: '断流',
    desc: '本轮弃牌次数固定为 1（回旋券 / 余裕牌组 / 长夜均不生效；回星仍可使用）。',
    minAnte: 3,
    isFinal: false,
    reqMult: 2,
    reward: 5,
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
  },
  {
    id: 'shadow-frond',
    name: '幽叶',
    desc: '所有扑克牌被禁用，直到卖出 1 张契符。',
    minAnte: 8,
    isFinal: true,
    reqMult: 2,
    reward: 8,
  },
  {
    id: 'amethyst-colossus',
    name: '紫晶巨像',
    desc: '目标分数 ×6。',
    minAnte: 8,
    isFinal: true,
    reqMult: 6,
    reward: 8,
  },
  {
    id: 'scarlet-core',
    name: '绯心',
    desc: '每手牌随机禁用 1 张契符，直到该手结束。',
    minAnte: 8,
    isFinal: true,
    reqMult: 2,
    reward: 8,
  },
  {
    id: 'blue-chime',
    name: '青铃',
    desc: '始终强制选中 1 张手牌；出牌与弃牌都必须包含它。',
    minAnte: 8,
    isFinal: true,
    reqMult: 2,
    reward: 8,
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
