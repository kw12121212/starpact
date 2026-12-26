// 美术清单只读校验（只读本仓库文件，不访问网络、不调用任何生成服务）：
// docs/ART_ASSETS.md 对 v0.2 的记录必须是「36 张 gflow 原图」（2026-12-25 的 28 张 + 2026-12-26 替换的 8 张），
// 仓库里不再有程序生成占位的记录与脚本；对应的 32 + 4 个 WebP 都在仓库里、非空且为 256×256。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CONSUMABLES } from '../../src/content/consumables';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');
const DOC = read('docs/ART_ASSETS.md');
const GEN = join(ROOT, 'public', 'assets', 'gen');

/** v0.2 在 2026-12-25 用 gflow 生成的 28 张星仪图（星轨 12、星谕 12、星变 4） */
const V2_FIRST_28 = [
  'lone-star', 'twin-birth', 'co-shine', 'tri-star', 'flow-order', 'even-glow', 'full-hall', 'four-signs', 'silver-river', 'five-lights', 'canopy', 'sky-vault',
  'forge-star', 'spark-flame', 'melt-form', 'night-watch', 'gather-gold', 'split-crystal', 'frost-etch', 'flame-etch', 'rainbow-etch', 'star-fall', 'guide-star', 'mirror-shade',
  'myriad-form', 'star-cluster', 'void-return', 'quench-star',
];
/** v0.2 在 2026-12-26 用 gflow 替换生成的 8 张（星变 4、星匣 4） */
const V2_REPLACED_8 = ['spirit-gather', 'bounty', 'time-extend', 'star-mantle', 'orbit', 'oracle', 'mutation', 'joker'];
const REL_OF: Record<string, string> = {
  ...Object.fromEntries(V2_FIRST_28.map((k) => [k, `consumables/${k}.webp`])),
  'spirit-gather': 'consumables/spirit-gather.webp',
  bounty: 'consumables/bounty.webp',
  'time-extend': 'consumables/time-extend.webp',
  'star-mantle': 'consumables/star-mantle.webp',
  orbit: 'caskets/orbit.webp',
  oracle: 'caskets/oracle.webp',
  mutation: 'caskets/mutation.webp',
  joker: 'caskets/joker.webp',
};
const NEW_PROJECT = 'e0143777-0d2b-4eca-a4db-df7fcdb5f92b';
const OLD_PROJECT = 'caccacfd-b57c-4cbb-8187-d2d22f4683da';
/** 与 80 张既有原图相同的提示词模板开头 */
const PROMPT_PREFIX = 'Original digital illustration for an astrology-themed poker roguelite card game';
/** 替换完成后不得再出现的占位口径 */
const PLACEHOLDER_WORDS = /程序生成占位|程序化占位|gen-placeholder-art|待 gflow 替换/;

/** key → 仓库相对路径；未登记的 key 直接报错 */
const relOf = (key: string): string => {
  const rel = REL_OF[key];
  if (rel === undefined) throw new Error(`清单测试未登记的 key：${key}`);
  return rel;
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
/** 清单「提示词」一章里某个 key 的三级小节 */
const promptSection = (key: string): string => {
  const start = DOC.indexOf(`\n### ${key}\n`);
  if (start < 0) return '';
  const rest = DOC.slice(start + 1);
  const end = rest.slice(1).search(/\n(?:### |## )/);
  return end < 0 ? rest : rest.slice(0, end + 1);
};
const webpFiles = (dir: 'consumables' | 'caskets'): string[] =>
  readdirSync(join(GEN, dir)).filter((f) => f.endsWith('.webp')).sort();
const walk = (dir: string, base = ''): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name), `${base}${d.name}/`) : [`${base}${d.name}`]));

