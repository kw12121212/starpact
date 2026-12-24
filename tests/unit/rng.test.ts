import { describe, expect, it } from 'vitest';
import { Rng, hashSeed } from '../../src/engine/rng';

describe('种子随机数', () => {
  it('同种子产生相同序列', () => {
    const a = new Rng(hashSeed('STAR42'));
    const b = new Rng(hashSeed('STAR42'));
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('不同种子产生不同序列', () => {
    const a = new Rng(hashSeed('STAR42'));
    const b = new Rng(hashSeed('STAR43'));
    expect(a.next()).not.toBe(b.next());
  });

  it('状态可序列化并恢复，恢复后序列一致', () => {
    const rng = new Rng(hashSeed('persist'));
    for (let i = 0; i < 7; i++) rng.next();
    const saved = JSON.parse(JSON.stringify({ state: rng.state })) as { state: number };
    const restored = new Rng(saved.state);
    const originalTail = Array.from({ length: 10 }, () => rng.next());
    const restoredTail = Array.from({ length: 10 }, () => restored.next());
    expect(restoredTail).toEqual(originalTail);
  });

  it('next 落在 [0,1)，int 落在 [0,n)', () => {
    const rng = new Rng(hashSeed('range'));
    for (let i = 0; i < 1000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      const n = rng.int(6);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(6);
    }
    expect(rng.int(0)).toBe(0);
  });

  it('shuffle 不改入参、元素守恒、同状态结果相同', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const a = new Rng(123).shuffle(input);
    const b = new Rng(123).shuffle(input);
    expect(a).toEqual(b);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...a].sort((x, y) => x - y)).toEqual(input);
  });

  it('pick 返回列表元素，空列表报错', () => {
    const rng = new Rng(5);
    expect(['x', 'y']).toContain(rng.pick(['x', 'y']));
    expect(() => rng.pick([])).toThrow();
  });
});
