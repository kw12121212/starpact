// v05-macos-arm64：从 v0.5.0 起 macOS 只出 arm64（Apple Silicon），不再构建或上传 Intel x64。
// 这里守卫三处打包口径：package.json 的构建脚本、desktop-packages 工作流、electron-builder 配置。
// 任何一处把 macOS x64 带回来，或顺手删掉 Windows x64 / 更新集成 job 与更新元数据，都会在这里失败。
// 只读仓库里的文件，不联网、不启动构建。
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
const workflow = readFileSync(join(ROOT, '.github', 'workflows', 'desktop-packages.yml'), 'utf8');
const builder = readFileSync(join(ROOT, 'electron-builder.yml'), 'utf8');

type Block = { head: string; body: string[] };

const stripComment = (line: string): string => line.replace(/\s+#.*$/, '').trimEnd();
const indentOf = (line: string): number => line.length - line.trimStart().length;
const isBlank = (line: string): boolean => stripComment(line).trim() === '';

/** 自 `from` 行起收集缩进严格大于 `parentIndent` 的行，到下一个缩进不深于它的非空行为止。 */
function nested(lines: string[], from: number, parentIndent: number): string[] {
  const out: string[] = [];
  for (const line of lines.slice(from)) {
    if (!isBlank(line) && indentOf(line) <= parentIndent) break;
    out.push(line);
  }
  return out;
}

/** 第一行（去注释、去缩进后）匹配 `pattern` 的键，连同它下方缩进更深的块；找不到返回 null。 */
function findBlock(lines: string[], pattern: RegExp): Block | null {
  const i = lines.findIndex((l) => pattern.test(stripComment(l).trim()));
  if (i < 0) return null;
  return { head: stripComment(lines[i]!).trim(), body: nested(lines, i + 1, indentOf(lines[i]!)) };
}

/** 一个块里的同级列表项（以第一个列表项的缩进为准），每项带上自己的子行。 */
function listItems(block: string[]): Block[] {
  const out: Block[] = [];
  let itemIndent: number | null = null;
  for (let i = 0; i < block.length; i++) {
    const raw = stripComment(block[i]!);
    if (!raw.trimStart().startsWith('- ')) continue;
    if (itemIndent === null) itemIndent = indentOf(raw);
    if (indentOf(raw) === itemIndent) out.push({ head: raw.trim(), body: nested(block, i + 1, itemIndent) });
  }
  return out;
}

/** `key: |` 多行块的各个条目（去注释、去缩进，去掉空行）。 */
function blockList(lines: string[], key: RegExp): string[] {
  return (findBlock(lines, key)?.body ?? []).map((l) => stripComment(l).trim()).filter(Boolean);
}

const text = (block: string[]): string => block.join('\n');
/** 匹配块内（任意缩进的）一整行，如 `line('identity: null')`。 */
const line = (content: string): RegExp => new RegExp(`^\\s*${content}$`, 'm');

const wf = workflow.split('\n');
const jobs = findBlock(wf, /^jobs:$/);
const jobKeys = (jobs?.body ?? [])
  .filter((l) => indentOf(l) === 2 && /^[a-z][\w-]*:$/.test(stripComment(l).trim()))
  .map((l) => stripComment(l).trim().replace(/:$/, ''));
const job = (key: string): Block | null => findBlock(jobs?.body ?? [], new RegExp(`^${key}:$`));
const jobName = (key: string): string | undefined =>
  findBlock(job(key)?.body ?? [], /^name:/)?.head.replace(/^name:\s*/, '');
/** job 里所有 `run:` 命令：`- run: …` 行首形式，以及 `- name: …` 步骤下的 `run:` 子键。 */
const runCommands = (jobBlock: Block | null): string[] =>
  listItems(jobBlock?.body ?? []).flatMap((s) => {
    const inline = s.head.startsWith('- run:') ? [s.head.replace(/^- run:\s*/, '').trim()] : [];
    const child = s.body
      .map((l) => stripComment(l).trim())
      .find((l) => l.startsWith('run:'))
      ?.replace(/^run:\s*/, '')
      .trim();
    return child === undefined ? inline : [...inline, child];
  });
const step = (jobBlock: Block | null, head: string): Block | undefined =>
  listItems(jobBlock?.body ?? []).find((s) => s.head === head);

const eb = builder.split('\n');
const macTargets = listItems(findBlock(findBlock(eb, /^mac:$/)?.body ?? [], /^target:/)?.body ?? []).map((item) => ({
  target: /^- target:\s*(\S+)$/.exec(item.head)?.[1] ?? item.head,
  arch: (item.body.join(' ').match(/arch:\s*\[([^\]]*)\]/)?.[1] ?? '').split(',').map((s) => s.trim()),
}));

