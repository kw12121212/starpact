import { useState } from 'react';
import type { OwnedJoker } from '../../engine/types';
import { jokerDef, RARITY_NAME } from '../../content/jokers';
import { offerCost, rerollPrice } from '../../engine/shop';
import { JokerCardView, JokerRow } from '../components/JokerRow';
import { JokerDetail } from '../components/JokerDetail';
import { Glyph } from '../art/Glyphs';
import { STR } from '../strings';
import type { ScreenProps } from './Title';

export function ShopScreen({ state, actions }: ScreenProps) {
  const run = state.run!;
  const shop = run.shop!;
  const [openUid, setOpenUid] = useState<number | null>(null);
  const open = run.jokers.find((j) => j.uid === openUid) as OwnedJoker | undefined;
  const price = rerollPrice(run.jokers, shop);
  const slotsFull = run.jokers.length >= run.jokerLimit;
  const canReroll = run.money >= price;

  return (
    <div className="center-page" data-testid="shop-screen">
      <div className="row-between">
        <h1>{STR.shop}</h1>
        <span className="num" data-testid="money">
          {STR.money} ${run.money}
        </span>
      </div>
      <div className="shop-grid" data-testid="shop-offers">
        {shop.offers.map((offer, slot) => {
          const def = jokerDef(offer.jokerId);
          const cost = offerCost(offer);
          const blocked = offer.sold ? '已售出' : slotsFull ? STR.slotsFull : run.money < cost ? STR.notEnoughMoney : null;
          return (
            <div className="shop-card" key={slot} data-testid={`shop-slot-${slot}`}>
              <JokerCardView joker={{ uid: -1 - slot, id: offer.jokerId, disabled: false, faceDown: false }} interactive={false} />
              <div className="info">
                <strong>
                  {def.name}
                  <span className={`rarity ${def.rarity}`} style={{ marginLeft: 8 }}>
                    {RARITY_NAME[def.rarity]}
                  </span>
                </strong>
                <span className="desc">{def.desc}</span>
                <span className="small num" data-testid={`shop-price-${slot}`}>
                  ${cost}
                </span>
                <button
                  type="button"
                  className="btn btn-small btn-primary"
                  disabled={blocked !== null}
                  onClick={() => actions.buyJoker(slot)}
                  data-testid={`shop-buy-${slot}`}
                  aria-label={`${STR.buy}${def.name}（$${cost}）${blocked ? `：${blocked}` : ''}`}
                >
                  {blocked ?? `${STR.buy} $${cost}`}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="row wrap">
        <button type="button" className="btn" disabled={!canReroll} onClick={() => actions.rerollShop()} data-testid="reroll-shop">
          {STR.reroll} ${price}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => actions.leaveShop()} data-testid="leave-shop">
          {STR.leaveShop}
        </button>
      </div>
      <section className="panel">
        <div className="row-between">
          <span className="small muted">{STR.owned}</span>
          <span className="small muted" data-testid="joker-slots">
            {run.jokers.length} / {run.jokerLimit}
          </span>
        </div>
        <JokerRow jokers={run.jokers} limit={run.jokerLimit} canAdjust onOpen={setOpenUid} />
      </section>
      {open && (
        <JokerDetail
          joker={open}
          index={run.jokers.indexOf(open)}
          count={run.jokers.length}
          canAdjust
          adjustBlockedReason={null}
          onMove={(dir) => actions.reorderJoker(open.uid, dir)}
          onSell={() => {
            actions.sellJoker(open.uid);
            setOpenUid(null);
          }}
          onClose={() => setOpenUid(null)}
        />
      )}
      <div className="small muted" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Glyph name="gravel" className="hint-glyph" />
        出售契符可得买价的一半（最低 $1）。
      </div>
      <span className="small muted num" data-testid="seed">
        {STR.seed} {run.seed}
      </span>
    </div>
  );
}
