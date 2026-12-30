// 美术清单只读校验（只读本仓库文件，不访问网络、不调用任何生成服务）。
// 口径：全部 115 张关键位图均为 gflow 原图（v0.1.0 的 52 张 + v0.2 的 36 张 + v0.3 的 27 张），仓库内没有占位图。
// - v0.2 在清单里记为 36 张 gflow 原图（其中 8 张为 2026-12-26 的替换批）；v0.3 的 27 张为 2026-12-26 的换图批；
// - 任何文件里都不得再出现占位措辞或占位脚本，也不得回退到 v0.2 / v0.3 的过渡期口径；
// - public/assets/gen 下的 113 个 WebP 全部由 gflow 原图派生、都在清单里逐张登记，契符 / 星蚀 / 星仪 / 星匣 / 星券 / 星签均为 256×256。
//
// 【v0.7 占位阶段 · 临时口径（content-v07-art-placeholders）】老板 2026-12-30：授权 gflow，但先用占位图不影响开发。
// 下面 V07_PLACEHOLDERS 列出的 15 张是明确标注「PLACEHOLDER」的临时图，只允许在开发阶段存在；
// content-v07-art（gflow 替换）完成后 MUST 删除本块并恢复「无占位图」口径（最终树不得含占位图 / 占位标识）。
import { createHash } from 'node:crypto';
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

/** v0.7 新增内容的 15 张占位图（开发阶段临时；gflow 真图替换后删除本表） */
const V07_PLACEHOLDERS: readonly string[] = [
  'jokers/first-light.webp',
  'jokers/seven-star.webp',
  'jokers/star-keeper.webp',
  'jokers/twin-flow.webp',
  'jokers/many-hues.webp',
  'jokers/star-vault.webp',
  'bosses/stacked-ridges.webp',
  'bosses/red-eclipse.webp',
  'bosses/heavy-shackle.webp',
  'consumables/dual-etch.webp',
  'consumables/star-condense.webp',
  'consumables/star-engrave.webp',
  'consumables/star-return.webp',
  'consumables/star-cast.webp',
  'consumables/star-surge.webp',
];
const isPlaceholder = (rel: string): boolean => V07_PLACEHOLDERS.includes(rel);

