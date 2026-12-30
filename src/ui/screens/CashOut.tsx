import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { GOLD_CARD_INCOME } from '../../engine/economy';
import { claimCashout, previewCashout } from '../../engine/run';
import { ART } from '../art/images';
import { interestCapFor } from '../../engine/vouchers';
import { INTEREST_PER } from '../../content/constants';
import { useReducedMotion } from '../useMotionPrefs';
import { useContent, useT } from '../hooks';
import { focusContext, modalOpen } from '../hotkeys';
import type { ScreenProps } from './Title';
import { cashoutPrimaryAction } from '../cashoutView';

/** 结算各项逐行出现的节奏 */
const ROW_MS = 260;
const ROW_MS_REDUCED = 60;

/**
 * 结算：各项收入逐行出现（点击 / 空格 / Enter 快进到全部显示），确认前星币不变，确认后由动作层只入账一次。
 * 金额全部来自只读的 previewCashout；利息附计算副注（每满 $5 +$1，上限 $5；持有余息券时 $7）。
 */
export function CashOutScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const t = useT();
  const c = useContent();
  const reduced = useReducedMotion();
  const cashout = previewCashout(run);
  const interestCap = interestCapFor(run);
  const final = run.ante >= 8 && run.blindIndex === 2;
  const rows: { key: string; node: ReactNode }[] = [
    {
      key: 'blind',
      node: (
        <li>
          <span>{t('blindReward')}</span>
          <span className="num" data-testid="cashout-blind">
            +${cashout.blindReward}
          </span>
        </li>
      ),
    },
    {
      key: 'hands',
      node: (
        <li>
          <span>
            {t('unusedHands')} × {cashout.unusedHands}
          </span>
          <span className="num" data-testid="cashout-hands">
            +${cashout.unusedHands}
          </span>
        </li>
      ),
    },
    {
      key: 'interest',
      node: (
        <li>
          <span>
            {t('interest')}
            <span className="small muted cashout-note" data-testid="cashout-interest-note">
              {interestCap > 5 ? t('interestNoteCharter', { per: INTEREST_PER, cap: interestCap }) : t('interestNote', { per: INTEREST_PER, cap: interestCap })}
            </span>
          </span>
          <span className="num" data-testid="cashout-interest">
            +${cashout.interest}
          </span>
        </li>
      ),
    },
    ...(cashout.jokerIncome.length > 0
      ? [
          {
            key: 'jokers',
            node: (
              <li>
                <span>{t('jokerIncome')}</span>
                <span className="num" data-testid="cashout-jokers">
                  {cashout.jokerIncome.map((e) => `${c.name('joker', e.jokerId)} +$${e.amount}`).join(', ')}
                </span>
              </li>
            ),
          },
        ]
      : []),
    {
      key: 'gold',
      node: (
        <li data-testid="cashout-gold-row">
          <span>{t('goldCardsTimes', { label: t('goldCardIncome'), count: cashout.goldCards, income: `$${GOLD_CARD_INCOME}` })}</span>
          <span className="num" data-testid="cashout-gold">
            +${cashout.goldCardIncome}
          </span>
        </li>
      ),
    },
  ];
  // 预载下一家商店的本地图片：用纯函数 claimCashout 在内存里派生（不写 store / 存档、不推进 RNG）
  useEffect(() => {
    const next = claimCashout(run);
    if (!next.ok || !next.state.shop) return;
    const shop = next.state.shop;
    const urls = [
      ...shop.items.flatMap((it) => (it.jokerId ? [ART.joker(it.jokerId)] : it.consumableId ? [ART.consumable(it.consumableId)] : [])),
      ...shop.caskets.map((c) => ART.casket(c.type)),
      ...(next.state.voucherOffer ? [ART.voucher(next.state.voucherOffer)] : []),
    ];
    for (const url of urls) {
      const img = new Image();
      img.src = url;
    }
  }, [run]);
  const [shown, setShown] = useState(() => (reduced ? rows.length : 0));
  const done = shown >= rows.length;
  useEffect(() => {
    if (done) return;
    const id = window.setTimeout(() => setShown((n) => n + 1), reduced ? ROW_MS_REDUCED : ROW_MS);
    return () => window.clearTimeout(id);
  }, [shown, done, reduced]);
  const skip = (): void => setShown(rows.length);
  // 空格 / Enter 快进：监听在 window 上（进入结算页时焦点在 body，绑在无 tabIndex 的容器上收不到键盘事件）；
  // 弹层打开或焦点在按钮 / 输入框上时让位（按钮自己响应 Enter / 空格），长按不重复触发
  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (modalOpen()) return;
      const ctx = focusContext();
      if (ctx.editable || ctx.interactive) return;
      e.preventDefault();
      if (e.repeat) return;
      skip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done]);
  return (
    // 结算逐行出现：点页面 / 点「快进」/ 空格 / Enter 快进到全部显示（不改金额）
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <div
      className="center-page"
      data-testid="cashout-screen"
      data-rows-shown={shown}
      onClick={() => {
        if (!done) skip();
      }}
    >
      <h1>{t('cashout')}</h1>
      <section className="panel">
        <ul className="cashout-list" data-testid="cashout-list">
          {rows.slice(0, shown).map((r) => (
            <Fragment key={r.key}>{r.node}</Fragment>
          ))}
        </ul>
        <div className="cashout-total" aria-live="polite">
          <span>{t('total')}</span>
          <span className="num" data-testid="cashout-total">
            +${cashout.total}
          </span>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          {t('withReason', { text: t('money'), reason: `$${run.money} → $${run.money + cashout.total}` })}
        </p>
      </section>
      {/* v0.8（V8-24）：按钮从首帧就是「确认并进入商店」语义；逐行没显示完时，第一下只补完全部收入显示（不改金额、不入账、不离开），
          补完后再点才入账进入商店 */}
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => {
          const action = cashoutPrimaryAction(shown, rows.length);
          if (action === 'claim') actions.claimCashout();
          else skip();
        }}
        data-testid="cashout-confirm"
        data-action={cashoutPrimaryAction(shown, rows.length)}
      >
        {final ? t('cashoutConfirmFinal') : t('confirmCashout')}
      </button>
    </div>
  );
}