/** 读 WebP 文件头里的画布尺寸（VP8 有损 / VP8L 无损 / VP8X 扩展） */
function webpSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.subarray(0, 4).toString('latin1') !== 'RIFF' || buf.subarray(8, 12).toString('latin1') !== 'WEBP') return null;
  const fourcc = buf.subarray(12, 16).toString('latin1');
  if (fourcc === 'VP8 ') {
    // 3 字节帧标记 + 3 字节起始码，随后各 2 字节（低 14 位为宽 / 高）
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (fourcc === 'VP8L') {
    // 1 字节签名，随后 14 位宽 - 1、14 位高 - 1
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (fourcc === 'VP8X') {
    // 4 字节标志 + 3 字节保留，随后各 3 字节的宽 - 1、高 - 1
    return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  }
  return null;
}

describe('美术清单 docs/ART_ASSETS.md', () => {
  it('v0.2 记录为 36 张 gflow 原图（28 + 替换 8），合计 88 张，不再有占位口径', () => {
    expect(DOC).toContain('gflow 原图 88 张');
    expect(DOC).toContain('v0.2 的 36 张');
    // 批次表：星轨 12、星谕 12、星变前 4、星变替换 4、星匣替换 4
    const v2Rows = [...section('批次与 credits').matchAll(/^\| [^|\n]*v0\.2[^|\n]* \| (\d+) \|/gm)].map((m) => Number(m[1]));
    expect(v2Rows).toEqual([12, 12, 4, 4, 4]);
    // 逐张记录共 88 行且序号连续，最后 36 行正是 v0.2 的 36 张
    const ledger = [...section('逐张记录').matchAll(/^\| (\d+) \| ([\w-]+) \| NARWHAL \|/gm)].map((m) => [Number(m[1]), m[2]] as const);
    expect(ledger.map(([n]) => n)).toEqual(Array.from({ length: 88 }, (_, i) => i + 1));
    expect(ledger.slice(52).map(([, key]) => key)).toEqual([...V2_FIRST_28, ...V2_REPLACED_8]);
    // 旧口径与占位口径不得残留
    expect(DOC).not.toMatch(PLACEHOLDER_WORDS);
    expect(DOC).not.toMatch(/gflow 原图 80 张|v0\.2 的 28 张|web 文件 78 个/);
  });

  it('替换的 8 张在文件表里逐张记为 gflow 生成：NARWHAL、media id、生成文件名、1:1、读图结论', () => {
    for (const key of V2_REPLACED_8) {
      const row = rowOf(relOf(key));
      expect(row, key).not.toBeNull();
      expect(row, key).toMatch(/\| NARWHAL \| `[0-9a-f-]{36}` \| `[0-9a-f-]{36}_1\.jpg` \| 1:1 \| [^|]+ \|$/);
    }
  });

  it('替换的 8 张各有提示词小节：按同一模板重写，记入新项目与 0 credits', () => {
    for (const key of V2_REPLACED_8) {
      const text = promptSection(key);
      expect(text.length, key).toBeGreaterThan(0);
      expect(text, key).toContain('v0.2 替换，2026-12-26');
      expect(text, key).toContain('模型：NARWHAL');
      expect(text, key).toMatch(/media id：`[0-9a-f-]{36}`/);
      expect(text, key).toContain(`项目：\`${NEW_PROJECT}\``);
      expect(text, key).toContain('credits 消耗：0');
      expect(text, key).toContain(`prompt：${PROMPT_PREFIX}`);
      expect(text, key).toContain('Subject: ');
    }
  });

  it('如实记录旧项目 404 / 未扣费的事实与新项目 id', () => {
    const text = section('批次与 credits');
    expect(text).toContain('v0.2 替换批（2026-12-26）记录');
    expect(text).toContain(`\`${OLD_PROJECT}\``);
    expect(text).toContain('project-not-found');
    expect(text).toContain('`charged: no`');
    expect(text).toContain('0.119.0 与升级后的 0.123.0');
    expect(text).toContain(`新项目 id \`${NEW_PROJECT}\``);
    expect(text).toContain('976 → 976');
    expect(text).toContain('间隔 ≥60 秒');
  });
});

describe('仓库里的星仪 / 星匣图', () => {
  it('占位脚本已删除；README / AGENTS / MECHANICS / 清单 / 样式 / 派生脚本里没有占位例外', () => {
    expect(existsSync(join(ROOT, 'scripts', 'gen-placeholder-art.mjs'))).toBe(false);
    for (const rel of ['README.md', 'AGENTS.md', 'docs/MECHANICS.md', 'docs/ART_ASSETS.md', 'scripts/derive-art.mjs', 'src/ui/styles/global.css']) {
      expect(read(rel), rel).not.toMatch(PLACEHOLDER_WORDS);
    }
  });

  it('public/assets/gen 下 32 张星仪图与 4 张星匣图都存在、非空且为 256×256 WebP', () => {
    const consumables = webpFiles('consumables');
    const caskets = webpFiles('caskets');
    expect(consumables).toEqual(Object.keys(REL_OF).filter((k) => relOf(k).startsWith('consumables/')).map((k) => `${k}.webp`).sort());
    expect(caskets).toEqual(V2_REPLACED_8.filter((k) => relOf(k).startsWith('caskets/')).map((k) => `${k}.webp`).sort());
    // 与内容表的 32 张星仪一一对应
    expect(new Set(consumables.map((f) => f.replace(/\.webp$/, '')))).toEqual(new Set(CONSUMABLES.map((c) => c.id)));
    const files = [...consumables.map((f) => `consumables/${f}`), ...caskets.map((f) => `caskets/${f}`)];
    expect(files).toHaveLength(36);
    for (const rel of files) {
      const buf = readFileSync(join(GEN, rel));
      expect(buf.length, rel).toBeGreaterThan(0);
      expect(buf.subarray(0, 4).toString('latin1'), rel).toBe('RIFF');
      expect(buf.subarray(8, 12).toString('latin1'), rel).toBe('WEBP');
      expect(webpSize(buf), rel).toEqual({ width: 256, height: 256 });
    }
  });

  it('public/assets/gen 只有 86 个入库 WebP，没有草稿或中间图', () => {
    const files = walk(GEN);
    expect(files).toHaveLength(86);
    for (const rel of files) expect(rel, rel).toMatch(/^[\w/-]+\.webp$/);
    const [first] = files;
    if (!first) throw new Error('public/assets/gen 为空');
    expect(statSync(join(GEN, first)).size).toBeGreaterThan(0);
  });
});
