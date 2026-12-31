// 把引擎命令接到状态与持久化。所有数据变更都走引擎命令，不直接改 RunState。
import type { CommandResult, JokerId, RunState } from '../engine/types';
import {
  buyCasket,
  buyShopItem,
  claimCashout,
  continueEndless,
  discardCards,
  leaveShop,
  newRun,
  playCards,
  previewCashout,
  rerollShop,
  pickPackOption,
  reorderJoker,
  selectBlind,
  sellJoker,
  skipBlind,
  skipPack,
} from '../engine/run';
import { sellConsumable, useConsumable } from '../engine/consumables';
import { buyVoucher } from '../engine/vouchers';
import { runSummary } from '../engine/stats';
import type { NewRunOptions } from '../engine/run';
import type { SaveStorage } from '../platform/storage';
import { decodeSaveCode } from '../platform/saveCode';
import { generateSeed, normalizeSeed } from '../platform/seed';
import type { Store } from './store';
import { deriveHandPresentation } from './presentation';
import { SILENT_PORT, type AlmanacPort } from './almanacController';
import type { SfxName } from '../audio/synth';
import { contentRef, msg } from '../i18n/messageCore';
// 类型只从 messageCore 的构造器推导：状态层不依赖渲染与字典（tests/unit/i18n.test.ts 守卫）
type NoticeKey = Parameters<typeof msg>[0];
type NoticeParams = Parameters<typeof msg>[1];

/** 音效端口：动作层只报告「发生了什么」，由音频模块决定怎么响 */
export interface SfxPort {
  play(name: SfxName): void;
}

const SILENT: SfxPort = { play: () => undefined };

export interface Actions {
  /** 启动时读取本地存档 */
  init(): void;
  /** 请求新游戏：有活动存档时先进入确认 */
  requestNewGame(seedInput?: string, options?: NewRunOptions): void;
  confirmNewGame(): void;
  cancelNewGame(): void;
  continueGame(): void;
  backToTitle(): void;
  /** 胜利界面：继续无尽 → 第 8 底注后的商店（存档保留并自动保存） */
  continueEndless(): void;
  /** 胜利界面：结束本局 → 清理活动存档并回到标题（标题页不再提供「继续」） */
  endRun(): void;
  /** 放弃本局：清理活动存档并回到标题（标题页不再提供「继续」） */
  abandonRun(): void;
  dismissNotice(): void;
  /** 界面层直接给一条提示（v0.8 V8-09：帮助里「重看引导」在非选盲页时的短提示） */
  showNotice(key: NoticeKey, params?: NoticeParams): void;
  setBusy(busy: boolean): void;
  selectBlind(): void;
  /** 跳过当前小盲注/大盲注：结算星签并直接进入下一盲注 */
  skipBlind(): void;
  playCards(cardUids: readonly number[]): void;
  /** 演出结束：清掉出牌快照，界面按引擎当前阶段继续 */
  finishPresentation(): void;
  discardCards(cardUids: readonly number[]): void;
  sellJoker(uid: number): void;
  reorderJoker(uid: number, dir: -1 | 1): void;
  buyShopItem(slot: number): void;
  /** 购买当前待售星券（$10） */
  buyVoucher(): void;
  /** 购买星匣位：成功后进入开匣阶段 */
  buyCasket(slot: number): void;
  pickPackOption(index: number): void;
  skipPack(): void;
  useInstrument(uid: number, targets?: readonly number[]): boolean;
  sellInstrument(uid: number): void;
  rerollShop(): void;
  leaveShop(): void;
  claimCashout(): void;
  exportSaveCode(): string | null;
  /** 只读：当前活动存档（内存对局或本地存档）；没有或已结束返回 null，不改变任何状态 */
  peekActiveSave(): RunState | null;
  /** 只读：解码并校验存档码，返回其代表的对局（不写入、不切换界面）；无效返回 ok:false */
  previewSaveCode(text: string): { ok: true; run: RunState } | { ok: false };
  /** 导入存档码（覆盖当前存档）；界面层负责在覆盖前做二次确认 */
  importSaveCode(text: string): boolean;
  /** 页面隐藏/关闭前尝试保存 */
  saveNow(): void;
  randomSeed(): string;
  hasJoker(id: JokerId): boolean;
}

