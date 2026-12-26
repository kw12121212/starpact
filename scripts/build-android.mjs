#!/usr/bin/env node
// Android release 构建：npm run build → cap sync android → Gradle wrapper assembleRelease（release 签名）。
// JDK 与 SDK 路径只从环境变量 JAVA_HOME / ANDROID_HOME（或 ANDROID_SDK_ROOT）读取，不写进仓库。
// Release 签名只从环境变量读取（STARPACT_ANDROID_KEYSTORE、STARPACT_ANDROID_KEYSTORE_PASSWORD、
// STARPACT_ANDROID_KEY_ALIAS、STARPACT_ANDROID_KEY_PASSWORD）：缺失任一项直接失败，绝不回退 debug 签名；
// 本脚本不打印任何环境变量的值。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ANDROID = path.join(ROOT, 'android');
const APK = path.join(ANDROID, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const SIGNING_ENV = ['STARPACT_ANDROID_KEYSTORE', 'STARPACT_ANDROID_KEYSTORE_PASSWORD', 'STARPACT_ANDROID_KEY_ALIAS', 'STARPACT_ANDROID_KEY_PASSWORD'];
const IS_WIN = process.platform === 'win32';

function fail(msg) {
  console.error(`[build-android] ${msg}`);
  process.exit(1);
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: ROOT, shell: IS_WIN, ...opts });
  if (r.status !== 0) fail(`${cmd} ${args.join(' ')} 退出码 ${r.status}`);
}

const JAVA_HOME = process.env.JAVA_HOME;
const SDK = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!JAVA_HOME) fail('缺少 JAVA_HOME（需要 JDK 21）');
if (!SDK) fail('缺少 ANDROID_HOME 或 ANDROID_SDK_ROOT（需要 Android SDK：build-tools 与 platform 37）');
if (!fs.existsSync(path.join(JAVA_HOME, 'bin', 'java'))) fail(`JAVA_HOME 下没有 bin/java：${JAVA_HOME}`);
// 平台目录名可能是 android-37 或 android-37.0（取决于 SDK 包命名）
if (!['android-37', 'android-37.0'].some((d) => fs.existsSync(path.join(SDK, 'platforms', d)))) {
  fail('Android SDK 下没有 platforms/android-37');
}
if (!fs.existsSync(ANDROID)) fail('android/ 不存在，请先运行 npx cap add android');

// release 签名材料齐全才开工（只检查是否存在，不打印值）
const missingSigningEnv = SIGNING_ENV.filter((name) => !(process.env[name] || '').trim());
if (missingSigningEnv.length > 0) {
    fail(`缺少 release 签名环境变量：${missingSigningEnv.join('、')}（构建不会回退到 debug 签名，说明见 README「Android」一节）`);
}
const keystore = process.env.STARPACT_ANDROID_KEYSTORE;
if (!path.isAbsolute(keystore)) fail('STARPACT_ANDROID_KEYSTORE 必须是 keystore 文件的绝对路径');
if (!fs.existsSync(keystore)) fail('STARPACT_ANDROID_KEYSTORE 指向的 keystore 文件不存在');

console.log('[build-android] 1/3 npm run build');
run('npm', ['run', 'build']);
console.log('[build-android] 2/3 npx cap sync android');
run('npx', ['cap', 'sync', 'android']);

// 运行期写 local.properties（已 gitignore）
const localProps = path.join(ANDROID, 'local.properties');
fs.writeFileSync(localProps, `sdk.dir=${SDK.replace(/\\/g, '/')}\n`);

// 先清掉旧产物，确保最终 APK 一定来自本次构建
fs.rmSync(APK, { force: true });
console.log('[build-android] 3/3 gradlew assembleRelease');
const gradlew = IS_WIN ? 'gradlew.bat' : './gradlew';
run(gradlew, ['assembleRelease', '--no-daemon'], {
  cwd: ANDROID,
  env: { ...process.env, JAVA_HOME, ANDROID_HOME: SDK, ANDROID_SDK_ROOT: SDK },
});

if (!fs.existsSync(APK)) fail(`没有生成 ${path.relative(ROOT, APK)}`);
const size = fs.statSync(APK).size;
console.log(`[build-android] OK ${path.relative(ROOT, APK)}（release 签名，${(size / 1024 / 1024).toFixed(2)} MB）`);
