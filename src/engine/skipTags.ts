// 星签：每底注用独立、随存档保存的星签 RNG 为小/大盲注各生成 1 张互不相同的星签；
// 跳过盲注时立即结算星签效果。星签的生成与效果随机都只用这个 RNG，不消耗主对局 RNG。
// 本模块不依赖 run.ts / consumables.ts（它们反向引用本模块），槽位与升级逻辑在此就地实现。
import type { ConsumableId, RunState, SkipTag, SkipTagId } from './types';
import { SKIP_TAG_IDS } from '../content/skipTags';
import { HAND_TYPE_IDS } from '../content/hands';
import { consumablesOfKind } from '../content/consumables';
import { ENHANCEMENTS } from './cardMods';
import { Rng } from './rng';
import { cardRef, contentRef, labelRef, msg, type Message } from '../i18n/messageCore';

/** 星签 RNG 由对局种子派生：同种子得到同一条星签序列 */
export function tagRngFromSeed(seed: string): Rng {
  return Rng.fromSeed(`${seed}:tags`);
}

/** 为一个底注生成两张互不相同的星签（小盲注、大盲注各 1 张，均待领取） */
export function rollAnteTags(rng: Rng): SkipTag[] {
  const small = rng.pick(SKIP_TAG_IDS);
  const big = rng.pick(SKIP_TAG_IDS.filter((id) => id !== small));
  return [
    { blindIndex: 0, id: small, status: 'pending' },
    { blindIndex: 1, id: big, status: 'pending' },
  ];
}

export interface TagOutcome {
  state: RunState;
  /** 界面提示（结构化，如「获得 $4」「孤星等级 +1」），界面按语言渲染 */
  message: Message;
}

/** 指定两张星签（测试与界面预览用） */
export function tagsOf(small: SkipTagId, big: SkipTagId, status: SkipTag['status'] = 'pending'): SkipTag[] {
  return [
    { blindIndex: 0, id: small, status },
    { blindIndex: 1, id: big, status },
  ];
}

function levelUp(s: RunState, hand: (typeof HAND_TYPE_IDS)[number]): RunState {
  return { ...s, handLevels: { ...s.handLevels, [hand]: s.handLevels[hand] + 1 } };
}

/** 获得一张随机星仪（按类别）；星仪槽已满则改为获得 fallback 星币 */
function gainRandomInstrument(s: RunState, rng: Rng, kind: 'orbit' | 'oracle' | 'mutation', fallback: number): TagOutcome {
  if (s.instruments.length >= s.instrumentLimit) {
    return { state: { ...s, money: s.money + fallback }, message: msg('tag.slots-full-fallback', { amount: fallback }) };
  }
  const def = rng.pick(consumablesOfKind(kind));
  const uid = s.instrumentCounter + 1;
  return {
    state: { ...s, instruments: [...s.instruments, { uid, id: def.id as ConsumableId }], instrumentCounter: uid },
    message: msg('tag.gain-instrument', { instrument: contentRef('consumable', def.id) }),
  };
}

/** 按实例 uid 改一张牌（牌组/手牌/抽牌堆/弃牌堆同步） */
function modCard(s: RunState, uid: number, mod: (c: RunState['deck'][number]) => RunState['deck'][number]): RunState {
  const apply = (c: RunState['deck'][number]) => (c.uid === uid ? mod(c) : c);
  return { ...s, deck: s.deck.map(apply), hand: s.hand.map(apply), drawPile: s.drawPile.map(apply), discardPile: s.discardPile.map(apply) };
}

/**
 * 结算一个星签的效果。调用方已校验阶段与星签状态；随机只来自传入的星签 RNG。
 * 拾遗签 +$4；启明签随机 1 个牌型 +1 级；循轨/聆谕/异变签获得随机星轨/星谕/星变（槽满改得 $3/$3/$4）；
 * 砺牌签随机 1 张无附魔牌赋予随机附魔（无可选改得 $3）。
 */
export function applySkipTag(s: RunState, id: SkipTagId, rng: Rng): TagOutcome {
  switch (id) {
    case 'glean':
      return { state: { ...s, money: s.money + 4 }, message: msg('tag.gain-money', { amount: 4 }) };
    case 'daybreak': {
      const hand = rng.pick(HAND_TYPE_IDS);
      return { state: levelUp(s, hand), message: msg('tag.hand-level-up', { hand: labelRef('hand', hand) }) };
    }
    case 'orbit-trace':
      return gainRandomInstrument(s, rng, 'orbit', 3);
    case 'oracle-heed':
      return gainRandomInstrument(s, rng, 'oracle', 3);
    case 'mutation-drift':
      return gainRandomInstrument(s, rng, 'mutation', 4);
    case 'whet-card': {
      const candidates = s.deck.filter((c) => !c.enh);
      if (candidates.length === 0) return { state: { ...s, money: s.money + 3 }, message: msg('tag.no-cards-fallback', { amount: 3 }) };
      const card = rng.pick(candidates);
      const enh = rng.pick(ENHANCEMENTS);
      return {
        state: modCard(s, card.uid, (c) => ({ ...c, enh })),
        message: msg('tag.card-gains-enhancement', { card: cardRef(card), enh: labelRef('enhancement', enh) }),
      };
    }
    default:
      return { state: s, message: msg('tag.nothing') };
  }
}
