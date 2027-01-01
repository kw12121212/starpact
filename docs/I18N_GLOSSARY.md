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
| 起始牌组 | Starting Deck（界面短写 Deck） | — | v0.7 新局选项：基础 Base / 启程 Headstart / 余裕 Margin / 回环 Loop（id：base / headstart / margin / loop） |
| 难度档 | Stake | — | v0.7 新局选项：标准 Standard / 逆风 Headwind / 长夜 Long Night（id：standard / headwind / long-night） |
| 无尽模式 | Endless | — | 击败第 8 底注星蚀并结算后可继续：底注 9 起基础目标 50,000 × 2^(底注−8) |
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

## 界面与对局工具（v0.5 新增文案）

按钮与标题用短写，无障碍标签写完整句；下表译名先于字典确定，对应键见 `src/i18n/uiTexts.*.ts`。

| 中文 | English | 说明 |
| --- | --- | --- |
| 菜单 / 局内菜单 | Menu / In-run Menu | 五个局内阶段共用的菜单入口与标题 |
| 保存并返回标题 / 放弃本局 | Save and Return to Title / Abandon Run | 确认标题 `Abandon this run?`，确认按钮 `Abandon` |
| 导出存档码 / 导入存档码 | Export Save / Import Save | 标题页入口、菜单项与对话框标题（v0.9 按钮文字规范定稿缩短，原 `Export Save Code` / `Import Save Code`）；本局已结束时菜单项 `导出存档码 · 本局已结束` = `Export Save (run over)` |
| 手牌自动排序：按点数 / 按花色 | Hand is auto-sorted: By Rank / By Suit | 只改显示顺序（默认按点数，补牌 / 读档后保持）；无障碍标签 `Hand is auto-sorted: {mode}. Tap to switch.` |
| 手牌 x / y、牌堆 x / y | Hand {n} / {max}、Deck {left} / {total} | 对局页常显的手牌数与抽牌堆剩余 / 总数 |
| 牌组 / 牌组一览 | Deck / Deck Overview | 牌组查看弹层；位置类别按物理位置：在手 In hand、在牌堆 In draw pile、已弃 Discarded、本底注已出 Played this ante（弃牌堆里本底注打出的牌）；同一底注洗回牌堆 / 在手的已出牌另加「出过 Played」标记（`data-played-this-ante`） |
| 本次得分 | Last hand | 整手演出结束时才定格 |
| 达标！/ 出牌次数用尽 | Blind cleared! / No hands left | 过关 / 失败停留标题；摘要 `This hand +{score} · {total} / target {target}`，失败另加 `({diff} short)` |
| 打出的牌 | Played cards | 演出区的无障碍名称 |
| 计分速度 | Scoring speed | 1×（标准）`1× (standard)`、2×（快）`2× (fast)`、4×（最快）`4× (fastest)` |
| 减少动态效果 | Reduce motion | 跟随系统 Follow system、开 On、关 Off |
| 弃牌用尽 | None left | 弃牌次数为 0 时的按钮文案（v0.9 按钮文字规范定稿，原「弃牌已用完 / No discards left」在 360 宽大字体下冲出按钮） |
| 读心预警 | Mind Read: under 5 cards scores 0 | 读心下已选 1–4 张时出牌按钮旁的预警（桌面在按钮上方一行，手机与按钮同行）；按钮「出牌 · 0 分」= `Play for 0`（v0.9 B-10：按钮文案不以全角标点结尾）；「消耗 1 次出牌」由确认条 `Under 5 cards: scores 0, uses a hand.` 说明 |
| 离开商店 | Leave | 商店吸底栏按钮（v0.9 定稿：原 `Leave Shop` 在 360 宽英文与 `Reroll` / `Levels` 同行放不下，缩为 `Leave`；牌型等级按钮文案见下方「按钮文字规范」）；价格留在卡片价格行，按钮只写 `Buy` / `购买`，无障碍名称含价格 `Buy {name} ({price}){reason}` |
| 基础 | base | 读心下筹码 × 倍率预览的标记；无障碍说明 `Preview shows base values; under Mind Read fewer than 5 cards score nothing` |
| 读心确认 | Under 5 cards: scores 0, uses a hand. | 确认条文案；按钮「取消 / 确认出牌」= `Cancel / Play anyway` |
| 读心拒绝 | Mind Read rejected the hand: fewer than 5 cards, 0 score | 不足 5 张出牌后的贡献明细文案 |
| 两段确认 | Confirm Sale / Confirm Skip | 出售契符、出售星仪、跳过盲注首次点击只进入待确认，2.5 秒内再次点击才执行；「取消」或失焦 / Esc 复位，复位不改星币与对局 |
| 导入覆盖确认 | Replace and import | 有活动存档时导入有效存档码先在弹窗内对比「当前存档 / Current save」与「待导入 / Incoming save」的底注、阶段、星币，取消不改任何东西 |
| 快览 | quick peek | 桌面悬停 / 键盘聚焦已持有的契符、星仪或待售星券时出现的名称 + 类别 + 效果 + 价格说明（`role=tooltip`）；带附魔 / 星印的手牌悬停、聚焦或手机长按可看效果 |
| 相邻项 | Previous / Next | 详情弹层底部的「上一项 / 下一项」与位置「x / n」 |
| 玩法说明 | How to Play | 标题页、局内菜单入口与 H 键打开的双语帮助：核心循环与计分公式、12 种牌型示例、6 附魔 + 3 星印效果表、利息 / 经济规则、快捷键、术语速查 |
| 术语速查 | Glossary | 帮助弹层里的 10 个核心术语（底注、盲注、星蚀、星签、筹码、倍率、契符、星仪、星券、星匣） |
| 首局引导 | first-run guide | 首次玩家（无活动存档）开始新局时在选盲页出现的 4 步引导：「上一步 / 下一步 / 跳过引导 / 开始吧」；状态写在设置 `onboardingSeen`，不进对局存档。v0.8 起：引导中点顶栏「?」或 Esc 关帮助不结束引导；帮助「核心循环与计分」分区有「重看新手引导 / Replay Tutorial」——在选盲页立即从第 1 步重开，否则提示「已重置引导，下次进入选盲页时显示」 |
| 声音 | Sound | 设置面板的音频区：「全部静音 / Mute all」「背景音乐 / Music」「音效 / Sound effects」，各带开关（开 / 关）与音量 |
| 结算副注 | interest note | 结算页利息行的计算说明：「每满 $5 +$1，上限 $5」或「……上限 $7（余息券）」 |
| 复盘 | recap | 终局页的差额、最终契符、最佳单次得分与本底注星蚀，以及「复制种子 / Copy seed」「同种子重开 / Same Seed」（v0.9 按钮文字规范定稿，原 `Restart with this seed`） |
| Toast | toast | 顶部浮层提示：普通提示约 3 秒自动消失（`role=status`），错误保留到关闭或操作成功（`role=alert`） |
| 已选 | selected | 手牌工具行的「x/5」与一键「取消选中 / Clear selection」 |
| 本底注进度 | This ante | 选盲页的三盲进度条（小盲注 → 大盲注 → 星蚀），星签挂在对应盲注上 |
| 禁用 / 强制（短标识） | Debuff / Forced | 手机牌面上的短标签；完整名称仍是 Debuffed / Forced |
| 本盲注生效中 / 查看星蚀说明 | Active in this blind / View Eclipse details: {name} | 星蚀入口的状态与无障碍标签 |

