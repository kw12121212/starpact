// 新局种子：在引擎之外用 crypto 生成随机字符串。
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateSeed(length = 8): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

/** 规范化用户输入的种子：去首尾空白，限制长度 */
export function normalizeSeed(input: string): string {
  return input.trim().slice(0, 32);
}
