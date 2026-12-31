// 图鉴 / 统计的纯数据模型（v0.9）：已见内容、胜场、最高常规底注、无尽最高层数、常用契符计数、最近几局。
// 只做数据：不读 RunState 以外的任何东西、不碰 RNG、不写盘；由 src/platform/almanac.ts 负责本机持久化、由状态层在只读事件点调用。
// 口径（老板 2026-12-31 拍板）：
// - 已见 = 任意界面以内容条目形式显示过即记录，同 id 去重、按内容表顺序；
// - 胜场 = 进入 victory 时每局 +1；最高常规底注 = 观测到的 min(ante, 8) 最大值；无尽最高层数 = 观测到的 max(0, ante − 8) 最大值；
// - 常用契符 = 每次 round→cashout 进入结算时对本局持有的去重契符 id 各 +1；
// - 最近几局 = 只在进入 victory（won=true、ante=8）或进入 defeat（won=false、当时底注）时记录，新在前最多 5 条；
//   同种子 / 同牌组 / 同难度重开是新的一局，各自记录（不按 seed+deck+stake 去重，去重由调用方「真实阶段转换时才上报」保证）；
//   通关后继续无尽再失败不新增（保留首次通关条目）。
import { BOSSES } from '../content/bosses';
import { CONSUMABLES } from '../content/consumables';
import { DECKS, STAKES } from '../content/decks';
import { JOKERS } from '../content/jokers';
import { FINAL_ANTE } from '../content/antes';
import type { DeckId, RunState, StakeId } from './types';

export const ALMANAC_VERSION = 1 as const;
export const RECENT_RUNS_LIMIT = 5;
export const TOP_JOKERS_LIMIT = 5;

export type SeenKind = 'joker' | 'consumable' | 'boss' | 'deck' | 'stake';

export interface RecentRun {
  seed: string;
  deckId: DeckId;
  stakeId: StakeId;
  won: boolean;
  /** 到达底注（通关条目固定为 8） */
  ante: number;
  blindsBeaten: number;
  bestHandScore: number;
}

export interface Almanac {
  version: typeof ALMANAC_VERSION;
  seen: Record<SeenKind, string[]>;
  wins: number;
  /** 最高常规底注（1–8，0 = 未玩过） */
  highestAnte: number;
  /** 无尽最高层数（最高底注 − 8，0 = 未进入无尽） */
  highestEndless: number;
  jokerSettlements: Record<string, number>;
  recentRuns: RecentRun[];
}

const SEEN_KINDS: readonly SeenKind[] = ['joker', 'consumable', 'boss', 'deck', 'stake'];

/** 每类已见的合法 id 与顺序（来自内容表） */
const SEEN_ORDER: Record<SeenKind, readonly string[]> = {
  joker: JOKERS.map((j) => j.id),
  consumable: CONSUMABLES.map((c) => c.id),
  boss: BOSSES.map((b) => b.id),
  deck: DECKS.map((d) => d.id),
  stake: STAKES.map((s) => s.id),
};

export const SEEN_TOTALS: Readonly<Record<SeenKind, number>> = Object.freeze({
  joker: SEEN_ORDER.joker.length,
  consumable: SEEN_ORDER.consumable.length,
  boss: SEEN_ORDER.boss.length,
  deck: SEEN_ORDER.deck.length,
  stake: SEEN_ORDER.stake.length,
});

export function emptyAlmanac(): Almanac {
  return {
    version: ALMANAC_VERSION,
    seen: { joker: [], consumable: [], boss: [], deck: [], stake: [] },
    wins: 0,
    highestAnte: 0,
    highestEndless: 0,
    jokerSettlements: {},
    recentRuns: [],
  };
}

// ——— 归一化（读取校验）：逐字段回退，任一字段坏只回退该字段，不抛错 ———

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function nonNegInt(v: unknown, max = Number.MAX_SAFE_INTEGER): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : null;
}

/** 已见 id 列表：只保留当前内容 id，去重，按内容表顺序 */
function normalizeSeenList(kind: SeenKind, v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const wanted = new Set<string>();
  for (const x of v) if (typeof x === 'string') wanted.add(x);
  return SEEN_ORDER[kind].filter((id) => wanted.has(id));
}

