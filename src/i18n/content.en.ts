// 内容文案 · English（按稳定内容 id 索引）。中文以内容表（content/*.ts 与引擎里的 *_NAME 表）为唯一来源，
// 这里只放英文，取词接口见 content.ts。术语按 docs/I18N_GLOSSARY.md，禁用词见 uiTexts.en.ts 的说明。
import type { BlindKind, BossId, CasketSize, CasketType, ConsumableId, Edition, Enhancement, HandTypeId, JokerId, Rarity, SkipTagId, Suit, VoucherId } from '../engine/types';
import type { ConsumableKind } from '../content/consumables';
import type { DeckId, StakeId } from '../engine/types';

export interface ContentText {
  name: string;
  desc: string;
}

/** 12 个牌型：直白扑克名 */
export const HAND_NAME_EN: Record<HandTypeId, string> = {
  'flush-five': 'Flush Five of a Kind',
  'flush-house': 'Flush Full House',
  'five-of-a-kind': 'Five of a Kind',
  'straight-flush': 'Straight Flush',
  'four-of-a-kind': 'Four of a Kind',
  'full-house': 'Full House',
  flush: 'Flush',
  straight: 'Straight',
  'three-of-a-kind': 'Three of a Kind',
  'two-pair': 'Two Pair',
  pair: 'Pair',
  'high-card': 'High Card',
};

export const BLIND_NAME_EN: Record<BlindKind, string> = {
  small: 'Small Blind',
  big: 'Big Blind',
  boss: 'Eclipse',
};

export const RARITY_NAME_EN: Record<Rarity, string> = {
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
};

export const CONSUMABLE_KIND_NAME_EN: Record<ConsumableKind, string> = {
  orbit: 'Orbit',
  oracle: 'Oracle',
  mutation: 'Mutation',
};

/** 附魔：琉璃面向玩家严禁写成 Glass */
export const ENHANCEMENT_NAME_EN: Record<Enhancement, string> = {
  'ember-core': 'Ember Core',
  'flow-tint': 'Flow Tint',
  myriad: 'Myriad',
  'iron-star': 'Iron Star',
  'gold-year': 'Gilded',
  glass: 'Crystal',
};

/** 星印 */
export const EDITION_NAME_EN: Record<Edition, string> = {
  'frost-mark': 'Frost Mark',
  'flame-mark': 'Flame Mark',
  'rainbow-mark': 'Prism Mark',
};

export const CASKET_TYPE_NAME_EN: Record<CasketType, string> = {
  orbit: 'Orbit Casket',
  oracle: 'Oracle Casket',
  mutation: 'Mutation Casket',
  joker: 'Sigil Casket',
  standard: 'Card Casket',
};

/** 三档尺寸：禁用 Mega */
export const CASKET_SIZE_NAME_EN: Record<CasketSize, string> = {
  small: 'Small',
  large: 'Large',
  mega: 'Grand',
};

export const SUIT_NAME_EN: Record<Suit, string> = {
  spades: 'Spades',
  hearts: 'Hearts',
  clubs: 'Clubs',
  diamonds: 'Diamonds',
};

export const RANK_WORD_EN: Record<number, string> = {
  11: 'Jack',
  12: 'Queen',
  13: 'King',
  14: 'Ace',
};

