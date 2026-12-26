// 美术清单只读校验（只读本仓库文件，不访问网络、不调用任何生成服务）。
// 口径：gflow 原图 88 张（v0.1.0 的 52 张 + v0.2 的 36 张，其中 8 张为 2026-12-26 的替换批）+ v0.3 程序生成占位 27 张 = 关键位图 115。
// - v0.2 在清单里记为 36 张 gflow 原图，不再有 v0.2 占位的记录、脚本或过渡期口径；
// - 程序生成占位的措辞只允许出现在 v0.3 语境（v0.3 的 27 张，待 gflow 替换）；
// - 对应的 WebP 都在仓库里、非空，gflow 图与 v0.3 占位均为 256×256。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CONSUMABLES } from '../../src/content/consumables';
import { JOKERS } from '../../src/content/jokers';
import { VOUCHERS } from '../../src/content/vouchers';
import { SKIP_TAGS } from '../../src/content/skipTags';
import { ART } from '../../src/ui/art/images';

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
/** v0.2 占位的过渡期口径（带计数的说法）：8 张替换合入后不得再出现；「v0.2 占位已全部替换」这类陈述不算 */
const V2_PLACEHOLDER_RESIDUE = /gflow 原图 80|v0\.2 占位 ?\d|v0\.2 的 28 张|web 文件 78 个|35 张占位|程序生成占位（8 张|gen-placeholder-art\.mjs/;
/** 程序生成占位的措辞：只允许出现在写明 v0.3 的行或 v0.3 占位小节里 */
const PLACEHOLDER_WORDS = /程序生成占位|程序化占位|gen-placeholder-art|待 gflow 替换/;
const V3_SECTION = '程序生成占位（v0.3，27 张，待 gflow 替换）';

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
/** 清单去掉 v0.3 占位小节后的正文 */
const DOC_WITHOUT_V3_SECTION = (() => {
  const v3 = section(V3_SECTION);
  return v3 ? DOC.replace(v3, '') : DOC;
})();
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

/** 文本里出现了占位措辞、却没写明 v0.3 的行（这些行不允许存在） */
const placeholderMentionsOutsideV3 = (text: string): string[] =>
  text.split('\n').filter((l) => PLACEHOLDER_WORDS.test(l) && !/v0\.3/.test(l));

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

/** v0.3 的 27 张程序生成占位（契符 8、星蚀 4、星券 8、星签 6、星匣 1） */
const V3_PLACEHOLDER = {
  jokers: ['polish', 'inscription', 'short-chapter', 'dawn-dew', 'star-weave', 'lone-stake', 'star-interest', 'resonance'],
  bosses: ['dark-lamp', 'star-leak', 'mute-rite', 'silent-echo'],
  vouchers: ['lingering-interest', 'light-shake', 'merchant-pact', 'broad-pact', 'instrument-voucher', 'full-hand', 'returning-spin', 'extended-battle'],
  tags: ['glean', 'daybreak', 'orbit-trace', 'oracle-heed', 'mutation-drift', 'whet-card'],
  caskets: ['standard'],
};
const V3_FILES = Object.entries(V3_PLACEHOLDER).flatMap(([group, keys]) => keys.map((k) => `${group}/${k}.webp`));
const webpFilesIn = (dir: string): string[] =>
  readdirSync(join(GEN, dir))
    .filter((f) => f.endsWith('.webp'))
    .sort();
const isWebp = (rel: string) => {
  const buf = readFileSync(join(GEN, rel));
  return buf.length > 0 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP';
};