function normalizeSeen(v: unknown): Almanac['seen'] {
  const src = isRecord(v) ? v : {};
  return {
    joker: normalizeSeenList('joker', src.joker),
    consumable: normalizeSeenList('consumable', src.consumable),
    boss: normalizeSeenList('boss', src.boss),
    deck: normalizeSeenList('deck', src.deck),
    stake: normalizeSeenList('stake', src.stake),
  };
}

function normalizeJokerSettlements(v: unknown): Record<string, number> {
  if (!isRecord(v)) return {};
  const out: Record<string, number> = {};
  const legal = new Set(SEEN_ORDER.joker);
  for (const [id, n] of Object.entries(v)) {
    const count = nonNegInt(n);
    if (legal.has(id) && count !== null) out[id] = count;
  }
  // 按内容表顺序排列键（JSON 文本稳定）
  return Object.fromEntries(SEEN_ORDER.joker.filter((id) => id in out).map((id) => [id, out[id]!]));
}

function normalizeRecentRuns(v: unknown): RecentRun[] {
  if (!Array.isArray(v)) return [];
  const decks = new Set<string>(SEEN_ORDER.deck);
  const stakes = new Set<string>(SEEN_ORDER.stake);
  const out: RecentRun[] = [];
  for (const x of v) {
    if (!isRecord(x)) continue;
    if (typeof x.seed !== 'string' || typeof x.deckId !== 'string' || typeof x.stakeId !== 'string') continue;
    if (typeof x.won !== 'boolean') continue;
    const ante = nonNegInt(x.ante);
    const blindsBeaten = nonNegInt(x.blindsBeaten);
    const bestHandScore = nonNegInt(x.bestHandScore);
    if (ante === null || blindsBeaten === null || bestHandScore === null) continue;
    if (!decks.has(x.deckId) || !stakes.has(x.stakeId)) continue;
    out.push({ seed: x.seed, deckId: x.deckId as DeckId, stakeId: x.stakeId as StakeId, won: x.won, ante, blindsBeaten, bestHandScore });
    if (out.length >= RECENT_RUNS_LIMIT) break;
  }
  return out;
}

/** 读取归一化：非对象 / 版本非 1 → 空数据；其余逐字段校验、非法值回退默认 */
export function normalizeAlmanac(input: unknown): Almanac {
  if (!isRecord(input)) return emptyAlmanac();
  if (input.version !== ALMANAC_VERSION) return emptyAlmanac();
  return {
    version: ALMANAC_VERSION,
    seen: normalizeSeen(input.seen),
    wins: nonNegInt(input.wins) ?? 0,
    highestAnte: nonNegInt(input.highestAnte, FINAL_ANTE) ?? 0,
    highestEndless: nonNegInt(input.highestEndless) ?? 0,
    jokerSettlements: normalizeJokerSettlements(input.jokerSettlements),
    recentRuns: normalizeRecentRuns(input.recentRuns),
  };
}

// ——— 记录（纯 reducer：返回新数据，无变化返回同一引用，调用方据此「无变化不写盘」）————

/** 记录「已见」：只收当前内容 id；去重；按内容表顺序 */
export function recordSeen(a: Almanac, kind: SeenKind, ids: readonly string[]): Almanac {
  const legal = SEEN_ORDER[kind];
  const current = a.seen[kind];
  const have = new Set<string>(current);
  let changed = false;
  for (const id of ids) {
    if (!legal.includes(id) || have.has(id)) continue;
    have.add(id);
    changed = true;
  }
  if (!changed) return a;
  const next = legal.filter((id) => have.has(id));
  return { ...a, seen: { ...a.seen, [kind]: next } };
}

/** 记录进入结算：对本局持有的去重契符 id 各 +1（同名多张同场只 +1） */
export function recordSettlement(a: Almanac, jokerIds: readonly string[]): Almanac {
  const legal = new Set<string>(SEEN_ORDER.joker);
  const uniq = [...new Set(jokerIds)].filter((id) => legal.has(id));
  if (uniq.length === 0) return a;
  const counts = { ...a.jokerSettlements };
  for (const id of uniq) counts[id] = (counts[id] ?? 0) + 1;
  return { ...a, jokerSettlements: counts };
}