## 按钮文字规范（v0.9 定稿文案，v09-button-text-layout）

口径：按钮 / 动作控件在 360×737、360×800、390×844、412×843 中英与 1280×800 桌面下单行、不省略号裁切、居中、左右内边距 ≥8px、命中区 ≥44、同排等高；手机系统字体 1.0 / 1.15 / 1.3 三档同样满足。修复顺序：改短文案 → 调宽度 / 布局 → 必要时降字号（≥12px 且 ≥44）。按钮文案不以全角标点结尾（字典单测守护）。

| 中文 | English | 说明 |
|---|---|---|
| 出牌 | Play | 对局底栏主按钮（原 `Play Hand`；读心下「出牌 · 0 分」= `Play for 0`） |
| 弃牌 / 弃牌用尽 | Discard / None left | 弃牌次数为 0 时切换文案 |
| 牌型等级 | Levels | 手牌工具行按钮（新 key `handLevelsButton`，原 `Hand Levels` 在 360 英文工具行放不下）；弹层标题与无障碍名称仍是 `Hand Levels` |
| 开始新游戏 | Start New | 新局选项面板与覆盖确认的确认按钮（原 `Start New Game`） |
| 导出存档码 / 导入存档码 | Export Save / Import Save | 标题页入口、菜单项与对话框标题（原 `Export Save Code` / `Import Save Code`） |
| 确认并进入商店 | Go to the Shop | 结算页主按钮（原 `Confirm and go to the Shop`） |
| 星币不足 | Need more coins | 商店商品 / 星匣 / 星券买不起时的按钮原因（原 `Not enough Star Coins`；引擎拒绝消息 `Not enough Star Coins ($5 needed)` 不变） |
| 星仪槽已满 | Slots full | 星匣 / 星仪买不起原因（原 `Instrument slots are full`） |
| 契符槽已满 | Sigil slots full | 契符商品槽满原因（原 `Sigil slots are full`） |
| 同种子重开 | Same Seed | 终局页次级按钮（原 `Restart with this seed`） |
| 自动检查更新：已开启 / 已关闭 | Auto update check: on / off | 设置里的自动检查更新开关按钮（原 `Automatic update check: …`） |
| 出售（$ 2）/ 确认出售（$ 2） | Sell ($2) / Confirm Sale ($2) | 出售按钮用 `priceParen`（中文也用半角括号，不以全角标点结尾）；无障碍 / 卡面的 `paren` 仍是全角括号 |
| 跳过引导 | Skip | 首局引导的跳过按钮（原 `Skip the guide`，360 宽 1.3× 下三个按钮放不下） |
| 目录 / 12 种牌型（目录项） | Contents / The 12 hand types | 帮助弹层手机端的「目录」按钮（居中、带展开 / 收起箭头）与目录项；目录项 `helpHandsNav` 用短文案，分区标题仍是「12 种牌型（Lv.1 基础 筹码 × 倍率） / The 12 hand types (level 1 base Chips × Mult)」 |

