// 星券引擎：购买与持久化、待售延续与抽取、当店即时改价、轻摇+混沌、售价按内容表、银针优先级、利息与上限修正。
import { messageContaining, text } from './messageText';
import { describe, expect, it } from 'vitest';
import type { RunState, VoucherId } from '../../src/engine/types';
import { newRun, buyCasket, buyShopItem, claimCashout, rerollShop, sellJoker, selectBlind, leaveShop } from '../../src/engine/run';
import { buyVoucher, hasVoucher, interestCapFor, instrumentLimitFor, jokerLimitFor, offerVoucher, unownedVouchers } from '../../src/engine/vouchers';
import { casketPriceFor, casketSlotFree, itemCost, itemPriceFor, rerollPrice } from '../../src/engine/shop';
import { handSizeFor, handsPerRoundFor, discardsPerRoundFor } from '../../src/engine/bosses';
import { sellConsumable } from '../../src/engine/consumables';
import { interestFor, computeCashout } from '../../src/engine/economy';
import { jokerDef, sellPrice } from '../../src/content/jokers';
import { consumableDef, consumableSellPrice } from '../../src/content/consumables';
import { VOUCHERS, VOUCHER_IDS, VOUCHER_PRICE } from '../../src/content/vouchers';
import { parseSave, serializeSave, validateRun } from '../../src/engine/save';
import { Rng } from '../../src/engine/rng';
import { must, startRound, winBlind, withInstruments, withJokers } from './runHelpers';
import { clone } from './runHelpers';

const withVouchers = (s: RunState, vouchers: readonly VoucherId[], offer: VoucherId | null = null): RunState => ({
  ...s,
  vouchers: [...vouchers],
  voucherOffer: offer,
  jokerLimit: jokerLimitFor({ vouchers }),
  instrumentLimit: instrumentLimitFor({ vouchers }),
});

/** 进入商店（结算后）：星币 $10、有货架与待售星券 */
function shopRun(seed = 'VOUCHER', over: Partial<RunState> = {}): RunState {
  return { ...must(claimCashout(winBlind(startRound(seed)))), ...over };
}

const atShop = (s: RunState, over: Partial<RunState> = {}) => ({ ...s, phase: 'shop' as const, ...over });

describe('星券内容表', () => {
  it('8 张原创星券，id 唯一，售价 $10', () => {
    expect(VOUCHERS).toHaveLength(8);
    expect(new Set(VOUCHER_IDS).size).toBe(8);
    expect(VOUCHER_PRICE).toBe(10);
    expect(VOUCHERS.every((v) => v.name.endsWith('券') && v.desc.length > 0)).toBe(true);
  });
});