/** 观测对局：更新最高常规底注 min(ante,8) 与无尽层数 max(0, ante−8)（只增不减） */
export function observeRun(a: Almanac, run: Pick<RunState, 'ante'>): Almanac {
  const ante = Number.isInteger(run.ante) && run.ante > 0 ? run.ante : 0;
  const highestAnte = Math.max(a.highestAnte, Math.min(ante, FINAL_ANTE));
  const highestEndless = Math.max(a.highestEndless, Math.max(0, ante - FINAL_ANTE));
  if (highestAnte === a.highestAnte && highestEndless === a.highestEndless) return a;
  return { ...a, highestAnte, highestEndless };
}

function recentOf(run: RunState, won: boolean, ante: number): RecentRun {
  return {
    seed: run.seed,
    deckId: run.deckId,
    stakeId: run.stakeId,
    won,
    ante,
    blindsBeaten: run.stats.blindsBeaten,
    bestHandScore: run.stats.bestHandScore,
  };
}

/** 该局的牌组 / 难度计入已见：最近几局会显示它们的名称，记录时即记，不露出未见条目 */
function seenRun(a: Almanac, run: RunState): Almanac {
  return recordSeen(recordSeen(a, 'deck', [run.deckId]), 'stake', [run.stakeId]);
}

/**
 * 进入 victory：胜场 +1 并记录通关条目（won=true、ante=8）。
 * 只在真实进入 victory 的阶段转换时调用（调用方保证），刷新 / 继续已在胜利界面的存档不会再调。
 */
export function recordVictory(a: Almanac, run: RunState): Almanac {
  const entry = recentOf(run, true, FINAL_ANTE);
  // 进入 victory 即证明到达第 8 底注：顺带观测最高常规底注（与 observeRun 同口径）
  const observed = seenRun(observeRun(a, { ante: FINAL_ANTE }), run);
  return { ...observed, wins: a.wins + 1, recentRuns: [entry, ...a.recentRuns].slice(0, RECENT_RUNS_LIMIT) };
}

/**
 * 进入 defeat：记录失败条目（won=false、ante=当时底注），并观测当时的最高常规底注 / 无尽层数。
 * 只在真实进入 defeat 的阶段转换时调用（调用方保证）。
 * 通关后继续无尽再失败（底注 > 8）不新增条目：通关条目已在进入 victory 时记录。
 */
export function recordDefeat(a: Almanac, run: RunState): Almanac {
  const ante = Number.isInteger(run.ante) && run.ante > 0 ? run.ante : 0;
  const observed = seenRun(observeRun(a, { ante }), run);
  if (ante > FINAL_ANTE) return observed;
  const entry = recentOf(run, false, ante);
  return { ...observed, recentRuns: [entry, ...a.recentRuns].slice(0, RECENT_RUNS_LIMIT) };
}

// ——— 选择器 ———

/** 每类 [已见数, 总数] */
export function seenCounts(a: Almanac): Record<SeenKind, [number, number]> {
  return {
    joker: [a.seen.joker.length, SEEN_TOTALS.joker],
    consumable: [a.seen.consumable.length, SEEN_TOTALS.consumable],
    boss: [a.seen.boss.length, SEEN_TOTALS.boss],
    deck: [a.seen.deck.length, SEEN_TOTALS.deck],
    stake: [a.seen.stake.length, SEEN_TOTALS.stake],
  };
}

/** 常用契符前 N：计数降序，并列按契符内容表顺序；只含计数 > 0 */
export function topJokers(a: Almanac, limit = TOP_JOKERS_LIMIT): string[] {
  return SEEN_ORDER.joker
    .filter((id) => (a.jokerSettlements[id] ?? 0) > 0)
    .sort((x, y) => (a.jokerSettlements[y] ?? 0) - (a.jokerSettlements[x] ?? 0))
    .slice(0, limit);
}

export { SEEN_KINDS };
