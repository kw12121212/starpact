// [req:player-experience#v06-hint-assistant] [req:player-experience#v06-hand-layout-and-tap-targets]
// [req:player-experience#responsive-and-touch] [req:player-experience#v05-ux-polish-card-readability]
// [req:game-rules#joker-content-and-effects]
// v0.9 内容扩充（change v09-content-expansion · content-v09-hand-limit-13）：守灯 / 辰枢各 +1 手牌上限后最高 13 张。
// ① 提示助手子集上限 11 → 13（1–5 张子集 2379 个）；② 手机 12 张显式 4+4+4、13 张显式 5+4+4（不靠自然换行）；
// 真实几何见 tests/e2e/v06-hand-layout.spec.ts 与 v06-hint.spec.ts 的 v0.9 用例。
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeHint } from '../../src/ui/hintTools';
import { handSizeFor } from '../../src/engine/bosses';
import { playCards } from '../../src/engine/run';
import { HAND, bossRound, freshRound, withHand, withJokers } from '../e2e/helpers';
import { MOBILE, declsOf, findRules } from './cssParse';
import type { JokerId, OwnedJoker } from '../../src/engine/types';

const css = readFileSync('src/ui/styles/global.css', 'utf8');
const hand = readFileSync('src/ui/components/Hand.tsx', 'utf8');
const j = (id: JokerId, uid: number): OwnedJoker => ({ uid, id, disabled: false, faceDown: false });
const HAND11 = `${HAND} 7-spades 8-hearts A-spades`;
const HAND12 = `${HAND11} K-hearts`;
const HAND13 = `${HAND12} Q-diamonds`;
/** 新局 52 张里不重复的 14 张（超过上限的安全用例） */
const HAND14 = `${HAND13} 4-clubs`;

describe('提示助手 [req:player-experience#v06-hint-assistant]', () => {
  it('hint-covers-up-to-13-cards：12 / 13 张手牌都有候选与推荐，且与引擎 evaluateHand / baseValues 一致；13 张仍在可接受耗时内', () => {
    for (const [label, spec] of [['12 张', HAND12], ['13 张', HAND13]] as const) {
      const run = withHand(freshRound(), spec);
      expect(run.hand.length, label).toBe(Number(label.slice(0, 2)));
      const t0 = performance.now();
      const hint = computeHint(run, []);
      const ms = performance.now() - t0;
      expect(hint.candidates.length, `${label}：候选非空`).toBeGreaterThan(0);
      expect(hint.recommendation, `${label}：有推荐`).not.toBeNull();
      expect(hint.highlight.length, `${label}：高亮属于推荐牌组`).toBe(hint.recommendation!.uids.length);
      for (const c of hint.candidates) expect(c.uids.length, `${label}：候选 1–5 张`).toBeLessThanOrEqual(5);
      expect(ms, `${label}：耗时 < 800ms`).toBeLessThan(800);
      // 与真实引擎结算一致：新局（无契符 / 星蚀 / 附魔）里打出推荐的牌，引擎判定同一牌型，实际筹码 ≥ 基础筹码
      const played = playCards(run, hint.highlight);
      expect(played.ok, `${label}：推荐牌组可打出`).toBe(true);
      if (played.ok) {
        expect(played.value.hand.handType).toBe(hint.recommendation!.handType);
        expect(played.value.hand.chips).toBeGreaterThanOrEqual(hint.recommendation!.chips);
      }
    }
  });

  it('超过上限（14 张）仍安全：不推荐、不列，不抛错', () => {
    const over = withHand(freshRound(), HAND14);
    expect(over.hand).toHaveLength(14);
    const h = computeHint(over, []);
    expect(h.recommendation).toBeNull();
    expect(h.candidates).toEqual([]);
  });

  it('读心 / 青铃约束在 12–13 张下照旧：读心只用 5 张子集；青铃候选与高亮全含强制牌', () => {
    const mind = withHand(bossRound('mind-read'), HAND13);
    const h = computeHint(mind, []);
    expect(h.candidates.length).toBeGreaterThan(0);
    expect(h.candidates.every((c) => c.uids.length === 5)).toBe(true);
    const forced = mind.hand[0]!.uid;
    const chime = withHand({ ...bossRound('blue-chime'), forcedCardUid: forced }, HAND13);
    const c = computeHint(chime, []);
    expect(c.recommendation).not.toBeNull();
    expect(c.highlight).toContain(forced);
    expect(c.candidates.every((x) => x.uids.includes(forced))).toBe(true);
  });
});

describe('手牌上限叠到 13 [req:game-rules#joker-content-and-effects]', () => {
  it('8 + 行吟 2 + 盈手券 1 + 守灯 1 + 辰枢 1 = 13；任一去掉都不到 13；星枷仍可往下压到最低 1', () => {
    const all = [j('minstrel', 1), j('lampkeeper', 2), j('celestial-pivot', 3)];
    expect(handSizeFor(all, null, ['full-hand'])).toBe(13);
    expect(handSizeFor([all[0]!, all[1]!], null, ['full-hand'])).toBe(12);
    expect(handSizeFor([all[0]!, all[2]!], null, ['full-hand'])).toBe(12);
    expect(handSizeFor([all[1]!, all[2]!], null, ['full-hand'])).toBe(11);
    expect(handSizeFor(all, 'heavy-shackle', ['full-hand'])).toBe(11);
    // 内容表里的三张契符实例直接叠到 13
    const owned = withJokers(freshRound(), ['minstrel', 'lampkeeper', 'celestial-pivot']);
    expect(handSizeFor(owned.jokers, null, ['full-hand'])).toBe(13);
  });
});

describe('手机 12 / 13 张显式三行布局 [req:player-experience#v06-hand-layout-and-tap-targets] [req:player-experience#responsive-and-touch] [req:player-experience#v05-ux-polish-card-readability]', () => {
  it('Hand.tsx：12 张在第 4、8 张后、13 张在第 5、9 张后插入显式换行元素（aria-hidden），其它张数不插', () => {
    expect(hand).toContain('className="hand-break"');
    expect(hand).toMatch(/aria-hidden="true"/);
    expect(hand).toMatch(/cards\.length === 12 \? \[4, 8\]/);
    expect(hand).toMatch(/cards\.length === 13 \? \[5, 9\]/);
    // 8 张与 9–11 张不插：既有 4+4 / 自然换行行为不变
    expect(hand).toMatch(/\[5, 9\] : \[\]/);
  });

  it('手机：换行元素占满一整行、高 8px（= 行距），12 / 13 张时行间距归零，行距仍为 8px；桌面隐藏换行元素（自然换行）', () => {
    const brk = declsOf(css, '.round .hand-break', MOBILE);
    expect(brk, '需要手机 @media 下的 .round .hand-break 规则').toBeDefined();
    expect(brk!['flex']).toBe('0 0 100%');
    expect(brk!.height).toBe('8px');
    for (const n of [12, 13]) {
      const rule = findRules(css, { selector: `.round .hand-row[data-count='${n}']`, parents: MOBILE });
      expect(rule, `需要 data-count='${n}' 规则`).toHaveLength(1);
      expect(rule[0]!.decls['row-gap'], `${n} 张：行距由换行元素提供`).toBe('0');
    }
    const desktop = declsOf(css, '.hand-break');
    expect(desktop, '需要顶层（桌面）.hand-break 规则').toBeDefined();
    expect(desktop!.display).toBe('none');
    // 换行元素不参与发牌动画的 nth-of-type 序列（只数 .pcard）
    expect(css).not.toMatch(/\.hand-row \.pcard:nth-child\(/);
  });
});
