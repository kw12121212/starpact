#!/usr/bin/env node
// Android 产物校验：APK 存在，且 aapt2 dump badging 的包名 / 应用名 / minSdk / targetSdk / debuggable 全部正确。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APK = path.join(ROOT, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');

const EXPECT = {
  package: 'io.github.kw12121212.starpact',
  label: 'Starpact',
  minSdk: '26',
  targetSdk: '37',
};

function findAapt2() {
  if (process.env.AAPT2) return process.env.AAPT2;
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk) return null;
  const bt = path.join(sdk, 'build-tools');
  if (!fs.existsSync(bt)) return null;
  const versions = fs.readdirSync(bt).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).reverse();
  for (const v of versions) {
    const p = path.join(bt, v, 'aapt2');
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const problems = [];
if (!fs.existsSync(APK)) {
  console.error(`[verify-android] FAIL 找不到 APK：${path.relative(ROOT, APK)}（先运行 npm run android:build）`);
  process.exit(1);
}
const aapt2 = findAapt2();
if (!aapt2) {
  console.error('[verify-android] FAIL 找不到 aapt2（设置 ANDROID_HOME 或 AAPT2）');
  process.exit(1);
}
const r = spawnSync(aapt2, ['dump', 'badging', APK], { encoding: 'utf8' });
if (r.status !== 0) {
  console.error(`[verify-android] FAIL aapt2 dump badging 退出码 ${r.status}\n${r.stderr}`);
  process.exit(1);
}
const out = r.stdout;
const pkg = /package: name='([^']+)'/.exec(out)?.[1];
const label = /application-label:'([^']+)'/.exec(out)?.[1];
// 不同 build-tools 版本字段名为 minSdkVersion 或 sdkVersion
const minSdk = /(?:minSdkVersion|sdkVersion):'([^']+)'/.exec(out)?.[1];
const targetSdk = /targetSdkVersion:'([^']+)'/.exec(out)?.[1];
const debuggable = /application-debuggable/.test(out);

if (pkg !== EXPECT.package) problems.push(`包名 ${pkg}（应为 ${EXPECT.package}）`);
if (label !== EXPECT.label) problems.push(`应用名 ${label}（应为 ${EXPECT.label}）`);
if (minSdk !== EXPECT.minSdk) problems.push(`minSdk ${minSdk}（应为 ${EXPECT.minSdk}）`);
if (targetSdk !== EXPECT.targetSdk) problems.push(`targetSdk ${targetSdk}（应为 ${EXPECT.targetSdk}）`);
if (!debuggable) problems.push('缺少 application-debuggable 标志（应为 debug 签名包）');

const size = fs.statSync(APK).size;
const keyLines = out
  .split('\n')
  .filter((l) => /^(package:|minSdkVersion:|sdkVersion:|targetSdkVersion:|application-label:|application-debuggable)/.test(l));
console.log(`[verify-android] APK ${path.relative(ROOT, APK)} ${(size / 1024 / 1024).toFixed(2)} MB`);
console.log(keyLines.map((l) => `  ${l}`).join('\n'));
if (problems.length > 0) {
  console.error(`[verify-android] FAIL\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log('[verify-android] OK');