## 帮助、提示与手牌布局（v0.6 新增文案）

帮助节标题与按钮用短写；说明句完整。对应键见 `src/i18n/uiTexts.*.ts`（`helpSigils*`、`helpNav*`、`hint*`）。

| 中文 | English | 说明 |
| --- | --- | --- |
| 契符（星契卡） | Pact Sigils (Sigils) | 帮助里的契符节标题：游戏内 60 张卡叫「契符」（v0.9 起；普通 31 / 少见 20 / 稀有 9），与「星契卡」同指（不做全局改名）；商店仍叫 星契商店 / Starpact Shop |
| 目录 | Contents | 帮助弹层的分区目录：核心循环与计分、12 种牌型、附魔与星印、契符（星契卡）、星币与利息、快捷键、术语速查 |
| 核心循环与计分 | Core loop and scoring | 帮助首区标题（目标、流程、本手得分 = 筹码 × 倍率） |
| 继续（过关 / 失败停留） | Continue | 最后一手打完后的停留按钮；只有点它或按 Enter / 空格才进入结算 / 终局，不再自动跳转 |
| 提示 | Hint | 对局页的提示助手开关（默认关、不写入存档）；无障碍标签 `Hint assistant: list the hand types you can make and a recommendation (base values)` |
| 推荐 | Best | 提示面板里的推荐牌型（基础分最高），理由 `Why: highest base score` / `理由：基础分最高` |
| 本手可组成（按基础值） | You can make (base values) | 当前手牌 1–5 张子集能组成的全部牌型及基础筹码 × 倍率 |
| 当前选中 | Current selection | 已选牌的牌型与基础值，只读参考，不改变推荐与手牌 |
| 按基础值，实际以本手计分为准 | Base values only — actual hand score may differ. | 持有契符、星蚀、附魔 / 星印或禁用牌存在时的提示 |
| 读心：必须打出 5 张才计分；手牌不足 5 张，本手无法得分 | Mind Read: a hand must be exactly 5 cards to score; fewer than 5 in hand, nothing scores. | 读心生效且手牌不足 5 张时提示助手不推荐 |
| 两行手牌（分开平铺） | two rows of cards | 手机对局页 8 张手牌 4+4 两行、9–11 张自动换行、12 张 4+4+4 / 13 张 5+4+4 三行（v0.9），牌与牌不重叠、每张独立可点；桌面 8 张单行、9–13 张换行 |

## 牌组、难度、无尽与帮助示例（v0.7 新增文案）

对应键见 `src/i18n/uiTexts.*.ts`（`deckSection`、`stakeSection`、`continueEndless`、`endRun`、`helpExample*`、`helpEx.*`）与 `src/i18n/content.en.ts`（`DECK_TEXT_EN`、`STAKE_TEXT_EN`）。

| 中文 | English | 说明 |
| --- | --- | --- |
| 继续无尽 | Continue Endless | 胜利界面主按钮：进入第 8 底注后的商店，离开后进第 9 底注 |
| 结束本局 | End Run | 胜利界面按钮：清理活动存档并回标题 |
| 示例 | Example（区块标题 Examples） | 帮助里的 worked example 可折叠块：「局面 / 手牌 → 步骤 → 结果」，数字由引擎复算 |
| 无其他修正 | No other modifiers. | 示例末尾的假设标注 |
| 已选 | Selected | 选项按钮选中态的读屏文本 |

v0.7 新增内容英文名（内容表中文为唯一来源，英文在 `content.en.ts`，经审校无禁用词）：

