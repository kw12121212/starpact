// 展示层文本修饰（v06）：只影响渲染，不进内容表 / ID / 存档。
// Linux 无头 Chromium 与 Android WebView 没有英文连字符词典，hyphens: auto 不会断词，overflow-wrap: anywhere 又会把
// Stockpile 断成 Stockpil / e。这里给已知的长英文单词注入显式软连字符 U+00AD：窄宽下带连字符断行，宽屏下不可见。
const SOFT_HYPHEN = '\u00AD';

/** 需要断点的英文长单词（内容表里 ≥9 个字母的词） */
const BREAK_POINTS: Readonly<Record<string, string>> = {
  // v0.7 牌组 / 难度英文名（≥9 字母需断点；Headwind 8 字母一并加，避免窄列硬拆）
  Headstart: `Head${SOFT_HYPHEN}start`,
  Headwind: `Head${SOFT_HYPHEN}wind`,
  Standard: `Stan${SOFT_HYPHEN}dard`,
  Inscription: `In${SOFT_HYPHEN}scrip${SOFT_HYPHEN}tion`,
  Instrument: `In${SOFT_HYPHEN}stru${SOFT_HYPHEN}ment`,
  Afterglow: `Af${SOFT_HYPHEN}ter${SOFT_HYPHEN}glow`,
  Stockpile: `Stock${SOFT_HYPHEN}pile`,
  Resonance: `Reso${SOFT_HYPHEN}nance`,
  Lingering: `Lin${SOFT_HYPHEN}ger${SOFT_HYPHEN}ing`,
  Returning: `Re${SOFT_HYPHEN}turn${SOFT_HYPHEN}ing`,
};

/** 给名字里的长英文单词注入软连字符（按空格分词，其它词原样） */
export function softHyphens(name: string): string {
  return name
    .split(' ')
    .map((word) => BREAK_POINTS[word] ?? word)
    .join(' ');
}

/** 去掉软连字符（文本比对、可访问名称、导出用） */
export function stripSoftHyphens(text: string): string {
  return text.split(SOFT_HYPHEN).join('');
}
