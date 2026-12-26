#!/usr/bin/env node
// Android release 产物校验：任一项失败即退出非零并指出原因。
//   aapt2 dump badging → APK 存在、包名 / 应用名 / minSdk / targetSdk / 非 debuggable、versionName 与 package.json 一致
//   apksigner verify   → 签名有效、只有一个签名者、证书不是 Android Debug 调试证书；
//                        设置 STARPACT_ANDROID_EXPECTED_SHA256（签名证书 SHA-256 指纹，公开信息）时逐位比对
// JDK 与 SDK 路径只从环境变量读取，不写进仓库；本脚本不读取也不打印签名密码。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 默认校验 android:build 的 release 产物；QA 或反例测试可用 STARPACT_ANDROID_APK 指定其它 APK 路径
const APK = process.env.STARPACT_ANDROID_APK
  ? path.resolve(process.env.STARPACT_ANDROID_APK)
  : path.join(ROOT, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const IS_WIN = process.platform === 'win32';

const EXPECT = {
  package: 'io.github.kw12121212.starpact',
  label: 'Starpact',
  minSdk: '26',
  targetSdk: '37',
};

// 在 Android SDK 的 build-tools 里找工具（优先最高版本）；也可用环境变量 AAPT2 / APKSIGNER 直接指定路径。
function findBuildTool(name, envName) {
  if (process.env[envName]) return process.env[envName];
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk) return null;
  const bt = path.join(sdk, 'build-tools');
  if (!fs.existsSync(bt)) return null;
  const file = IS_WIN ? `${name}.bat` : name;
  const versions = fs.readdirSync(bt).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).reverse();
  for (const v of versions) {
    const p = path.join(bt, v, file);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function run(tool, args) {
  return spawnSync(tool, args, { encoding: 'utf8', ...(IS_WIN && tool.endsWith('.bat') ? { shell: true } : {}) });
}

const problems = [];
if (!fs.existsSync(APK)) {
  console.error(`[verify-android] FAIL 找不到 APK：${path.relative(ROOT, APK)}（先运行 npm run android:build）`);
  process.exit(1);
}

// 1) 包信息
const aapt2 = findBuildTool('aapt2', 'AAPT2');
if (!aapt2) {
  console.error('[verify-android] FAIL 找不到 aapt2（设置 ANDROID_HOME 或 AAPT2）');
  process.exit(1);
}
const badging = run(aapt2, ['dump', 'badging', APK]);
if (badging.status !== 0) {
  console.error(`[verify-android] FAIL aapt2 dump badging 退出码 ${badging.status}\n${badging.stderr}`);
  process.exit(1);
}
const out = badging.stdout;
const pkg = /package: name='([^']+)'/.exec(out)?.[1];
const label = /application-label:'([^']+)'/.exec(out)?.[1];
// 不同 build-tools 版本字段名为 minSdkVersion 或 sdkVersion
const minSdk = /(?:minSdkVersion|sdkVersion):'([^']+)'/.exec(out)?.[1];
const targetSdk = /targetSdkVersion:'([^']+)'/.exec(out)?.[1];
const versionCode = /versionCode='([^']+)'/.exec(out)?.[1];
const versionName = /versionName='([^']+)'/.exec(out)?.[1];
const debuggable = /application-debuggable/.test(out);
const pkgVersion = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

if (pkg !== EXPECT.package) problems.push(`包名 ${pkg}（应为 ${EXPECT.package}）`);
if (label !== EXPECT.label) problems.push(`应用名 ${label}（应为 ${EXPECT.label}）`);
if (minSdk !== EXPECT.minSdk) problems.push(`minSdk ${minSdk}（应为 ${EXPECT.minSdk}）`);
if (targetSdk !== EXPECT.targetSdk) problems.push(`targetSdk ${targetSdk}（应为 ${EXPECT.targetSdk}）`);
if (debuggable) problems.push('带有 application-debuggable 标志（release 包必须不可调试）');
if (versionName !== pkgVersion) problems.push(`versionName ${versionName}（应与 package.json 一致：${pkgVersion}）`);

// 2) 签名
const apksigner = findBuildTool('apksigner', 'APKSIGNER');
if (!apksigner) {
  console.error('[verify-android] FAIL 找不到 apksigner（设置 ANDROID_HOME 或 APKSIGNER）');
  process.exit(1);
}
const sig = run(apksigner, ['verify', '--verbose', '--print-certs', APK]);
const sigOut = `${sig.stdout || ''}\n${sig.stderr || ''}`;
if (sig.status !== 0) problems.push(`apksigner verify 退出码 ${sig.status}（签名无效或 APK 被改动）`);
const signers = Number(/Number of signers: (\d+)/.exec(sigOut)?.[1]);
// 带密钥轮换时 apksigner 会写成 Signer (minSdkVersion=.., maxSdkVersion=..) #N
const certLines = [...sigOut.matchAll(/^Signer(?: \([^)]*\))? #\d+ certificate DN: (.*)$/gm)].map((m) => m[1].trim());
const sha256s = [
  ...new Set(
    [...sigOut.matchAll(/^Signer(?: \([^)]*\))? #\d+ certificate SHA-256 digest: ([0-9a-fA-F]{64})$/gm)].map((m) => m[1].toLowerCase()),
  ),
];
if (!Number.isInteger(signers) || signers < 1) {
  problems.push('没有读到有效的签名者数量（apksigner 未输出 Number of signers）');
} else if (signers !== 1) {
  problems.push(`签名者数量 ${signers}（应为 1）`);
}
if (certLines.length === 0) problems.push('没有读到签名证书 DN');
if (certLines.some((dn) => /android debug/i.test(dn))) problems.push('签名证书是 Android Debug 调试证书（应为专用 release 证书）');
const expectedSha256 = (process.env.STARPACT_ANDROID_EXPECTED_SHA256 || '').replace(/[^0-9a-f]/gi, '').toLowerCase();
if (expectedSha256) {
  if (sha256s.length !== 1) {
    problems.push('无法唯一确定签名证书 SHA-256，不能与 STARPACT_ANDROID_EXPECTED_SHA256 比对');
  } else if (sha256s[0] !== expectedSha256) {
    problems.push(`签名证书 SHA-256 ${sha256s[0] || '(空)'} 与 STARPACT_ANDROID_EXPECTED_SHA256 不符`);
  }
}

const size = fs.statSync(APK).size;
const badgingLines = out
  .split('\n')
  .filter((l) => /^(package:|minSdkVersion:|sdkVersion:|targetSdkVersion:|application-label:|application-debuggable)/.test(l));
const sigLines = sigOut
  .split('\n')
  .map((l) => l.trim())
  .filter((l) =>
    /^(Verifies|Verified using v[23] scheme|Number of signers:|Signer .*certificate DN:|Signer .*certificate SHA-256 digest:|Signer .*key algorithm:|Signer .*key size)/.test(
      l,
    ),
  );
console.log(`[verify-android] APK ${path.relative(ROOT, APK)} ${(size / 1024 / 1024).toFixed(2)} MB`);
console.log(`  versionCode=${versionCode} versionName=${versionName}（package.json ${pkgVersion}）`);
console.log(badgingLines.map((l) => `  ${l}`).join('\n'));
console.log(sigLines.map((l) => `  ${l}`).join('\n'));
if (problems.length > 0) {
  console.error(`[verify-android] FAIL\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('[verify-android] OK');
