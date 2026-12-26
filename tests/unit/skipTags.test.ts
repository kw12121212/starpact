// 跳过盲注与 6 种星签：推进规则、Boss 不可跳、作废、效果与回退、独立星签 RNG、存档恢复。
import { messageContaining, text } from './messageText';
import { describe, expect, it } from 'vitest';
import type { RunState, SkipTagId } from '../../src/engine/types';
import { newRun, leaveShop, selectBlind, skipBlind, claimCashout } from '../../src/engine/run';
import { applySkipTag, rollAnteTags, tagRngFromSeed, tagsOf } from '../../src/engine/skipTags';
import { parseSave, serializeSave } from '../../src/engine/save';
import { Rng } from '../../src/engine/rng';
import { HAND_TYPE_IDS, handDef, initialHandLevels } from '../../src/content/hands';
import { SKIP_TAG_IDS } from '../../src/content/skipTags';
import { consumableDef, consumablesOfKind } from '../../src/content/consumables';
import { ENHANCEMENTS } from '../../src/engine/cardMods';
import { must, winBlind, withInstruments } from './runHelpers';
import { clone } from './runHelpers';

const withTags = (s: RunState, small: SkipTagId, big: SkipTagId): RunState => ({ ...s, skipTags: tagsOf(small, big) });

describe('跳过盲注的推进规则', () => {
  it('跳过小盲注：立即结算星签（拾遗签 +$4），直接进入同底注大盲注选盲；不对局/结算/商店，已击败盲注数不变', () => {
    const s = withTags({ ...newRun('SKIP1'), money: 4 }, 'glean', 'daybreak');
    const r = skipBlind(s);
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error(text(r.reason));
    expect(r.state.money).toBe(8);
    expect(r.state.phase).toBe('blind-select');
    expect(r.state.ante).toBe(1);
    expect(r.state.blindIndex).toBe(1);
    expect(r.state.shop).toBeNull();
    expect(r.state.stats.blindsBeaten).toBe(0);
    expect(r.state.stats.handsPlayed).toBe(0);
    expect(r.state.skipTags.map((t) => t.status)).toEqual(['claimed', 'pending']);
    expect(r.value.tagId).toBe('glean');
    expect(text(r.value.message)).toBe('获得 $4');
    // 出牌/弃牌次数只在进入盲注时设定，跳过不触碰
    expect(r.state.handsLeft).toBe(s.handsLeft);
    expect(r.state.discardsLeft).toBe(s.discardsLeft);
    // 主 RNG 不动，星签 RNG 推进
    expect(r.state.rngState).toBe(s.rngState);
  });

  it('跳过大盲注：直接进入同底注 Boss 星蚀的选盲阶段', () => {
    const s = withTags({ ...newRun('SKIP2'), blindIndex: 1 }, 'glean', 'daybreak');
    const r = must(skipBlind(s));
    expect(r.phase).toBe('blind-select');
    expect(r.blindIndex).toBe(2);
    expect(r.skipTags[1]!.status).toBe('claimed');
  });

  it('Boss 星蚀不可跳过：拒绝且状态不变', () => {
    const s = { ...newRun('SKIP3'), blindIndex: 2 as const };
    const r = skipBlind(s);
    expect(r).toMatchObject({ ok: false, reason: messageContaining('不可跳过') });
    expect(r.state).toBe(s);
    // 非选盲阶段也拒绝
    expect(skipBlind(must(selectBlind(newRun('SKIP4')))).ok).toBe(false);
  });

  it('已失效的星签不能再领取；开始盲注则该星签作废且之后不可获得', () => {
    const base = withTags(newRun('FORFEIT'), 'glean', 'daybreak');
    const started = must(selectBlind(base));
    expect(started.skipTags[0]!.status).toBe('forfeited');
    expect(started.skipTags[1]!.status).toBe('pending');
    // 回到选盲（击破后结算、离店到下一盲注）也不能再跳过领取已失效的小盲注星签——它已不在当前盲注
    const next = must(leaveShop(must(claimCashout(winBlind(started)))));
    expect(next.blindIndex).toBe(1);
    expect(next.skipTags[0]!.status).toBe('forfeited');
    const stale = { ...next, skipTags: tagsOf('glean', 'daybreak', 'forfeited') };
    expect(skipBlind(stale)).toMatchObject({ ok: false, reason: messageContaining('星签') });
  });
});

describe('星签生成', () => {
  it('每底注两张互不相同的星签；同种子一致；星签 RNG 独立于主 RNG', () => {
    const a = newRun('TAGSEQ');
    const b = newRun('TAGSEQ');
    expect(a.skipTags).toEqual(b.skipTags);
    expect(a.skipTags.map((t) => t.blindIndex)).toEqual([0, 1]);
    expect(new Set(a.skipTags.map((t) => t.id)).size).toBe(2);
    expect(a.skipTags.every((t) => SKIP_TAG_IDS.includes(t.id))).toBe(true);
    expect(a.tagRngState).not.toBe(a.rngState);
    // 多个种子下都互不相同
    for (const seed of ['A', 'B', 'C', 'D', 'E', '星契']) {
      const tags = rollAnteTags(tagRngFromSeed(seed));
      expect(new Set(tags.map((t) => t.id)).size).toBe(2);
    }
  });

  it('进入下一底注时重新生成，星签序列只取决于星签 RNG', () => {
    let s = newRun('NEXTTAGS');
    const rng = tagRngFromSeed('NEXTTAGS');
    const expectedAnte1 = rollAnteTags(rng);
    expect(s.skipTags).toEqual(expectedAnte1);
    for (let i = 0; i < 3; i++) {
      s = must(selectBlind(s));
      s = must(claimCashout(winBlind(s)));
      s = must(leaveShop(s));
    }
    const expectedAnte2 = rollAnteTags(rng);
    expect(s.ante).toBe(2);
    expect(s.skipTags).toEqual(expectedAnte2);
    expect(s.skipTags.every((t) => t.status === 'pending')).toBe(true);
  });
});