describe('购买星券', () => {
  it('购买待售星券：扣 $10、加入已拥有、本店不再出售；刷新/重开后保持', () => {
    const shop = shopRun('BUY1', { money: 20, voucherOffer: 'lingering-interest' });
    const r = buyVoucher(shop);
    expect(r.ok).toBe(true);
    if (!r.ok) throw new Error(text(r.reason));
    expect(r.value).toBe('lingering-interest');
    expect(r.state.money).toBe(10);
    expect(r.state.vouchers).toEqual(['lingering-interest']);
    expect(r.state.voucherOffer).toBeNull();
    expect(hasVoucher(r.state, 'lingering-interest')).toBe(true);
    // 利息上限 $7 随之生效
    expect(interestCapFor(r.state)).toBe(7);
    const restored = parseSave(serializeSave(r.state));
    expect(restored.ok && restored.value.run).toEqual(r.state);
  });

  it('星币不足拒绝且不扣款；开匣中与非商店阶段拒绝', () => {
    const shop = shopRun('BUY2', { money: 9, voucherOffer: 'glean' as unknown as VoucherId });
    const r = buyVoucher(shop);
    expect(r.ok).toBe(false);
    expect(r.state.money).toBe(9);
    expect(r.state.vouchers).toEqual([]);
    expect(r.state.voucherOffer).toBe('glean');
    const noOffer = buyVoucher(shopRun('BUY3', { voucherOffer: null }));
    expect(noOffer.ok).toBe(false);
    expect(newRun('BUY4').phase).toBe('blind-select');
    expect(buyVoucher(newRun('BUY4')).ok).toBe(false);
    const inPack = must(buyCasket(shopRun('BUY5', { money: 30, voucherOffer: 'glean' as unknown as VoucherId }), 0));
    expect(inPack.phase).toBe('pack');
    expect(buyVoucher(inPack).ok).toBe(false);
  });

  it('购买广契券/星仪券立即提高槽上限；6 张契符与 3 张星仪可持有，第 7/第 4 才因槽满被拒', () => {
    const shop = shopRun('LIMITS', { money: 60, voucherOffer: 'broad-pact' });
    const r = must(buyVoucher(shop));
    expect(r.jokerLimit).toBe(6);
    expect(r.instruments).toHaveLength(0);
    const six = withJokers(r, ['stardust', 'gravel', 'twin-star', 'tri-glow', 'prism', 'afterglow']);
    expect(six.jokers).toHaveLength(6);
    expect(six.jokers.length).toBeLessThan(six.jokerLimit + 1);
    expect(validateRun(six).ok).toBe(true);
    // 第 7 张：槽满
    const full = atShop({ ...six, shop: { ...six.shop!, items: [{ kind: 'joker', jokerId: 'coffer', consumableId: null, sold: false }, six.shop!.items[1]!] } });
    const seventh = buyShopItem(full, 0);
    expect(seventh).toMatchObject({ ok: false, reason: messageContaining('槽已满') });
    // 星仪券
    const withInst = must(buyVoucher(atShop({ ...r, voucherOffer: 'instrument-voucher', money: 40 })));
    expect(withInst.instrumentLimit).toBe(3);
    const three = withInstruments(withInst, ['lone-star', 'twin-birth', 'co-shine']);
    expect(three.instruments).toHaveLength(3);
    expect(casketSlotFree(three, 'orbit')).toBe(false);
    expect(casketSlotFree(withInstruments(withInst, ['lone-star', 'twin-birth']), 'orbit')).toBe(true);
    expect(validateRun(three).ok).toBe(true);
  });

  it('全部拥有后不再出现待售星券', () => {
    const all = withVouchers(shopRun('ALLOWNED'), VOUCHER_IDS);
    expect(all.voucherOffer).toBeNull();
    expect(unownedVouchers(all)).toEqual([]);
    const next = must(claimCashout(winBlind({ ...startRound('ALLOWNED'), vouchers: [...VOUCHER_IDS], jokerLimit: 6, instrumentLimit: 3 })));
    expect(next.voucherOffer).toBeNull();
  });
});

describe('待售星券的抽取与延续', () => {
  it('进入商店时从未拥有的星券中等概率抽 1 张；未买延续到下一家；买后下一家抽另一张未拥有的；同种子一致', () => {
    const first = shopRun('OFFER1');
    expect(first.voucherOffer).not.toBeNull();
    expect(VOUCHER_IDS).toContain(first.voucherOffer);
    expect(shopRun('OFFER1').voucherOffer).toBe(first.voucherOffer);
    // 未买：离开再进下一家商店，待售不变
    let s = must(leaveShop(first));
    s = must(selectBlind(s));
    s = must(claimCashout(winBlind(s)));
    expect(s.voucherOffer).toBe(first.voucherOffer);
    // 买了：本店为空，下一家抽下一张未拥有的
    const bought = must(buyVoucher({ ...s, money: 30 }));
    expect(bought.voucherOffer).toBeNull();
    let n = must(leaveShop(bought));
    n = must(selectBlind(n));
    n = must(claimCashout(winBlind(n)));
    expect(n.voucherOffer).not.toBeNull();
    expect(n.voucherOffer).not.toBe(first.voucherOffer);
    expect(n.vouchers).toEqual([first.voucherOffer]);
    // 同种子同操作：两次得到相同的待售序列
    const again = shopRun('OFFER1');
    expect(again.voucherOffer).toBe(first.voucherOffer);
    expect(again.rngState).toBe(first.rngState);
  });

  it('待售星券不随重摇改变；已全部拥有或已有待售时不消耗随机数', () => {
    const shop = shopRun('OFFER2', { money: 50 });
    const rerolled = must(rerollShop(shop));
    expect(rerolled.voucherOffer).toBe(shop.voucherOffer);
    const rng = new Rng(7);
    const state = rng.state;
    expect(offerVoucher(withVouchers(shop, VOUCHER_IDS), rng).voucherOffer).toBeNull();
    expect(rng.state).toBe(state);
    expect(offerVoucher(shop, rng)).toBe(shop);
    expect(rng.state).toBe(state);
  });

  it('迁移来的 v2 商店（无待售）不补发；下一家商店起提供', () => {
    const migratedShop = withVouchers(shopRun('MIGSHOP'), [], null);
    expect(migratedShop.voucherOffer).toBeNull();
    let next = must(leaveShop(migratedShop));
    next = must(selectBlind(next));
    next = must(claimCashout(winBlind(next)));
    expect(next.voucherOffer).not.toBeNull();
  });
});

