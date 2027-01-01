// v05-macos-arm64 + v06-local-desktop-builds：从 v0.5.0 起 macOS 只出 arm64（Apple Silicon），不再构建或上传 Intel x64；
// 从 v0.6.0 起 Windows / macOS 桌面包全部改为本地构建，仓库不再保留 GitHub Actions 打包 / 上传 / updater 集成 workflow。
// 这里守卫四处打包口径：package.json 的构建脚本、electron-builder 配置、.github 下无桌面包 workflow、本地构建文档与 README。
// 任何一处把 macOS x64 带回来、把 Actions 打包 workflow 放回仓库、或让文档 / README 再称桌面包由 GitHub Actions 构建，都会在这里失败。
// 只读仓库里的文件，不联网、不启动构建。
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
const builder = read('electron-builder.yml');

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

const text = (block: string[]): string => block.join('\n');
/** 匹配块内（任意缩进的）一整行，如 `line('identity: null')`。 */
const line = (content: string): RegExp => new RegExp(`^\\s*${content}$`, 'm');

const eb = builder.split('\n');
const macTargets = listItems(findBlock(findBlock(eb, /^mac:$/)?.body ?? [], /^target:/)?.body ?? []).map((item) => ({
  target: /^- target: (\S+)$/.exec(item.head)?.[1] ?? item.head,
  arch: (item.body.join(' ').match(/arch: \[([^\]]*)\]/)?.[1] ?? '').split(',').map((s) => s.trim()),
}));

/** `.github` 下全部 YAML 文件（递归；目录不存在则为空） */
function workflowFiles(dir: string, base = '.github/'): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? workflowFiles(join(dir, d.name), `${base}${d.name}/`) : /\.ya?ml$/i.test(d.name) ? [`${base}${d.name}`] : [],
  );
}
const workflows = workflowFiles(join(ROOT, '.github'));
/** 打包 / 上传桌面包 / 跑 Windows updater 集成的 workflow 特征 */
// （不用 `:\s` 这类写法：扫描器会把「字母:\」当成 Windows 盘符绝对路径）
const PACKAGING_JOB = /electron-builder|npm run electron:build|test:updater:win|upload-artifact|runs-on:[ \t]*(windows|macos)|Starpact-[^ ]*(dmg|exe|AppImage)/;