/** v0.2 在 2026-12-25 用 gflow 生成的 28 张星仪图（星轨 12、星谕 12、星变 4） */
const V2_FIRST_28 = [
  'lone-star', 'twin-birth', 'co-shine', 'tri-star', 'flow-order', 'even-glow', 'full-hall', 'four-signs', 'silver-river', 'five-lights', 'canopy', 'sky-vault',
  'forge-star', 'spark-flame', 'melt-form', 'night-watch', 'gather-gold', 'split-crystal', 'frost-etch', 'flame-etch', 'rainbow-etch', 'star-fall', 'guide-star', 'mirror-shade',
  'myriad-form', 'star-cluster', 'void-return', 'quench-star',
];
/** v0.2 在 2026-12-26 用 gflow 替换生成的 8 张（星变 4、星匣 4） */
const V2_REPLACED_8 = ['spirit-gather', 'bounty', 'time-extend', 'star-mantle', 'orbit', 'oracle', 'mutation', 'joker'];
/** v0.3 在 2026-12-26 用 gflow 生成的 27 张（契符 8、星蚀 4、星券 8、星签 6、牌面匣 1），与生成顺序一致 */
const V3_ART: Record<'jokers' | 'bosses' | 'vouchers' | 'tags' | 'caskets', string[]> = {
  jokers: ['polish', 'inscription', 'short-chapter', 'dawn-dew', 'star-weave', 'lone-stake', 'star-interest', 'resonance'],
  bosses: ['dark-lamp', 'star-leak', 'mute-rite', 'silent-echo'],
  vouchers: ['lingering-interest', 'light-shake', 'merchant-pact', 'broad-pact', 'instrument-voucher', 'full-hand', 'returning-spin', 'extended-battle'],
  tags: ['glean', 'daybreak', 'orbit-trace', 'oracle-heed', 'mutation-drift', 'whet-card'],
  caskets: ['standard'],
};
const V3_ORDER = Object.values(V3_ART).flat();
const V3_FILES = Object.entries(V3_ART).flatMap(([group, keys]) => keys.map((k) => `${group}/${k}.webp`));
/** v0.3 的 27 张在 Flow 项目里的 media id（清单逐张记录必须与之一致） */
const V3_MEDIA: Record<string, string> = {
  polish: 'e5a79564-f9d2-4681-835a-ffed25c0b9a8',
  inscription: '99d86e41-0d6f-40b5-8084-c426464437c9',
  'short-chapter': 'd79c9564-f765-4281-9ca5-4aec7edfd078',
  'dawn-dew': '2a4a6c5c-eeb3-4d39-bf7a-7cd514c1676a',
  'star-weave': '04512210-204e-462f-9b50-dbfbebd20faa',
  'lone-stake': '88b3e254-1686-4b55-83bb-f3a091e579ee',
  'star-interest': '9e7aeab7-8305-4614-955a-9fb22151260a',
  resonance: 'cce6fbb4-4de2-41e0-9d8c-6514ff292d3c',
  'dark-lamp': '8dce7338-a795-4c78-8fcc-f16ed5141d12',
  'star-leak': '11a869bd-2a20-46f1-8cfe-48245a349873',
  'mute-rite': '089369db-2e5f-4164-aa35-1eed383e3f06',
  'silent-echo': '2804b4bf-c4e5-4150-ac6e-b3c43e8b7c63',
  'lingering-interest': '69c39aab-61cf-4b6b-99a6-56cb730e4f66',
  'light-shake': '6774e5a2-8e6c-495f-88aa-cf62d7ee908c',
  'merchant-pact': '067d1ede-0f14-4a90-ac50-b99088fd5af0',
  'broad-pact': '996f46b9-aa92-462c-86a2-6be86c699fcb',
  'instrument-voucher': '7c3e1c30-4d01-4469-a139-be2fb7e16f8d',
  'full-hand': '20974607-1e56-47cc-ae3a-29caea15938f',
  'returning-spin': 'dab785dd-480a-450c-a7eb-066daa4dddf8',
  'extended-battle': '80f73aee-57a8-4127-83a9-f4074d1cb4bb',
  glean: 'b9ff65a6-ec23-46c7-84ed-3a8de1a5d2ce',
  daybreak: '11088e77-4b47-4b4e-ba9d-ed4ef0366e0d',
  'orbit-trace': 'f3840996-2e24-4044-97e2-754170fdc961',
  'oracle-heed': '6c90c02b-7cef-448e-8cd6-906b8ab437f2',
  'mutation-drift': '064e9199-241f-4a67-8f2c-20a8fe846983',
  'whet-card': 'a66a2735-3fdb-4b52-8a6e-03e88ea6fc72',
  standard: '4946bc86-4d31-4d92-8005-c593ed063c61',
};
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
  ...Object.fromEntries(Object.entries(V3_ART).flatMap(([group, keys]) => keys.map((k) => [k, `${group}/${k}.webp`]))),
};
const NEW_PROJECT = 'e0143777-0d2b-4eca-a4db-df7fcdb5f92b';
const OLD_PROJECT = 'caccacfd-b57c-4cbb-8187-d2d22f4683da';
/** 与全部原图相同的提示词模板开头 */
const PROMPT_PREFIX = 'Original digital illustration for an astrology-themed poker roguelite card game';
/** v0.2 占位的过渡期口径（带计数的说法）：不得再出现；「v0.2 占位已全部替换」这类陈述不算 */
const V2_PLACEHOLDER_RESIDUE = /gflow 原图 80|v0\.2 占位 ?\d|v0\.2 的 28 张|web 文件 78 个|35 张占位|程序生成占位（8 张|gen-placeholder-art\.mjs/;
/** v0.3 过渡期的占位口径：换图后任何文件里都不得出现 */
const V3_PLACEHOLDER_RESIDUE = /程序生成占位|程序化占位|gen-placeholder-art|待 gflow 替换|v0\.3 占位|gflow 原图 88 \+|占位 27/;
/** v0.2 的 8 张替换图（已随 dev 并入）在 v0.3 换图中必须原样保留：sha256 锁定 */
const V2_REPLACED_SHA256: Record<string, string> = {
  'caskets/joker.webp': 'f23b3bb379dd56b2af5c69c1c939d23821903f2a504f9a1aff28c086e1550a60',
  'caskets/mutation.webp': '38b442476af8bb7a55a7c0492bf1b3f5fbfe2d57083ecf0ebcb8ad077c0279a9',
  'caskets/oracle.webp': 'f26ea56f03c29e45c3d765706eae675d5ac2b5a1546aa848d3bdbb067d3b0cac',
  'caskets/orbit.webp': '8ebda5abbf747658e0e379be3ae4e3537a0cd403342c2b533e57ce7ceb3b7f2e',
  'consumables/spirit-gather.webp': '876d8baa71fd3e11c6d04abfd9197cdf853b3dc871623ea0d7e8138f1ccdd455',
  'consumables/bounty.webp': 'c4e1258755503b88d597e07316cabe6ab46e1e92b31e1325e784407c6d07b71a',
  'consumables/time-extend.webp': 'b7eaaed572cbd1dc39ae167f5210a39ac44cf2facb1ee9b710dcf20d5ce724b5',
  'consumables/star-mantle.webp': 'b85946e17c8b93300e5de4a83ce1e58a668ab4072f2c39e265c41832ca076b4b',
};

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
const webpFilesIn = (dir: string): string[] =>
  readdirSync(join(GEN, dir))
    .filter((f) => f.endsWith('.webp'))
    .sort();