export function isRunOver(run: RunState): boolean {
  // v0.7：胜利界面保留活动存档（可继续无尽 / 刷新恢复），不再视为「已结束」；只有失败才立即清档
  return run.phase === 'defeat';
}

export function createActions(store: Store, storage: SaveStorage, sfx: SfxPort = SILENT, almanac: AlmanacPort = SILENT_PORT): Actions {
  const { getState, setState } = store;

  /**
   * 图鉴 / 统计的只读上报（v0.9）：只在成功命令的状态转换处调用，入参只读、不返回值给引擎决策。
   * - round→cashout：进入结算，对本局持有的去重契符 id 各计一次；
   * - 进入 victory：胜场 +1 并记录通关条目；
   * - 进入 defeat：记录失败条目（当时底注）；
   * - 每次成功命令：观测对局（最高常规底注 / 无尽层数）。
   * 「进入」= 前一状态不是该阶段：只在真实转换时上报，刷新 / 继续已处于 victory 的存档不产生转换、不重复记；
   * 同种子重开是新的一局，再次进入 victory / defeat 时各自上报（不按种子 / 牌组 / 难度去重）。
   * 直接 setState 的路径（导入存档、继续恢复、返回标题、放弃、结束本局、胜利后开新局）不经此处，因此不会新增最近记录。
   * 调用时机：在既有存档写盘成功之后——存盘抛错时这一手会被回退，不记；重试成功只记一次。
   */
  function report(prev: RunState | null, next: RunState): void {
    const entered = (phase: RunState['phase']) => prev?.phase !== phase && next.phase === phase;
    if (entered('cashout')) almanac.settlement(next);
    almanac.observe(next);
    if (entered('victory')) almanac.victory(next);
    else if (entered('defeat')) almanac.defeat(next);
  }

  /** 每个命令完成后立即持久化；胜利/失败清理活动存档。图鉴上报在写盘 / 清档成功之后 */
  function persist(run: RunState): void {
    const prev = getState().run;
    if (isRunOver(run)) {
      storage.clear();
      report(prev, run);
      setState({ run, hasSave: false });
      sfx.play('defeat');
    } else {
      storage.save(run);
      report(prev, run);
      setState({ run, hasSave: true });
      if (run.phase === 'victory') sfx.play('victory');
    }
  }

  /** 执行引擎命令：成功则持久化并更新状态（触发音效），失败则提示原因且不改状态 */
  function run<T>(command: (current: RunState) => CommandResult<T>, sound?: SfxName): CommandResult<T> | null {
    const current = getState().run;
    if (!current) {
      setState({ notice: msg('app.no-run') });
      sfx.play('invalid');
      return null;
    }
    const result = command(current);
    if (result.ok) {
      persist(result.state);
      setState({ notice: null });
      if (sound && !isRunOver(result.state)) sfx.play(sound);
    } else {
      setState({ notice: result.reason });
      sfx.play('invalid');
    }
    return result;
  }

  function startFresh(seed: string, options?: NewRunOptions): void {
    const fresh = newRun(seed, options);
    // 新局从干净的表现层开始：不带上上一局残留的出牌快照
    setState({ screen: 'game', loadMessage: null, notice: null, pendingNewGame: null, presentation: null, busy: false });
    persist(fresh);
    sfx.play('select');
  }

  /** 已结束的对局不算活动存档：清掉存档，标题页不再提供「继续」 */
  function loadActive(): ReturnType<SaveStorage['load']> {
    const loaded = storage.load();
    if (loaded.run && isRunOver(loaded.run)) {
      storage.clear();
      return { status: 'none', run: null, message: null };
    }
    return loaded;
  }

  /** 离开 / 重入对局时表现层瞬态一并归零：出牌快照只属于当时那一手，不能跟着旧局进入新局或续局 */
  const CLEAN_PRESENTATION = { presentation: null, busy: false } as const;

  const actions: Actions = {
    init() {
      const loaded = loadActive();
      setState({
        hasSave: loaded.run !== null,
        loadMessage: loaded.message,
        run: null,
        screen: 'title',
        ...CLEAN_PRESENTATION,
      });
    },

    requestNewGame(seedInput, options) {
      const seed = normalizeSeed(seedInput ?? '') || generateSeed();
      const current = getState().run;
      // 胜利界面的存档是活动存档，但终局页没有覆盖确认弹层（只有标题页有）：此处直接覆盖开新局，
      // 否则「新游戏」/「同种子重开」会只设 pendingNewGame 而无弹层可确认（死按钮）
      if (getState().screen === 'game' && current?.phase === 'victory') {
        startFresh(seed, options);
        return;
      }
      if (getState().hasSave) {
        setState({ pendingNewGame: options ? { seed, options } : { seed }, notice: null });
        return;
      }
      startFresh(seed, options);
    },

    confirmNewGame() {
      const pending = getState().pendingNewGame;
      if (!pending) return;
      startFresh(pending.seed, pending.options);
    },

    cancelNewGame() {
      // 取消：不改现有存档
      setState({ pendingNewGame: null });
    },

    continueGame() {
      const loaded = loadActive();
      if (!loaded.run) {
        setState({ hasSave: false, loadMessage: loaded.message, screen: 'title', ...CLEAN_PRESENTATION });
        return;
      }
      setState({ run: loaded.run, screen: 'game', hasSave: true, loadMessage: loaded.message, notice: null, ...CLEAN_PRESENTATION });
    },

    backToTitle() {
      const current = getState().run;
      // 失败（已清档）与胜利界面（保留档直到玩家选择）：返回标题都清理活动存档，标题页不再提供「继续」
      if (current && (current.phase === 'victory' || current.phase === 'defeat')) {
        storage.clear();
        setState({ screen: 'title', run: null, hasSave: false, notice: null, pendingNewGame: null, loadMessage: null, ...CLEAN_PRESENTATION });
        return;
      }
      setState({ screen: 'title', notice: null, pendingNewGame: null, ...CLEAN_PRESENTATION });
    },

    continueEndless() {
      run((current) => continueEndless(current), 'select');
    },

    endRun() {
      // 胜利界面「结束本局」：按既有结束流程回标题并清理活动存档（设置不受影响）
      const current = getState().run;
      if (!current || current.phase !== 'victory') return;
      storage.clear();
      setState({ screen: 'title', run: null, hasSave: false, notice: null, pendingNewGame: null, loadMessage: null, ...CLEAN_PRESENTATION });
    },

    abandonRun() {
      // 只清理活动存档与内存对局；设置（静音 / 语言 / 更新开关）不受影响
      storage.clear();
      setState({ screen: 'title', run: null, hasSave: false, notice: null, pendingNewGame: null, loadMessage: null, ...CLEAN_PRESENTATION });
    },

    dismissNotice() {
      setState({ notice: null });
    },
    showNotice(key, params) {
      setState({ notice: msg(key, params) });
    },

    setBusy(busy) {
      if (getState().busy !== busy) setState({ busy });
    },

    selectBlind() {
      run((current) => selectBlind(current), 'select');
    },

    skipBlind() {
      const result = run((current) => skipBlind(current), 'select');
      if (result?.ok) {
        setState({ notice: msg('skip.success', { tag: contentRef('skipTag', result.value.tagId), message: result.value.message }) });
      }
    },

    playCards(cardUids) {
      // 演出中（快照未清）不再结算：青铃等星蚀会在出牌后立刻强制选中新手牌，按钮层之外动作层也要挡住重入
      if (getState().presentation) return;
      const before = getState().run;
      const result = run((current) => playCards(current, cardUids), 'play');
      if (result?.ok && before) setState({ presentation: deriveHandPresentation(before, result.state, cardUids) });
    },

    finishPresentation() {
      if (getState().presentation !== null) setState({ presentation: null, busy: false });
    },

    discardCards(cardUids) {
      if (getState().presentation) return;
      run((current) => discardCards(current, cardUids), 'discard');
    },

    sellJoker(uid) {
      if (getState().busy) {
        setState({ notice: msg('joker.busy-sell') });
        return;
      }
      run((current) => sellJoker(current, uid), 'sell');
    },

    reorderJoker(uid, dir) {
      if (getState().busy) {
        setState({ notice: msg('joker.busy-reorder') });
        return;
      }
      run((current) => reorderJoker(current, uid, dir));
    },

    buyShopItem(slot) {
      run((current) => buyShopItem(current, slot), 'buy');
    },

    buyVoucher() {
      run((current) => buyVoucher(current), 'buy');
    },

    buyCasket(slot) {
      run((current) => buyCasket(current, slot), 'open-casket');
    },

    pickPackOption(index) {
      run((current) => pickPackOption(current, index), 'pick-option');
    },

    skipPack() {
      run((current) => skipPack(current), 'select');
    },

    /** 返回引擎是否接受（true 才关闭目标选择界面） */
    useInstrument(uid, targets = []) {
      const result = run((current) => useConsumable(current, uid, targets), 'use-instrument');
      return result?.ok === true;
    },

    sellInstrument(uid) {
      run((current) => sellConsumable(current, uid), 'sell');
    },

    rerollShop() {
      run((current) => rerollShop(current), 'reroll');
    },

    leaveShop() {
      run((current) => leaveShop(current), 'select');
    },

    claimCashout() {
      run((current) => claimCashout(current), 'cashout');
    },

    exportSaveCode() {
      // 标题页没有内存对局时，从本地存档导出
      const current = getState().run ?? (getState().hasSave ? loadActive().run : null);
      if (!current || isRunOver(current)) {
        setState({ notice: msg('save.nothing-to-export') });
        return null;
      }
      return storage.exportCode(current);
    },

    peekActiveSave() {
      const current = getState().run;
      if (current && !isRunOver(current)) return current;
      if (!getState().hasSave) return null;
      const stored = storage.load().run;
      return stored && !isRunOver(stored) ? stored : null;
    },

    previewSaveCode(text) {
      const decoded = decodeSaveCode(text);
      return decoded.ok ? { ok: true, run: decoded.envelope.run } : { ok: false };
    },

    importSaveCode(text) {
      const result = storage.importCode(text);
      if (!result.ok) {
        // 失败：报错且不改变当前存档
        setState({ notice: msg('save.import-failed', { reason: result.reason }) });
        sfx.play('invalid');
        return false;
      }
      // 导入的是已结束的对局：只展示终局，不留活动存档（否则「再来一局」会被覆盖确认卡住）
      const over = isRunOver(result.value);
      if (over) storage.clear();
      sfx.play(over ? (result.value.phase === 'victory' ? 'victory' : 'defeat') : 'select');
      setState({
        run: result.value,
        screen: 'game',
        hasSave: !over,
        notice: msg(result.migrated ? 'save.import-ok-migrated' : 'save.import-ok'),
        pendingNewGame: null,
        ...CLEAN_PRESENTATION,
      });
      return true;
    },

    saveNow() {
      const current = getState().run;
      if (current && !isRunOver(current)) storage.save(current);
    },

    randomSeed() {
      return generateSeed();
    },

    hasJoker(id) {
      const current = getState().run;
      return !!current && !isRunOver(current) && current.jokers.some((j) => j.id === id && !j.disabled);
    },
  };

  return actions;
}

export { previewCashout, runSummary };
export type { AlmanacPort };
