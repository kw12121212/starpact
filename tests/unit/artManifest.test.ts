// 美术清单只读校验（只读本仓库文件，不访问网络、不调用任何生成服务）：
// docs/ART_ASSETS.md 对 v0.2 的记录必须是「28 张 gflow 原图 + 8 张程序生成占位」，
// 占位图明确标注待 gflow 替换且不计入 gflow 原图数；对应的 32 + 4 个 WebP 都在仓库里且非空。
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CONSUMABLES } from '../../src/content/consumables';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DOC = readFileSync(join(ROOT, 'docs', 'ART_ASSETS.md'), 'utf8');
const GEN = join(ROOT, 'public', 'assets', 'gen');

/** v0.2 用 gflow 生成的 28 张星仪图（星轨 12、星谕 12、星变 4） */
const V2_GFLOW = [
  'lone-star', 'twin-birth', 'co-shine', 'tri-star', 'flow-order', 'even-glow', 'full-hall', 'four-signs', 'silver-river', 'five-lights', 'canopy', 'sky-vault',
  'forge-star', 'spark-flame', 'melt-form', 'night-watch', 'gather-gold', 'split-crystal', 'frost-etch', 'flame-etch', 'rainbow-etch', 'star-fall', 'guide-star', 'mirror-shade',
  'myriad-form', 'star-cluster', 'void-return', 'quench-star',
];
/** v0.2 的 8 张程序生成占位（星变 4、星匣 4） */
const PLACEHOLDER = {
  consumables: ['spirit-gather', 'bounty', 'time-extend', 'star-mantle'],
  caskets: ['orbit', 'oracle', 'mutation', 'joker'],
};

/** 清单里某个文件所在的数据行（以文件路径开头） */
const rowOf = (rel: string): string | null => DOC.split('\n').find((l) => l.startsWith(`| \`public/assets/gen/${rel}\` |`)) ?? null;
/** 清单里某个二级标题下的正文（到下一个二级标题为止） */
const section = (heading: string): string => {
  const start = DOC.indexOf(`\n## ${heading}`);
  if (start < 0) return '';
  const rest = DOC.slice(start + 1);
  const end = rest.indexOf('\n## ');
  return end < 0 ? rest : rest.slice(0, end);
};
const webpFiles = (dir: 'consumables' | 'caskets'): string[] =>
  readdirSync(join(GEN, dir))
    .filter((f) => f.endsWith('.webp'))
    .sort();

describe('美术清单 docs/ART_ASSETS.md', () => {
  it('v0.2 记录为 28 张 gflow 原图 + 8 张程序生成占位，不把占位算作 gflow', () => {
    expect(DOC).toContain('gflow 原图 80 张');
    expect(DOC).toContain('v0.2 的 28 张');
    expect(DOC).toContain('程序生成占位 8 张');
    // 批次表：星轨 12、星谕 12、星变 4，星匣 0（没有用 gflow 生成星匣图）
    const v2Rows = [...section('批次与 credits').matchAll(/^\| [^|\n]*v0\.2[^|\n]* \| (\d+) \|/gm)].map((m) => Number(m[1]));
    expect(v2Rows).toEqual([12, 12, 4, 0]);
    // 逐张记录共 80 行，最后 28 行正是 v0.2 的 28 张星仪图
    const ledger = [...section('逐张记录').matchAll(/^\| (\d+) \| ([\w-]+) \| NARWHAL \|/gm)].map((m) => m[2]);
    expect(ledger).toHaveLength(80);
    expect(ledger.slice(52)).toEqual(V2_GFLOW);
    for (const key of [...PLACEHOLDER.consumables, ...PLACEHOLDER.caskets]) expect(ledger).not.toContain(key);
    // 旧口径不得残留
    expect(DOC).not.toMatch(/新增 36 张 gflow 原图|88 张 gflow 原图/);
  });

  it('占位一节明确标注「待 gflow 替换」且不计入 gflow 原图数；8 张都不记作 gflow 生成', () => {
    const text = section('程序生成占位（8 张，待 gflow 替换）');
    expect(text.length).toBeGreaterThan(0);
    expect(text).toContain('不计入');
    expect(text).toContain('gflow 原图数');
    for (const rel of [...PLACEHOLDER.consumables.map((k) => `consumables/${k}.webp`), ...PLACEHOLDER.caskets.map((k) => `caskets/${k}.webp`)]) {
      const row = rowOf(rel);
      expect(row, rel).not.toBeNull();
      expect(row, rel).toMatch(/\| 0 \|$/);
      expect(row, rel).not.toContain('NARWHAL');
    }
  });

  it('28 张 v0.2 星仪图在清单里逐张记为 gflow 生成', () => {
    for (const id of V2_GFLOW) {
      expect(rowOf(`consumables/${id}.webp`), id).toMatch(/\| NARWHAL \|/);
    }
  });

  it('public/assets/gen 下 32 张星仪图与 4 张星匣图都存在且非空（WebP 文件头）', () => {
    const consumables = webpFiles('consumables');
    const caskets = webpFiles('caskets');
    expect(consumables).toEqual([...V2_GFLOW, ...PLACEHOLDER.consumables].map((k) => `${k}.webp`).sort());
    expect(caskets).toEqual(PLACEHOLDER.caskets.map((k) => `${k}.webp`).sort());
    // 与内容表的 32 张星仪一一对应
    expect(new Set(consumables.map((f) => f.replace(/\.webp$/, '')))).toEqual(new Set(CONSUMABLES.map((c) => c.id)));
    const files = [...consumables.map((f) => `consumables/${f}`), ...caskets.map((f) => `caskets/${f}`)];
    expect(files).toHaveLength(36);
    for (const rel of files) {
      const buf = readFileSync(join(GEN, rel));
      expect(buf.length, rel).toBeGreaterThan(0);
      expect(buf.subarray(0, 4).toString('latin1'), rel).toBe('RIFF');
      expect(buf.subarray(8, 12).toString('latin1'), rel).toBe('WEBP');
    }
  });
});