describe('美术清单 docs/ART_ASSETS.md', () => {
  it('v0.2 记录为 36 张 gflow 原图（28 + 替换 8），合计 88 张，不再有 v0.2 占位口径', () => {
    expect(DOC).toContain('gflow 原图 88 张');
    expect(DOC).toContain('v0.2 的 36 张');
    // 批次表：星轨 12、星谕 12、星变前 4、星变替换 4、星匣替换 4
    const v2Rows = [...section('批次与 credits').matchAll(/^\| [^|\n]*v0\.2[^|\n]* \| (\d+) \|/gm)].map((m) => Number(m[1]));
    expect(v2Rows).toEqual([12, 12, 4, 4, 4]);
    // 逐张记录共 88 行且序号连续，最后 36 行正是 v0.2 的 36 张
    const ledger = [...section('逐张记录').matchAll(/^\| (\d+) \| ([\w-]+) \| NARWHAL \|/gm)].map((m) => [Number(m[1]), m[2]] as const);
    expect(ledger.map(([n]) => n)).toEqual(Array.from({ length: 88 }, (_, i) => i + 1));
    expect(ledger.slice(52).map(([, key]) => key)).toEqual([...V2_FIRST_28, ...V2_REPLACED_8]);
    // v0.2 占位的过渡期口径不得残留
    expect(DOC).not.toMatch(V2_PLACEHOLDER_RESIDUE);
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

  it('最终口径 gflow 原图 88 + v0.3 占位 27 = 关键位图 115：README 与清单都含字面量，无 v0.2 占位的过渡期残留', () => {
    for (const rel of ['README.md', 'docs/ART_ASSETS.md']) {
      const text = read(rel);
      expect(text, rel).toContain('gflow 原图 88');
      expect(text, rel).toContain('v0.3 占位 27');
      expect(text, rel).toContain('115');
      expect(text, rel).toContain('gflow 原图 88 + v0.3 占位 27 = 关键位图 115');
      expect(text, rel).not.toContain('v0.2 占位 8');
      expect(text, rel).not.toContain('35 张占位');
    }
    // 入库 web 文件：86 个 gflow 派生 + 27 个 v0.3 占位
    expect(DOC).toContain('web 文件 113 个');
  });
});

describe('仓库里的星仪 / 星匣图', () => {
  it('v0.2 占位脚本已删除；占位措辞只出现在 v0.3 语境，文档 / 派生脚本 / 样式里没有 v0.2 占位的过渡期残留', () => {
    expect(existsSync(join(ROOT, 'scripts', 'gen-placeholder-art.mjs'))).toBe(false);
    for (const rel of ['README.md', 'AGENTS.md', 'docs/MECHANICS.md', 'docs/ART_ASSETS.md', 'scripts/derive-art.mjs', 'src/ui/styles/global.css']) {
      expect(read(rel), rel).not.toMatch(V2_PLACEHOLDER_RESIDUE);
    }
    for (const rel of ['README.md', 'AGENTS.md', 'docs/MECHANICS.md', 'scripts/derive-art.mjs', 'src/ui/styles/global.css']) {
      expect(placeholderMentionsOutsideV3(read(rel)), rel).toEqual([]);
    }
    // 清单：v0.3 占位小节之外，提到占位的行都必须写明 v0.3
    expect(placeholderMentionsOutsideV3(DOC_WITHOUT_V3_SECTION)).toEqual([]);
  });

  it('public/assets/gen 下 32 张星仪图（全部 gflow）与 5 张星匣图（4 张 gflow + 牌面匣占位）都存在、非空且为 256×256 WebP', () => {
    const consumables = webpFiles('consumables');
    const caskets = webpFiles('caskets');
    expect(consumables).toEqual(Object.keys(REL_OF).filter((k) => relOf(k).startsWith('consumables/')).map((k) => `${k}.webp`).sort());
    expect(caskets).toEqual([...V2_REPLACED_8.filter((k) => relOf(k).startsWith('caskets/')), 'standard'].map((k) => `${k}.webp`).sort());
    // 与内容表的 32 张星仪一一对应
    expect(new Set(consumables.map((f) => f.replace(/\.webp$/, '')))).toEqual(new Set(CONSUMABLES.map((c) => c.id)));
    const files = [...consumables.map((f) => `consumables/${f}`), ...caskets.map((f) => `caskets/${f}`)];
    expect(files).toHaveLength(37);
    for (const rel of files) {
      const buf = readFileSync(join(GEN, rel));
      expect(buf.length, rel).toBeGreaterThan(0);
      expect(buf.subarray(0, 4).toString('latin1'), rel).toBe('RIFF');
      expect(buf.subarray(8, 12).toString('latin1'), rel).toBe('WEBP');
      expect(webpSize(buf), rel).toEqual({ width: 256, height: 256 });
    }
  });

  it('public/assets/gen 只有 113 个入库 WebP（86 个 gflow 派生 + 27 个 v0.3 占位），没有草稿或中间图', () => {
    const files = walk(GEN);
    expect(files).toHaveLength(113);
    expect(files.filter((f) => !V3_FILES.includes(f))).toHaveLength(86);
    for (const rel of files) expect(rel, rel).toMatch(/^[\w/-]+\.webp$/);
    const [first] = files;
    if (!first) throw new Error('public/assets/gen 为空');
    expect(statSync(join(GEN, first)).size).toBeGreaterThan(0);
  });
});

describe('v0.3 程序生成占位（27 张，待 gflow 替换）', () => {
  it('清单如实标注：gflow 原图 88 + v0.3 占位 27 = 115，27 张占位待替换且不计入 gflow 原图数与 credits', () => {
    expect(DOC).toContain('gflow 原图 88');
    expect(DOC).toContain('v0.3 占位 27');
    expect(DOC).toContain('gflow 原图 88 + v0.3 占位 27 = 关键位图 115');
    expect(DOC).toContain('程序生成占位');
    const text = section(V3_SECTION);
    expect(text.length).toBeGreaterThan(0);
    expect(text).toContain('待 gflow 替换');
    expect(text).toContain('不计入');
    expect(text).toContain('gen-placeholder-art-v03.mjs');
    // v0.2 的占位小节与旧脚本已随替换移除
    expect(DOC).not.toContain('gen-placeholder-art.mjs');
    expect(DOC).not.toMatch(/\n## 程序生成占位（(?!v0\.3)/);
    for (const rel of V3_FILES) {
      expect(rowOf(rel), rel).toMatch(/\| 0 \|$/);
    }
  });

  it('27 张新文件都在仓库里、非空（WebP 文件头），每张在清单里有 credits 0 的记录且不记作 gflow 生成', () => {
    expect(V3_FILES).toHaveLength(27);
    expect(new Set(V3_FILES).size).toBe(27);
    for (const rel of V3_FILES) {
      expect(isWebp(rel), rel).toBe(true);
      const row = rowOf(rel);
      expect(row, rel).not.toBeNull();
      expect(row, rel).toMatch(/\| 0 \|$/);
      expect(row, rel).toContain('gen-placeholder-art-v03.mjs');
      expect(row, rel).not.toContain('NARWHAL');
    }
    // 各目录文件数：契符 30 + 8、星蚀 16 + 4、星券 8、星签 6、星匣 4 + 1
    expect(webpFilesIn('jokers')).toHaveLength(38);
    expect(webpFilesIn('bosses')).toHaveLength(20);
    expect(webpFilesIn('vouchers')).toHaveLength(8);
    expect(webpFilesIn('tags')).toHaveLength(6);
    expect(webpFilesIn('caskets')).toHaveLength(5);
  });

  it('27 张都被应用引用：契符/星券/星签与内容表 id 一一对应，星蚀与牌面匣按类型引用', () => {
    expect(new Set(V3_PLACEHOLDER.jokers)).toEqual(new Set(JOKERS.map((j) => j.id).filter((id) => V3_PLACEHOLDER.jokers.includes(id))));
    expect(JOKERS.map((j) => j.id)).toEqual(expect.arrayContaining(V3_PLACEHOLDER.jokers));
    expect(V3_PLACEHOLDER.vouchers).toEqual(VOUCHERS.map((v) => v.id));
    expect(V3_PLACEHOLDER.tags).toEqual(SKIP_TAGS.map((t) => t.id));
    for (const id of V3_PLACEHOLDER.vouchers) expect(ART.voucher(id)).toBe(`assets/gen/vouchers/${id}.webp`);
    for (const id of V3_PLACEHOLDER.tags) expect(ART.tag(id)).toBe(`assets/gen/tags/${id}.webp`);
    for (const id of V3_PLACEHOLDER.jokers) expect(ART.joker(id)).toBe(`assets/gen/jokers/${id}.webp`);
    for (const id of V3_PLACEHOLDER.bosses) expect(ART.boss(id)).toBe(`assets/gen/bosses/${id}.webp`);
    expect(ART.casket('standard')).toBe('assets/gen/caskets/standard.webp');
  });

  it('v0.2 的 8 张替换图未被 v0.3 占位覆盖：非空、256×256，清单记为 NARWHAL 生成', () => {
    for (const key of V2_REPLACED_8) {
      const rel = relOf(key);
      expect(isWebp(rel), rel).toBe(true);
      expect(webpSize(readFileSync(join(GEN, rel))), rel).toEqual({ width: 256, height: 256 });
      expect(rowOf(rel), rel).toContain('NARWHAL');
    }
  });
});