/** 60 张契符（Pact Sigils） */
export const JOKER_TEXT_EN: Record<JokerId, ContentText> = {
  stardust: { name: 'Stardust', desc: '+4 Mult.' },
  gravel: { name: 'Gravel', desc: '+50 Chips.' },
  'twin-star': { name: 'Twin Star', desc: '+8 Mult if the played hand contains a Pair.' },
  'tri-glow': { name: 'Tri Glow', desc: '+12 Mult if the played hand contains Three of a Kind.' },
  prism: { name: 'Prism', desc: '+15 Mult if the played hand has at most 3 cards.' },
  afterglow: { name: 'Afterglow', desc: '+15 Mult when no Discards are left this round.' },
  stockpile: { name: 'Stockpile', desc: '+30 Chips for each remaining Discard.' },
  spatter: { name: 'Spatter', desc: 'Every played card scores.' },
  'ember-heart': { name: 'Ember Heart', desc: '+3 Mult for each scoring Heart.' },
  'dusk-blade': { name: 'Dusk Blade', desc: '+3 Mult for each scoring Spade.' },
  gilt: { name: 'Gilt', desc: '+3 Mult for each scoring Diamond.' },
  'root-cudgel': { name: 'Root Cudgel', desc: '+3 Mult for each scoring Club.' },
  'even-cadence': { name: 'Even Cadence', desc: '+4 Mult for each scoring even card (2/4/6/8/10).' },
  'odd-cadence': { name: 'Odd Cadence', desc: '+31 Chips for each scoring odd card (A/3/5/7/9).' },
  guise: { name: 'Guise', desc: '+30 Chips for each scoring face card (J/Q/K).' },
  grin: { name: 'Grin', desc: '+5 Mult for each scoring face card (J/Q/K).' },
  coffer: { name: 'Coffer', desc: 'Gain $4 at the end of the round.' },
  polish: { name: 'Polish', desc: '+20 Chips for each scoring card with an enchantment.' },
  inscription: { name: 'Inscription', desc: '+4 Mult for each scoring card with a star mark.' },
  'short-chapter': { name: 'Short Chapter', desc: '+60 Chips if the played hand has at most 2 cards.' },
  'dawn-dew': { name: 'Dawn Dew', desc: '+10 Mult on the first scoring hand of this round.' },
  echo: { name: 'Echo', desc: 'Mult \u00d73 if the same hand type was already played this round.' },
  'night-veil': { name: 'Night Veil', desc: 'Mult \u00d73 if all held cards are Spades or Clubs (at least 1).' },
  fourfold: { name: 'Fourfold', desc: 'Straights and Flushes may be made of 4 cards.' },
  byway: { name: 'Byway', desc: 'Straights may skip 1 rank.' },
  mayhem: { name: 'Mayhem', desc: 'The first reroll in every shop is free and does not raise later reroll prices.' },
  hoard: { name: 'Hoard', desc: 'If no Discards were used this round, gain $2 per remaining Discard at the end of the round.' },
  'nine-sky': { name: 'Nine Sky', desc: 'Gain $1 at the end of the round for each 9 in your deck.' },
  'flower-vase': { name: 'Flower Vase', desc: 'Mult \u00d73 if the played hand contains all four suits.' },
  minstrel: { name: 'Minstrel', desc: 'Hand size +2 and 1 fewer Hand each round.' },
  'star-weave': { name: 'Star Weave', desc: 'Mult \u00d72 if at least 2 different hand types were already played this round.' },
  'lone-stake': { name: 'Lone Stake', desc: 'Mult \u00d74 if the played hand is exactly 1 card.' },
  'star-interest': { name: 'Star Interest', desc: 'Gain $2 at cash out if you hold at least $10.' },
  corona: { name: 'Corona', desc: 'Mult \u00d72 if the played hand contains a Pair.' },
  eclipse: { name: 'Eclipse Sigil', desc: 'Mult \u00d73 if the played hand contains Three of a Kind.' },
  crown: { name: 'Crown', desc: 'In the held-card step, each King in hand gives Mult \u00d71.5.' },
  reprise: { name: 'Reprise', desc: 'The first scoring card triggers 2 extra times.' },
  resonance: { name: 'Resonance', desc: 'Mult \u00d73 if the played hand type is at least Level 3.' },
  // v0.7
  'first-light': { name: 'First Light', desc: '+30 Chips on the first scoring hand of this round.' },
  'seven-star': { name: 'Seven Stars', desc: '+40 Chips for each scoring 7.' },
  'star-keeper': { name: 'Star Keeper', desc: 'In the held-card step, each held card with a star mark gives +5 Mult.' },
  'twin-flow': { name: 'Twin Flow', desc: 'Mult \u00d72 if the played hand contains both Hearts and Diamonds (Myriad counts as any suit).' },
  'many-hues': { name: 'Many Hues', desc: '+40 Chips if at least 2 different hand types were already played this round.' },
  'star-vault': { name: 'Star Vault', desc: '+50 Mult if the played hand type is at least Level 3.' },
  // v0.9
  'ebb-tide': { name: 'Ebb Tide', desc: '+90 Chips when no Discards are left this round.' },
  'cinder-keep': { name: 'Cinder Keep', desc: 'If any Discard was used this round, gain $2 at the end of the round.' },
  'star-etch': { name: 'Star Etch', desc: '+25 Chips for each scoring card with a star mark.' },
  shimmer: { name: 'Shimmer', desc: '+2 Mult for each scoring card with an enchantment.' },
  'one-hue': { name: 'One Hue', desc: '+70 Chips if every played card shares one suit (debuffed cards count; Myriad counts as any suit).' },
  zenith: { name: 'Zenith', desc: '+35 Chips for each scoring Ace.' },
  afternote: { name: 'Afternote', desc: '+60 Chips if the same hand type was already played this round.' },
  lampkeeper: { name: 'Lampkeeper', desc: 'Hand size +1.' },
  'twin-reflection': { name: 'Twin Reflection', desc: 'Mult \u00d72 if the played hand is exactly Two Pair.' },
  'linked-pearls': { name: 'Linked Pearls', desc: 'Mult \u00d72 if the played hand is a Straight or a Straight Flush.' },
  'abiding-light': { name: 'Abiding Light', desc: '+2 Mult for each remaining Discard.' },
  nurture: { name: 'Nurture', desc: 'In the held-card step, each held card with an enchantment gives +15 Chips.' },
  'all-adorned': { name: 'All Adorned', desc: 'Mult \u00d72 if every played card has an enchantment (debuffed cards count).' },
  'celestial-pivot': { name: 'Celestial Pivot', desc: 'Hand size +1 and 1 more Hand each round.' },
  starcrown: { name: 'Starcrown', desc: 'Each scoring card with a star mark gives Mult \u00d71.5.' },
  nightfall: { name: 'Nightfall', desc: 'Mult \u00d72 when no Discards are left this round.' },
};

