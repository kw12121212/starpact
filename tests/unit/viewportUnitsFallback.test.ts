// [req:player-experience#v08-mobile-layout-and-controls]
// 旧 Android WebView（Chromium < 108）不支持 dvh/svh/lvh 这类动态视口单位。v0.4 曾把写法定成「同一规则块先写 vh 回退、紧跟写 dvh」，
// 但 v0.8 试玩（V8-01，专用 AVD WebView 91）实测：值里含 var() 时（如 calc(100dvh - 16px - var(--top-bar-h))），旧内核解析阶段不丢弃
// 这条声明、到计算期才作废，并把同块的 vh 回退一起作废——.round 的 min-height 计算值成了 0px，底栏悬空 135px、出牌上下跳 92–109px。
// 这里对样式表做静态校验（tech: css-viewport-compat#dynamic-viewport-unit-vh-fallback，v0.8 修订）：
//   ① 用到动态视口单位的声明只能出现在 @supports (height: 100dvh) 块内（旧内核忽略整个 @supports 块）；
//   ② 必须有「基础规则」：同一选择器、同一属性、不在任何 @supports 内、值为把单位换成 vh 的等值声明，且排在 @supports 块之前
//      （否则后置的 vh 会在现代浏览器里覆盖 dvh）；
//   ③ @supports 块的外层 @media 条件链必须与基础规则的一致（基础规则在 @media 里时，@supports 也要放进同一个 @media）。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseDeclarations, stripComments, type Declaration } from './cssParse';

export { parseDeclarations, stripComments };
export type { Declaration };

const STYLESHEET = 'src/ui/styles/global.css';
/** 值里的动态视口高度单位（前面必须紧跟数值；用后行断言，替换时不吞掉这个数字） */
const DYNAMIC_UNIT = /(?<=\d)(?:dvh|svh|lvh)\b/;
const DYNAMIC_GLOBAL = /(?<=\d)(?:dvh|svh|lvh)\b/g;
/** 允许承载动态单位的特征查询（只认「支持」形式，且条件就是 100dvh） */
const SUPPORTS_DVH = /^@supports \(\s*height: 100dvh\s*\)$/;

/** 选择器链里从外到内的 @media 条件 */
function mediaChain(path: string[], upTo: number): string {
  return path.slice(0, upTo).filter((p) => p.startsWith('@media')).join(' / ');
}

const where = (d: Declaration) => `第 ${d.line} 行：${[...d.path, `${d.property}: ${d.value}`].join(' { ')}`;

/** 返回「动态视口单位声明不符合 @supports + vh 基础规则」的问题清单（可对任意版本的样式表文本运行） */
export function findDynamicViewportProblems(css: string): string[] {
  const declarations = parseDeclarations(css);
  const problems: string[] = [];
  for (const decl of declarations) {
    if (!DYNAMIC_UNIT.test(decl.value)) continue;
    const selector = decl.path[decl.path.length - 1]!;
    let supportsIdx = -1;
    for (let i = decl.path.length - 1; i >= 0; i -= 1) {
      if (decl.path[i]!.startsWith('@supports')) {
        supportsIdx = i;
        break;
      }
    }
    if (supportsIdx < 0) {
      // 旧写法（同块 vh 紧跟 dvh）也落在这里：含 var() 时旧内核计算期整条失效，vh 回退连带作废
      problems.push(`${where(decl)} 用了动态视口单位但不在 @supports (height: 100dvh) 块内（旧 WebView 91 会作废，含 var() 时连 vh 回退一起失效）`);
      continue;
    }
    if (!SUPPORTS_DVH.test(decl.path[supportsIdx]!)) {
      problems.push(`${where(decl)} 的特征查询不是 @supports (height: 100dvh)`);
      continue;
    }
    if (supportsIdx !== decl.path.length - 2) {
      problems.push(`${where(decl)} 与 @supports 之间不该再嵌套其它条件或规则`);
      continue;
    }
    const expected = decl.value.replace(DYNAMIC_GLOBAL, 'vh');
    const media = mediaChain(decl.path, supportsIdx);
    const base = declarations.filter(
      (b) =>
        b.property === decl.property &&
        b.path[b.path.length - 1] === selector &&
        !b.path.some((p) => p.startsWith('@supports')) &&
        mediaChain(b.path, b.path.length - 1) === media,
    );
    if (base.length === 0) {
      problems.push(`${where(decl)} 找不到基础规则：需要同一 @media 条件（${media || '顶层'}）下、不在 @supports 内的 ${selector} { ${decl.property}: ${expected} }`);
      continue;
    }
    if (!base.some((b) => b.value === expected)) {
      problems.push(`${where(decl)} 的基础规则取值不一致：需要 ${decl.property}: ${expected}，实得 ${[...new Set(base.map((b) => b.value))].join(' / ')}`);
      continue;
    }
    if (!base.some((b) => b.value === expected && b.block < decl.block)) {
      problems.push(`${where(decl)} 的基础规则 ${decl.property}: ${expected} 排在 @supports 块之后，vh 会在现代浏览器里覆盖 dvh`);
    }
  }
  return problems;
}

