import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import { createActions, type Actions } from '../state/actions';
import { createStore, type AppState, type Store } from '../state/store';
import { createStorage } from '../platform/storage';

export type { Actions, AppState };

export interface AppContext {
  store: Store;
  actions: Actions;
}

const Ctx = createContext<AppContext | null>(null);

/** 整个应用共用一个 store 与一组动作；启动时读取本地存档 */
export function AppProvider({ children }: { children: ReactNode }) {
  const ref = useRef<AppContext | null>(null);
  if (!ref.current) {
    const store = createStore();
    ref.current = { store, actions: createActions(store, createStorage()) };
  }
  const ctx = ref.current;
  const init = useCallback(() => ctx.actions.init(), [ctx]);
  useEffect(() => init(), [init]);
  useAutosaveOnHide(ctx.actions);
  return <Ctx.Provider value={ctx}>{children}</Ctx.Provider>;
}

export function useApp(): AppContext & { state: AppState } {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp 必须在 AppProvider 内使用');
  const state = useSyncExternalStore(ctx.store.subscribe, ctx.store.getState, ctx.store.getState);
  return { ...ctx, state };
}

/** 页面隐藏/关闭前尽量保存 */
function useAutosaveOnHide(actions: Actions): void {
  const save = useCallback(() => actions.saveNow(), [actions]);
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') save();
    };
    window.addEventListener('pagehide', save);
    window.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', save);
      window.removeEventListener('visibilitychange', onVisibility);
    };
  }, [save]);
}