/** 46 张星仪（Astral Instruments）：星轨 Orbit · 星谕 Oracle · 星变 Mutation */
export const CONSUMABLE_TEXT_EN: Record<ConsumableId, ContentText> = {
  'lone-star': { name: 'Lone Star', desc: 'High Card Level +1.' },
  'twin-birth': { name: 'Twin Birth', desc: 'Pair Level +1.' },
  'co-shine': { name: 'Co-shine', desc: 'Two Pair Level +1.' },
  'tri-star': { name: 'Tri Star', desc: 'Three of a Kind Level +1.' },
  'flow-order': { name: 'Flow Order', desc: 'Straight Level +1.' },
  'even-glow': { name: 'Even Glow', desc: 'Flush Level +1.' },
  'full-hall': { name: 'Full Hall', desc: 'Full House Level +1.' },
  'four-signs': { name: 'Four Signs', desc: 'Four of a Kind Level +1.' },
  'silver-river': { name: 'Silver River', desc: 'Straight Flush Level +1.' },
  'five-lights': { name: 'Five Lights', desc: 'Five of a Kind Level +1.' },
  canopy: { name: 'Canopy', desc: 'Flush Full House Level +1.' },
  'sky-vault': { name: 'Sky Vault', desc: 'Flush Five of a Kind Level +1.' },
  'forge-star': { name: 'Forge Star', desc: 'Select 1\u20132 cards from your hand: their enchantment becomes Ember Core.' },
  'spark-flame': { name: 'Spark Flame', desc: 'Select 1\u20132 cards from your hand: their enchantment becomes Flow Tint.' },
  'melt-form': { name: 'Melt Form', desc: 'Select 1\u20132 cards from your hand: their enchantment becomes Myriad.' },
  'night-watch': { name: 'Night Watch', desc: 'Select 1\u20132 cards from your hand: their enchantment becomes Iron Star.' },
  'gather-gold': { name: 'Gather Gold', desc: 'Select 1\u20132 cards from your hand: their enchantment becomes Gilded.' },
  'split-crystal': { name: 'Split Crystal', desc: 'Select 1 card from your hand: its enchantment becomes Crystal.' },
  'frost-etch': { name: 'Frost Etch', desc: 'Select 1 card from your hand: its star mark becomes Frost Mark.' },
  'flame-etch': { name: 'Flame Etch', desc: 'Select 1 card from your hand: its star mark becomes Flame Mark.' },
  'rainbow-etch': { name: 'Rainbow Etch', desc: 'Select 1 card from your hand: its star mark becomes Prism Mark.' },
  'star-fall': { name: 'Star Fall', desc: 'Select 1 card from your hand: remove it from the deck and gain $3.' },
  'guide-star': { name: 'Guide Star', desc: 'A random hand type gains Level +1.' },
  'mirror-shade': {
    name: 'Mirror Shade',
    desc: 'Select 1 card from your hand: add a copy with the same rank and suit, without enchantment or star mark, to the bottom of the draw pile.',
  },
  'myriad-form': {
    name: 'Myriad Form',
    desc: 'Select 1\u20132 cards from your hand: their enchantment becomes Myriad and each gains a random Frost, Flame or Prism Mark.',
  },
  'star-cluster': { name: 'Star Cluster', desc: '2 different random hand types each gain Level +1.' },
  'void-return': { name: 'Void Return', desc: 'Select 1\u20132 cards from your hand: remove them from the deck, gaining $4 each.' },
  'quench-star': { name: 'Quench Star', desc: 'Select 1 card from your hand: its enchantment becomes Crystal and its star mark becomes Prism Mark.' },
  'spirit-gather': { name: 'Spirit Gather', desc: 'Gain a random Orbit in an empty slot.' },
  bounty: { name: 'Bounty', desc: 'Gain $6.' },
  'time-extend': { name: 'Time Extend', desc: 'During a round only: gain 1 extra Hand this round.' },
  'star-mantle': { name: 'Star Mantle', desc: 'Select 1\u20133 cards from your hand: each gains a random Frost, Flame or Prism Mark.' },
  // v0.7
  'dual-etch': { name: 'Dual Etch', desc: 'Select 1 card from your hand: its enchantment becomes Flow Tint and its star mark becomes Frost Mark.' },
  'star-condense': { name: 'Star Condense', desc: 'Select 1 card from your hand: its enchantment becomes Ember Core and its star mark becomes Prism Mark.' },
  'star-engrave': { name: 'Star Engrave', desc: 'Select 1\u20132 cards from your hand: their star marks become Flame Mark.' },
  'star-return': { name: 'Star Return', desc: 'During a round only: gain 1 extra Discard this round (cannot be used under Silent Echo).' },
  'star-cast': { name: 'Star Cast', desc: 'Select 1 card from your hand: its enchantment becomes Gilded and its star mark becomes Prism Mark.' },
  'star-surge': { name: 'Star Surge', desc: 'Gain $4 and a random hand type gains Level +1.' },
  // v0.9
  // 璃霜 / 璃焰：design 定稿写作 Glass Frost / Glassflame，但术语表（docs/I18N_GLOSSARY.md）规定「琉璃」面向玩家只能是 Crystal / Glazed、Glass 严禁使用
  //（tests/unit/i18n.test.ts 的 FORBIDDEN_EN 守卫整词拦截 Glass）；这里按术语表写 Crystal Frost / Crystal Flame，id 保留 glass-frost / glassflame
  'gilded-frost': { name: 'Gilded Frost', desc: 'Select 1 card from your hand: its enchantment becomes Gilded and its star mark becomes Frost Mark.' },
  'iron-flame': { name: 'Iron Flame', desc: 'Select 1 card from your hand: its enchantment becomes Iron Star and its star mark becomes Flame Mark.' },
  'glass-frost': { name: 'Crystal Frost', desc: 'Select 1 card from your hand: its enchantment becomes Crystal and its star mark becomes Frost Mark.' },
  flamehue: { name: 'Flamehue', desc: 'Select 1 card from your hand: its enchantment becomes Flow Tint and its star mark becomes Flame Mark.' },
  'flow-weave': { name: 'Flow Weave', desc: 'Select 1\u20132 cards from your hand: their enchantment becomes Flow Tint and each gains a random Frost, Flame or Prism Mark.' },
  'star-offering': { name: 'Star Offering', desc: 'Select 1 card from your hand: remove it from the deck and gain $5.' },
  'iron-weave': { name: 'Iron Weave', desc: 'Select 1\u20132 cards from your hand: their enchantment becomes Iron Star and each gains a random Frost, Flame or Prism Mark.' },
  glassflame: { name: 'Crystal Flame', desc: 'Select 1 card from your hand: its enchantment becomes Crystal and its star mark becomes Flame Mark.' },
};