describe('样式表的动态视口单位只能放在 @supports (height: 100dvh) 内，并以等值 vh 作基础规则', () => {
  const css = readFileSync(STYLESHEET, 'utf8');

  it('global.css 的每个 dvh/svh/lvh 声明都满足 @supports + 同 @media 的等值 vh 基础规则', () => {
    const dynamic = parseDeclarations(css).filter((d) => DYNAMIC_UNIT.test(d.value));
    expect(dynamic.length, '样式表里应仍有动态视口单位声明（确认检查不是空转）').toBeGreaterThanOrEqual(7);
    expect(findDynamicViewportProblems(css)).toEqual([]);
  });

  it('.modal：基础规则写 vh，dvh 版在顶层 @supports (height: 100dvh) 内', () => {
    const modal = parseDeclarations(css).filter((d) => d.path[d.path.length - 1] === '.modal' && d.property === 'max-height');
    expect(modal.map((d) => [d.path.slice(0, -1).join(' / ') || '(顶层)', d.value])).toEqual([
      ['(顶层)', 'calc(100vh - 32px)'],
      ['@supports (height: 100dvh)', 'calc(100dvh - 32px)'],
    ]);
  });

  it('.round：手机竖屏 @media 内的基础规则与 @supports 同在一个 @media (max-width: 900px) 里', () => {
    const round = parseDeclarations(css).filter((d) => d.path[d.path.length - 1] === '.round' && d.property === 'min-height');
    const mobile = round.filter((d) => d.path.some((p) => p.startsWith('@media')));
    expect(mobile.map((d) => [d.path.slice(0, -1).join(' / '), d.value])).toEqual([
      ['@media (max-width: 900px)', '100vh'],
      ['@media (max-width: 900px) / @supports (height: 100dvh)', '100dvh'],
      ['@media (max-width: 900px)', 'calc(100vh - 16px - var(--top-bar-h))'],
      ['@media (max-width: 900px) / @supports (height: 100dvh)', 'calc(100dvh - 16px - var(--top-bar-h))'],
    ]);
  });

  it('这项检查在 v0.6 的写法（同块 vh 紧跟 dvh、只有 dvh、取值不一致）上会失败并指出位置', () => {
    const before = [
      '.overlay {',
      '  position: fixed;',
      '}',
      '/* 修复前：.modal 只有 dvh */',
      '.modal {',
      '  width: min(480px, 100%);',
      '  max-height: calc(100dvh - 32px);',
      '  overflow-y: auto;',
      '}',
      '@media (max-width: 720px) {',
      '  .round { min-height: 100vh; min-height: 100dvh; }',
      '  .panel {',
      '    max-height: calc(100dvh - 8px);',
      '  }',
      '  .other { max-height: calc(100vh - 16px); max-height: calc(100dvh - 32px); }',
      '}',
    ].join('\n');
    const problems = findDynamicViewportProblems(before);
    expect(problems).toHaveLength(4);
    expect(problems[0]).toContain('第 7 行');
    expect(problems[0]).toContain('.modal { max-height: calc(100dvh - 32px)');
    expect(problems[0]).toContain('不在 @supports (height: 100dvh) 块内');
    expect(problems[1]).toContain('第 11 行');
    expect(problems[1]).toContain('@media (max-width: 720px) { .round { min-height: 100dvh');
    expect(problems[2]).toContain('第 13 行');
    expect(problems[2]).toContain('@media (max-width: 720px) { .panel');
    expect(problems[3]).toContain('第 15 行');
    expect(problems[3]).toContain('.other { max-height: calc(100dvh - 32px)');
  });

  it('写进 @supports 但缺基础规则 / @media 条件不一致 / 取值不等 / 基础规则排在后面，都会被指出', () => {
    const noBase = ['@supports (height: 100dvh) {', '  .x { min-height: 100dvh; }', '}'].join('\n');
    expect(findDynamicViewportProblems(noBase)).toEqual([
      expect.stringContaining('找不到基础规则：需要同一 @media 条件（顶层）下、不在 @supports 内的 .x { min-height: 100vh }'),
    ]);

    const mediaMismatch = [
      '@media (max-width: 900px) {',
      '  .y { min-height: calc(100vh - 8px); }',
      '}',
      '@supports (height: 100dvh) {',
      '  .y { min-height: calc(100dvh - 8px); }',
      '}',
    ].join('\n');
    expect(findDynamicViewportProblems(mediaMismatch)).toEqual([
      expect.stringContaining('找不到基础规则：需要同一 @media 条件（顶层）下'),
    ]);

    const valueMismatch = [
      '.z { max-height: calc(100vh - 24px); }',
      '@supports (height: 100dvh) {',
      '  .z { max-height: calc(100dvh - 32px); }',
      '}',
    ].join('\n');
    expect(findDynamicViewportProblems(valueMismatch)).toEqual([
      expect.stringContaining('基础规则取值不一致：需要 max-height: calc(100vh - 32px)，实得 calc(100vh - 24px)'),
    ]);

    const baseAfter = [
      '@supports (height: 100dvh) {',
      '  .w { min-height: 100dvh; }',
      '}',
      '.w { min-height: 100vh; }',
    ].join('\n');
    expect(findDynamicViewportProblems(baseAfter)).toEqual([
      expect.stringContaining('排在 @supports 块之后，vh 会在现代浏览器里覆盖 dvh'),
    ]);

    const wrongQuery = ['@supports not (height: 100dvh) {', '  .v { min-height: 100dvh; }', '}', '.v { min-height: 100vh; }'].join('\n');
    expect(findDynamicViewportProblems(wrongQuery)).toEqual([expect.stringContaining('特征查询不是 @supports (height: 100dvh)')]);
  });

  it('符合新规则的写法通过检查（顶层与 @media 内各一例）', () => {
    const good = [
      '.modal {',
      '  max-height: calc(100vh - 32px);',
      '}',
      '@supports (height: 100dvh) {',
      '  .modal {',
      '    max-height: calc(100dvh - 32px);',
      '  }',
      '}',
      '@media (max-width: 900px) {',
      '  .round {',
      '    min-height: calc(100vh - 16px - var(--top-bar-h));',
      '  }',
      '  @supports (height: 100dvh) {',
      '    .round {',
      '      min-height: calc(100dvh - 16px - var(--top-bar-h));',
      '    }',
      '  }',
      '}',
    ].join('\n');
    expect(findDynamicViewportProblems(good)).toEqual([]);
  });
});

describe('样式表不得用 Android WebView 91 不支持的选择器', () => {
  it('global.css 的选择器里没有 :has()（Chromium < 105 不支持，旧 WebView 上整条规则静默失效；注释里提到不算）', () => {
    const css = readFileSync(STYLESHEET, 'utf8');
    const hits = stripComments(css)
      .split('\n')
      .map((line, i) => ({ line: i + 1, text: line }))
      .filter((l) => /:has\(/.test(l.text));
    expect(hits, hits.map((h) => `第 ${h.line} 行: ${h.text.trim()}`).join('\n')).toEqual([]);
    // 这项检查在修复前的写法上会失败
    expect(stripComments('.joker-row:not(:has(.jcard)) .jslot { }').includes(':has(')).toBe(true);
  });
});
