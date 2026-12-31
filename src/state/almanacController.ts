// 图鉴 / 统计的共享控制器（v0.9）：AppProvider 创建一份，动作层拿 port 上报只读事件，React 层用 useAlmanac 订阅快照。
// - 同步读写 starpact:almanac:v1；写失败静默并保留本次内存态（游戏继续）；
// - 无变化不写盘、不通知（recordSeen 对已见 id 幂等）；
// - reset 仅清本键，不动对局存档与设置。
import { emptyAlmanac, recordDefeat, recordSeen, recordSettlement, recordVictory, observeRun, type Almanac, type SeenKind } from '../engine/almanac';
import type { RunState } from '../engine/types';
import type { AlmanacStorage } from '../platform/almanac';

/** 动作层可见的只读端口：只在成功命令的状态转换处被调用；不返回值给引擎决策 */
export interface AlmanacPort {
  /** 任何成功命令后：观测对局（最高常规底注 / 无尽层数） */
  observe(run: RunState): void;
  /** round→cashout 进入结算：对本局持有的去重契符 id 各计一次 */
  settlement(run: RunState): void;
  /** 进入 victory：胜场 +1（每局一次）并记录通关条目 */
  victory(run: RunState): void;
  /** 进入 defeat：记录失败条目（每局一次） */
  defeat(run: RunState): void;
}

/** 默认无操作端口：不传 almanac 时 createActions 行为与以前完全一致 */
export const SILENT_PORT: AlmanacPort = Object.freeze({ observe: () => undefined, settlement: () => undefined, victory: () => undefined, defeat: () => undefined });

export interface AlmanacController {
  /** 当前快照（不可变对象，变更即替换） */
  get(): Almanac;
  subscribe(listener: () => void): () => void;
  /** 记录已见（UI 展示钩子用）：去重、无变化不写盘 */
  recordSeen(kind: SeenKind, ids: readonly string[]): void;
  /** 二次确认后调用：清空已见与统计并删除本键 */
  reset(): void;
  /** 给 createActions 的只读端口 */
  readonly port: AlmanacPort;
}

export function createAlmanacController(storage: AlmanacStorage): AlmanacController {
  let data = storage.load();
  const listeners = new Set<() => void>();

  function commit(next: Almanac): void {
    if (next === data) return;
    data = next;
    storage.save(data);
    for (const l of listeners) l();
  }

  const port: AlmanacPort = {
    observe(run) {
      commit(observeRun(data, run));
    },
    settlement(run) {
      commit(recordSettlement(data, run.jokers.map((j) => j.id)));
    },
    victory(run) {
      commit(recordVictory(data, run));
    },
    defeat(run) {
      commit(recordDefeat(data, run));
    },
  };

  return {
    get: () => data,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    recordSeen(kind, ids) {
      commit(recordSeen(data, kind, ids));
    },
    reset() {
      data = emptyAlmanac();
      storage.clear();
      for (const l of listeners) l();
    },
    port,
  };
}