describe('星券价格效果', () => {
  it('已拥有轻摇券与商约券：重摇基础价 $3；商品位与星匣位各减 $1 最低 $1；星券售价仍 $10', () => {
    const shop = atShop(withVouchers(shopRun('PRICES', { money: 50 }), ['light-shake', 'merchant-pact'], 'full-hand'), {
      shop: {
        items: [
          { kind: 'joker', jokerId: 'stardust', consumableId: null, sold: false },
          { kind: 'oracle', jokerId: null, consumableId: 'forge-star', sold: false },
        ],
        caskets: [
          { type: 'orbit', size: 'small', sold: false },
          { type: 'joker', size: 'mega', sold: false },
        ],
        paidRerolls: 0,
        freeRerollUsed: false,
        pack: null,
      },
    });
    expect(rerollPrice(shop.jokers, shop.shop!, shop.vouchers)).toBe(3);
    // 星屑 $2 → $1（最低 $1）；铸星 $3 → $2
    expect(itemCost(shop.shop!.items[0]!)).toBe(2);
    expect(itemPriceFor(shop, shop.shop!.items[0]!)).toBe(1);
    expect(itemPriceFor(shop, shop.shop!.items[1]!)).toBe(2);
    expect([casketPriceFor(shop, 'small'), casketPriceFor(shop, 'large'), casketPriceFor(shop, 'mega')]).toEqual([3, 5, 7]);
    const bought = must(buyShopItem(shop, 0));
    expect(bought.money).toBe(49);
    expect(bought.jokers.map((j) => j.id)).toEqual(['stardust']);
  });

  it('同店已付费重摇 1 次后买轻摇券：下次重摇立即 $3+1=$4，已付费次数不变，本店不再售星券', () => {
    const base = shopRun('LIGHTSHOP', { money: 50, voucherOffer: 'light-shake' });
    const rerolled = must(rerollShop(base)); // $5 → paidRerolls 1
    expect(rerolled.money).toBe(45);
    expect(rerollPrice(rerolled.jokers, rerolled.shop!, rerolled.vouchers)).toBe(6);
    const bought = must(buyVoucher(rerolled));
    expect(bought.money).toBe(35);
    expect(bought.shop!.paidRerolls).toBe(1);
    expect(bought.voucherOffer).toBeNull();
    expect(rerollPrice(bought.jokers, bought.shop!, bought.vouchers)).toBe(4);
    const again = must(rerollShop(bought));
    expect(again.money).toBe(31);
    expect(rerollPrice(again.jokers, again.shop!, again.vouchers)).toBe(5);
  });

  it('另一家商店买商约券后：未售商品位与星匣位立即各减 $1（最低 $1），已售位仍已售不可买', () => {
    const shop = shopRun('MERCHSHOP', { money: 50, voucherOffer: 'merchant-pact' });
    shop.shop!.items[1]!.sold = true;
    const before = shop.shop!.items.map((it) => itemPriceFor(shop, it));
    const casketBefore = shop.shop!.caskets.map((c) => casketPriceFor(shop, c.size));
    const bought = must(buyVoucher(shop));
    expect(bought.money).toBe(40);
    expect(bought.shop!.items[0]!.sold).toBe(false);
    expect(itemPriceFor(bought, bought.shop!.items[0]!)).toBe(Math.max(1, before[0]! - 1));
    expect(bought.shop!.items[1]!.sold).toBe(true);
    expect(itemPriceFor(bought, bought.shop!.items[1]!)).toBe(Math.max(1, before[1]! - 1));
    expect(bought.shop!.caskets.map((c) => casketPriceFor(bought, c.size))).toEqual(casketBefore.map((p) => Math.max(1, p - 1)));
    const soldAgain = buyShopItem(bought, 1);
    expect(soldAgain).toMatchObject({ ok: false, reason: messageContaining('已售出') });
  });

  it('轻摇券 + 混沌：首摇免费且不计涨价，之后 $3、$4；离店后新店恢复 $3', () => {
    const base = withVouchers(withJokers(shopRun('CHAOSLIGHT', { money: 50 }), ['mayhem']), ['light-shake']);
    const shop = atShop(base);
    const r1 = must(rerollShop(shop));
    expect(r1.money).toBe(50);
    expect(r1.shop!.paidRerolls).toBe(0);
    expect(r1.shop!.freeRerollUsed).toBe(true);
    const r2 = must(rerollShop(r1));
    expect(r2.money).toBe(47);
    const r3 = must(rerollShop(r2));
    expect(r3.money).toBe(43);
    let n = must(leaveShop(r3));
    n = must(selectBlind(n));
    n = must(claimCashout(winBlind(n)));
    expect(rerollPrice(n.jokers, n.shop!, n.vouchers)).toBe(0);
    const afterFree = must(rerollShop(n));
    expect(rerollPrice(afterFree.jokers, afterFree.shop!, afterFree.vouchers)).toBe(3);
  });

  it('未持有星券时价格与 v0.2 一致：重摇 $5 起，星匣 $4/$6/$8', () => {
    const shop = shopRun('NOPRICE');
    expect(rerollPrice(shop.jokers, shop.shop!, shop.vouchers)).toBe(5);
    expect([casketPriceFor(shop, 'small'), casketPriceFor(shop, 'large'), casketPriceFor(shop, 'mega')]).toEqual([4, 6, 8]);
  });
});

