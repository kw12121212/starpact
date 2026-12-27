// 首屏与弹层里的图片都是随包提供的本地资源：不使用 loading="lazy"（会在首帧留出空框再闪出图）。
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..', 'src');

function sources(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...sources(full));
    else if (/\.(tsx|ts)$/.test(name)) out.push(full);
  }
  return out;
}

describe('local images load eagerly', () => {
  it('no source file defers an image with loading="lazy"', () => {
    const files = sources(ROOT);
    expect(files.length).toBeGreaterThan(10);
    const offenders = files.filter((f) => /loading\s*=\s*["'`]lazy["'`]/.test(readFileSync(f, 'utf8'))).map((f) => f.slice(ROOT.length + 1));
    expect(offenders).toEqual([]);
  });
});