/** 27 个星蚀（Star Eclipses） */
export const BOSS_TEXT_EN: Record<BossId, ContentText> = {
  grapple: { name: 'Grapple', desc: 'After each hand is played and refilled, discard up to 2 random cards from your hand without refilling.' },
  'flame-sever': { name: 'Flame Sever', desc: 'All Hearts are debuffed.' },
  'dim-gold': { name: 'Dim Gold', desc: 'All Diamonds are debuffed.' },
  'withered-vine': { name: 'Withered Vine', desc: 'All Clubs are debuffed.' },
  'black-thorn': { name: 'Black Thorn', desc: 'All Spades are debuffed.' },
  'mind-read': { name: 'Mind Read', desc: 'Only hands of exactly 5 cards score; smaller hands score 0 and still use a Hand.' },
  shackle: { name: 'Shackle', desc: 'Hand size \u22121.' },
  'old-scar': { name: 'Old Scar', desc: 'Cards played earlier this Ante are debuffed during this blind.' },
  rampart: { name: 'Rampart', desc: 'Target score \u00d74.' },
  'silver-pin': { name: 'Silver Pin', desc: 'Only 1 Hand this round; target score \u00d71.' },
  'crystal-etch': { name: 'Crystal Etch', desc: 'Base Chips and base Mult of hand types are halved (rounded up).' },
  'dark-lamp': { name: 'Dark Lamp', desc: 'All face cards (J/Q/K) are debuffed.' },
  'star-leak': { name: 'Star Leak', desc: 'After each hand scores, lose $1 immediately if you have more than $0 (including the hand that beats the blind).' },
  'mute-rite': { name: 'Mute Rite', desc: 'Instruments cannot be used during the round (they still work in blind select and can still be sold).' },
  'silent-echo': { name: 'Silent Echo', desc: 'Discards are fixed at 0 this round (Returning Spin has no effect).' },
  'red-eclipse': { name: 'Red Eclipse', desc: 'All Hearts and Diamonds are debuffed; Myriad cards are debuffed too.' },
  'stacked-ridges': { name: 'Stacked Ridges', desc: 'Target score \u00d73.' },
  'heavy-shackle': { name: 'Heavy Shackle', desc: 'Hand size \u22122.' },
  // v0.9
  'ink-eclipse': { name: 'Ink Eclipse', desc: 'All Spades and Clubs are debuffed; Myriad cards are debuffed too.' },
  'even-eclipse': { name: 'Even Eclipse', desc: 'All even cards (2/4/6/8/10) are debuffed.' },
  'brief-day': { name: 'Brief Day', desc: 'Only 2 Hands this round; target score \u00d72 (Loop, Extended Battle, Minstrel and Celestial Pivot have no effect; Time Extend still works).' },
  'severed-flow': { name: 'Severed Flow', desc: 'Discards are fixed at 1 this round (Returning Spin, Margin and Long Night have no effect; Star Return still works).' },
  'sun-fruit': { name: 'Sun Fruit', desc: 'On entry, Sigils are shuffled and turned face down; their effects still work, and they turn back after the blind is beaten.' },
  'shadow-frond': { name: 'Shadow Frond', desc: 'All playing cards are debuffed until you sell a Sigil.' },
  'amethyst-colossus': { name: 'Amethyst Colossus', desc: 'Target score \u00d76.' },
  'scarlet-core': { name: 'Scarlet Core', desc: 'A random Sigil is disabled for each hand, until that hand ends.' },
  'blue-chime': { name: 'Blue Chime', desc: '1 card in hand is always force-selected; every hand played or discarded must include it.' },
};