describe('出售价按内容表基础价', () => {
  it('商约券折后买下的契符与星仪、免费获得的星仪：出售价均为 max(1, floor(基础价/2))', () => {
    const shop = atShop(withVouchers(shopRun('SELLPRICE', { money: 50 }), ['merchant-pact']), {
      shop: {
        items: [
          { kind: 'joker', jokerId: 'corona', consumableId: null, sold: false },
          { kind: 'oracle', jokerId: null, consumableId: 'guide-star', sold: false },
        ],
        caskets: shopRun('SELLPRICE').shop!.caskets,
        paidRerolls: 0,
        freeRerollUsed: false,
        pack: null,
      },
    });
    const bought = must(buyShopItem(shop, 0));
    expect(bought.money).toBe(43); // $8 − $1
    const sold = must(sellJoker(bought, bought.jokers[0]!.uid));
    expect(sold.money).toBe(43 + sellPrice(jokerDef('corona')));
    expect(sellPrice(jokerDef('corona'))).toBe(4);
    const boughtInst = must(buyShopItem(shop, 1));
    expect(boughtInst.money).toBe(47); // $4 − $1
    const soldInst = must(sellConsumable(boughtInst, boughtInst.instruments[0]!.uid));
    expect(soldInst.money).toBe(47 + consumableSellPrice(consumableDef('guide-star').cost));
    expect(consumableSellPrice(consumableDef('guide-star').cost)).toBe(2);
    // 星签免费获得的星仪（实付 $0）：同样按内容表
    const free = withInstruments(shopRun('FREEINST'), ['mirror-shade']);
    const soldFree = must(sellConsumable(free, free.instruments[0]!.uid));
    expect(soldFree.money).toBe(free.money + consumableSellPrice(consumableDef('mirror-shade').cost));
    expect(consumableSellPrice(consumableDef('mirror-shade').cost)).toBe(2);
  });
});

