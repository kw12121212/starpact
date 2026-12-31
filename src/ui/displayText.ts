// 展示层文本修饰（v06）：只影响渲染，不进内容表 / ID / 存档。
// Linux 无头 Chromium 与 Android WebView 没有英文连字符词典，hyphens: auto 不会断词，overflow-wrap: anywhere 又会把
// Stockpile 断成 Stockpil / e。这里给已知的长英文单词注入显式软连字符 U+00AD：窄宽下带连字符断行，宽屏下不可见。
const SOFT_HYPHEN = '\u00AD';

/** 需要断点的英文长单词（内容表里 ≥9 个字母的词） */
const BREAK_POINTS: Readonly<Record<string, string>> = {
  // v0.7 牌组 / 难度英文名（≥9 字母需断点；Headwind 8 字母一并加，避免窄列硬拆）
  Headstart: `Head${SOFT_HYPHEN}start`,
  // fix-v07-release-checks：390 宽下「Star Condense」被裁——两词各 <9 字母但并排放不下；守卫扩到 ≥8 字母后补齐全部内容英文名
  Condense: `Con${SOFT_HYPHEN}dense`,
  // 7 字母的 v0.7 新名也补断点，360 宽下「Star Engrave」「Heavy Shackle」可断行
  Engrave: `En${SOFT_HYPHEN}grave`,
  Shackle: `Shack${SOFT_HYPHEN}le`,
  Eclipse: `E${SOFT_HYPHEN}clipse`,
  Amethyst: `Am${SOFT_HYPHEN}ethyst`,
  Colossus: `Co${SOFT_HYPHEN}los${SOFT_HYPHEN}sus`,
  Fourfold: `Four${SOFT_HYPHEN}fold`,
  Interest: `In${SOFT_HYPHEN}ter${SOFT_HYPHEN}est`,
  Minstrel: `Min${SOFT_HYPHEN}strel`,
  Stardust: `Star${SOFT_HYPHEN}dust`,
  Withered: `With${SOFT_HYPHEN}ered`,
  Headwind: `Head${SOFT_HYPHEN}wind`,
  Standard: `Stan${SOFT_HYPHEN}dard`,
  Inscription: `In${SOFT_HYPHEN}scrip${SOFT_HYPHEN}tion`,
  Instrument: `In${SOFT_HYPHEN}stru${SOFT_HYPHEN}ment`,
  Afterglow: `Af${SOFT_HYPHEN}ter${SOFT_HYPHEN}glow`,
  Stockpile: `Stock${SOFT_HYPHEN}pile`,
  Resonance: `Reso${SOFT_HYPHEN}nance`,
  Lingering: `Lin${SOFT_HYPHEN}ger${SOFT_HYPHEN}ing`,
  Returning: `Re${SOFT_HYPHEN}turn${SOFT_HYPHEN}ing`,
  // fix-v08-reverify N-06：360 英文 5 契符同排时卡宽只有 ~60px，名字条放不下「Cadence」整词（铁匠实测超出 5.8px）；Ca·dence 是合法断点。
  // 无头 Chromium 的系统字体下超出的换成「Short Chapter」的 Chapter，一并补上（chap·ter）
  Cadence: `Cad${SOFT_HYPHEN}ence`,
  Chapter: `Chap${SOFT_HYPHEN}ter`,
  // v0.9 内容扩充：新英文名里 ≥8 字母的词（360 宽 5 契符同排时卡宽 ~60px）
  Afternote: `Af${SOFT_HYPHEN}ter${SOFT_HYPHEN}note`,
  Lampkeeper: `Lamp${SOFT_HYPHEN}keep${SOFT_HYPHEN}er`,
  Reflection: `Re${SOFT_HYPHEN}flec${SOFT_HYPHEN}tion`,
  Celestial: `Ce${SOFT_HYPHEN}les${SOFT_HYPHEN}tial`,
  Starcrown: `Star${SOFT_HYPHEN}crown`,
  Nightfall: `Night${SOFT_HYPHEN}fall`,
  Flamehue: `Flame${SOFT_HYPHEN}hue`,
  Offering: `Of${SOFT_HYPHEN}fer${SOFT_HYPHEN}ing`,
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
