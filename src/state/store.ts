// 极简可订阅状态容器（零 React 依赖，React 层用 useSyncExternalStore 接入）。
import type { RunState } from '../engine/types';
import type { Message } from '../i18n/messageCore';
import type { HandPresentation } from './presentation';
import type { NewRunOptions } from '../engine/run';

export interface AppState {
  /** 当前内存中的对局；标题页且未载入时为 null */
  run: RunState | null;
  screen: 'title' | 'game';
  /** 是否存在有效活动存档（决定标题页是否显示「继续」） */
  hasSave: boolean;
  /** 读档提示：回退备份 / 存档损坏等（结构化消息，界面按语言渲染，切换语言立即重绘） */
  loadMessage: Message | null;
  /** 最近一次操作的即时提示（非法原因、导入结果等；结构化消息，不存已渲染句子） */
  notice: Message | null;
  /** 新游戏等待覆盖确认时的待开种子与牌组 / 难度选择 */
  pendingNewGame: { seed: string; options?: NewRunOptions } | null;
  /** 计分演示进行中：禁止出售/调序契符 */
  busy: boolean;
  /** 出牌演出快照（不落盘的表现层瞬态）：存在时对局页继续展示并逐牌演示 */
  presentation: HandPresentation | null;
}

export type Listener = () => void;

export interface Store {
  getState(): AppState;
  setState(patch: Partial<AppState>): void;
  subscribe(listener: Listener): () => void;
}

export function createStore(initial: Partial<AppState> = {}): Store {
  let state: AppState = {
    run: null,
    screen: 'title',
    hasSave: false,
    loadMessage: null,
    notice: null,
    pendingNewGame: null,
    busy: false,
    presentation: null,
    ...initial,
  };
  const listeners = new Set<Listener>();
  return {
    getState: () => state,
    setState(patch) {
      state = { ...state, ...patch };
      for (const l of listeners) l();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
