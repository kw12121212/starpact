// 图鉴 / 统计弹层（v0.9）：本机已见与统计的只读回看 + 重置（二次确认）。
// 复用 Modal（焦点圈闭 / Esc / 关闭后焦点回到入口）。未见过条目不渲染名称 / 说明 / 图像，只计入总数。
// 打开图鉴本身不会把任何条目记为已见（这里只渲染已见集合里的条目）。
import { useEffect, useRef, useState } from 'react';
import { Modal } from './Modal';
import { useAlmanac, useI18n, useT } from '../hooks';
import { almanacView, type SeenSectionView } from '../almanacView';

const KIND_NAME_KEY = { joker: 'almKindJoker', consumable: 'almKindConsumable', boss: 'almKindBoss', deck: 'almKindDeck', stake: 'almKindStake' } as const;

/** 已见条目按内容表顺序列出名称与说明（图鉴只显示已见，未见只贡献总数） */
function SeenSection({ section }: { section: SeenSectionView }) {
  const t = useT();
  const { kind, seen, total, rows } = section;
  return (
    <section className="alm-section" data-testid={`alm-seen-${kind}`} aria-label={t(KIND_NAME_KEY[kind])}>
      <h3>
        {t(KIND_NAME_KEY[kind])}
        <span className="alm-count" data-testid={`alm-seen-count-${kind}`}>
          {t('almCount', { seen, total })}
        </span>
      </h3>
      {rows.length === 0 ? (
        <p className="small muted alm-empty" data-testid={`alm-seen-empty-${kind}`}>
          {t('almSeenEmpty')}
        </p>
      ) : (
        <ul className="alm-list" data-testid={`alm-seen-list-${kind}`}>
          {rows.map((row) => (
            <li key={row.id} data-testid={`alm-seen-${kind}-${row.id}`}>
              <strong>{row.name}</strong>
              <span className="desc">{row.desc}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** 图鉴 / 统计弹层：统计总览、常用契符前 5、最近几局、五类已见；重置在弹层内二次确认 */
export function AlmanacDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { locale } = useI18n();
  const { almanac, data } = useAlmanac();
  const [confirming, setConfirming] = useState(false);
  // 焦点复位：重置按钮与确认框互相替换时，焦点不能掉到 body。
  // 进入确认 → 焦点到「取消」（破坏性操作的默认落点）；取消 / 确认后重置按钮回来 → 焦点回它。关闭弹层的焦点返回由 Modal 负责。
  const resetButtonRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const focusTargetRef = useRef<'cancel' | 'reset' | null>(null);
  useEffect(() => {
    if (focusTargetRef.current === 'cancel') cancelButtonRef.current?.focus({ preventScroll: true });
    else if (focusTargetRef.current === 'reset') resetButtonRef.current?.focus({ preventScroll: true });
    focusTargetRef.current = null;
  }, [confirming]);
  const view = almanacView(data, locale);
  return (
    <Modal title={t('almTitle')} onClose={onClose} testId="almanac-dialog" className="overlay-almanac">
      <div className="alm-scroll" data-testid="almanac-body">
        {/* 统计总览 */}
        <section className="alm-section" data-testid="alm-stats" aria-label={t('almStatsTitle')}>
          <h3>{t('almStatsTitle')}</h3>
          <dl className="alm-stats">
            <div>
              <dt>{t('almWins')}</dt>
              <dd data-testid="alm-wins">{view.wins}</dd>
            </div>
            <div>
              <dt>{t('almHighestAnte')}</dt>
              <dd data-testid="alm-highest-ante">{view.highestAnte}</dd>
            </div>
            <div>
              <dt>{t('almHighestEndless')}</dt>
              <dd data-testid="alm-highest-endless">{view.highestEndless}</dd>
            </div>
          </dl>
        </section>

        {/* 常用契符前 5 */}
        <section className="alm-section" data-testid="alm-top-jokers" aria-label={t('almTopJokersTitle')}>
          <h3>{t('almTopJokersTitle')}</h3>
          {view.top.length === 0 ? (
            <p className="small muted alm-empty" data-testid="alm-top-empty">
              {t('almTopEmpty')}
            </p>
          ) : (
            <ol className="alm-list alm-top" data-testid="alm-top-list">
              {view.top.map((row) => (
                <li key={row.id} data-testid={`alm-top-${row.id}`}>
                  <strong>{row.name}</strong>
                  <span className="alm-count">{t('almTimes', { n: row.count })}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* 最近几局 */}
        <section className="alm-section" data-testid="alm-recent" aria-label={t('almRecentTitle')}>
          <h3>{t('almRecentTitle')}</h3>
          {view.recent.length === 0 ? (
            <p className="small muted alm-empty" data-testid="alm-recent-empty">
              {t('almRecentEmpty')}
            </p>
          ) : (
            <ol className="alm-list alm-recent" data-testid="alm-recent-list">
              {view.recent.map((row, i) => (
                <li key={row.key} data-testid={`alm-recent-${i}`} data-won={row.won ? 'true' : 'false'}>
                  <strong>{row.result}</strong>
                  <span className="desc">{row.line}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* 已见五类 */}
        <div className="alm-sections" data-testid="alm-seen">
          {view.sections.map((section) => (
            <SeenSection key={section.kind} section={section} />
          ))}
        </div>

        {/* 重置：首次点击只显示确认 / 取消；确认后清空并保持弹层打开显示空态 */}
        <section className="alm-section alm-reset" data-testid="alm-reset">
          {!confirming ? (
            <button
              type="button"
              className="btn btn-ghost"
              ref={resetButtonRef}
              onClick={() => {
                focusTargetRef.current = 'cancel';
                setConfirming(true);
              }}
              data-testid="alm-reset-open"
            >
              {t('almReset')}
            </button>
          ) : (
            <div className="alm-reset-confirm" role="group" aria-label={t('almResetConfirmTitle')} data-testid="alm-reset-confirm-box">
              <p>{t('almResetConfirmBody')}</p>
              <div className="row">
                <button
                  type="button"
                  className="btn"
                  ref={cancelButtonRef}
                  onClick={() => {
                    focusTargetRef.current = 'reset';
                    setConfirming(false);
                  }}
                  data-testid="alm-reset-cancel"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    almanac.reset();
                    focusTargetRef.current = 'reset';
                    setConfirming(false);
                  }}
                  data-testid="alm-reset-confirm-button"
                >
                  {t('almResetConfirm')}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
      <p className="small muted alm-note" data-testid="alm-note">
        {t('almLocalOnly')}
      </p>
    </Modal>
  );
}
