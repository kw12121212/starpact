// Windows 更新集成测试脚本（scripts/windows-updater-integration.mjs）只能在 Windows 本机实跑（npm run test:updater:win，
// 见 docs/BUILD_WINDOWS.md；v0.6.0 起不再有 GitHub Actions 的 updater integration job）。
// 这里做静态检查，防止在非 Windows 机器上发现不了的低级错误：
//   - 对「返回 Promise 的函数」（async 声明的，或 return 了异步调用的）与常用异步方法的每次调用，
//     前面必须有 await 或 return（曾在 CI 上因漏 await 失败过一次）；
//   - 非 Windows 上必须以明确的退出码拒绝运行；脚本不读取任何密钥、不访问 GitHub。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const SCRIPT = 'scripts/windows-updater-integration.mjs';
/** 常见的异步方法（按方法名匹配链式调用） */
const ASYNC_METHODS = ['launch', 'close', 'evaluate', 'click', 'waitFor', 'innerText', 'getAttribute', 'waitForEvent'];

/** 顶层函数的函数体：从声明到列首的右花括号 */
function functionBodies(source: string): Array<{ name: string; body: string }> {
  const out: Array<{ name: string; body: string }> = [];
  for (const m of source.matchAll(/^(?:async )?function (\w+)\(/gm)) {
    const end = source.indexOf('\n}\n', m.index);
    out.push({ name: m[1]!, body: source.slice(m.index, end < 0 ? undefined : end + 3) });
  }
  return out;
}

/** 返回 Promise 的函数名：async 声明的，加上函数体里 return 了这类函数调用的（迭代到不再增加） */
export function promiseReturningFunctions(source: string): string[] {
  const names = new Set([...source.matchAll(/^async function (\w+)\(/gm)].map((m) => m[1]!));
  const bodies = functionBodies(source);
  for (let pass = 0; pass < 5; pass += 1) {
    let added = false;
    for (const { name, body } of bodies) {
      if (names.has(name)) continue;
      if ([...names].some((known) => new RegExp(`return (?:await )?${known}\\(`).test(body))) {
        names.add(name);
        added = true;
      }
    }
    if (!added) break;
  }
  return [...names];
}

/** 返回「异步调用缺少 await / return」的行（可对任意版本的脚本文本运行） */
export function findMissingAwaits(source: string): string[] {
  const names = [...promiseReturningFunctions(source), ...ASYNC_METHODS];
  const problems: string[] = [];
  source.split(/\r?\n/).forEach((line, index) => {
    // 去掉行尾注释与「入口自调用并接 .catch」的写法（main().catch(...)）
    const code = line.replace(/\/\/.*$/, '').replace(/\b\w+\(\)\.catch\(/, '');
    for (const name of names) {
      const re = new RegExp(`(?<!\\w)(?:\\w+\\.)?${name}\\(`, 'g');
      for (let m = re.exec(code); m !== null; m = re.exec(code)) {
        const before = code.slice(0, m.index).trimEnd();
        if (/function$/.test(before)) continue; // 声明本身不算调用
        if (/\b(await|return)\b[^;]*$/.test(before) || before.endsWith('void')) continue;
        problems.push(`第 ${index + 1} 行：${line.trim()}`);
      }
    }
  });
  return problems;
}

describe('windows-updater-integration 脚本的静态检查', () => {
  const source = readFileSync(SCRIPT, 'utf8');

  it('对返回 Promise 的函数与异步方法的每次调用都有 await 或 return 前缀', () => {
    for (const name of ['main', 'installOld', 'launchInstalled', 'openUpdatePanel', 'waitFor', 'scenarioCorrupted', 'scenarioUpdate', 'killStrayInstances']) {
      expect(source, `脚本应声明函数 ${name}`).toMatch(new RegExp(`^(?:async )?function ${name}\\(`, 'm'));
    }
    expect(promiseReturningFunctions(source)).toEqual(expect.arrayContaining(['main', 'installOld', 'waitFor', 'launchInstalled']));
    expect(findMissingAwaits(source), '异步调用缺少 await / return').toEqual([]);
  });

  it('这项检查能抓到「函数没声明 async 却返回 Promise、调用处没 await」的写法', () => {
    const buggy = [
      'async function waitFor(predicate) {',
      '  return true;',
      '}',
      'function installOld(p) {',
      '  return waitFor(() => true);',
      '}',
      'function syncHelper(p) {',
      '  return p;',
      '}',
      'async function main() {',
      '  const installedExe = installOld("a");',
      '  const ok = await installOld("b");',
      '  const fine = syncHelper("c");',
      '  await page.getByTestId("x").click();',
      '}',
      'main().catch((e) => console.error(e));',
    ].join('\n');
    expect(promiseReturningFunctions(buggy)).toEqual(['waitFor', 'main', 'installOld']);
    expect(findMissingAwaits(buggy)).toEqual(['第 11 行：const installedExe = installOld("a");']);
  });

  it('非 Windows 上以退出码 2 拒绝运行；不读密钥、不访问 GitHub', () => {
    expect(source).toMatch(/if \(!IS_WIN\) \{[\s\S]*?process\.exit\(2\)/);
    expect(source).not.toMatch(/secrets\.|GITHUB_TOKEN|GH_TOKEN|process\.env\.[A-Z_]*(PASSWORD|SECRET|KEYSTORE)/);
    // 模拟给应用看的 GitHub 响应由 updater-feed-server 生成；本脚本自身不向 GitHub 发请求
    expect(source).not.toMatch(/https:[/][/]((api[.])?github[.].com)/);
  });

  it('注释与拒绝运行的提示都指向 Windows 本机的 npm run test:updater:win，不再提已移除的 Actions job', () => {
    expect(source).not.toMatch(/desktop-packages|windows-latest|windows-unsigned/);
    expect(source).toMatch(/test:updater:win/);
    const refusal = /if \(!IS_WIN\) \{[\s\S]*?console\.error\((['"`])([\s\S]*?)\1\)/.exec(source)?.[2] ?? '';
    expect(refusal).toContain('Windows');
    expect(refusal).not.toMatch(/Actions|job/);
  });
});
