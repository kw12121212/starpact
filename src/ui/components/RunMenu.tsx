import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { isRunOver, type Actions } from '../../state/actions';
import { presentationHoldsRound } from '../../state/presentation';
import type { AppState } from '../../state/store';
import { Modal } from './Modal';
import { SettingsDialog } from './SettingsDialog';
import { SaveCodeDialog } from './SaveCodeDialog';
import { OPEN_HELP } from '../hotkeys';
import { useT } from '../hooks';

/** 局内菜单当前显示的面板；null 表示菜单关闭 */
export type RunMenuView = 'main' | 'settings' | 'export' | 'abandon' | null;
export type RunMenuPanel = Exclude<RunMenuView, null>;

const HISTORY_FLAG = 'starpactRunMenu';

function pushMenuHistory(): void {
  window.history.pushState({ [HISTORY_FLAG]: true }, '');
}

/**
 * 局内菜单的开合状态与「浏览器后退」接线。
 * 进入局内时先压入一条历史记录；此后每次后退（popstate）都只在「打开 ↔ 关闭」之间切换菜单，
 * 并始终补回一条记录，所以后退永远不会离开当前对局。按钮打开也压入一条记录，关闭统一走 history.back()。
 */
export function useRunMenu(inRun: boolean): {
  view: RunMenuView;
  setView: (view: RunMenuView) => void;
  openMenu: () => void;
  closeMenu: () => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
} {
  const [view, setView] = useState<RunMenuView>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const viewRef = useRef<RunMenuView>(view);
  viewRef.current = view;

  useEffect(() => {
    if (!inRun) {
      setView(null);
      return;
    }
    pushMenuHistory();
  }, [inRun]);

  useEffect(() => {
    if (!inRun) return;
    const onPop = () => {
      const current = viewRef.current;
      if (current === null) {
        pushMenuHistory();
        setView('main');
      } else if (current === 'main') {
        pushMenuHistory();
        setView(null);
      } else {
        // 子面板（设置 / 导出 / 放弃）退回主菜单同样消耗了一条历史记录：必须补回，
        // 否则每进出一次就少一条受保护记录，几次之后浏览器后退就会离开对局
        pushMenuHistory();
        setView('main');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [inRun]);

  const openMenu = useCallback(() => {
    pushMenuHistory();
    setView('main');
  }, []);

  const closeMenu = useCallback(() => {
    const state = window.history.state as Record<string, unknown> | null;
    if (state && typeof state === 'object' && HISTORY_FLAG in state) window.history.back();
    else setView(null);
  }, []);

  return { view, setView, openMenu, closeMenu, buttonRef };
}

/** 顶栏里的局内菜单入口（≥44×44，与静音开关并列在顶栏安全区） */
export function RunMenuButton({ open, onOpen, buttonRef }: { open: boolean; onOpen: () => void; buttonRef: RefObject<HTMLButtonElement | null> }) {
  const t = useT();
  return (
    <button
      type="button"
      className="icon-btn run-menu-btn"
      aria-label={t('menu')}
      aria-haspopup="dialog"
      aria-expanded={open}
      title={t('menu')}
      data-testid="run-menu-open"
      ref={buttonRef}
      onClick={onOpen}
    >
      <span aria-hidden="true">☰</span>
    </button>
  );
}

/**
 * 局内统一菜单：继续、设置（语言 / 更新）、导出存档码、保存并返回标题、放弃本局（二次确认）。
 * 同一时间只显示一个弹层（主菜单 / 设置 / 导出 / 放弃确认）；打开、关闭与切换面板都不改对局状态。
 * 放弃本局走 actions.abandonRun（清理活动存档并回标题）；保存回标题只是 saveNow + backToTitle。
 */
export function RunMenu({ actions, view, onNavigate, onClose, saveActive }: {
  actions: Actions;
  view: RunMenuPanel;
  onNavigate: (view: RunMenuPanel) => void;
  onClose: () => void;
  /** 是否有有效的活动存档（v0.8 V8-10）：失败停留时为 false——没有可导出 / 可继续的进度 */
  saveActive: boolean;
}) {
  const t = useT();
  const [exportCode, setExportCode] = useState<string | null>(null);

  if (view === 'settings') {
    return <SettingsDialog onClose={onClose} />;
  }
  if (view === 'export') {
    return <SaveCodeDialog mode="export" code={exportCode} onClose={onClose} onImport={() => ({ ok: false })} />;
  }
  if (view === 'abandon') {
    return (
      <Modal title={t('abandonTitle')} onClose={onClose} testId="abandon-confirm">
        <p>{t('abandonBody')}</p>
        <div className="row wrap">
          <button type="button" className="btn" onClick={onClose} data-testid="abandon-cancel">
            {t('cancel')}
          </button>
          <button type="button" className="btn btn-danger" onClick={() => actions.abandonRun()} data-testid="abandon-confirm-button">
            {t('abandonConfirm')}
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={t('menuTitle')} onClose={onClose} testId="run-menu">
      <div className="run-menu-list">
        <button type="button" className="btn" onClick={onClose} data-testid="run-menu-resume">
          {t('continue')}
        </button>
        <button type="button" className="btn" onClick={() => onNavigate('settings')} data-testid="run-menu-settings">
          {t('settingsEntry')}
        </button>
        <button type="button" className="btn" onClick={() => window.dispatchEvent(new Event(OPEN_HELP))} data-testid="run-menu-help">
          {t('helpEntry')}
        </button>
        <button
          type="button"
          className="btn"
          disabled={!saveActive}
          onClick={() => {
            setExportCode(actions.exportSaveCode());
            onNavigate('export');
          }}
          data-testid="run-menu-export"
        >
          {saveActive ? t('exportSave') : t('exportSaveEnded')}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            // 进度随每步操作自动保存；这里再落一次盘后回标题，标题页「继续」可完整复原
            // 失败停留（v0.8 V8-10）：存档已清理，不再落盘，只回标题——按钮文案也不能再写「保存」
            if (saveActive) actions.saveNow();
            actions.backToTitle();
          }}
          data-testid="run-menu-back-title"
        >
          {saveActive ? t('menuBackTitle') : t('backToTitle')}
        </button>
        <p className="small muted" data-testid="run-menu-back-title-hint">
          {saveActive ? t('menuBackTitleHint') : t('menuEndedHint')}
        </p>
        {/* fix-v08-reverify N-07：失败停留（存档已清理、本局已结束）没有可放弃的本局——不再提供「放弃本局」；进行中 / 胜利停留保留 */}
        {saveActive && (
          <button type="button" className="btn btn-danger" onClick={() => onNavigate('abandon')} data-testid="run-menu-abandon">
            {t('menuAbandon')}
          </button>
        )}
      </div>
    </Modal>
  );
}

/**
 * 是否处于「局内」阶段（选盲 / 对局 / 结算 / 商店 / 开匣）：终局与标题页没有局内菜单。
 * 过关 / 失败最后一手的演出快照还挂在阶段路由之上时（引擎 phase 已切 cashout / defeat），对局页仍在显示并停留等「继续」：
 * 出牌那一刻起顶栏的菜单 / 帮助入口与「后退只开合菜单」的保护就都要在场，直到玩家点「继续」进入结算 / 终局为止。
 */
export function isInRun(state: AppState): boolean {
  if (state.screen !== 'game' || state.run === null) return false;
  // 终局页（胜利 / 失败）没有局内菜单：胜利界面自 v0.7 起保留活动存档，isRunOver(victory) 为 false，
  // 不能再靠 isRunOver 判断「是否局内」；只有过关 / 失败最后一手的演出快照仍挂着时（玩家还没点「继续」）才算局内
  if (state.run.phase === 'victory' || state.run.phase === 'defeat') return presentationHoldsRound(state.presentation, state.run);
  return presentationHoldsRound(state.presentation, state.run) || !isRunOver(state.run);
}
