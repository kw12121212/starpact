// 单测用的轻量 CSS 解析（无第三方依赖）：把样式表拆成「规则块 → 选择器 / 外层条件 / 声明」，供样式结构守卫使用。
// 只需覆盖本项目 global.css 的写法（普通规则与 @media / @supports 嵌套、逗号选择器列表、注释）。

/** 去掉注释但保留行号（注释内容换成空白，换行保留） */
export function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
}

export interface Declaration {
  /** 所在规则块的标识：最内层左花括号在原文中的位置 */
  block: number;
  /** 选择器链（含 @media / @supports 等条件），由外到内；最后一项是选择器 */
  path: string[];
  property: string;
  value: string;
  /** 1 起始的行号 */
  line: number;
}

export interface Rule {
  /** 规则块标识（最内层左花括号位置） */
  block: number;
  /** 外层条件（@media / @supports 等），由外到内 */
  parents: string[];
  /** 规范化空白后的选择器列表（逗号分隔的原样文本） */
  selector: string;
  /** 属性 → 值（同一块内后者覆盖前者） */
  decls: Record<string, string>;
  /** 1 起始的行号（块内第一条声明） */
  line: number;
}

/** 解析出规则块里的每条声明（选择器与 @ 规则的条件部分不算声明） */
export function parseDeclarations(css: string): Declaration[] {
  const text = stripComments(css);
  const blockOf = new Int32Array(text.length).fill(-1);
  const pathOf = new Map<number, string[]>();
  const stack: Array<{ prelude: string; brace: number }> = [];
  let preludeStart = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '{') {
      const prelude = text.slice(preludeStart, i).trim().replace(/\s+/g, ' ');
      stack.push({ prelude, brace: i });
      pathOf.set(i, stack.map((s) => s.prelude));
      preludeStart = i + 1;
    } else if (ch === '}') {
      stack.pop();
      preludeStart = i + 1;
    } else if (stack.length > 0) {
      blockOf[i] = stack[stack.length - 1]!.brace;
    }
  }
  const out: Declaration[] = [];
  // 属性名含自定义属性（--ink-2 这类带数字的也要认）
  const declaration = /([A-Za-z-][A-Za-z0-9-]*)\s*:\s*([^;{}]*)\s*;/g;
  let line = 1;
  let scanned = 0;
  for (const m of text.matchAll(declaration)) {
    const at = m.index ?? 0;
    for (; scanned < at; scanned += 1) if (text[scanned] === '\n') line += 1;
    const block = blockOf[at] ?? -1;
    if (block < 0) continue; // 顶层 @ 语句（如 @charset）里的冒号不是声明
    out.push({ block, path: pathOf.get(block) ?? [], property: m[1]!.toLowerCase(), value: m[2]!.trim().replace(/\s+/g, ' '), line });
  }
  return out;
}

/** 按规则块归并声明 */
export function parseRules(css: string): Rule[] {
  const rules = new Map<number, Rule>();
  for (const d of parseDeclarations(css)) {
    let rule = rules.get(d.block);
    if (!rule) {
      rule = { block: d.block, parents: d.path.slice(0, -1), selector: d.path[d.path.length - 1] ?? '', decls: {}, line: d.line };
      rules.set(d.block, rule);
    }
    rule.decls[d.property] = d.value;
  }
  return [...rules.values()].sort((a, b) => a.block - b.block);
}

export const MOBILE = '@media (max-width: 900px)';

export interface RuleFilter {
  /** 选择器列表里必须含有这个完整选择器（逗号分隔后的某一项，忽略空白） */
  selector: string;
  /** 外层条件必须恰好等于这串（由外到内用 " / " 连接）；不传表示顶层（没有任何 @ 条件） */
  parents?: string;
}

const selectorItems = (selector: string): string[] => selector.split(',').map((s) => s.trim().replace(/\s+/g, ' '));

/** 找出符合条件的规则块（选择器列表含该项、外层条件一致） */
export function findRules(css: string, filter: RuleFilter): Rule[] {
  const want = filter.parents ?? '';
  return parseRules(css).filter((r) => selectorItems(r.selector).includes(filter.selector) && r.parents.join(' / ') === want);
}

/** 某个选择器在某组外层条件下的声明；找不到返回 undefined */
export function declsOf(css: string, selector: string, parents = ''): Record<string, string> | undefined {
  return findRules(css, { selector, parents })[0]?.decls;
}

/** 顶层 :root 里定义的 CSS 自定义属性（--x: value） */
export function rootVars(css: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of parseRules(css)) {
    if (r.selector !== ':root') continue;
    for (const [k, v] of Object.entries(r.decls)) if (k.startsWith('--')) out[k] = v;
  }
  return out;
}

/** #rrggbb → [r, g, b]；解析失败返回 null */
export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** WCAG 相对亮度与对比度 */
export function luminance([r, g, b]: [number, number, number]): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** rgba(r, g, b, a) 叠在不透明底色上的结果 */
export function composite(over: [number, number, number, number], under: [number, number, number]): [number, number, number] {
  const a = over[3];
  return [0, 1, 2].map((i) => Math.round(over[i]! * a + under[i]! * (1 - a))) as [number, number, number];
}

export function parseRgba(text: string): [number, number, number, number] | null {
  const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/.exec(text.trim());
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
}
