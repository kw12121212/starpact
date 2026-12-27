import { GOLD_CARD_INCOME } from '../../engine/economy';
import { previewCashout } from '../../engine/run';
import { useContent, useT } from '../hooks';
import type { ScreenProps } from './Title';

export function CashOutScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const t = useT();
  const c = useContent();
  const cashout = previewCashout(run);
  const final = run.ante >= 8 && run.blindIndex === 2;
  return (
    <div className="center-page" data-testid="cashout-screen">
      <h1>{t('cashout')}</h1>
      <section className="panel">
        <ul className="cashout-list" data-testid="cashout-list">
          <li>
            <span>{t('blindReward')}</span>
            <span className="num" data-testid="cashout-blind">
              +${cashout.blindReward}
            </span>
          </li>
          <li>
            <span>
              {t('unusedHands')} × {cashout.unusedHands}
            </span>
            <span className="num" data-testid="cashout-hands">
              +${cashout.unusedHands}
            </span>
          </li>
          <li>
            <span>{t('interest')}</span>
            <span className="num" data-testid="cashout-interest">
              +${cashout.interest}
            </span>
          </li>
          {cashout.jokerIncome.length > 0 && (
            <li>
              <span>{t('jokerIncome')}</span>
              <span className="num" data-testid="cashout-jokers">
                {cashout.jokerIncome.map((e) => `${c.name('joker', e.jokerId)} +$${e.amount}`).join(', ')}
              </span>
            </li>
          )}
          <li data-testid="cashout-gold-row">
            <span>{t('goldCardsTimes', { label: t('goldCardIncome'), count: cashout.goldCards, income: `$${GOLD_CARD_INCOME}` })}</span>
            <span className="num" data-testid="cashout-gold">
              +${cashout.goldCardIncome}
            </span>
          </li>
        </ul>
        <div className="cashout-total" aria-live="polite">
          <span>{t('total')}</span>
          <span className="num" data-testid="cashout-total" aria-live="polite">
            +${cashout.total}
          </span>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          {t('withReason', { text: t('money'), reason: `$${run.money} → $${run.money + cashout.total}` })}
        </p>
      </section>
      <button type="button" className="btn btn-primary" onClick={() => actions.claimCashout()} data-testid="cashout-confirm">
        {final ? t('cashoutConfirmFinal') : t('confirmCashout')}
      </button>
    </div>
  );
}
