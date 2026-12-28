// 旧 Android WebView（Chromium < 108）不支持 dvh/svh/lvh 这类动态视口单位：一条声明若只写了 dvh，
// 旧 WebView 会把整条声明当作无效丢弃。专用 AVD（WebView 91）上 .modal 曾因此失去 max-height，
// 设置/更新弹层高出视口且无法滚动、关闭按钮被裁出视口（v04-auto-update：fix-settings-modal-old-webview）。
// 这里对样式表做静态校验：每个用到动态视口单位的声明，同一条规则块里前一条同属性声明必须是
//「把单位换成 vh 的等值回退」，且回退自己不能再用动态单位——旧 WebView 用回退值，新浏览器用后置的 dvh 覆盖。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const STYLESHEET = 'src/ui/styles/global.css';
/** 值里的动态视口高度单位（前面必须紧跟数值；用后行断言，替换时不吞掉这个数字） */
const DYNAMIC_UNIT = /(?<=\d)(?:dvh|svh|lvh)\b/;
const DYNAMIC_GLOBAL = /(?<=\d)(?:dvh|svh|lvh)\b/g;

export interface Declaration {
  /** 所在规则块的标识：最内层左花括号在原文中的位置 */
  block: number;
  /** 选择器链（含 @media 等条件），由外到内 */
  path: string[];
  property: string;
  value: string;
  /** 1 起始的行号 */
  line: number;
}

/** 去掉注释但保留行号（注释内容换成空白，换行保留） */
function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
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
  const declaration = /([A-Za-z-]+)\s*:\s*([^;{}]*)\s*;/g;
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

/** 返回「动态视口单位声明缺少等值 vh 回退」的问题清单（可对任意版本的样式表文本运行） */
export function findMissingVhFallbacks(css: string): string[] {
  const declarations = parseDeclarations(css);
  const problems: string[] = [];
  for (let i = 0; i < declarations.length; i += 1) {
    const decl = declarations[i]!;
    if (!DYNAMIC_UNIT.test(decl.value)) continue;
    const expected = decl.value.replace(DYNAMIC_GLOBAL, 'vh');
    const where = `第 ${decl.line} 行：${[...decl.path, `${decl.property}: ${decl.value}`].join(' { ')}`;
    let previous: Declaration | undefined;
    for (let j = i - 1; j >= 0; j -= 1) {
      const candidate = declarations[j]!;
      if (candidate.block !== decl.block) break; // 同一规则块的声明在文本里连续
      if (candidate.property === decl.property) {
        previous = candidate;
        break;
      }
    }
    if (previous === undefined) {
      problems.push(`${where} 用了动态视口单位，但同一规则块里前面没有 ${decl.property}: ${expected} 的 vh 回退`);
    } else if (DYNAMIC_UNIT.test(previous.value)) {
      problems.push(`${where} 前一条同属性声明仍是动态视口单位（${previous.value}），不是 vh 回退`);
    } else if (previous.value !== expected) {
      problems.push(`${where} 前面的回退是 ${decl.property}: ${previous.value}，与等值的 ${decl.property}: ${expected} 不一致`);
    }
  }
  return problems;
}

describe('样式表的动态视口单位必须有 vh 回退', () => {
  const css = readFileSync(STYLESHEET, 'utf8');

  it('每个 dvh/svh/lvh 声明的前一条同属性声明都是等值的 vh 回退', () => {
    const dynamic = parseDeclarations(css).filter((d) => DYNAMIC_UNIT.test(d.value));
    expect(dynamic.length, '样式表里应仍有动态视口单位声明（确认检查不是空转）').toBeGreaterThanOrEqual(7);
    expect(findMissingVhFallbacks(css)).toEqual([]);
  });

  it('.modal 的 max-height 先写 vh 回退、再写 dvh', () => {
    const modal = parseDeclarations(css).filter((d) => d.path[d.path.length - 1] === '.modal' && d.property === 'max-height');
    expect(modal.map((d) => d.value)).toEqual(['calc(100vh - 32px)', 'calc(100dvh - 32px)']);
  });

  it('这项检查在修复前的写法上会失败并指出 .modal', () => {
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
    const problems = findMissingVhFallbacks(before);
    expect(problems).toHaveLength(3);
    expect(problems[0]).toContain('第 7 行');
    expect(problems[0]).toContain('.modal { max-height: calc(100dvh - 32px)');
    expect(problems[0]).toContain('calc(100vh - 32px)');
    expect(problems[1]).toContain('第 13 行');
    expect(problems[1]).toContain('@media (max-width: 720px) { .panel');
    expect(problems[2]).toContain('第 15 行');
    expect(problems[2]).toContain('与等值的 max-height: calc(100vh - 32px) 不一致');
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