/** 4 个起始牌组（Decks，v0.7） */
export const DECK_TEXT_EN: Record<DeckId, ContentText> = {
  base: { name: 'Base', desc: 'No modifiers.' },
  headstart: { name: 'Headstart', desc: 'Start with $8.' },
  margin: { name: 'Margin', desc: '+1 Discard each round.' },
  loop: { name: 'Loop', desc: '+1 Hand each round.' },
};

/** 3 档难度（Stakes，v0.7） */
export const STAKE_TEXT_EN: Record<StakeId, ContentText> = {
  standard: { name: 'Standard', desc: 'No modifiers.' },
  headwind: { name: 'Headwind', desc: 'Small Blind and Big Blind rewards are $1 lower each.' },
  'long-night': { name: 'Long Night', desc: 'Includes Headwind; −1 Discard each round.' },
};

/** 8 张星券（Star Charters） */
export const VOUCHER_TEXT_EN: Record<VoucherId, ContentText> = {
  'lingering-interest': { name: 'Lingering Interest', desc: 'Raises the interest cap from $5 to $7.' },
  'light-shake': { name: 'Light Shake', desc: 'Lowers the base reroll price from $5 to $3; each paid reroll in the same shop still adds $1.' },
  'merchant-pact': { name: 'Merchant Pact', desc: 'Shop items and Caskets cost $1 less (minimum $1); Charters themselves are not discounted.' },
  'broad-pact': { name: 'Broad Pact', desc: 'Raises the Sigil slot limit from 5 to 6.' },
  'instrument-voucher': { name: 'Instrument Charter', desc: 'Raises the Instrument slot limit from 2 to 3.' },
  'full-hand': { name: 'Full Hand', desc: 'Hand size +1 each round.' },
  'returning-spin': { name: 'Returning Spin', desc: '+1 Discard each round (still fixed at 0 under Silent Echo).' },
  'extended-battle': { name: 'Extended Battle', desc: '+1 Hand each round (still fixed at 1 under Silver Pin).' },
};

/** 6 种星签（Star Omens） */
export const SKIP_TAG_TEXT_EN: Record<SkipTagId, ContentText> = {
  glean: { name: 'Glean Omen', desc: 'Gain $4 when you skip the blind.' },
  daybreak: { name: 'Daybreak Omen', desc: 'When you skip the blind, a random hand type gains Level +1.' },
  'orbit-trace': { name: 'Orbit Trace Omen', desc: 'When you skip the blind, gain a random Orbit; if Instrument slots are full, gain $3 instead.' },
  'oracle-heed': { name: 'Oracle Heed Omen', desc: 'When you skip the blind, gain a random Oracle; if Instrument slots are full, gain $3 instead.' },
  'mutation-drift': { name: 'Mutation Drift Omen', desc: 'When you skip the blind, gain a random Mutation; if Instrument slots are full, gain $4 instead.' },
  'whet-card': { name: 'Whet Card Omen', desc: 'When you skip the blind, a random card without an enchantment gains a random enchantment; if there is none, gain $3 instead.' },
};