describe('macOS is packaged as arm64 only (v05-macos-arm64)', () => {
  it('package.json builds macOS with --mac --arm64 and never asks for x64', () => {
    expect(pkg.scripts['electron:build:mac']).toBe('npm run build && electron-builder --mac --arm64 --publish never');
    expect(Object.values(pkg.scripts).join('\n')).not.toMatch(/--mac[^"&|]*--x64|--x64 --arm64/);
    // Windows 仍是 x64
    expect(pkg.scripts['electron:build:win']).toBe('npm run build && electron-builder --win --x64 --publish never');
    // 所有 electron-builder 命令都不自动上传
    for (const [name, cmd] of Object.entries(pkg.scripts)) if (/electron:build/.test(name)) expect(cmd, name).toContain('--publish never');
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
    // Windows 段：NSIS + zip、未签名（不校验发布者签名）、只产 latest.yml
    const winText = text(findBlock(eb, /^win:$/)?.body ?? []);
    expect(winText).toMatch(/- nsis/);
    expect(winText).toMatch(/- zip/);
    expect(winText).toMatch(/artifactName: Starpact-\$\{version\}-windows-\$\{arch\}\.\$\{ext\}/);
    expect(winText).toMatch(line('verifyUpdateCodeSignature: false'));
    expect(winText).toMatch(/provider: github/);
    expect(text(findBlock(eb, /^nsis:$/)?.body ?? [])).toMatch(/artifactName: Starpact-\$\{version\}-windows-\$\{arch\}-setup\.\$\{ext\}/);
    // Linux 仍产 AppImage + latest-linux.yml
    expect(text(findBlock(eb, /^linux:$/)?.body ?? [])).toMatch(/artifactName: Starpact-\$\{version\}-linux-x86_64\.\$\{ext\}/);
  });
});

describe('desktop packages are built locally (v06-local-desktop-builds)', () => {
  it('the desktop-packages workflow is gone and no workflow builds, uploads or integration-tests desktop packages', () => {
    expect(existsSync(join(ROOT, '.github', 'workflows', 'desktop-packages.yml')), 'desktop-packages.yml 必须已删除').toBe(false);
    for (const rel of workflows) expect(read(rel), rel).not.toMatch(PACKAGING_JOB);
  });

  it('comments in the builder config, the updater policy and the Windows integration script point to the local run, not to Actions', () => {
    for (const rel of ['electron-builder.yml', 'electron/updater-policy.cjs', 'scripts/windows-updater-integration.mjs']) {
      expect(read(rel), rel).not.toMatch(/desktop-packages|windows-latest|macos-latest|windows-unsigned|macos-unsigned/);
    }
    expect(builder).toMatch(/docs\/BUILD_WINDOWS\.md/);
    expect(builder).toMatch(/docs\/BUILD_MACOS\.md/);
    expect(read('electron/updater-policy.cjs')).toMatch(/test:updater:win/);
    expect(read('scripts/windows-updater-integration.mjs')).toMatch(/test:updater:win/);
  });

  it('docs/BUILD_WINDOWS.md gives the verified local Windows build: env, commands, artifacts, metadata, updater gate, unsigned disclosure', () => {
    const doc = read('docs/BUILD_WINDOWS.md');
    for (const needle of ['npm ci', 'npm run build', 'npm run electron:build:win', 'windows-x64-setup.exe', 'windows-x64.zip', 'latest.yml', 'blockmap', 'test:updater:win', '未签名', 'Authenticode', 'NotSigned', 'SmartScreen', 'PowerShell', 'sha512']) {
      expect(doc, needle).toContain(needle);
    }
    expect(doc).toMatch(/release[/\\]/);
    expect(doc).toMatch(/%USERPROFILE%|%ProgramFiles%/);
    // 直连 GitHub 超时时的镜像兜底（本机实测需要）与实跑记录
    expect(doc).toMatch(/ELECTRON_MIRROR/);
    expect(doc).toMatch(/ELECTRON_BUILDER_BINARIES_MIRROR/);
    expect(doc).toMatch(/实跑记录/);
    expect(doc).toMatch(/test:updater:win[^\n]*PASS|PASS[^\n]*test:updater:win/);
    expect(doc).toMatch(/NotSigned/);
    expect(doc).not.toMatch(/待本轮|待 .*实测/);
  });

  it('docs/BUILD_MACOS.md gives the Apple Silicon local build and records the verified MacBook run', () => {
    const doc = read('docs/BUILD_MACOS.md');
    for (const needle of ['npm ci', 'npm run build', 'npm run electron:build:mac', 'arm64', '.dmg', '.zip', '未签名', '公证', 'Gatekeeper', 'v0.6.0', 'Command Line Tools', 'Apple Developer']) {
      expect(doc, needle).toContain(needle);
    }
    expect(doc).not.toMatch(/待 MacBook 实测|未在 Mac 上实测|尚未在 Mac 上实测/);
    expect(doc).toMatch(/## 已验证/);
    for (const needle of ['macOS 27.2.1', 'v24.13.0', 'npm 11.17.0', '125,500,755', '121,458,256', 'aeecbbf0f6bee8cb82a364c14e0cdb8b266294d0ff40ea4a80e7f5cf406cef52', 'a8fff7b8f672a3bd441d299b77ea0b5f0bf0644ac6b4f32d9f8ceaf15818489a', 'v0.7.0', '125,728,726', '121,648,851', 'f31b9f95c3343c1176c3dfe93ebc5d70e554aaf054979f617f397351e1a3fd12', 'ff27c1a752b6f169844d6ba158d5e5d08d3940a8d5df4200c3ca55704e820986', 'v0.8.0', '125,730,462', '121,651,055', '92d9152c6b8a5fda1a58709573a0e39ab228561c00b9ec786d86687e89d38425', 'eb1f130b72f8e379aece342ecec2fb139afb47f4b8ecf3df5dfdc03d7d1ace3c', 'ELECTRON_CACHE hit', 'v0.9.0', '126,143,678', '122,047,639', '1bb5decb245052fdeb4176d482f36048145562a4bfeb360592f5d46804236646', 'c9603c95a338f3619c0e540eb6b7304802a2fa3e55f52af3451183619e48e9f1']) {
      expect(doc, needle).toContain(needle);
    }
    expect(doc).not.toMatch(/--x64/);
    expect(doc).toMatch(/不产更新元数据|不生成更新元数据/);
  });

  it('README links both local-build docs, says desktop packages are built locally, and no longer credits GitHub Actions', () => {
    const readme = read('README.md');
    expect(readme).toContain('docs/BUILD_WINDOWS.md');
    expect(readme).toContain('docs/BUILD_MACOS.md');
    expect(readme).toContain('本地构建');
    expect(readme).not.toMatch(/macOS 文档尚未在 Mac 上实测|等 MacBook 首次构建后补记/);
    expect(readme).toContain('未签名');
    expect(readme).toContain('4 个产品资产');
    expect(readme).toContain('test:updater:win');
    expect(readme).not.toMatch(/由 GitHub Actions 构建|GitHub Actions（未签名）|desktop-packages|windows-unsigned|macos-unsigned|windows-latest|macos-latest/);
    // 平台表：Windows 与 macOS 两行都写本地构建并链接文档
    const tableRow = (platform: string): string => readme.split('\n').find((l) => l.startsWith(`| ${platform} |`)) ?? '';
    for (const platform of ['Windows x64', 'macOS arm64（Apple Silicon）']) {
      const row = tableRow(platform);
      expect(row, platform).toContain('本地');
      expect(row, platform).toMatch(/docs\/BUILD_(WINDOWS|MACOS)\.md/);
      expect(row, platform).not.toMatch(/GitHub Actions/);
    }
  });

  it('no local-machine absolute paths in the docs or README (/home, /Users, drive letter + backslash)', () => {
    for (const rel of ['README.md', 'docs/BUILD_WINDOWS.md', 'docs/BUILD_MACOS.md']) {
      expect(read(rel), rel).not.toMatch(/\/ho[m]e\/|\/Use[r]s\/|[A-Za-z]:\\/);
    }
  });
});