describe('星券对次数与上限的修正', () => {
  it('续战券 +1 出牌、回旋券 +1 弃牌、盈手券 +1 手牌上限，进入盲注后生效并随存档保持', () => {
    const base = newRun('MODS');
    expect(handsPerRoundFor(base.jokers, null, base.vouchers)).toBe(4);
    expect(discardsPerRoundFor(base.jokers, null, base.vouchers)).toBe(3);
    expect(handSizeFor(base.jokers, null, base.vouchers)).toBe(8);
    const owned = withVouchers(base, ['extended-battle', 'returning-spin', 'full-hand']);
    expect(handsPerRoundFor(owned.jokers, null, owned.vouchers)).toBe(5);
    expect(discardsPerRoundFor(owned.jokers, null, owned.vouchers)).toBe(4);
    expect(handSizeFor(owned.jokers, null, owned.vouchers)).toBe(9);
    const round = must(selectBlind(owned));
    expect(round.handsLeft).toBe(5);
    expect(round.discardsLeft).toBe(4);
    expect(round.hand).toHaveLength(9);
    const restored = parseSave(serializeSave(round));
    expect(restored.ok && restored.value.run.handsLeft).toBe(5);
    expect(restored.ok && restored.value.run.discardsLeft).toBe(4);
    expect(restored.ok && restored.value.run.hand).toHaveLength(9);
    // 与契符修正叠加：行吟（手牌 +2、出牌 −1）
    const minstrel = withVouchers(withJokers(base, ['minstrel']), ['extended-battle', 'full-hand']);
    expect(handsPerRoundFor(minstrel.jokers, null, minstrel.vouchers)).toBe(4);
    expect(handSizeFor(minstrel.jokers, null, minstrel.vouchers)).toBe(11);
  });

  it('银针下出牌次数固定 1（续战券不生效），弃牌仍可用', () => {
    const base = withVouchers(newRun('SILVER'), ['extended-battle', 'returning-spin']);
    const boss = { ...base, blindIndex: 2 as const, bossId: 'silver-pin' as const };
    expect(handsPerRoundFor(boss.jokers, 'silver-pin', boss.vouchers)).toBe(1);
    const round = must(selectBlind(boss));
    expect(round.handsLeft).toBe(1);
    expect(round.discardsLeft).toBe(4);
  });

  it('余息券：利息上限 $7，上限内按 floor(持币/5)；结算按进入结算时持币计算', () => {
    const owned = withVouchers(newRun('INTEREST'), ['lingering-interest']);
    expect(interestCapFor(owned)).toBe(7);
    expect(interestFor(35, interestCapFor(owned))).toBe(7);
    expect(interestFor(30, interestCapFor(owned))).toBe(6);
    expect(interestFor(35, interestCapFor(newRun('X')))).toBe(5);
    const cash = { ...must(claimCashout(winBlind(startRound('INTEREST')))), phase: 'cashout' as const, money: 35, vouchers: ['lingering-interest' as const] };
    expect(computeCashout(cash).interest).toBe(7);
    const plain = { ...cash, vouchers: [] };
    expect(computeCashout(plain).interest).toBe(5);
  });

  it('契符槽上限与星券一致：广契券 6，否则 5；校验拒绝不一致的存档', () => {
    expect(jokerLimitFor({ vouchers: [] })).toBe(5);
    expect(jokerLimitFor({ vouchers: ['broad-pact'] })).toBe(6);
    expect(instrumentLimitFor({ vouchers: ['instrument-voucher'] })).toBe(3);
    expect(instrumentLimitFor({ vouchers: [] })).toBe(2);
    const bad = { ...newRun('CONSIST'), vouchers: ['broad-pact' as const] };
    expect(validateRun(bad).ok).toBe(false);
  });
});

describe('持久化', () => {
  it('已拥有星券、待售星券与动态上限在刷新/重开后保持；重开后用星仪槽的第 3 格', () => {
    const shop = atShop(withVouchers(shopRun('PERSISTV', { money: 40, voucherOffer: 'instrument-voucher' }), ['broad-pact'], 'instrument-voucher'));
    const bought = must(buyVoucher(shop));
    const restored = parseSave(serializeSave(bought));
    expect(restored.ok).toBe(true);
    if (!restored.ok) throw new Error(text(restored.reason));
    expect(restored.value.run).toEqual(bought);
    expect(restored.value.run.instrumentLimit).toBe(3);
    expect(restored.value.run.jokerLimit).toBe(6);
    const three = must(buyShopItem(atShop({ ...restored.value.run, shop: { ...bought.shop!, items: [{ kind: 'orbit', jokerId: null, consumableId: 'lone-star', sold: false }, bought.shop!.items[1]!] } }), 0));
    expect(three.instruments).toHaveLength(1);
    expect(clone(three).instrumentLimit).toBe(3);
  });
});