const walk = (dir: string, base = ''): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name), `${base}${d.name}/`) : [`${base}${d.name}`]));
/** 源码与脚本里的文本文件（用于占位措辞扫描） */
const SOURCE_TEXT_FILES = ['README.md', 'AGENTS.md', 'docs/MECHANICS.md', 'docs/ART_ASSETS.md', 'scripts/derive-art.mjs', ...walk(join(ROOT, 'src')).filter((f) => /\.(?:ts|tsx|css|mjs)$/.test(f)).map((f) => `src/${f}`)];

const isWebp = (rel: string) => {
  const buf = readFileSync(join(GEN, rel));
  return buf.length > 0 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP';
};
const sha256 = (rel: string) => createHash('sha256').update(readFileSync(join(GEN, rel))).digest('hex');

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
  it('115 张全部记为 gflow 原图：逐张记录 115 行序号连续，v0.2 的 36 张与 v0.3 的 27 张依次在册，批次表张数对得上', () => {
    expect(DOC).toContain('gflow 原图 115 张');
    expect(DOC).toContain('v0.2 的 36 张');
    expect(DOC).toContain('v0.3 的 27 张');
    const batches = section('批次与 credits');
    expect([...batches.matchAll(/^\| [^|\n]*v0\.2[^|\n]* \| (\d+) \|/gm)].map((m) => Number(m[1]))).toEqual([12, 12, 4, 4, 4]);
    expect([...batches.matchAll(/^\| [^|\n]*v0\.3[^|\n]* \| (\d+) \|/gm)].map((m) => Number(m[1]))).toEqual([8, 4, 8, 6, 1]);
    const ledger = [...section('逐张记录').matchAll(/^\| (\d+) \| ([\w-]+) \| NARWHAL \|/gm)].map((m) => [Number(m[1]), m[2]] as const);
    expect(ledger.map(([n]) => n)).toEqual(Array.from({ length: 115 }, (_, i) => i + 1));
    expect(ledger.slice(52, 88).map(([, key]) => key)).toEqual([...V2_FIRST_28, ...V2_REPLACED_8]);
    expect(ledger.slice(88).map(([, key]) => key)).toEqual(V3_ORDER);
    expect(section('逐张记录').match(/^\| \d+ \| [\w-]+ \| NARWHAL \| 976 \| 976 \| 0 \|$/gm)).toHaveLength(115);
    // v0.2 占位的过渡期口径不得残留
    expect(DOC).not.toMatch(V2_PLACEHOLDER_RESIDUE);
  });

  it('替换 / 新增的 35 张在文件表里逐张记为 gflow 生成：NARWHAL、media id、生成文件名、1:1、读图结论', () => {
    for (const key of [...V2_REPLACED_8, ...V3_ORDER]) {
      const row = rowOf(relOf(key));
      expect(row, key).not.toBeNull();
      const media = V3_MEDIA[key];
      const idPattern = media ? `\`${media}\`` : '`[0-9a-f-]{36}`';
      expect(row, key).toMatch(new RegExp(`\\| NARWHAL \\| ${idPattern} \\| \`[0-9a-f-]{36}_1\\.jpg\` \\| 1:1 \\| [^|]+ \\|$`));
    }
  });

  it('各有提示词小节：按同一模板，记入新项目与 0 credits', () => {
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
    for (const key of V3_ORDER) {
      const text = promptSection(key);
      expect(text.length, key).toBeGreaterThan(0);
      expect(text, key).toContain('v0.3，2026-12-26');
      expect(text, key).toContain('模型：NARWHAL');
      expect(text, key).toContain(`media id：\`${V3_MEDIA[key]}\``);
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

  it('如实记录 v0.3 换图批：沿用同一项目、逐张 976 → 976、一次 UnexpectedError 停手并经授权续跑、短章缎带符号裁定', () => {
    const text = section('批次与 credits');
    expect(text).toContain('v0.3 换图批（2026-12-26）记录');
    expect(text).toContain(`同名项目 \`${NEW_PROJECT}\``);
    expect(text).toContain('未新建或切换项目');
    expect(text).toContain('UnexpectedError');
    expect(text).toContain('未重试');
    expect(text).toContain('60.1–70.5 秒');
    expect(text).toContain('976 → 976');
    expect(text).toContain('临时图生成脚本已随本批删除');
    const row = rowOf('jokers/short-chapter.webp');
    expect(row).toContain('缎带上有细小的符号状纹样');
    expect(row).toContain('已裁定接受');
  });

  it('最终口径：全部 115 张关键位图均为 gflow 原图，README 与清单一致，web 文件 113 个全部由 gflow 原图派生', () => {
    for (const rel of ['README.md', 'docs/ART_ASSETS.md']) {
      const text = read(rel);
      expect(text, rel).toContain('115 张');
      expect(text, rel).toContain('gflow 原图 115 张');
      expect(text, rel).not.toContain('v0.2 占位 8');
      expect(text, rel).not.toContain('35 张占位');
      expect(text, rel).not.toMatch(V3_PLACEHOLDER_RESIDUE);
    }
    expect(DOC).toContain('web 文件 113 个');
    expect(DOC).not.toMatch(/\n## 程序生成占位/);
  });
});

describe('仓库里的位图', () => {
  it('占位脚本已删除；文档 / 派生脚本 / 样式 / 源码里没有任何占位措辞或过渡期残留', () => {
    expect(existsSync(join(ROOT, 'scripts', 'gen-placeholder-art.mjs'))).toBe(false);
    expect(existsSync(join(ROOT, 'scripts', 'gen-placeholder-art-v03.mjs'))).toBe(false);
    expect(SOURCE_TEXT_FILES.length).toBeGreaterThan(6);
    for (const rel of SOURCE_TEXT_FILES) {
      expect(read(rel), rel).not.toMatch(V2_PLACEHOLDER_RESIDUE);
      expect(read(rel), rel).not.toMatch(V3_PLACEHOLDER_RESIDUE);
    }
  });

  it('public/assets/gen：113 个 gflow 真图逐张登记为 NARWHAL 生成 + v0.7 占位阶段恰好 15 张明确占位图（256×256 非空 WebP），没有草稿或中间图', () => {
    const files = walk(GEN);
    expect(files).toHaveLength(113 + V07_PLACEHOLDERS.length);
    // 占位阶段临时口径：占位图不在 gflow 登记表里，但必须是 256×256 非空 WebP（content-v07-art 替换后恢复）
    expect(files.filter((f) => isPlaceholder(f))).toEqual([...V07_PLACEHOLDERS].sort());
    for (const rel of V07_PLACEHOLDERS) {
      expect(isWebp(rel), rel).toBe(true);
      expect(statSync(join(GEN, rel)).size, rel).toBeGreaterThan(0);
      expect(webpSize(readFileSync(join(GEN, rel))), rel).toEqual({ width: 256, height: 256 });
      expect(rowOf(rel), rel).toBeNull();
    }
    const real = files.filter((f) => !isPlaceholder(f));
    expect(real).toHaveLength(113);
    expect(real.filter((f) => !V3_FILES.includes(f))).toHaveLength(86);
    for (const rel of real) {
      expect(rel, rel).toMatch(/^[\w/-]+\.webp$/);
      expect(isWebp(rel), rel).toBe(true);
      expect(statSync(join(GEN, rel)).size, rel).toBeGreaterThan(0);
      const row = rowOf(rel);
      expect(row, rel).not.toBeNull();
      expect(row, rel).toMatch(/\| NARWHAL \| `[0-9a-f-]{36}` \| `[0-9a-f-]{36}_1\.jpg` \|/);
    }
    // 各目录文件数：公共图 4、契符 44（38 真图 + 6 占位）、星蚀 23（20 + 3）、星仪 38（32 + 6）、星匣 5、星券 8、星签 6
    expect(files.filter((f) => !f.includes('/'))).toEqual(['card-back.webp', 'card-face.webp', 'logo.webp', 'table-bg.webp']);
    expect(webpFilesIn('jokers')).toHaveLength(44);
    expect(webpFilesIn('bosses')).toHaveLength(23);
    expect(webpFilesIn('consumables')).toHaveLength(38);
    expect(webpFilesIn('caskets')).toHaveLength(5);
    expect(webpFilesIn('vouchers')).toHaveLength(8);
    expect(webpFilesIn('tags')).toHaveLength(6);
  });

  it('星仪图（32 张 gflow + v0.7 占位）与 5 张星匣图都存在、非空且为 256×256 WebP，星仪与内容表一一对应', () => {
    const consumables = webpFilesIn('consumables');
    const caskets = webpFilesIn('caskets');
    expect(consumables).toEqual(
      [
        ...Object.keys(REL_OF).filter((k) => relOf(k).startsWith('consumables/')).map((k) => `${k}.webp`),
        ...V07_PLACEHOLDERS.filter((p) => p.startsWith('consumables/')).map((p) => p.replace(/^consumables\//, '')),
      ].sort(),
    );
    expect(caskets).toEqual(['joker', 'mutation', 'oracle', 'orbit', 'standard'].map((k) => `${k}.webp`).sort());
    // 占位阶段：6 张星仪占位图对应的 v0.7 星仪尚未进内容表（content-v07-additions 任务补齐）；真图 32 张与内容表一一对应
    const realConsumables = consumables.filter((f) => !isPlaceholder(`consumables/${f}`));
    expect(new Set(realConsumables.map((f) => f.replace(/\.webp$/, '')))).toEqual(new Set(CONSUMABLES.map((c) => c.id)));
    for (const rel of [...consumables.map((f) => `consumables/${f}`), ...caskets.map((f) => `caskets/${f}`)]) {
      expect(webpSize(readFileSync(join(GEN, rel))), rel).toEqual({ width: 256, height: 256 });
    }
  });
});

describe('v0.3 换图批（27 张，gflow 原图）', () => {
  it('27 张都在仓库里、非空、256×256，清单逐张记为 NARWHAL 生成、credits 0、media id 一致', () => {
    expect(V3_FILES).toHaveLength(27);
    expect(new Set(V3_FILES).size).toBe(27);
    expect(Object.keys(V3_MEDIA).sort()).toEqual([...V3_ORDER].sort());
    for (const key of V3_ORDER) {
      const rel = relOf(key);
      expect(isWebp(rel), rel).toBe(true);
      expect(webpSize(readFileSync(join(GEN, rel))), rel).toEqual({ width: 256, height: 256 });
      expect(rowOf(rel), rel).toContain(`\`${V3_MEDIA[key]}\``);
      expect(section('逐张记录'), key).toMatch(new RegExp(`^\\| \\d+ \\| ${key} \\| NARWHAL \\| 976 \\| 976 \\| 0 \\|$`, 'm'));
    }
  });

  it('27 张都被应用引用：契符/星券/星签与内容表 id 一一对应，星蚀与牌面匣按类型引用', () => {
    expect(new Set(V3_ART.jokers)).toEqual(new Set(JOKERS.map((j) => j.id).filter((id) => V3_ART.jokers.includes(id))));
    expect(JOKERS.map((j) => j.id)).toEqual(expect.arrayContaining(V3_ART.jokers));
    expect(V3_ART.vouchers).toEqual(VOUCHERS.map((v) => v.id));
    expect(V3_ART.tags).toEqual(SKIP_TAGS.map((t) => t.id));
    for (const id of V3_ART.vouchers) expect(ART.voucher(id)).toBe(`assets/gen/vouchers/${id}.webp`);
    for (const id of V3_ART.tags) expect(ART.tag(id)).toBe(`assets/gen/tags/${id}.webp`);
    for (const id of V3_ART.jokers) expect(ART.joker(id)).toBe(`assets/gen/jokers/${id}.webp`);
    for (const id of V3_ART.bosses) expect(ART.boss(id)).toBe(`assets/gen/bosses/${id}.webp`);
    expect(ART.casket('standard')).toBe('assets/gen/caskets/standard.webp');
  });

  it('v0.2 的 8 张替换图在 v0.3 换图中原样保留：sha256 不变、非空、256×256，清单仍记为 NARWHAL 生成', () => {
    for (const key of V2_REPLACED_8) {
      const rel = relOf(key);
      expect(sha256(rel), rel).toBe(V2_REPLACED_SHA256[rel]);
      expect(webpSize(readFileSync(join(GEN, rel))), rel).toEqual({ width: 256, height: 256 });
      expect(rowOf(rel), rel).toContain('NARWHAL');
    }
  });
});
