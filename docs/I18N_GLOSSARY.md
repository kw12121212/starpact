# 星契牌局英文术语表（I18N Glossary）

本文件是游戏内英文文案的唯一译名来源，经副脑方案预审校定；中英两套文案均为原创，不沿用任何商业游戏的专名与译名。
新增或修改术语时先改这里，再改字典（`src/i18n/`），并同步评审。

## 语言范围

- 游戏内语言：简体中文（`zh-CN`，默认与回退语言）与 English（`en`）。
- 首次启动无保存值时跟随系统语言：系统语言以 `zh` 开头用简体中文，否则用 English；设置里可切换，立即生效并持久化在 `starpact:settings:v1`，与对局存档完全独立。
- 仓库文档（README、MECHANICS、ART_ASSETS 等）保持中文，只有游戏内文案双语。

## 核心系统

| 中文 | English | 短称 | 说明 |
| --- | --- | --- | --- |
| 星契牌局 | Starpact | — | 品牌；英文界面只用 Starpact |
| 契符 | Pact Sigils | Sigils | 对局内可收集、可出售的效果牌 |
| 星蚀（Boss 盲注） | Star Eclipses | Eclipses | Boss 盲注及其效果 |
| 星仪 | Astral Instruments | Instruments | 消耗牌：星轨 / 星谕 / 星变 |
| 星轨 | Orbit | — | 升级牌型的星仪 |
| 星谕 | Oracle | — | 改造牌面的星仪 |
| 星变 | Mutation | — | 只从星变匣获得的星仪 |
| 星券 | Star Charters | Charters | 永久生效的优惠券 |
| 星签 | Star Omens | Omens | 跳过盲注时结算的效果 |
| 星匣 | Star Caskets | Caskets | 商店里的开匣位 |
| 星匣类型 | Orbit Casket / Oracle Casket / Mutation Casket / Sigil Casket / Card Casket | — | 代码 id：orbit / oracle / mutation / joker / standard |
| 星匣尺寸 | Small / Large / Grand | — | 代码 id：small / large / mega |
| 附魔（牌面） | Enchantments | — | 见下表 |
| 星印（牌面） | Star Marks | — | 见下表 |

## 附魔与星印

| 中文 | English | 禁用写法 | 代码 id |
| --- | --- | --- | --- |
| 炽核 | Ember Core | — | ember-core |
| 流彩 | Flow Tint | — | flow-tint |
| 万华 | Myriad | Wild | myriad |
| 铁星 | Iron Star | Steel | iron-star |
| 岁金 | Gilded（可用 Gilded Year） | Gold Card | gold-year |
| 琉璃 | Crystal（可用 Glazed） | Glass（严禁面向玩家使用） | glass |
| 霜印 | Frost Mark | Foil | frost-mark |
| 焰印 | Flame Mark | Holographic | flame-mark |
| 虹印 | Prism Mark | Polychrome | rainbow-mark |

## 通用扑克词

Ante（底注）、Small Blind / Big Blind（小盲注 / 大盲注）、Star Coins（星币，数值仍写作 `$`）、Chips（筹码）、Mult（倍率；说明句可用 Multiplier）、Hands / Discards（出牌 / 弃牌次数）、Reroll（重摇）、Hand size（手牌上限）、Common / Uncommon / Rare（稀有度）。

## 牌型（12 个，直白扑克名）

High Card、Pair、Two Pair、Three of a Kind、Straight、Flush、Full House、Four of a Kind、Straight Flush、Five of a Kind、Flush Full House（同花葫芦）、Flush Five of a Kind（同花五条）。

## 花色（公有领域标准名）

Spades、Hearts、Clubs、Diamonds。牌名写作「点数 of 花色」，如 `6 of Spades`；J/Q/K/A 在文字里写 Jack / Queen / King / Ace。

## 文案风格

- 简短、直白、第二人称或无人称；描述以效果为主（`+4 Mult.`、`Gain $4 at the end of the round.`）。
- 数字与 `$` 保持原样；范围用 en dash（`1–2`）；倍率用 `×3`。
- 专有名词首次出现可用「全称（短称）」，之后用短称；窄屏文案优先用短称。
- 英文里不出现中文；中文里不出现英文（品牌名 Starpact 与 `Lv.` 等符号除外）。

## 禁用词（面向玩家的英文文案、术语表与任何仓库文件都不得出现）

对标原版游戏的名称明文（任何文件都不写出，测试用拆分字符类正则防止回流水），以及以下专名 / 回声：
Joker、Tarot、Planet、Spectral、Voucher、Booster Pack、Glass、Polychrome、Holographic、Foil、Skip Tag、Wild、Steel、Mega。
代码内部 id（如 `glass`、`mega`、`joker`）不面向玩家，可以保留。

## 相关测试

- `tests/unit/i18n.test.ts`：字典完整性、占位符一致、英文无中文残留与禁用词、内容 38/32/20/8/6 全覆盖、结构化消息渲染、切换语言不改存档。
- `tests/e2e/i18n.spec.ts`：English 下主要界面与更新面板、切换 / 重载持久化、桌面与手机布局无横向溢出。