describe('6 种星签效果', () => {
  it('拾遗签 +$4；启明签恰好 1 个牌型等级 +1', () => {
    const s = newRun('EFFECT1');
    const glean = applySkipTag(s, 'glean', new Rng(1));
    expect(glean.state.money).toBe(s.money + 4);
    const day = applySkipTag(s, 'daybreak', new Rng(1));
    const levels = day.state.handLevels;
    const changed = HAND_TYPE_IDS.filter((h) => levels[h] !== 1);
    expect(changed).toHaveLength(1);
    expect(levels[changed[0]!]).toBe(2);
    expect(text(day.message)).toBe(`${handDef(changed[0]!).name}等级 +1`);
    expect({ ...day.state, handLevels: initialHandLevels() }).toEqual(s);
  });

  it('循轨签/聆谕签/异变签：获得对应类别的随机星仪放入第一个空槽；槽满改为 $3/$3/$4', () => {
    const s = newRun('EFFECT2');
    const cases = [
      ['orbit-trace', 'orbit', 3],
      ['oracle-heed', 'oracle', 3],
      ['mutation-drift', 'mutation', 4],
    ] as const;
    for (const [id, kind, fallback] of cases) {
      const r = applySkipTag(s, id, new Rng(3));
      expect(r.state.instruments).toHaveLength(1);
      expect(consumableDef(r.state.instruments[0]!.id).kind).toBe(kind);
      expect(r.state.instrumentCounter).toBe(1);
      expect(r.state.money).toBe(s.money);
      expect(text(r.message)).toBe(`获得${consumableDef(r.state.instruments[0]!.id).name}`);
      // 槽满：改得星币，不发星仪
      const full = withInstruments(s, consumablesOfKind(kind).slice(0, 2).map((c) => c.id));
      const fr = applySkipTag(full, id, new Rng(3));
      expect(fr.state.instruments).toHaveLength(2);
      expect(fr.state.money).toBe(s.money + fallback);
      expect(text(fr.message)).toContain(`$${fallback}`);
      // 星仪券后上限 3：2 张时仍有空槽
      const three = { ...full, instrumentLimit: 3, vouchers: ['instrument-voucher' as const] };
      expect(applySkipTag(three, id, new Rng(3)).state.instruments).toHaveLength(3);
    }
  });

  it('砺牌签：随机 1 张无附魔牌获得 6 种附魔之一，牌面不变、各处同步；没有无附魔牌则 +$3', () => {
    const s = newRun('EFFECT3');
    const r = applySkipTag(s, 'whet-card', new Rng(5));
    const changed = r.state.deck.filter((c, i) => c.enh !== s.deck[i]!.enh);
    expect(changed).toHaveLength(1);
    expect(ENHANCEMENTS).toContain(changed[0]!.enh);
    expect(r.state.deck.map((c) => c.uid)).toEqual(s.deck.map((c) => c.uid));
    expect(r.state.money).toBe(s.money);
    expect(text(r.message)).toContain('获得');
    // 手牌中的牌被强化时，手牌区同步
    const inRound = must(selectBlind(newRun('EFFECT4')));
    const r2 = applySkipTag(inRound, 'whet-card', new Rng(9));
    const changedUids = new Set(r2.state.deck.filter((c, i) => c.enh !== inRound.deck[i]!.enh).map((c) => c.uid));
    expect(changedUids.size).toBe(1);
    const uid = [...changedUids][0]!;
    const enhancedEverywhere = [...r2.state.hand, ...r2.state.drawPile, ...r2.state.discardPile, ...r2.state.deck].filter((c) => c.uid === uid);
    expect(enhancedEverywhere.every((c) => ENHANCEMENTS.includes(c.enh!))).toBe(true);
    // 全部已附魔：+$3
    const allEnhanced: RunState = { ...s, deck: s.deck.map((c, i) => ({ ...c, enh: ENHANCEMENTS[i % ENHANCEMENTS.length]! })) };
    const r3 = applySkipTag(allEnhanced, 'whet-card', new Rng(5));
    expect(r3.state.money).toBe(s.money + 3);
    expect(text(r3.message)).toContain('$3');
  });
});

describe('存档恢复与可复现', () => {
  it('跳过后保存/重开：星签状态、效果与星签 RNG 精确还原；之后跳过得到的星签序列与不中断一致', () => {
    const s = withTags(newRun('RESUMETAG'), 'glean', 'orbit-trace');
    const skipped = must(skipBlind(s));
    const restored = parseSave(serializeSave(skipped));
    expect(restored.ok && restored.value.run).toEqual(skipped);
    // 继续：跳过大盲注（循轨签）——恢复档与不中断档结果一致
    const a = must(skipBlind(skipped));
    const b = must(skipBlind(clone(restored.ok ? restored.value.run : skipped)));
    expect(b).toEqual(a);
    expect(a.skipTags.map((t) => t.status)).toEqual(['claimed', 'claimed']);
    expect(a.blindIndex).toBe(2);
  });

  it('同种子同操作序列：整局状态（含星签、星仪、等级）完全一致', () => {
    const play = (seed: string) => {
      let s = newRun(seed);
      s = must(skipBlind(s));
      s = must(skipBlind(s));
      s = must(selectBlind(s));
      return s;
    };
    expect(play('DETERMIN')).toEqual(play('DETERMIN'));
    expect(play('DETERMIN')).not.toEqual(play('OTHER'));
  });
});
