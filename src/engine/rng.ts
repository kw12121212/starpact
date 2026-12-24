// 种子化 PRNG：字符串种子哈希 → mulberry32。
// 状态是单个 32 位整数，可随存档序列化；同种子 + 同操作序列完全可复现。
// 引擎内禁止 Math.random / Date / crypto。

/** xmur3 风格的 32 位字符串哈希（按 UTF-16 码元，跨平台一致） */
export function hashSeed(seed: string): number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export class Rng {
  constructor(
    /** 有符号 32 位状态；序列化时直接保存此值 */
    public state: number,
  ) {
    this.state = state | 0;
  }

  static fromSeed(seed: string): Rng {
    return new Rng(hashSeed(seed) | 0);
  }

  /** 返回 [0, 1) 的浮点数，并推进状态 */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** 返回 [0, n) 的整数 */
  int(n: number): number {
    if (n <= 0) {
      return 0;
    }
    return Math.floor(this.next() * n);
  }

  pick<T>(items: readonly T[]): T {
    const item = items[this.int(items.length)];
    if (item === undefined) {
      throw new Error('不能从空列表中选取');
    }
    return item;
  }

  /** Fisher–Yates 洗牌，返回新数组，不改入参 */
  shuffle<T>(items: readonly T[]): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      const a = out[i];
      const b = out[j];
      out[i] = b as T;
      out[j] = a as T;
    }
    return out;
  }
}
