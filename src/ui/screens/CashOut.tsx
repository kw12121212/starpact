import { GOLD_CARD_INCOME } from '../../engine/economy';
import { previewCashout } from '../../engine/run';
import { incomeLabel } from '../../engine/economy';
import { STR } from '../strings';
import type { ScreenProps } from './Title';

export function CashOutScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const c = previewCashout(run);
  const final = run.ante >= 8 && run.blindIndex === 2;
  return (
    <div className="center-page" data-testid="cashout-screen">
      <h1>{STR.cashout}</h1>
      <section className="panel">
        <ul className="cashout-list" data-testid="cashout-list">
          <li>
            <span>{STR.blindReward}</span>
            <span className="num" data-testid="cashout-blind">
              +${c.blindReward}
            </span>
          </li>
          <li>
            <span>
              {STR.unusedHands} × {c.unusedHands}
            </span>
            <span className="num" data-testid="cashout-hands">
              +${c.unusedHands}
            </span>
          </li>
          <li>
            <span>{STR.interest}</span>
            <span className="num" data-testid="cashout-interest">
              +${c.interest}
            </span>
          </li>
          {c.jokerIncome.length > 0 && (
            <li>
              <span>{STR.jokerIncome}</span>
              <span className="num" data-testid="cashout-jokers">
                {c.jokerIncome.map((e) => `${incomeLabel(e.jokerId)} +$${e.amount}`).join('，')}
              </span>
            </li>
          )}
          <li data-testid="cashout-gold-row">
            <span>
              {STR.goldCardIncome}：{c.goldCards} 张 × ${GOLD_CARD_INCOME}
            </span>
            <span className="num" data-testid="cashout-gold">
              +${c.goldCardIncome}
            </span>
          </li>
        </ul>
        <div className="cashout-total">
          <span>{STR.total}</span>
          <span className="num" data-testid="cashout-total">
            +${c.total}
          </span>
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          {STR.money}：${run.money} → ${run.money + c.total}
        </p>
      </section>
      <button type="button" className="btn btn-primary" onClick={() => actions.claimCashout()} data-testid="cashout-confirm">
        {final ? '确认并结算' : STR.confirmCashout}
      </button>
    </div>
  );
}
