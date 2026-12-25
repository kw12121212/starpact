// 星签生成：每底注用独立、随存档保存的星签 RNG 为小/大盲注各生成 1 张互不相同的星签。
// 星签的生成与效果随机都只用这个 RNG，不消耗主对局 RNG。
import type { SkipTag } from './types';
import { SKIP_TAG_IDS } from '../content/skipTags';
import { Rng } from './rng';

/** 星签 RNG 由对局种子派生：同种子得到同一条星签序列 */
export function tagRngFromSeed(seed: string): Rng {
  return Rng.fromSeed(`${seed}:tags`);
}

/** 为一个底注生成两张互不相同的星签（小盲注、大盲注各 1 张，均待领取） */
export function rollAnteTags(rng: Rng): SkipTag[] {
  const small = rng.pick(SKIP_TAG_IDS);
  const big = rng.pick(SKIP_TAG_IDS.filter((id) => id !== small));
  return [
    { blindIndex: 0, id: small, status: 'pending' },
    { blindIndex: 1, id: big, status: 'pending' },
  ];
}
