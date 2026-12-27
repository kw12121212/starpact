// 弹层退场的「残影」：弹层本身在关闭请求时立即卸载（DOM 时序、焦点归位都不变），
// 这里另渲染一份纯视觉的快照做淡出，播完即移。快照来自弹层自身的 DOM，去掉 testid / id / aria 属性，
// 只用于过渡，不可聚焦、不响应点击、对辅助技术隐藏。
import { useSyncExternalStore } from 'react';

interface Ghost {
  id: number;
  html: string;
}

let ghost: Ghost | null = null;
let seq = 0;
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 把弹层元素转成可安全回放的快照：剥掉 testid / id / for / aria-*，避免残影被测试定位或被读屏读到 */
export function snapshotForGhost(el: Element | null): string {
  if (!el) return '';
  return el.outerHTML.replace(/\s(?:data-testid|id|for|aria-[\w-]+|data-closing)="[^"]*"/g, '');
}

/** 立即卸载的弹层留下一份淡出残影；ms ≤ 0 或没有快照时不留 */
export function spawnModalGhost(html: string, ms: number): void {
  if (typeof window === 'undefined' || ms <= 0 || !html) return;
  const id = ++seq;
  ghost = { id, html };
  emit();
  window.setTimeout(() => {
    if (ghost?.id === id) {
      ghost = null;
      emit();
    }
  }, ms + 40);
}

/** 残影层：挂在应用外壳里，同一时间最多一份 */
export function ModalGhostLayer() {
  const g = useSyncExternalStore(subscribe, () => ghost);
  if (!g) return null;
  return <div className="overlay ghost closing" aria-hidden="true" inert data-testid="modal-ghost" dangerouslySetInnerHTML={{ __html: g.html }} />;
}