describe('macOS is packaged as arm64 only (v05-macos-arm64)', () => {
  it('package.json builds macOS with --mac --arm64 and never asks for x64', () => {
    expect(pkg.scripts['electron:build:mac']).toBe('npm run build && electron-builder --mac --arm64 --publish never');
    expect(Object.values(pkg.scripts).join('\n')).not.toMatch(/--mac[^"&|]*--x64|--x64 --arm64/);
    // Windows 仍是 x64
    expect(pkg.scripts['electron:build:win']).toBe('npm run build && electron-builder --win --x64 --publish never');
  });

  it('electron-builder pins the mac targets to dmg and zip on arm64', () => {
    const mac = findBlock(eb, /^mac:$/);
    expect(mac).not.toBeNull();
    expect(macTargets).toEqual([
      { target: 'dmg', arch: ['arm64'] },
      { target: 'zip', arch: ['arm64'] },
    ]);
    expect(text(mac?.body ?? [])).not.toMatch(/x64/);
    expect(text(mac?.body ?? [])).toMatch(/artifactName: Starpact-\$\{version\}-macos-\$\{arch\}\.\$\{ext\}/);
    // 不签名、不公证、不产更新元数据
    const macText = text(mac?.body ?? []);
    expect(macText).toMatch(line('identity: null'));
    expect(macText).toMatch(line('hardenedRuntime: false'));
    expect(macText).toMatch(line('gatekeeperAssess: false'));
    expect(macText).not.toMatch(/^\s*publish:/m);
    // Windows 段未被改动
    const winText = text(findBlock(eb, /^win:$/)?.body ?? []);
    expect(winText).toMatch(/- nsis/);
    expect(winText).toMatch(/- zip/);
    expect(winText).toMatch(/artifactName: Starpact-\$\{version\}-windows-\$\{arch\}\.\$\{ext\}/);
    expect(text(findBlock(eb, /^nsis:$/)?.body ?? [])).toMatch(/windows-\$\{arch\}-setup/);
  });

  it('the desktop-packages workflow builds and uploads arm64 macOS only', () => {
    // 三个 job 都在，macOS job 用新名字，旧名不复存在
    expect([...jobKeys].sort()).toEqual(['macos', 'windows', 'windows-updater-integration']);
    expect(jobName('macos')).toBe('macOS arm64 (unsigned)');
    expect(jobName('windows')).toBe('Windows x64 (unsigned)');
    expect(jobName('windows-updater-integration')).toBe('Windows updater integration (unsigned)');
    expect(workflow).not.toMatch(/x64 \+ arm64/);
    expect(workflow).not.toMatch(/macos-x64/);

    const macos = job('macos');
    expect(macos).not.toBeNull();
    const macosText = text(macos?.body ?? []);
    expect(macosText).toMatch(line('runs-on: macos-latest'));
    expect(runCommands(macos)).toContain('npx electron-builder --mac --arm64 --publish never');
    expect(macosText).not.toMatch(/--x64/);
    expect(macosText).toMatch(/CSC_IDENTITY_AUTO_DISCOVERY: "false"/);
    expect(macosText).not.toMatch(/CSC_LINK|CSC_KEY_PASSWORD|notariz|codesign|apple-id/i);

    // macos-unsigned 只上传 arm64 的 dmg 与 zip，缺文件即失败
    const upload = step(macos, '- name: Upload macos-unsigned');
    expect(upload).toBeDefined();
    const uploadText = text(upload?.body ?? []);
    expect(uploadText).toMatch(line('name: macos-unsigned'));
    expect(blockList(upload?.body ?? [], /^path:/)).toEqual([
      'release/Starpact-*-macos-arm64.dmg',
      'release/Starpact-*-macos-arm64.zip',
    ]);
    expect(uploadText).toMatch(line('if-no-files-found: error'));
  });

  it('the Windows x64 job, the updater integration job and the triggers are untouched', () => {
    const windows = job('windows');
    expect(runCommands(windows)).toContain('npx electron-builder --win --x64 --publish never');
    const upload = step(windows, '- name: Upload windows-unsigned');
    expect(blockList(upload?.body ?? [], /^path:/)).toEqual([
      'release/Starpact-*-windows-x64-setup.exe',
      'release/Starpact-*-windows-x64.zip',
      'release/latest.yml',
      'release/*.blockmap',
    ]);
    expect(text(upload?.body ?? [])).toMatch(line('if-no-files-found: error'));

    expect(runCommands(job('windows-updater-integration'))).toContain('npm run test:updater:win');

    const on = findBlock(wf, /^on:$/);
    const onText = text(on?.body ?? []);
    expect(onText).toMatch(/branches: \['\*\*'\]/);
    expect(onText).toMatch(/tags: \['v\*'\]/);
    expect(onText).toMatch(/workflow_dispatch:/);
    expect(text(findBlock(on?.body ?? [], /^push:/)?.body ?? [])).toMatch(/electron-builder\.yml/);
  });
});