- 契符 6：初光 First Light、七辰 Seven Stars、藏星 Star Keeper、双流 Twin Flow、异彩 Many Hues、星穹 Star Vault。
- 星蚀 3：叠嶂 Stacked Ridges、红蚀 Red Eclipse、重枷 Heavy Shackle。
- 星仪 6：双刻 Dual Etch、凝星 Star Condense、铭星 Star Engrave（星谕）；回星 Star Return、星铸 Star Cast、星溢 Star Surge（星变）。

## 内容扩充（v0.9 新增文案）

对应 `src/i18n/content.en.ts`（`JOKER_TEXT_EN` 60 / `BOSS_TEXT_EN` 27 / `CONSUMABLE_TEXT_EN` 46）。v0.9 新增内容英文名（内容表中文为唯一来源；英文名由架构师在 change `v09-content-expansion` 定稿，副脑 2026-12-31 至 2027-01-02 禁用期间由铁匠代审）：

- 契符 16：落潮 Ebb Tide、拾烬 Cinder Keep、星纹 Star Etch、流光 Shimmer、独色 One Hue、元辰 Zenith、余音 Afternote（普通）；守灯 Lampkeeper、对影 Twin Reflection、连珠 Linked Pearls、长存 Abiding Light、养星 Nurture、全饰 All Adorned（少见）；辰枢 Celestial Pivot、星冕 Starcrown、尽夜 Nightfall（稀有）。
- 星蚀 4：墨蚀 Ink Eclipse、偶蚀 Even Eclipse、短昼 Brief Day、断流 Severed Flow。
- 星仪 8：霜金 Gilded Frost、铁焰 Iron Flame、璃霜 Crystal Frost、焰彩 Flamehue（星谕）；流衣 Flow Weave、献星 Star Offering、铁衣 Iron Weave、璃焰 Crystal Flame（星变）。
- 璃霜 / 璃焰：英文名为 Crystal Frost / Crystal Flame（「琉璃」面向玩家只能是 Crystal / Glazed，本表禁用词含 Glass；Gate 2 评审已确认），代码 id 仍为 `glass-frost` / `glassflame`（内部 id 不面向玩家）。
- 新英文名里 ≥8 字母的词在展示层有软连字符断点（`src/ui/displayText.ts`：Af·ter·note、Lamp·keep·er、Re·flec·tion、Ce·les·tial、Star·crown、Night·fall、Flame·hue、Of·fer·ing）。

## 图鉴与统计（v0.9 新增文案，只存本机）

标题页独立入口「图鉴 / 统计」打开的弹层：本机已见内容（契符 / 星仪 / 星蚀 / 牌组 / 难度）与统计（胜场、最高常规底注、无尽最高层数、常用契符、最近几局）。数据只保存在本机键 `starpact:almanac:v1`，不上传、不同步。

| 中文 | English | 说明 |
|---|---|---|
| 图鉴 / 统计 | Almanac / Stats | 标题页独立入口与弹层标题；不加入底部四入口 2×2 网格 |
| 统计总览 | Overview | 弹层第一区：三项统计 |
| 胜场 | Wins | 通关第 8 底注并领取结算的次数，每局至多 +1 |
| 最高常规底注 | Highest Ante | 常规流程达到过的最高底注（1–8） |
| 无尽最高层数 | Deepest Endless | 进入无尽后达到过的最高底注 − 8（第 9 底注 = 1 层） |
| 常用契符 | Most Used Sigils | 携带进入结算的场次计数前 5（同场同契符只计一次，并列按内容表顺序） |
| {n} 次 | {n}× | 常用契符的计数 |
| 最近几局 | Recent Runs | 最多 5 条、新在前；只在通关或失败时记录 |
| 通关 / 失败 | Cleared / Lost | 最近几局每条的结果 |
| {seen} / {total} | {seen} / {total} | 各类已见数 / 总数 |
| 尚未见过。 | None seen yet. | 某类已见为 0 时的空态 |
| 重置图鉴与统计… | Reset almanac & stats… | 弹层内重置按钮；首次点击只显示确认 / 取消 |
| 确认重置 | Reset | 二次确认按钮；清空本机已见与统计，不动对局存档与设置 |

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

- `tests/unit/i18n.test.ts`：字典完整性、占位符一致、英文无中文残留与禁用词、内容 60/46/27/8/6 全覆盖（v0.9 起）、结构化消息渲染、切换语言不改存档。
- `tests/e2e/i18n.spec.ts`：English 下主要界面与更新面板、切换 / 重载持久化、桌面与手机布局无横向溢出。
- `tests/e2e/ux-core.spec.ts`：v0.5 界面与体验（牌面与契符几何、布局顺序与提示条、局内菜单、手机一屏与桌面首屏、排序与牌组、计分演出、读心预警 / 确认）在桌面与手机、简体中文与 English 下的断言。
