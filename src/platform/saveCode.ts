// 存档码：STARPACT1: + Base64(UTF-8(信封 JSON))。纯函数，无 DOM 依赖。
import type { SaveEnvelope } from '../engine/types';
import { acceptEnvelope } from '../engine/save';
import { msg, type Message } from '../i18n/messageCore';

export const SAVE_CODE_PREFIX = 'STARPACT1:';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Map<string, number>([...ALPHABET].map((c, i) => [c, i]));

function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] as number;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += ALPHABET[b0 >> 2];
    out += ALPHABET[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? '=' : ALPHABET[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? '=' : ALPHABET[b2 & 63];
  }
  return out;
}

function base64ToBytes(text: string): Uint8Array | null {
  if (text.length % 4 !== 0) return null;
  const body = text.replace(/=+$/, '');
  const pads = text.length - body.length;
  if (pads > 2) return null;
  if (!/^[A-Za-z0-9+/]*$/.test(body)) return null;
  const out = new Uint8Array((body.length * 3) >> 2);
  let o = 0;
  for (let i = 0; i < body.length; i += 4) {
    const c = [0, 1, 2, 3].map((k) => LOOKUP.get(body[i + k] ?? '=') ?? 0);
    const n = ((c[0] as number) << 18) | ((c[1] as number) << 12) | ((c[2] as number) << 6) | (c[3] as number);
    if (i + 1 < body.length) out[o++] = (n >> 16) & 255;
    if (i + 2 < body.length) out[o++] = (n >> 8) & 255;
    if (i + 3 < body.length) out[o++] = n & 255;
  }
  return out.slice(0, o);
}

function utf8Encode(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function utf8Decode(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export function encodeSaveCode(envelope: SaveEnvelope): string {
  const json = JSON.stringify(envelope);
  return SAVE_CODE_PREFIX + bytesToBase64(utf8Encode(json));
}

export type DecodeResult = { ok: true; envelope: SaveEnvelope; migrated: boolean } | { ok: false; reason: Message };

/** 去首尾空白后校验前缀、Base64、UTF-8、JSON 与结构；version 1 / 2 的旧码会先迁移为 version 3 */
export function decodeSaveCode(text: string): DecodeResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, reason: msg('code.empty') };
  if (!trimmed.startsWith(SAVE_CODE_PREFIX)) return { ok: false, reason: msg('code.bad-prefix') };
  const body = trimmed.slice(SAVE_CODE_PREFIX.length).replace(/\s+/g, '');
  const bytes = base64ToBytes(body);
  if (!bytes) return { ok: false, reason: msg('code.bad-base64') };
  const json = utf8Decode(bytes);
  if (json === null) return { ok: false, reason: msg('code.bad-utf8') };
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, reason: msg('code.bad-json') };
  }
  const result = acceptEnvelope(parsed);
  return result.ok ? { ok: true, envelope: result.envelope, migrated: result.migrated } : { ok: false, reason: result.reason };
}
