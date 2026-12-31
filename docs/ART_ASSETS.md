# 美术资源清单（gflow 生成）

本游戏的位图全部是 gflow 原图，共 158 张（v0.1.0 的 52 张 + v0.2 的 36 张 + v0.3 的 27 张 + v0.7 的 15 张 + v0.9 的 28 张），由 Google Flow（`gflow` CLI，`gflow image t2i`，模型 NARWHAL）按原创提示词生成。无任何第三方游戏素材，仓库内没有程序绘制或临时顶替的位图。

生成日期：v0.1.0 为 2026-12-24（UTC 15:20–16:18），v0.2 前 28 张为 2026-12-25（UTC 03:59–04:25），v0.2 的 8 张替换图为 2026-12-26（UTC 02:29–02:38），v0.3 的 27 张为 2026-12-26（UTC 04:38–05:17），v0.7 的 15 张为 2026-12-30（UTC 04:14–04:44），v0.9 的 28 张为 2026-12-31（UTC 12:27–13:25）。提示词统一风格：星座/占星题材、深靛夜空 + 黄铜金 + 星光米白、扁平插画、无文字无水印。

统计口径：gflow 原图 158 张 = 关键位图 158 张（公共图 6、契符 60、星蚀 27、星仪 46、星匣 5、星券 8、星签 6）；v0.1.0 52 张 + v0.2 36 张（星仪 28 张 + 2026-12-26 替换的 8 张）+ v0.3 27 张（2026-12-26 生成）+ v0.7 15 张（2026-12-30 生成：契符 6、星蚀 3、星仪 6）+ v0.9 28 张（2026-12-31 生成：契符 16、星蚀 4、星仪 8）。158 张全部采用、废弃 0 张，每张都经读图确认清晰、无文字、风格统一、贴合概念。
仓库入库：web 文件 156 个（public/assets/gen，WebP，全部由 gflow 原图派生）+ 派生文件 29 个（favicon、Electron 图标、Android 启动器图标 / 自适应前景 / 启动图 / 背景色 27 个）。原图与中间图不入库。

## 批次与 credits

每张单独调用一次 t2i，调用前后各查一次余额；下表按批次汇总（批次内逐张余额见后文「逐张记录」）。

| 批次 | 张数 | 批前余额 | 批后余额 | 实际消耗 |
|---|---|---|---|---|
| 公共图（5 张） | 5 | 976 | 976 | 0 |
| 契符（30 张） | 30 | 976 | 976 | 0 |
| 星蚀（16 张） | 16 | 976 | 976 | 0 |
| 牌面底图（1 张） | 1 | 976 | 976 | 0 |
| 星轨（v0.2，12 张） | 12 | 976 | 976 | 0 |
| 星谕（v0.2，12 张） | 12 | 976 | 976 | 0 |
| 星变（v0.2，前 4 张） | 4 | 976 | 976 | 0 |
| 星变（v0.2 替换，4 张） | 4 | 976 | 976 | 0 |
| 星匣（v0.2 替换，4 张） | 4 | 976 | 976 | 0 |
| 契符（v0.3，8 张） | 8 | 976 | 976 | 0 |
| 星蚀（v0.3，4 张） | 4 | 976 | 976 | 0 |
| 星券（v0.3，8 张） | 8 | 976 | 976 | 0 |
| 星签（v0.3，6 张） | 6 | 976 | 976 | 0 |
| 牌面匣（v0.3，1 张） | 1 | 976 | 976 | 0 |
| 契符（v0.7，6 张） | 6 | 1050 | 1050 | 0 |
| 星蚀（v0.7，3 张） | 3 | 1050 | 1050 | 0 |
| 星仪（v0.7，6 张） | 6 | 1050 | 1050 | 0 |
| 契符（v0.9，16 张） | 16 | 1050 | 1050 | 0 |
| 星蚀（v0.9，4 张） | 4 | 1050 | 1050 | 0 |
| 星仪（v0.9，8 张） | 8 | 1050 | 1050 | 0 |

合计消耗 credits：0（v0.1.0、v0.2、v0.2 替换批与 v0.3 换图批的余额均为 976 → 976；v0.7 批为 1050 → 1050；v0.9 批为 1050 → 1050）。

gflow 传参错误记录（均未扣费、未重试、已改为单条 t2i）：① `gflow image batch … --project` 报 `No such option '--project'`（退出码 2）；② `gflow image t2i --prompts-file … --json` 报 `--json is single-prompt only`（`charged: no`）。

v0.2（2026-12-25）gflow 事故记录：星轨 12 张、星谕 12 张、星变前 4 张各自单独调用一次 t2i，逐张前后余额均为 976 → 976、合计消耗 0。第 29 张 spirit-gather 提交时被 WAF 拦截（HTTP 403，`PUBLIC_ERROR_UNUSUAL_ACTIVITY`，`charged: no`，未扣费、未生成），按规矩立即停手、未重试、未再发起任何 gflow 调用；老板 2026-12-25 决定当日不再调用 gflow，剩余 8 张（星变 4 张、星匣 4 张）当日改用代码绘制的临时图顶替，次日另批用 gflow 生成替换（见下一段）。另如实记录：v0.2 第一张 lone-star 生成成功（exit 0），但本机 runner 未识别返回字段 `media_name` 而自停，按原返回手工登记并修正解析后继续，未重复生成。

v0.2 替换批（2026-12-26）记录：只读探针正常（余额 976、状态 ok）。按上批相同的参数提交第 1 张时，Flow 对原项目 `caccacfd-b57c-4cbb-8187-d2d22f4683da`（标题 starpact-art）返回 project-not-found（`ConfigurationError`，HTTP 404，`charged: no`，未扣费、未生成）；该情况在 gflow CLI 0.119.0 与升级后的 0.123.0 下各发生一次，两次均立即停手、未重试、未换参数。本地项目目录里该 id 仍登记为 starpact-art（80 张），Flow 网页侧已不可访问，原因未知。老板 2026-12-26 拍板：授权用 `--project-name starpact-art` 新建同名项目生成这 8 张。新项目 id `e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，与原 80 张不在同一个 Flow 项目。8 张各单独调用一次 t2i（gflow CLI 0.123.0，模型 NARWHAL，1:1，相邻提交间隔 ≥60 秒），逐张前后余额均为 976 → 976、合计消耗 0，无报错、无拦截。上批为这 8 张准备的提示词原文只存在本机临时目录、未入库且已丢失，本批按同一模板重写原创提示词。两次失败调用的原始返回保存在仓库外的证据目录，未入库。

v0.3 换图批（2026-12-26）记录：v0.3 新增的 27 张位图在 2026-12-25 因当日不调用 gflow，先用代码绘制的临时图顶替；老板 2026-12-26 选定「现在用 gflow 生成 27 张替换图、复审后再发布 v0.3.0」。只读探针正常（gflow CLI 0.123.0，余额 976、状态 ok），沿用 v0.2 替换批新建的同名项目 `e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，未新建或切换项目。27 张各单独调用一次 t2i（模型 NARWHAL、1:1，按同一模板新写原创提示词），相邻提交间隔 60.1–70.5 秒，逐张前后余额均为 976 → 976、合计消耗 0。第 7 张 star-interest 在进入 Flow 客户端时返回 `UnexpectedError`（退出码 1，`charged: maybe`，`retryable: false`，发生在账号引导 / 区域解析阶段，不是 WAF / 403 / 404），按规矩立即停手、未重试、未改参数，期间未再发起任何 gflow 调用；经 Chief 转达老板授权后，先只读查余额确认仍为 976（那次失败未扣费），再以原脚本、原参数续跑一轮，余下 21 张全部成功。27 张逐张用 read_image 读图确认后全部采用、无废稿；short-chapter 的书签缎带上有细小的符号状纹样，经裁定在 256×256 下只作装饰点线、接受不重出。临时图生成脚本已随本批删除；原始返回、余额记录与原图保存在仓库外，未入库。
v0.7 新增批（2026-12-30）记录：老板 2026-12-30 授权用 gflow 生成 v0.7 新增的 15 张原创位图，但要求先用占位图不影响开发；开发阶段的占位图已在本批全部替换、未入库。只读探针正常（gflow CLI 0.123.0，余额 1050、状态 ok），沿用项目 `e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，未新建或切换项目。15 张各单独调用一次 t2i（模型 NARWHAL、1:1，按同一模板新写原创提示词：契符 / 星仪沿用深靛夜空 + 黄铜金 + 米白，星蚀沿用 dark eclipse boss entity 黑 + 珊瑚），相邻提交间隔 60–125 秒，逐张前后余额均为 1050 → 1050、合计消耗 0。第 8 张 red-eclipse 生成成功后，本地 runner 对整份 JSON 做子串匹配时误把 media id 中的 "403" 当成拦截而停手（`status: ok`、无 err、未扣费、非 WAF / 403 / 404 / charged:maybe），按规矩未自动续跑，经架构师核对授权并把停手判定改为只看 status / charged / error 字段后，以原参数续跑余下 7 张，全部成功。15 张逐张用 read_image 读图确认后全部采用、无废稿。原始返回、余额记录与原图保存在仓库外，未入库。
v0.9 新增批（2026-12-31）记录：老板 2026-12-31 拍板 v0.9 新增 28 张（契符 16 / 星蚀 4 / 星仪 8）先占位后 gflow；开发期的占位图与占位图生成脚本已随本批删除、未入库，仓库内不再有任何占位图。只读探针正常（gflow CLI 0.123.0，余额 1050、状态 ok），沿用项目 `e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，未新建或切换项目。28 张各单独调用一次 t2i（模型 NARWHAL、1:1，按同一模板新写原创提示词：契符 / 星仪沿用深靛夜空 + 黄铜金 + 米白，星蚀沿用 dark eclipse boss entity 黑 + 珊瑚），相邻提交间隔 110–154 秒（含每张前后各一次余额查询与 60–70 秒的固定间隔；第 1 张与第 2 张之间因停手等待授权相隔约 4 分钟），逐张前后余额均为 1050 → 1050、合计消耗 0。第 1 张 ebb-tide 生成成功后，本机 runner 因 stderr 里出现 gflow CLI 的升级提示（0.123.0 → 0.125.0 可升级）而按「stderr 非空」条件误停（`status: ok`、无 err、未扣费、非 WAF / 403 / 404 / charged:maybe），按规矩未自动续跑；经架构师核对授权（方案 B：停手判定只看 status / charged / error 字段，调用环境加 `GFLOW_CLI_UPDATE_CHECK=0`，不执行 `gflow update`）后，以原模型 / 宽高比 / 项目 / 提示词从第 2 张续跑，余下 27 张全部成功，第 1 张保留不重跑。28 张逐张用 read_image 读图确认后全部采用、无废稿；数张图的星盘 / 器物上有细小的占星符号纹样（元辰的日晷刻度环在 1024 原图含罗马数字），在 256×256 成品尺寸下只作装饰点线、不可辨读，按 v0.7 short-chapter 的先例接受不重出。原始返回、余额记录与原图保存在仓库外，未入库。

## 逐张记录

| # | 键 | 模型 | 生成前余额 | 生成后余额 | 本次消耗 |
|---|---|---|---|---|---|
| 1 | logo | NARWHAL | 976 | 976 | 0 |
| 2 | card-back | NARWHAL | 976 | 976 | 0 |
| 3 | table-bg | NARWHAL | 976 | 976 | 0 |
| 4 | app-icon | NARWHAL | 976 | 976 | 0 |
| 5 | splash | NARWHAL | 976 | 976 | 0 |
| 6 | stardust | NARWHAL | 976 | 976 | 0 |
| 7 | gravel | NARWHAL | 976 | 976 | 0 |
| 8 | twin-star | NARWHAL | 976 | 976 | 0 |
| 9 | tri-glow | NARWHAL | 976 | 976 | 0 |
| 10 | prism | NARWHAL | 976 | 976 | 0 |
| 11 | afterglow | NARWHAL | 976 | 976 | 0 |
| 12 | stockpile | NARWHAL | 976 | 976 | 0 |
| 13 | spatter | NARWHAL | 976 | 976 | 0 |
| 14 | ember-heart | NARWHAL | 976 | 976 | 0 |
| 15 | dusk-blade | NARWHAL | 976 | 976 | 0 |
| 16 | gilt | NARWHAL | 976 | 976 | 0 |
| 17 | root-cudgel | NARWHAL | 976 | 976 | 0 |
| 18 | even-cadence | NARWHAL | 976 | 976 | 0 |
| 19 | odd-cadence | NARWHAL | 976 | 976 | 0 |
| 20 | guise | NARWHAL | 976 | 976 | 0 |
| 21 | grin | NARWHAL | 976 | 976 | 0 |
| 22 | coffer | NARWHAL | 976 | 976 | 0 |
| 23 | echo | NARWHAL | 976 | 976 | 0 |
| 24 | night-veil | NARWHAL | 976 | 976 | 0 |
| 25 | fourfold | NARWHAL | 976 | 976 | 0 |
| 26 | byway | NARWHAL | 976 | 976 | 0 |
| 27 | mayhem | NARWHAL | 976 | 976 | 0 |
| 28 | hoard | NARWHAL | 976 | 976 | 0 |
| 29 | nine-sky | NARWHAL | 976 | 976 | 0 |
| 30 | flower-vase | NARWHAL | 976 | 976 | 0 |
| 31 | minstrel | NARWHAL | 976 | 976 | 0 |
| 32 | corona | NARWHAL | 976 | 976 | 0 |
| 33 | eclipse | NARWHAL | 976 | 976 | 0 |
| 34 | crown | NARWHAL | 976 | 976 | 0 |
| 35 | reprise | NARWHAL | 976 | 976 | 0 |
| 36 | grapple | NARWHAL | 976 | 976 | 0 |
| 37 | flame-sever | NARWHAL | 976 | 976 | 0 |
| 38 | dim-gold | NARWHAL | 976 | 976 | 0 |
| 39 | withered-vine | NARWHAL | 976 | 976 | 0 |
| 40 | black-thorn | NARWHAL | 976 | 976 | 0 |
| 41 | mind-read | NARWHAL | 976 | 976 | 0 |
| 42 | shackle | NARWHAL | 976 | 976 | 0 |
| 43 | old-scar | NARWHAL | 976 | 976 | 0 |
| 44 | rampart | NARWHAL | 976 | 976 | 0 |
| 45 | silver-pin | NARWHAL | 976 | 976 | 0 |
| 46 | crystal-etch | NARWHAL | 976 | 976 | 0 |
| 47 | sun-fruit | NARWHAL | 976 | 976 | 0 |
| 48 | shadow-frond | NARWHAL | 976 | 976 | 0 |
| 49 | amethyst-colossus | NARWHAL | 976 | 976 | 0 |
| 50 | blue-chime | NARWHAL | 976 | 976 | 0 |
| 51 | card-face | NARWHAL | 976 | 976 | 0 |
| 52 | scarlet-core | NARWHAL | 976 | 976 | 0 |
| 53 | lone-star | NARWHAL | 976 | 976 | 0 |
| 54 | twin-birth | NARWHAL | 976 | 976 | 0 |
| 55 | co-shine | NARWHAL | 976 | 976 | 0 |
| 56 | tri-star | NARWHAL | 976 | 976 | 0 |
| 57 | flow-order | NARWHAL | 976 | 976 | 0 |
| 58 | even-glow | NARWHAL | 976 | 976 | 0 |
| 59 | full-hall | NARWHAL | 976 | 976 | 0 |
| 60 | four-signs | NARWHAL | 976 | 976 | 0 |
| 61 | silver-river | NARWHAL | 976 | 976 | 0 |
| 62 | five-lights | NARWHAL | 976 | 976 | 0 |
| 63 | canopy | NARWHAL | 976 | 976 | 0 |
| 64 | sky-vault | NARWHAL | 976 | 976 | 0 |
| 65 | forge-star | NARWHAL | 976 | 976 | 0 |
| 66 | spark-flame | NARWHAL | 976 | 976 | 0 |
| 67 | melt-form | NARWHAL | 976 | 976 | 0 |
| 68 | night-watch | NARWHAL | 976 | 976 | 0 |
| 69 | gather-gold | NARWHAL | 976 | 976 | 0 |
| 70 | split-crystal | NARWHAL | 976 | 976 | 0 |
| 71 | frost-etch | NARWHAL | 976 | 976 | 0 |
| 72 | flame-etch | NARWHAL | 976 | 976 | 0 |
| 73 | rainbow-etch | NARWHAL | 976 | 976 | 0 |
| 74 | star-fall | NARWHAL | 976 | 976 | 0 |
| 75 | guide-star | NARWHAL | 976 | 976 | 0 |
| 76 | mirror-shade | NARWHAL | 976 | 976 | 0 |
| 77 | myriad-form | NARWHAL | 976 | 976 | 0 |
| 78 | star-cluster | NARWHAL | 976 | 976 | 0 |
| 79 | void-return | NARWHAL | 976 | 976 | 0 |
| 80 | quench-star | NARWHAL | 976 | 976 | 0 |
| 81 | spirit-gather | NARWHAL | 976 | 976 | 0 |
| 82 | bounty | NARWHAL | 976 | 976 | 0 |
| 83 | time-extend | NARWHAL | 976 | 976 | 0 |
| 84 | star-mantle | NARWHAL | 976 | 976 | 0 |
| 85 | orbit | NARWHAL | 976 | 976 | 0 |
| 86 | oracle | NARWHAL | 976 | 976 | 0 |
| 87 | mutation | NARWHAL | 976 | 976 | 0 |
| 88 | joker | NARWHAL | 976 | 976 | 0 |
| 89 | polish | NARWHAL | 976 | 976 | 0 |
| 90 | inscription | NARWHAL | 976 | 976 | 0 |
| 91 | short-chapter | NARWHAL | 976 | 976 | 0 |
| 92 | dawn-dew | NARWHAL | 976 | 976 | 0 |
| 93 | star-weave | NARWHAL | 976 | 976 | 0 |
| 94 | lone-stake | NARWHAL | 976 | 976 | 0 |
| 95 | star-interest | NARWHAL | 976 | 976 | 0 |
| 96 | resonance | NARWHAL | 976 | 976 | 0 |
| 97 | dark-lamp | NARWHAL | 976 | 976 | 0 |
| 98 | star-leak | NARWHAL | 976 | 976 | 0 |
| 99 | mute-rite | NARWHAL | 976 | 976 | 0 |
| 100 | silent-echo | NARWHAL | 976 | 976 | 0 |
| 101 | lingering-interest | NARWHAL | 976 | 976 | 0 |
| 102 | light-shake | NARWHAL | 976 | 976 | 0 |
| 103 | merchant-pact | NARWHAL | 976 | 976 | 0 |
| 104 | broad-pact | NARWHAL | 976 | 976 | 0 |
| 105 | instrument-voucher | NARWHAL | 976 | 976 | 0 |
| 106 | full-hand | NARWHAL | 976 | 976 | 0 |
| 107 | returning-spin | NARWHAL | 976 | 976 | 0 |
| 108 | extended-battle | NARWHAL | 976 | 976 | 0 |
| 109 | glean | NARWHAL | 976 | 976 | 0 |
| 110 | daybreak | NARWHAL | 976 | 976 | 0 |
| 111 | orbit-trace | NARWHAL | 976 | 976 | 0 |
| 112 | oracle-heed | NARWHAL | 976 | 976 | 0 |
| 113 | mutation-drift | NARWHAL | 976 | 976 | 0 |
| 114 | whet-card | NARWHAL | 976 | 976 | 0 |
| 115 | standard | NARWHAL | 976 | 976 | 0 |
| 116 | first-light | NARWHAL | 1050 | 1050 | 0 |
| 117 | seven-star | NARWHAL | 1050 | 1050 | 0 |
| 118 | star-keeper | NARWHAL | 1050 | 1050 | 0 |
| 119 | twin-flow | NARWHAL | 1050 | 1050 | 0 |
| 120 | many-hues | NARWHAL | 1050 | 1050 | 0 |
| 121 | star-vault | NARWHAL | 1050 | 1050 | 0 |
| 122 | stacked-ridges | NARWHAL | 1050 | 1050 | 0 |
| 123 | red-eclipse | NARWHAL | 1050 | 1050 | 0 |
| 124 | heavy-shackle | NARWHAL | 1050 | 1050 | 0 |
| 125 | dual-etch | NARWHAL | 1050 | 1050 | 0 |
| 126 | star-condense | NARWHAL | 1050 | 1050 | 0 |
| 127 | star-engrave | NARWHAL | 1050 | 1050 | 0 |
| 128 | star-return | NARWHAL | 1050 | 1050 | 0 |
| 129 | star-cast | NARWHAL | 1050 | 1050 | 0 |
| 130 | star-surge | NARWHAL | 1050 | 1050 | 0 |
| 131 | ebb-tide | NARWHAL | 1050 | 1050 | 0 |
| 132 | cinder-keep | NARWHAL | 1050 | 1050 | 0 |
| 133 | star-etch | NARWHAL | 1050 | 1050 | 0 |
| 134 | shimmer | NARWHAL | 1050 | 1050 | 0 |
| 135 | one-hue | NARWHAL | 1050 | 1050 | 0 |
| 136 | zenith | NARWHAL | 1050 | 1050 | 0 |
| 137 | afternote | NARWHAL | 1050 | 1050 | 0 |
| 138 | lampkeeper | NARWHAL | 1050 | 1050 | 0 |
| 139 | twin-reflection | NARWHAL | 1050 | 1050 | 0 |
| 140 | linked-pearls | NARWHAL | 1050 | 1050 | 0 |
| 141 | abiding-light | NARWHAL | 1050 | 1050 | 0 |
| 142 | nurture | NARWHAL | 1050 | 1050 | 0 |
| 143 | all-adorned | NARWHAL | 1050 | 1050 | 0 |
| 144 | celestial-pivot | NARWHAL | 1050 | 1050 | 0 |
| 145 | starcrown | NARWHAL | 1050 | 1050 | 0 |
| 146 | nightfall | NARWHAL | 1050 | 1050 | 0 |
| 147 | ink-eclipse | NARWHAL | 1050 | 1050 | 0 |
| 148 | even-eclipse | NARWHAL | 1050 | 1050 | 0 |
| 149 | brief-day | NARWHAL | 1050 | 1050 | 0 |
| 150 | severed-flow | NARWHAL | 1050 | 1050 | 0 |
| 151 | gilded-frost | NARWHAL | 1050 | 1050 | 0 |
| 152 | iron-flame | NARWHAL | 1050 | 1050 | 0 |
| 153 | glass-frost | NARWHAL | 1050 | 1050 | 0 |
| 154 | flamehue | NARWHAL | 1050 | 1050 | 0 |
| 155 | flow-weave | NARWHAL | 1050 | 1050 | 0 |
| 156 | star-offering | NARWHAL | 1050 | 1050 | 0 |
| 157 | iron-weave | NARWHAL | 1050 | 1050 | 0 |
| 158 | glassflame | NARWHAL | 1050 | 1050 | 0 |


## 采用的 gflow 图（web 文件 156 个）

| 文件 | 用途 | 体积 | 模型 | media id | 生成文件名 | 宽高比 | 读图结论 |
|---|---|---|---|---|---|---|---|
| `public/assets/gen/logo.webp` | 标题页主视觉（LogoMark 占位已替换）、Android 自适应图标前景 | 43.3 KB | NARWHAL | `1e72e404-f0fd-4ea5-acda-1762755c8b95` | `1e72e404-f0fd-4ea5-acda-1762755c8b95_1.jpg` | 1:1 | 双星交扣于黄铜环内，星轨为衬；无文字，缩到 120px 仍可辨 |
| `public/assets/gen/card-back.webp` | 曜果盲注中翻面契符的牌背 | 33.4 KB | NARWHAL | `a499d1f9-6ad6-490b-a73f-e682e4aeecbd` | `a499d1f9-6ad6-490b-a73f-e682e4aeecbd_1.jpg` | 2:3 | 黄铜八角星印 + 轨道环，米白星点铺底，对称，无文字 |
| `public/assets/gen/card-face.webp` | 手牌牌面底图（叠加点数与花色） | 6.1 KB | NARWHAL | `f62747d5-2fc8-4d4d-b0b3-86444613552d` | `f62747d5-2fc8-4d4d-b0b3-86444613552d_1.jpg` | 2:3 | 米白羊皮纸底 + 极淡星图纹 + 细黄铜内框，无点数字母，够浅可叠深色字 |
| `public/assets/gen/table-bg.webp` | 全站页面背景 | 11.3 KB | NARWHAL | `694e18cf-90b3-460a-9951-ba25dfdc804d` | `694e18cf-90b3-460a-9951-ba25dfdc804d_1.jpg` | 16:9 | 深靛绒面 + 淡金星座连线；原图四周有画框，派生时居中裁掉 7% |
| `public/assets/gen/jokers/stardust.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 14.9 KB | NARWHAL | `23bafa05-dba5-418b-950a-64ecf53d9192` | `23bafa05-dba5-418b-950a-64ecf53d9192_1.jpg` | 1:1 | 金色螺旋星云 |
| `public/assets/gen/jokers/gravel.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 10.3 KB | NARWHAL | `2c6b434d-9835-4c2a-a169-068c4f03fa8d` | `2c6b434d-9835-4c2a-a169-068c4f03fa8d_1.jpg` | 1:1 | 金色矿石堆 |
| `public/assets/gen/jokers/twin-star.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 15.5 KB | NARWHAL | `6bd8f091-5406-4cef-a8d4-e7f741ea672d` | `6bd8f091-5406-4cef-a8d4-e7f741ea672d_1.jpg` | 1:1 | 双星以轨道相连 |
| `public/assets/gen/jokers/tri-glow.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 7.7 KB | NARWHAL | `b95aa0e1-4377-4748-8740-260515f72444` | `b95aa0e1-4377-4748-8740-260515f72444_1.jpg` | 1:1 | 三星三角排列 |
| `public/assets/gen/jokers/prism.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 12.6 KB | NARWHAL | `020d2837-4676-46e4-a125-94b9e41151fe` | `020d2837-4676-46e4-a125-94b9e41151fe_1.jpg` | 1:1 | 棱镜折光 |
| `public/assets/gen/jokers/afterglow.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 13.2 KB | NARWHAL | `8405fe44-880d-4f3d-a23b-c2789929e8d6` | `8405fe44-880d-4f3d-a23b-c2789929e8d6_1.jpg` | 1:1 | 星空下的余晖地平线 |
| `public/assets/gen/jokers/stockpile.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 9.0 KB | NARWHAL | `454254be-9f3f-4514-989c-a8944241a7c7` | `454254be-9f3f-4514-989c-a8944241a7c7_1.jpg` | 1:1 | 黄铜封条的米白牌垛 |
| `public/assets/gen/jokers/spatter.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 13.1 KB | NARWHAL | `9f07e344-7e99-42e5-9259-af296737448d` | `9f07e344-7e99-42e5-9259-af296737448d_1.jpg` | 1:1 | 米白飞溅 |
| `public/assets/gen/jokers/ember-heart.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 9.8 KB | NARWHAL | `d2f89e43-e098-448b-a28f-95cd8b24c21c` | `d2f89e43-e098-448b-a28f-95cd8b24c21c_1.jpg` | 1:1 | 燃烧的红心 |
| `public/assets/gen/jokers/dusk-blade.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 11.2 KB | NARWHAL | `1e5af08e-099c-4bb2-9356-0cea8cb82b24` | `1e5af08e-099c-4bb2-9356-0cea8cb82b24_1.jpg` | 1:1 | 蓝刃短剑 |
| `public/assets/gen/jokers/gilt.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 15.2 KB | NARWHAL | `93d4e880-4f7d-4c21-8070-affc48fab204` | `93d4e880-4f7d-4c21-8070-affc48fab204_1.jpg` | 1:1 | 黄铜吊坠 |
| `public/assets/gen/jokers/root-cudgel.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 13.3 KB | NARWHAL | `c7038ebe-fec8-4d0b-a779-deb5c30bd34d` | `c7038ebe-fec8-4d0b-a779-deb5c30bd34d_1.jpg` | 1:1 | 缠藤木杖 |
| `public/assets/gen/jokers/even-cadence.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 11.3 KB | NARWHAL | `68629d3b-c571-403b-8adf-c677a01ba8d9` | `68629d3b-c571-403b-8adf-c677a01ba8d9_1.jpg` | 1:1 | 黄铜天平 |
| `public/assets/gen/jokers/odd-cadence.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 10.7 KB | NARWHAL | `fd287e21-1b77-4372-b851-e41e1dbae8a1` | `fd287e21-1b77-4372-b851-e41e1dbae8a1_1.jpg` | 1:1 | 三块刻星符石 |
| `public/assets/gen/jokers/guise.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 16.3 KB | NARWHAL | `b9852851-59d4-4a7e-a12c-f4c52953e5c2` | `b9852851-59d4-4a7e-a12c-f4c52953e5c2_1.jpg` | 1:1 | 瓷面具 |
| `public/assets/gen/jokers/grin.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 17.3 KB | NARWHAL | `bbe29218-76de-44a6-ab56-c76d112fe843` | `bbe29218-76de-44a6-ab56-c76d112fe843_1.jpg` | 1:1 | 月牙笑面 |
| `public/assets/gen/jokers/coffer.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 14.0 KB | NARWHAL | `ed879b84-6fd4-4f3c-a27f-f7885cf31deb` | `ed879b84-6fd4-4f3c-a27f-f7885cf31deb_1.jpg` | 1:1 | 星辉宝箱 |
| `public/assets/gen/jokers/echo.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 18.3 KB | NARWHAL | `391a0564-12b4-48c6-a5e2-63dda3bced1a` | `391a0564-12b4-48c6-a5e2-63dda3bced1a_1.jpg` | 1:1 | 同心圆环 |
| `public/assets/gen/jokers/night-veil.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 9.1 KB | NARWHAL | `5c8d47b3-03d6-4754-849b-71daae218fbd` | `5c8d47b3-03d6-4754-849b-71daae218fbd_1.jpg` | 1:1 | 半透明夜纱 |
| `public/assets/gen/jokers/fourfold.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 17.5 KB | NARWHAL | `753a2ccb-7b9f-4a47-8689-a45e0b358c65` | `753a2ccb-7b9f-4a47-8689-a45e0b358c65_1.jpg` | 1:1 | 四向星芒罗盘 |
| `public/assets/gen/jokers/byway.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 16.0 KB | NARWHAL | `4db08dc9-89dd-42bc-bacc-298061ab57f1` | `4db08dc9-89dd-42bc-bacc-298061ab57f1_1.jpg` | 1:1 | 星轨弯道 |
| `public/assets/gen/jokers/mayhem.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 14.6 KB | NARWHAL | `d7ae61aa-9d57-422d-bebc-c6dda5cde3a3` | `d7ae61aa-9d57-422d-bebc-c6dda5cde3a3_1.jpg` | 1:1 | 散乱星群 |
| `public/assets/gen/jokers/hoard.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 15.0 KB | NARWHAL | `05b8d736-db0e-4489-a74a-3885575c32d3` | `05b8d736-db0e-4489-a74a-3885575c32d3_1.jpg` | 1:1 | 金币碗 |
| `public/assets/gen/jokers/nine-sky.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 19.1 KB | NARWHAL | `4a7de5e7-d527-412e-9951-4a79c883d52e` | `4a7de5e7-d527-412e-9951-4a79c883d52e_1.jpg` | 1:1 | 层叠云阶 |
| `public/assets/gen/jokers/flower-vase.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 13.4 KB | NARWHAL | `9d9eebd1-f146-472e-9ec5-3c82cac3436e` | `9d9eebd1-f146-472e-9ec5-3c82cac3436e_1.jpg` | 1:1 | 星花瓶 |
| `public/assets/gen/jokers/minstrel.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 17.5 KB | NARWHAL | `c1a7ca55-362a-4090-a0f2-40641671cbdc` | `c1a7ca55-362a-4090-a0f2-40641671cbdc_1.jpg` | 1:1 | 山丘上的鲁特琴 |
| `public/assets/gen/jokers/corona.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 14.7 KB | NARWHAL | `079b747d-5053-437c-adb7-85c1e0794818` | `079b747d-5053-437c-adb7-85c1e0794818_1.jpg` | 1:1 | 黑日金冕 |
| `public/assets/gen/jokers/eclipse.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 13.5 KB | NARWHAL | `9a94effb-82aa-48dd-b1e5-512ccd712194` | `9a94effb-82aa-48dd-b1e5-512ccd712194_1.jpg` | 1:1 | 黑日食环（稀有契符，与星蚀主题呼应） |
| `public/assets/gen/jokers/crown.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 8.4 KB | NARWHAL | `5ada4cee-8e8c-4c33-9770-e2be4ad09904` | `5ada4cee-8e8c-4c33-9770-e2be4ad09904_1.jpg` | 1:1 | 黄铜王冠 |
| `public/assets/gen/jokers/reprise.webp` | 契符图形（对局契符栏、商店货架、契符详情） | 13.8 KB | NARWHAL | `b66beb79-dec1-4230-b5a9-a2da59f74730` | `b66beb79-dec1-4230-b5a9-a2da59f74730_1.jpg` | 1:1 | 双环交扣 |
| `public/assets/gen/bosses/grapple.webp` | 星蚀图形（选盲/对局页星蚀面板） | 9.8 KB | NARWHAL | `d87fcb64-7101-434f-91bd-6e79c540f2b6` | `d87fcb64-7101-434f-91bd-6e79c540f2b6_1.jpg` | 1:1 | 黑日钩爪 |
| `public/assets/gen/bosses/flame-sever.webp` | 星蚀图形（选盲/对局页星蚀面板） | 11.6 KB | NARWHAL | `bcca96e3-a7d4-47c7-bdde-4e0cf5a64d28` | `bcca96e3-a7d4-47c7-bdde-4e0cf5a64d28_1.jpg` | 1:1 | 断焰 |
| `public/assets/gen/bosses/dim-gold.webp` | 星蚀图形（选盲/对局页星蚀面板） | 16.3 KB | NARWHAL | `f957a61c-b8d9-44c9-abe8-2bae11b700b1` | `f957a61c-b8d9-44c9-abe8-2bae11b700b1_1.jpg` | 1:1 | 暗金方牌 |
| `public/assets/gen/bosses/withered-vine.webp` | 星蚀图形（选盲/对局页星蚀面板） | 14.4 KB | NARWHAL | `ed66b4de-2311-4862-afaf-3b25e03c8d9f` | `ed66b4de-2311-4862-afaf-3b25e03c8d9f_1.jpg` | 1:1 | 枯藤缠绕 |
| `public/assets/gen/bosses/black-thorn.webp` | 星蚀图形（选盲/对局页星蚀面板） | 18.1 KB | NARWHAL | `332c284f-2d16-4c72-9696-69887de642d9` | `332c284f-2d16-4c72-9696-69887de642d9_1.jpg` | 1:1 | 黑棘团 |
| `public/assets/gen/bosses/mind-read.webp` | 星蚀图形（选盲/对局页星蚀面板） | 19.3 KB | NARWHAL | `ba1f396d-b9e4-4dfc-974d-f15e9b1a5463` | `ba1f396d-b9e4-4dfc-974d-f15e9b1a5463_1.jpg` | 1:1 | 火环之眼 |
| `public/assets/gen/bosses/shackle.webp` | 星蚀图形（选盲/对局页星蚀面板） | 10.1 KB | NARWHAL | `c4176379-e475-46e9-a778-f8f3c7a5f57a` | `c4176379-e475-46e9-a778-f8f3c7a5f57a_1.jpg` | 1:1 | 双镣黑日 |
| `public/assets/gen/bosses/old-scar.webp` | 星蚀图形（选盲/对局页星蚀面板） | 12.9 KB | NARWHAL | `e2d91bf2-533f-4f22-a022-e8b517be9866` | `e2d91bf2-533f-4f22-a022-e8b517be9866_1.jpg` | 1:1 | 龟裂石板 |
| `public/assets/gen/bosses/rampart.webp` | 星蚀图形（选盲/对局页星蚀面板） | 17.4 KB | NARWHAL | `3fe5dd94-9299-49c4-81c0-992e23e4c756` | `3fe5dd94-9299-49c4-81c0-992e23e4c756_1.jpg` | 1:1 | 黄铜城门 |
| `public/assets/gen/bosses/silver-pin.webp` | 星蚀图形（选盲/对局页星蚀面板） | 13.4 KB | NARWHAL | `85357a2d-277b-45a7-ac76-0af9f6466f0d` | `85357a2d-277b-45a7-ac76-0af9f6466f0d_1.jpg` | 1:1 | 银针刺牌 |
| `public/assets/gen/bosses/crystal-etch.webp` | 星蚀图形（选盲/对局页星蚀面板） | 14.4 KB | NARWHAL | `95b030a7-6186-478b-96d9-3ba1d57ce263` | `95b030a7-6186-478b-96d9-3ba1d57ce263_1.jpg` | 1:1 | 晶体蚀刻 |
| `public/assets/gen/bosses/sun-fruit.webp` | 星蚀图形（选盲/对局页星蚀面板） | 19.4 KB | NARWHAL | `cbad44e5-b4ea-4e4f-916d-4ea17b85ad3f` | `cbad44e5-b4ea-4e4f-916d-4ea17b85ad3f_1.jpg` | 1:1 | 黑日果 |
| `public/assets/gen/bosses/shadow-frond.webp` | 星蚀图形（选盲/对局页星蚀面板） | 12.1 KB | NARWHAL | `9eae3995-50b3-4b24-8713-1f83ba93ab86` | `9eae3995-50b3-4b24-8713-1f83ba93ab86_1.jpg` | 1:1 | 银羽 |
| `public/assets/gen/bosses/amethyst-colossus.webp` | 星蚀图形（选盲/对局页星蚀面板） | 17.6 KB | NARWHAL | `66982496-3660-457b-9d64-719ef5897027` | `66982496-3660-457b-9d64-719ef5897027_1.jpg` | 1:1 | 紫晶巨人 |
| `public/assets/gen/bosses/scarlet-core.webp` | 星蚀图形（选盲/对局页星蚀面板） | 15.9 KB | NARWHAL | `22dc849c-3170-4b60-a894-d5ef4bf9e59e` | `22dc849c-3170-4b60-a894-d5ef4bf9e59e_1.jpg` | 1:1 | 绯红晶心 |
| `public/assets/gen/bosses/blue-chime.webp` | 星蚀图形（选盲/对局页星蚀面板） | 13.8 KB | NARWHAL | `715a6b13-5d3c-4b27-b9fe-8cfaad357c44` | `715a6b13-5d3c-4b27-b9fe-8cfaad357c44_1.jpg` | 1:1 | 蓝钟 |
| `public/assets/gen/consumables/lone-star.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 7.0 KB | NARWHAL | `5fd24c20-401a-4e80-be6a-6faed63683a0` | `5fd24c20-401a-4e80-be6a-6faed63683a0_1.jpg` | 1:1 | 单颗黄铜大星居中，细轨道环带刻度，四周留白安静 |
| `public/assets/gen/consumables/twin-birth.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 12.4 KB | NARWHAL | `e65b1f04-a8e8-4023-8b92-2660fb7a4e0a` | `e65b1f04-a8e8-4023-8b92-2660fb7a4e0a_1.jpg` | 1:1 | 两颗同款星并排以短弧相连，同处一环 |
| `public/assets/gen/consumables/co-shine.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 12.1 KB | NARWHAL | `e258d40b-dba8-47a5-beed-cc8c12454149` | `e258d40b-dba8-47a5-beed-cc8c12454149_1.jpg` | 1:1 | 两对星各自以弧相连，共处同一轨道环 |
| `public/assets/gen/consumables/tri-star.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 14.1 KB | NARWHAL | `08fb86d0-c5be-4fd5-a9db-f41ff3debe5b` | `08fb86d0-c5be-4fd5-a9db-f41ff3debe5b_1.jpg` | 1:1 | 三星成三角以星座线相连；外环有极小占星符号装饰，256px 下几乎不可见 |
| `public/assets/gen/consumables/flow-order.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.4 KB | NARWHAL | `0c81c7bf-49c2-480c-a527-4472239a0f9c` | `0c81c7bf-49c2-480c-a527-4472239a0f9c_1.jpg` | 1:1 | 五星沿螺旋轨道渐次变大，似踏步上行 |
| `public/assets/gen/consumables/even-glow.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 15.4 KB | NARWHAL | `299b63e6-4002-4578-943f-0762b17d7bd0` | `299b63e6-4002-4578-943f-0762b17d7bd0_1.jpg` | 1:1 | 五颗同款米白星带同色光晕排成弧线 |
| `public/assets/gen/consumables/full-hall.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 14.8 KB | NARWHAL | `574e69c9-ab6d-440f-87a6-e16ccaa66d71` | `574e69c9-ab6d-440f-87a6-e16ccaa66d71_1.jpg` | 1:1 | 三大星簇拥、下方两小星，双层华丽轨道环 |
| `public/assets/gen/consumables/four-signs.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.9 KB | NARWHAL | `a6b74e37-b5ba-46ec-bfef-791b826d71ac` | `a6b74e37-b5ba-46ec-bfef-791b826d71ac_1.jpg` | 1:1 | 四星立于罗盘式轨道环的四个方位 |
| `public/assets/gen/consumables/silver-river.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 17.7 KB | NARWHAL | `15c07746-0551-4ec8-87aa-f37b13e82183` | `15c07746-0551-4ec8-87aa-f37b13e82183_1.jpg` | 1:1 | 星河沿螺旋轨道带流淌，细星点点 |
| `public/assets/gen/consumables/five-lights.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 15.6 KB | NARWHAL | `0210997c-6338-472d-8eb5-1055b445dc73` | `0210997c-6338-472d-8eb5-1055b445dc73_1.jpg` | 1:1 | 五盏黄铜灯状星以链相连成环，色调偏暖橙 |
| `public/assets/gen/consumables/canopy.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 16.8 KB | NARWHAL | `dfed4e28-cdcf-4fac-ae28-3a4b95d3f0b6` | `dfed4e28-cdcf-4fac-ae28-3a4b95d3f0b6_1.jpg` | 1:1 | 穹顶华盖垂挂星月，地面星图纹（极小符号） |
| `public/assets/gen/consumables/sky-vault.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 24.7 KB | NARWHAL | `a8a3377d-4bea-45cb-9472-ba19e45d6983` | `a8a3377d-4bea-45cb-9472-ba19e45d6983_1.jpg` | 1:1 | 黄铜肋拱穹顶，顶点群星闪耀 |
| `public/assets/gen/consumables/forge-star.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 15.8 KB | NARWHAL | `d337ff9d-095a-42ca-b694-1bf23d6a7fee` | `d337ff9d-095a-42ca-b694-1bf23d6a7fee_1.jpg` | 1:1 | 锤击铁砧上的星，火花四溅 |
| `public/assets/gen/consumables/spark-flame.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.0 KB | NARWHAL | `6e89fa45-d972-452d-aa5c-dc1f20e4895c` | `6e89fa45-d972-452d-aa5c-dc1f20e4895c_1.jpg` | 1:1 | 黄铜烛芯点燃星火；环上有花色小符号 |
| `public/assets/gen/consumables/melt-form.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 12.6 KB | NARWHAL | `8b3cffb7-b343-4a8c-8706-da7009957f6a` | `8b3cffb7-b343-4a8c-8706-da7009957f6a_1.jpg` | 1:1 | 星熔成液金滴落，重塑为新月的形状 |
| `public/assets/gen/consumables/night-watch.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 12.1 KB | NARWHAL | `9bb612ed-19a0-48b3-8083-7fe732570eff` | `9bb612ed-19a0-48b3-8083-7fe732570eff_1.jpg` | 1:1 | 黄铜灯内亮星，置于夜色石台之上 |
| `public/assets/gen/consumables/gather-gold.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 21.2 KB | NARWHAL | `c96513c8-9ae0-4b52-8dd5-89faa6f6a397` | `c96513c8-9ae0-4b52-8dd5-89faa6f6a397_1.jpg` | 1:1 | 黄铜罗盘吸引星形金币；罗盘环有十二宫小符号 |
| `public/assets/gen/consumables/split-crystal.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 15.7 KB | NARWHAL | `ef6cb0be-0ed1-4372-a925-2cdf2e9faf3c` | `ef6cb0be-0ed1-4372-a925-2cdf2e9faf3c_1.jpg` | 1:1 | 晶体星裂成两半，中隙透光 |
| `public/assets/gen/consumables/frost-etch.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.5 KB | NARWHAL | `62ab4903-4130-43a4-bd4e-09642b084349` | `62ab4903-4130-43a4-bd4e-09642b084349_1.jpg` | 1:1 | 黄铜刻笔在冰面上刻星，霜晶细密 |
| `public/assets/gen/consumables/flame-etch.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.9 KB | NARWHAL | `63a1b3b4-7964-446b-8cc8-4d3e84dcbfc9` | `63a1b3b4-7964-446b-8cc8-4d3e84dcbfc9_1.jpg` | 1:1 | 火焰在黄铜牌上刻星，边框有极小装饰纹 |
| `public/assets/gen/consumables/rainbow-etch.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 12.7 KB | NARWHAL | `dd2e091f-7bb6-4fcc-b08c-21876c898b9e` | `dd2e091f-7bb6-4fcc-b08c-21876c898b9e_1.jpg` | 1:1 | 棱镜分光成虹，星在中央 |
| `public/assets/gen/consumables/star-fall.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 15.8 KB | NARWHAL | `caf31b6d-547b-4c3d-a912-8c9aea122551` | `caf31b6d-547b-4c3d-a912-8c9aea122551_1.jpg` | 1:1 | 流星坠散，长尾发光 |
| `public/assets/gen/consumables/guide-star.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 14.3 KB | NARWHAL | `f96114ac-c849-46f9-8447-d6b078bf998e` | `f96114ac-c849-46f9-8447-d6b078bf998e_1.jpg` | 1:1 | 罗盘玫瑰指向一颗引路星 |
| `public/assets/gen/consumables/mirror-shade.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 15.3 KB | NARWHAL | `165666de-46c1-404b-8385-2eab84e6bc7a` | `165666de-46c1-404b-8385-2eab84e6bc7a_1.jpg` | 1:1 | 星与黄铜镜中的倒影相对 |
| `public/assets/gen/consumables/myriad-form.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 11.0 KB | NARWHAL | `d84c0c74-0282-4117-9444-c42df5ae5c37` | `d84c0c74-0282-4117-9444-c42df5ae5c37_1.jpg` | 1:1 | 黄铜万花筒内多种星形图案 |
| `public/assets/gen/consumables/star-cluster.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 15.7 KB | NARWHAL | `62aa25bb-09b0-4c36-b4bb-53c707bcff1e` | `62aa25bb-09b0-4c36-b4bb-53c707bcff1e_1.jpg` | 1:1 | 群星紧簇，以星座线相连 |
| `public/assets/gen/consumables/void-return.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.0 KB | NARWHAL | `08e1b67f-c8ae-450f-b00a-4b66b8f45d7a` | `08e1b67f-c8ae-450f-b00a-4b66b8f45d7a_1.jpg` | 1:1 | 暗渊吸入星屑，边缘一圈黄铜环 |
| `public/assets/gen/consumables/quench-star.webp` | 星仪图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 19.5 KB | NARWHAL | `0a57f760-b735-4b44-a3b2-45bc2c50421d` | `0a57f760-b735-4b44-a3b2-45bc2c50421d_1.jpg` | 1:1 | 烧红的星淬入水中，蒸汽升腾，黄铜钳夹持 |
| `public/assets/gen/consumables/spirit-gather.webp` | 星仪「聚灵」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 11.7 KB | NARWHAL | `e0fb6ce8-8a25-4f2e-90e9-c223cdb2e81b` | `e0fb6ce8-8a25-4f2e-90e9-c223cdb2e81b_1.jpg` | 1:1 | 黄铜杯居中，三缕米白灵光沿螺旋轨道汇入杯中；轨道环上有极小占星符号，256px 下几乎不可见 |
| `public/assets/gen/consumables/bounty.webp` | 星仪「丰饶」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 9.2 KB | NARWHAL | `9da86326-decf-452c-9065-d78d732fcfb8` | `9da86326-decf-452c-9065-d78d732fcfb8_1.jpg` | 1:1 | 黄铜丰饶角满溢米白星与星形金币，星座连线铺底；角身有极小刻纹 |
| `public/assets/gen/consumables/time-extend.webp` | 星仪「续时」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 14.4 KB | NARWHAL | `fafaccc1-7038-4684-b67c-d7ed9a5928dd` | `fafaccc1-7038-4684-b67c-d7ed9a5928dd_1.jpg` | 1:1 | 黄铜沙漏，金色星沙自上腔流入下腔，腰间一圈星座环；环上有极小星座符号 |
| `public/assets/gen/consumables/star-mantle.webp` | 星仪「星衣」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.4 KB | NARWHAL | `d10aa5fe-2e98-4f73-a444-9e596c414289` | `d10aa5fe-2e98-4f73-a444-9e596c414289_1.jpg` | 1:1 | 缀满星辰的深靛斗篷，领口黄铜圆扣，整体展开 |
| `public/assets/gen/consumables/dual-etch.webp` | 星仪「双刻」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.3 KB | NARWHAL | `dc267eb3-faa8-4d13-9c78-6589decdf7ee` | `dc267eb3-faa8-4d13-9c78-6589decdf7ee_1.jpg` | 1:1 | 黄铜刻刀在米白星牌上刻两道光（一流彩一霜白），无字母 |
| `public/assets/gen/consumables/star-condense.webp` | 星仪「凝星」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 10.3 KB | NARWHAL | `b687e6cb-6e3b-42e1-9b98-8ca1ecfd93bc` | `b687e6cb-6e3b-42e1-9b98-8ca1ecfd93bc_1.jpg` | 1:1 | 黄铜漏斗把星尘凝成一粒带虹彩的星，无字母 |
| `public/assets/gen/consumables/star-engrave.webp` | 星仪「铭星」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 15.1 KB | NARWHAL | `ae2f500f-9c81-47a5-a923-71a2b845b221` | `ae2f500f-9c81-47a5-a923-71a2b845b221_1.jpg` | 1:1 | 黄铜刻刀在米白牌上刻焰印、旁有一张已完成，无字母 |
| `public/assets/gen/consumables/star-return.webp` | 星仪「回星」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.4 KB | NARWHAL | `bb8d7881-5df2-4b43-a4a9-2fbb6e008f25` | `bb8d7881-5df2-4b43-a4a9-2fbb6e008f25_1.jpg` | 1:1 | 小星沿黄铜轨道带虚线轨迹回向大星，无文字 |
| `public/assets/gen/consumables/star-cast.webp` | 星仪「星铸」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 10.9 KB | NARWHAL | `f2181240-82a1-4f49-bea5-856553b62311` | `f2181240-82a1-4f49-bea5-856553b62311_1.jpg` | 1:1 | 黄铜铸模打开、新铸米白星带虹彩、工坊台面，无字母 |
| `public/assets/gen/consumables/star-surge.webp` | 星仪「星溢」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 10.9 KB | NARWHAL | `4638c1a8-74f4-40b4-80a8-bf2cc7d1c4a9` | `4638c1a8-74f4-40b4-80a8-bf2cc7d1c4a9_1.jpg` | 1:1 | 黄铜杯溢出星光与金币，无文字 |
| `public/assets/gen/caskets/orbit.webp` | 星匣「星轨匣」图形（商店星匣位、开匣界面；三档共用） | 11.5 KB | NARWHAL | `83c22912-febb-41d9-926f-2f92a6d3bf1f` | `83c22912-febb-41d9-926f-2f92a6d3bf1f_1.jpg` | 1:1 | 靛底黄铜包边星匣，盖面交错轨道环托一颗米白星 |
| `public/assets/gen/caskets/oracle.webp` | 星匣「星谕匣」图形（商店星匣位、开匣界面；三档共用） | 12.5 KB | NARWHAL | `e55134ce-29c9-44a9-b783-35df5e10bead` | `e55134ce-29c9-44a9-b783-35df5e10bead_1.jpg` | 1:1 | 同款星匣，盖面黄铜星徽向八方放光；侧面有极小星盘刻纹 |
| `public/assets/gen/caskets/mutation.webp` | 星匣「星变匣」图形（商店星匣位、开匣界面；三档共用） | 16.1 KB | NARWHAL | `c7c59dee-cf7a-4319-8b9a-e8ed1dbcc028` | `c7c59dee-cf7a-4319-8b9a-e8ed1dbcc028_1.jpg` | 1:1 | 同款星匣，盖面紫金相间的六瓣风车 |
| `public/assets/gen/caskets/joker.webp` | 星匣「契符匣」图形（商店星匣位、开匣界面；三档共用） | 12.8 KB | NARWHAL | `ce04fa4a-7800-4ad9-91b6-459e2f810ac2` | `ce04fa4a-7800-4ad9-91b6-459e2f810ac2_1.jpg` | 1:1 | 同款星匣，盖面扇开的两张黄铜牌，前牌带星 |
| `public/assets/gen/jokers/polish.webp` | 契符「润色」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 10.6 KB | NARWHAL | `e5a79564-f9d2-4681-835a-ffed25c0b9a8` | `e5a79564-f9d2-4681-835a-ffed25c0b9a8_1.jpg` | 1:1 | 深靛牌面居中，抛光的黄铜方片与四颗小星芒，右下角搭着米白擦布；无文字 |
| `public/assets/gen/jokers/inscription.webp` | 契符「铭印」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 8.9 KB | NARWHAL | `99d86e41-0d6f-40b5-8084-c426464437c9` | `99d86e41-0d6f-40b5-8084-c426464437c9_1.jpg` | 1:1 | 深靛牌面正中一枚黄铜封蜡压着五角星，外圈一圈米白小星；无文字 |
| `public/assets/gen/jokers/short-chapter.webp` | 契符「短章」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 13.2 KB | NARWHAL | `d79c9564-f765-4281-9ca5-4aec7edfd078` | `d79c9564-f765-4281-9ca5-4aec7edfd078_1.jpg` | 1:1 | 两张深靛小牌叠放（米白红桃 / 黄铜梅花），黄铜书签缎带绕过两牌；缎带上有细小的符号状纹样，256px 下只是装饰点线（已裁定接受） |
| `public/assets/gen/jokers/first-light.webp` | 契符「初光」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 4.7 KB | NARWHAL | `fc60da14-0d7b-437f-b7a8-88c9b9515829` | `fc60da14-0d7b-437f-b7a8-88c9b9515829_1.jpg` | 1:1 | 地平线上第一道黄铜金光束自米白星升起，上方残星与星座线，无文字 |
| `public/assets/gen/jokers/seven-star.webp` | 契符「七辰」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 12.6 KB | NARWHAL | `fec5b9ad-f9a3-4a02-a99b-0fa593186837` | `fec5b9ad-f9a3-4a02-a99b-0fa593186837_1.jpg` | 1:1 | 七颗米白星各带金环绕黄铜大环一周，星盘刻度，无文字 |
| `public/assets/gen/jokers/star-keeper.webp` | 契符「藏星」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 10.9 KB | NARWHAL | `97b41292-6b41-4568-982b-56f3ace7857e` | `97b41292-6b41-4568-982b-56f3ace7857e_1.jpg` | 1:1 | 黄铜宝箱半开、星光逸出、两颗小星探出，无文字 |
| `public/assets/gen/jokers/twin-flow.webp` | 契符「双流」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 14.4 KB | NARWHAL | `4d877366-333c-4e62-a52d-d48622ffe0e5` | `4d877366-333c-4e62-a52d-d48622ffe0e5_1.jpg` | 1:1 | 黄铜金与米白两股星流并行蜿蜒，星点随流，无文字 |
| `public/assets/gen/jokers/many-hues.webp` | 契符「异彩」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 7.3 KB | NARWHAL | `051ae1bd-117f-4717-9009-76a9cec68077` | `051ae1bd-117f-4717-9009-76a9cec68077_1.jpg` | 1:1 | 黄铜棱镜把一道米白光束散成多色扇面，无文字 |
| `public/assets/gen/jokers/star-vault.webp` | 契符「星穹」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 17.8 KB | NARWHAL | `ab45d4fd-57a7-40d6-8254-0fd0490f0c09` | `ab45d4fd-57a7-40d6-8254-0fd0490f0c09_1.jpg` | 1:1 | 黄铜拱门内层层星轨穹顶，拱面十二星座小浮雕（符号状，无字母） |
| `public/assets/gen/jokers/dawn-dew.webp` | 契符「朝露」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 6.4 KB | NARWHAL | `2a4a6c5c-eeb3-4d39-bf7a-7cd514c1676a` | `2a4a6c5c-eeb3-4d39-bf7a-7cd514c1676a_1.jpg` | 1:1 | 绿叶横过黄铜地平线，叶上露珠内含发光的米白小星，下方桃色黎明天光；无文字 |
| `public/assets/gen/jokers/star-weave.webp` | 契符「织星」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 11.6 KB | NARWHAL | `04512210-204e-462f-9b50-dbfbebd20faa` | `04512210-204e-462f-9b50-dbfbebd20faa_1.jpg` | 1:1 | 左右两组星座被多股黄铜金线交织，交点处皆为亮星；无文字 |
| `public/assets/gen/jokers/lone-stake.webp` | 契符「孤注」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 5.5 KB | NARWHAL | `88b3e254-1686-4b55-83bb-f3a091e579ee` | `88b3e254-1686-4b55-83bb-f3a091e579ee_1.jpg` | 1:1 | 一张深靛牌面（大号黄铜黑桃）独自立在黄铜小画架上，四周空旷星空；无文字 |
| `public/assets/gen/jokers/star-interest.webp` | 契符「星利」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 8.7 KB | NARWHAL | `9e7aeab7-8305-4614-955a-9fb22151260a` | `9e7aeab7-8305-4614-955a-9fb22151260a_1.jpg` | 1:1 | 黄铜大星币中央长出米白星苗与两片绿叶，币缘一圈星座符号装饰；无文字 |
| `public/assets/gen/jokers/resonance.webp` | 契符「共鸣」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 9.1 KB | NARWHAL | `cce6fbb4-4de2-41e0-9d8c-6514ff292d3c` | `cce6fbb4-4de2-41e0-9d8c-6514ff292d3c_1.jpg` | 1:1 | 黄铜音叉顶端一颗米白星，三圈米白共鸣环；无文字 |
| `public/assets/gen/bosses/dark-lamp.webp` | 星蚀「暗灯」图形（选盲界面本底注星蚀面板） | 11.7 KB | NARWHAL | `8dce7338-a795-4c78-8fcc-f16ed5141d12` | `8dce7338-a795-4c78-8fcc-f16ed5141d12_1.jpg` | 1:1 | 珊瑚色日蚀与暗影之眼，三张灰旧的人头牌倚立，一盏将熄的铁油灯；牌面无字母 |
| `public/assets/gen/bosses/star-leak.webp` | 星蚀「漏星」图形（选盲界面本底注星蚀面板） | 10.0 KB | NARWHAL | `11a869bd-2a20-46f1-8cfe-48245a349873` | `11a869bd-2a20-46f1-8cfe-48245a349873_1.jpg` | 1:1 | 倾倒开裂的深靛星币罐，黄铜星币从裂缝漏入黑水；无文字 |
| `public/assets/gen/bosses/mute-rite.webp` | 星蚀「封仪」图形（选盲界面本底注星蚀面板） | 11.9 KB | NARWHAL | `089369db-2e5f-4164-aa35-1eed383e3f06` | `089369db-2e5f-4164-aa35-1eed383e3f06_1.jpg` | 1:1 | 星图卷轴被黄铜封条与挂锁锁住，背后日蚀与黑烟；无文字 |
| `public/assets/gen/bosses/silent-echo.webp` | 星蚀「绝响」图形（选盲界面本底注星蚀面板） | 14.2 KB | NARWHAL | `2804b4bf-c4e5-4150-ac6e-b3c43e8b7c63` | `2804b4bf-c4e5-4150-ac6e-b3c43e8b7c63_1.jpg` | 1:1 | 开裂的黄铜号角被珊瑚红斜线划过，无声波环；无文字 |
| `public/assets/gen/bosses/stacked-ridges.webp` | 星蚀「叠嶂」图形（选盲界面星蚀位、对局顶栏星蚀详情） | 11.2 KB | NARWHAL | `cd7a1694-22bb-495e-b596-b493ecfdec4b` | `cd7a1694-22bb-495e-b596-b493ecfdec4b_1.jpg` | 1:1 | 三层黑山脊叠嶂、珊瑚色山脊线、黑蚀盘与环、月亮困于山后，无文字 |
| `public/assets/gen/bosses/red-eclipse.webp` | 星蚀「红蚀」图形（选盲界面星蚀位、对局顶栏星蚀详情） | 15.4 KB | NARWHAL | `766055e5-8b71-403c-87ff-4291053c5e28` | `766055e5-8b71-403c-87ff-4291053c5e28_1.jpg` | 1:1 | 黑蚀盘红色日冕、红心与方片碎成红雾、黄铜轨道环与星座符号，无字母 |
| `public/assets/gen/bosses/heavy-shackle.webp` | 星蚀「重枷」图形（选盲界面星蚀位、对局顶栏星蚀详情） | 10.7 KB | NARWHAL | `c8b1645a-68a8-4d31-9f95-f40e78e47da2` | `c8b1645a-68a8-4d31-9f95-f40e78e47da2_1.jpg` | 1:1 | 粗重黑铁链环压住米白星、缝隙珊瑚光、黄铜星盘，无字母 |
| `public/assets/gen/vouchers/lingering-interest.webp` | 星券「余息券」图形（商店待售星券与已拥有星券列表） | 8.2 KB | NARWHAL | `69c39aab-61cf-4b6b-99a6-56cb730e4f66` | `69c39aab-61cf-4b6b-99a6-56cb730e4f66_1.jpg` | 1:1 | 两端带缺口的黄铜票券，新月拖着余辉，下方三枚小币；无文字 |
| `public/assets/gen/vouchers/light-shake.webp` | 星券「轻摇券」图形（商店待售星券与已拥有星券列表） | 10.1 KB | NARWHAL | `6774e5a2-8e6c-495f-88aa-cf62d7ee908c` | `6774e5a2-8e6c-495f-88aa-cf62d7ee908c_1.jpg` | 1:1 | 票券上一颗米白星被两支环形箭头摇动，带动势线；无文字 |
| `public/assets/gen/vouchers/merchant-pact.webp` | 星券「商约券」图形（商店待售星券与已拥有星券列表） | 13.5 KB | NARWHAL | `067d1ede-0f14-4a90-ac50-b99088fd5af0` | `067d1ede-0f14-4a90-ac50-b99088fd5af0_1.jpg` | 1:1 | 票券上的黄铜天平，一端深靛小牌、一端叠起的金币；无文字 |
| `public/assets/gen/vouchers/broad-pact.webp` | 星券「广契券」图形（商店待售星券与已拥有星券列表） | 11.5 KB | NARWHAL | `996f46b9-aa92-462c-86a2-6be86c699fcb` | `996f46b9-aa92-462c-86a2-6be86c699fcb_1.jpg` | 1:1 | 票券上六个牌槽，中间两个亮起；无文字 |
| `public/assets/gen/vouchers/instrument-voucher.webp` | 星券「星仪券」图形（商店待售星券与已拥有星券列表） | 7.5 KB | NARWHAL | `7c3e1c30-4d01-4469-a139-be2fb7e16f8d` | `7c3e1c30-4d01-4469-a139-be2fb7e16f8d_1.jpg` | 1:1 | 票券上三条弧形轨道各托一颗米白星；无文字 |
| `public/assets/gen/vouchers/full-hand.webp` | 星券「盈手券」图形（商店待售星券与已拥有星券列表） | 11.8 KB | NARWHAL | `20974607-1e56-47cc-ae3a-29caea15938f` | `20974607-1e56-47cc-ae3a-29caea15938f_1.jpg` | 1:1 | 票券上扇开的空白深靛牌，最右一张发亮；无文字 |
| `public/assets/gen/vouchers/returning-spin.webp` | 星券「回旋券」图形（商店待售星券与已拥有星券列表） | 12.9 KB | NARWHAL | `dab785dd-480a-450c-a7eb-066daa4dddf8` | `dab785dd-480a-450c-a7eb-066daa4dddf8_1.jpg` | 1:1 | 票券上一张深靛牌沿回旋箭头绕回起点；无文字 |
| `public/assets/gen/vouchers/extended-battle.webp` | 星券「续战券」图形（商店待售星券与已拥有星券列表） | 10.3 KB | NARWHAL | `80f73aee-57a8-4127-83a9-f4074d1cb4bb` | `80f73aee-57a8-4127-83a9-f4074d1cb4bb_1.jpg` | 1:1 | 票券上一排淡牌影，末端多出一张发亮的牌，券角四个花色徽记；无文字 |
| `public/assets/gen/tags/glean.webp` | 星签「拾遗签」图形（选盲界面星签与跳过按钮） | 10.7 KB | NARWHAL | `b9ff65a6-ec23-46c7-84ed-3a8de1a5d2ce` | `b9ff65a6-ec23-46c7-84ed-3a8de1a5d2ce_1.jpg` | 1:1 | 垂挂牌匾前一只系黄铜绳的米白钱袋，下方几小堆金币；无文字 |
| `public/assets/gen/tags/daybreak.webp` | 星签「启明签」图形（选盲界面星签与跳过按钮） | 7.6 KB | NARWHAL | `11088e77-4b47-4b4e-ba9d-ed4ef0366e0d` | `11088e77-4b47-4b4e-ba9d-ed4ef0366e0d_1.jpg` | 1:1 | 牌匾上晨星升过黄铜地平线，一支米白箭头上扬；无文字 |
| `public/assets/gen/tags/orbit-trace.webp` | 星签「循轨签」图形（选盲界面星签与跳过按钮） | 7.9 KB | NARWHAL | `f3840996-2e24-4044-97e2-754170fdc961` | `f3840996-2e24-4044-97e2-754170fdc961_1.jpg` | 1:1 | 牌匾上一颗星沿金色椭圆轨道拖出光点轨迹；无文字 |
| `public/assets/gen/tags/oracle-heed.webp` | 星签「聆谕签」图形（选盲界面星签与跳过按钮） | 8.1 KB | NARWHAL | `6c90c02b-7cef-448e-8cd6-906b8ab437f2` | `6c90c02b-7cef-448e-8cd6-906b8ab437f2_1.jpg` | 1:1 | 牌匾上米白八角星被一道黄铜聆听弧（耳形卷尾）环抱；无文字 |
| `public/assets/gen/tags/mutation-drift.webp` | 星签「异变签」图形（选盲界面星签与跳过按钮） | 10.9 KB | NARWHAL | `064e9199-241f-4a67-8f2c-20a8fe846983` | `064e9199-241f-4a67-8f2c-20a8fe846983_1.jpg` | 1:1 | 牌匾上紫色晶茧裂开，飞出星翼蛾；无文字 |
| `public/assets/gen/tags/whet-card.webp` | 星签「砺牌签」图形（选盲界面星签与跳过按钮） | 15.1 KB | NARWHAL | `a66a2735-3fdb-4b52-8a6e-03e88ea6fc72` | `a66a2735-3fdb-4b52-8a6e-03e88ea6fc72_1.jpg` | 1:1 | 牌匾下方灰色磨石磨着深靛牌的牌边，火星四溅；牌面与匾上为星座轮；无文字 |
| `public/assets/gen/caskets/standard.webp` | 星匣「牌面匣」图形（商店星匣位、开匣界面；三档共用） | 13.5 KB | NARWHAL | `4946bc86-4d31-4d92-8005-c593ed063c61` | `4946bc86-4d31-4d92-8005-c593ed063c61_1.jpg` | 1:1 | 黄铜与深靛星匣，匣盖扇开三张米白牌（红桃 / 黑桃 / 方片金徽），与既有 4 类星匣同族；无文字 |
| `public/assets/gen/jokers/ebb-tide.webp` | 契符「落潮」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 20.9 KB | NARWHAL | `fad1d3bc-852b-44b1-9553-3b1ee090928a` | `fad1d3bc-852b-44b1-9553-3b1ee090928a_1.jpg` | 1:1 | 退潮的星沙海岸，黄铜金贝壳与海星散落米白泡沫间，上方残星与星座线，无文字 |
| `public/assets/gen/jokers/cinder-keep.webp` | 契符「拾烬」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 10.6 KB | NARWHAL | `824b453e-a3f0-4732-a56d-748a7d1d44d8` | `824b453e-a3f0-4732-a56d-748a7d1d44d8_1.jpg` | 1:1 | 黄铜火钳从篝火夹起余烬放入米白铜纹罐，火星升腾如星，背景星盘上的黄道符号为占星纹样、256×256 下只作装饰点线，无字母 |
| `public/assets/gen/jokers/star-etch.webp` | 契符「星纹」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 12.8 KB | NARWHAL | `c7388c40-66ab-479d-a7f5-3b5a91fab28f` | `c7388c40-66ab-479d-a7f5-3b5a91fab28f_1.jpg` | 1:1 | 黄铜星盘面新刻出星图纹样，刻线发米白光，一旁木柄雕刻笔，盘缘细小占星符号为装饰点线，无字母 |
| `public/assets/gen/jokers/shimmer.webp` | 契符「流光」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 14.5 KB | NARWHAL | `877d5daf-379f-4100-8562-162628e890f2` | `877d5daf-379f-4100-8562-162628e890f2_1.jpg` | 1:1 | 金与米白流转的光带横过夜空，身后拖出细碎星点，无文字 |
| `public/assets/gen/jokers/one-hue.webp` | 契符「独色」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 10.3 KB | NARWHAL | `9fafc730-2775-48f3-8c54-9b7e333428c6` | `9fafc730-2775-48f3-8c54-9b7e333428c6_1.jpg` | 1:1 | 一朵蓝花独放于同色夜野，唯一的黄铜色是它的茎，周围星空星座线，无文字 |
| `public/assets/gen/jokers/zenith.webp` | 契符「元辰」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 3.0 KB | NARWHAL | `2c07bff8-6dce-44f6-9fbf-fa1ab06727e1` | `2c07bff8-6dce-44f6-9fbf-fa1ab06727e1_1.jpg` | 1:1 | 亮星悬于天顶，一道竖直光柱连到石台上的黄铜日晷，日晷刻度环在 256×256 下只是点状纹样（原图含细小罗马数字，成品尺寸不可辨，按 short-chapter 先例接受），无水印 |
| `public/assets/gen/jokers/afternote.webp` | 契符「余音」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 9.0 KB | NARWHAL | `6130ba3e-7f83-4060-84ee-752a3ea08f5d` | `6130ba3e-7f83-4060-84ee-752a3ea08f5d_1.jpg` | 1:1 | 直立的黄铜音叉与层层同心声波环，环间几颗小星，无文字 |
| `public/assets/gen/jokers/lampkeeper.webp` | 契符「守灯」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 9.7 KB | NARWHAL | `f4888868-515c-4a0f-ab05-995b707bbec9` | `f4888868-515c-4a0f-ab05-995b707bbec9_1.jpg` | 1:1 | 一只手护住黄铜提灯的米白火苗，远处悬崖上的黄铜灯塔，星空星座线，无文字 |
| `public/assets/gen/jokers/twin-reflection.webp` | 契符「对影」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 12.7 KB | NARWHAL | `1b9bc804-5a7e-43a3-af58-cdda52cdd2a6` | `1b9bc804-5a7e-43a3-af58-cdda52cdd2a6_1.jpg` | 1:1 | 两面相对的黄铜拱镜无穷映出同一颗米白星，脚下黄道星图地面，镜框细小占星符号为装饰，无字母 |
| `public/assets/gen/jokers/linked-pearls.webp` | 契符「连珠」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 11.5 KB | NARWHAL | `55a44459-1741-4b88-823e-61799f34ba3b` | `55a44459-1741-4b88-823e-61799f34ba3b_1.jpg` | 1:1 | 米白珠串在黄铜丝上排成上升弧线如星座，背景巨大的黄道星盘，珠串发光，无文字 |
| `public/assets/gen/jokers/abiding-light.webp` | 契符「长存」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 8.9 KB | NARWHAL | `f7287620-3193-40f2-954d-4ea4cde76d96` | `f7287620-3193-40f2-954d-4ea4cde76d96_1.jpg` | 1:1 | 黄铜烛台上久燃的高烛火苗稳定，蜡泪如落星，周围星座线，无文字 |
| `public/assets/gen/jokers/nurture.webp` | 契符「养星」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 11.7 KB | NARWHAL | `f8964c41-f961-43d0-aa13-da947c3f1c6a` | `f8964c41-f961-43d0-aa13-da947c3f1c6a_1.jpg` | 1:1 | 一对黄铜手甲捧起发光的星种，光芽从中生长，手甲上细小星座纹样为装饰，无字母 |
| `public/assets/gen/jokers/all-adorned.webp` | 契符「全饰」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 17.7 KB | NARWHAL | `2fb49e09-2fc9-436d-b237-45b55f7dcc18` | `2fb49e09-2fc9-436d-b237-45b55f7dcc18_1.jpg` | 1:1 | 整张牌面满饰黄铜蔓纹、米白宝石与星点，中央黄铜日星与新月，无一处留白，无文字 |
| `public/assets/gen/jokers/celestial-pivot.webp` | 契符「辰枢」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 18.4 KB | NARWHAL | `e32efa03-fb4e-4132-914b-01c4b409d9a1` | `e32efa03-fb4e-4132-914b-01c4b409d9a1_1.jpg` | 1:1 | 黄铜齿轮浑天环围绕一颗亮枢星旋转，外圈层层星座环，环上细小占星符号为装饰点线，无字母 |
| `public/assets/gen/jokers/starcrown.webp` | 契符「星冕」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 11.8 KB | NARWHAL | `b9806840-057e-4889-9c1e-1ef940501e25` | `b9806840-057e-4889-9c1e-1ef940501e25_1.jpg` | 1:1 | 星尖黄铜冠冕四周柔光，放在深靛绒垫上，垫面星座纹样，无文字 |
| `public/assets/gen/jokers/nightfall.webp` | 契符「尽夜」图形（对局契符栏、商店商品位与契符匣选项、契符详情） | 9.0 KB | NARWHAL | `2b112f37-3e85-4453-853b-f21e316b08f7` | `2b112f37-3e85-4453-853b-f21e316b08f7_1.jpg` | 1:1 | 地平线上最后一缕黄铜金光即将沉入群山，天空已满是星与星座线，无文字 |
| `public/assets/gen/bosses/ink-eclipse.webp` | 星蚀「墨蚀」图形（选盲界面星蚀位、对局顶栏星蚀详情） | 16.8 KB | NARWHAL | `193e2d0f-c92f-49e2-ab62-816de6b710e8` | `193e2d0f-c92f-49e2-ab62-816de6b710e8_1.jpg` | 1:1 | 黑蚀盘滴落墨液，下方黑桃与梅花徽记溶解成墨雾，珊瑚色日冕，无文字 |
| `public/assets/gen/bosses/even-eclipse.webp` | 星蚀「偶蚀」图形（选盲界面星蚀位、对局顶栏星蚀详情） | 14.8 KB | NARWHAL | `bd78f0c7-e64b-4cda-8caf-bda9596591ca` | `bd78f0c7-e64b-4cda-8caf-bda9596591ca_1.jpg` | 1:1 | 黄铜天平把黑蚀盘一分为二，两盘各托一对米白骰子（偶数点），珊瑚火环绕，无文字 |
| `public/assets/gen/bosses/brief-day.webp` | 星蚀「短昼」图形（选盲界面星蚀位、对局顶栏星蚀详情） | 9.4 KB | NARWHAL | `24f22dbf-978c-4672-adda-6a8f6c67acec` | `24f22dbf-978c-4672-adda-6a8f6c67acec_1.jpg` | 1:1 | 巨大黑蚀盘压着黄铜地平线上一轮将落的小太阳，齿轮星环在外，珊瑚边光，无文字 |
| `public/assets/gen/bosses/severed-flow.webp` | 星蚀「断流」图形（选盲界面星蚀位、对局顶栏星蚀详情） | 16.9 KB | NARWHAL | `b4a90017-84e2-4a9b-88cd-d8347dbd0ca3` | `b4a90017-84e2-4a9b-88cd-d8347dbd0ca3_1.jpg` | 1:1 | 黄铜长刀把星河斩断，断口处黑裂与珊瑚火，上方黑蚀盘珊瑚冕，无文字 |
| `public/assets/gen/consumables/gilded-frost.webp` | 星仪「霜金」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.4 KB | NARWHAL | `c41e3ec0-9c59-4cd1-82cd-7e60485da2b0` | `c41e3ec0-9c59-4cd1-82cd-7e60485da2b0_1.jpg` | 1:1 | 黄铜金锭覆着米白霜花与冰晶，冷雾缭绕，锭面细小占星纹样为装饰，无字母 |
| `public/assets/gen/consumables/iron-flame.webp` | 星仪「铁焰」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.4 KB | NARWHAL | `52764ade-fed6-40ce-a461-4340865f2781` | `52764ade-fed6-40ce-a461-4340865f2781_1.jpg` | 1:1 | 黑铁八角星坠中心燃珊瑚火，黄铜火星与金色彗尾，无文字 |
| `public/assets/gen/consumables/glass-frost.webp` | 星仪「璃霜」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 17.8 KB | NARWHAL | `246eeeba-815c-4c19-8322-37fd128e7f42` | `246eeeba-815c-4c19-8322-37fd128e7f42_1.jpg` | 1:1 | 透明晶棱内部一朵雪花星，棱缘霜纹，星光线穿透，无文字 |
| `public/assets/gen/consumables/flamehue.webp` | 星仪「焰彩」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 14.5 KB | NARWHAL | `8e760e89-bd27-427c-8ad5-8cd78bb55f02` | `8e760e89-bd27-427c-8ad5-8cd78bb55f02_1.jpg` | 1:1 | 一条火焰从金到珊瑚到紫流转，火星四散，背景星盘与花色轮廓，无文字 |
| `public/assets/gen/consumables/flow-weave.webp` | 星仪「流衣」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 19.0 KB | NARWHAL | `94783894-eaf4-43c7-88fa-d06d398abf4b` | `94783894-eaf4-43c7-88fa-d06d398abf4b_1.jpg` | 1:1 | 彩色光带织成的兜帽长袍，胸口三颗异色小星标，袖口黄铜纹，无文字 |
| `public/assets/gen/consumables/star-offering.webp` | 星仪「献星」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 11.7 KB | NARWHAL | `895e3213-52c2-4ab8-9579-e5a11c111c7a` | `895e3213-52c2-4ab8-9579-e5a11c111c7a_1.jpg` | 1:1 | 双手把一颗米白星放向夜空，下方黄铜供碗，碗底几枚星币，无文字 |
| `public/assets/gen/consumables/iron-weave.webp` | 星仪「铁衣」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 21.1 KB | NARWHAL | `fa0fef7d-494c-4616-8fce-0534ce12f701` | `fa0fef7d-494c-4616-8fce-0534ce12f701_1.jpg` | 1:1 | 黑铁环甲衣织入蓝金星辉，三颗红蓝黄异色星标嵌在胸前，黄铜链与边饰，无文字 |
| `public/assets/gen/consumables/glassflame.webp` | 星仪「璃焰」图形（对局星仪栏、商店商品位与开匣选项、星仪详情） | 13.5 KB | NARWHAL | `192eef69-9901-4787-b99c-f8f39dad508a` | `192eef69-9901-4787-b99c-f8f39dad508a_1.jpg` | 1:1 | 透明水晶高脚杯盛着珊瑚色火焰，杯缘结霜挂冰，杯座黄铜月星纹，无文字 |

## 派生文件（29 个：favicon / Electron / Android）

| 文件 | 用途 | 源图 key | 源图 media id | 生成文件名 | 体积 | credits |
|---|---|---|---|---|---|---|
| `build/icon.png` | Electron 应用图标（electron-builder） | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 170.2 KB | 0 |
| `android/app/src/main/res/mipmap-mdpi/ic_launcher.png` | Android 启动器图标 48×48 | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 4.6 KB | 0 |
| `android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png` | Android 圆形启动器图标 48×48 | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 4.6 KB | 0 |
| `android/app/src/main/res/mipmap-hdpi/ic_launcher.png` | Android 启动器图标 72×72 | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 8.9 KB | 0 |
| `android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png` | Android 圆形启动器图标 72×72 | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 8.6 KB | 0 |
| `android/app/src/main/res/mipmap-xhdpi/ic_launcher.png` | Android 启动器图标 96×96 | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 14.0 KB | 0 |
| `android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png` | Android 圆形启动器图标 96×96 | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 13.5 KB | 0 |
| `android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png` | Android 启动器图标 144×144 | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 26.4 KB | 0 |
| `android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png` | Android 圆形启动器图标 144×144 | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 24.9 KB | 0 |
| `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png` | Android 启动器图标 192×192 | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 41.3 KB | 0 |
| `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png` | Android 圆形启动器图标 192×192 | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 38.7 KB | 0 |
| `android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png` | Android 自适应图标前景 108×108（Logo 居中留安全区） | logo | `1e72e404-f0fd-4ea5-acda-1762755c8b95` | `1e72e404-f0fd-4ea5-acda-1762755c8b95_1.jpg` | 10.4 KB | 0 |
| `android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png` | Android 自适应图标前景 162×162（Logo 居中留安全区） | logo | `1e72e404-f0fd-4ea5-acda-1762755c8b95` | `1e72e404-f0fd-4ea5-acda-1762755c8b95_1.jpg` | 20.9 KB | 0 |
| `android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png` | Android 自适应图标前景 216×216（Logo 居中留安全区） | logo | `1e72e404-f0fd-4ea5-acda-1762755c8b95` | `1e72e404-f0fd-4ea5-acda-1762755c8b95_1.jpg` | 35.2 KB | 0 |
| `android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png` | Android 自适应图标前景 324×324（Logo 居中留安全区） | logo | `1e72e404-f0fd-4ea5-acda-1762755c8b95` | `1e72e404-f0fd-4ea5-acda-1762755c8b95_1.jpg` | 70.3 KB | 0 |
| `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png` | Android 自适应图标前景 432×432（Logo 居中留安全区） | logo | `1e72e404-f0fd-4ea5-acda-1762755c8b95` | `1e72e404-f0fd-4ea5-acda-1762755c8b95_1.jpg` | 118.1 KB | 0 |
| `android/app/src/main/res/values/ic_launcher_background.xml` | Android 自适应图标背景色（取自图标的深靛底色，色值常量） | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 0.1 KB | 0 |
| `android/app/src/main/res/drawable/splash.jpg` | Android 启动图 480×320 | splash | `d6537fc4-b67c-42a1-a937-777c1c20f3b0` | `d6537fc4-b67c-42a1-a937-777c1c20f3b0_1.jpg` | 16.0 KB | 0 |
| `android/app/src/main/res/drawable-port-mdpi/splash.jpg` | Android 启动图 320×480 | splash | `d6537fc4-b67c-42a1-a937-777c1c20f3b0` | `d6537fc4-b67c-42a1-a937-777c1c20f3b0_1.jpg` | 11.6 KB | 0 |
| `android/app/src/main/res/drawable-port-hdpi/splash.jpg` | Android 启动图 480×800 | splash | `d6537fc4-b67c-42a1-a937-777c1c20f3b0` | `d6537fc4-b67c-42a1-a937-777c1c20f3b0_1.jpg` | 25.6 KB | 0 |
| `android/app/src/main/res/drawable-port-xhdpi/splash.jpg` | Android 启动图 720×1280 | splash | `d6537fc4-b67c-42a1-a937-777c1c20f3b0` | `d6537fc4-b67c-42a1-a937-777c1c20f3b0_1.jpg` | 46.3 KB | 0 |
| `android/app/src/main/res/drawable-port-xxhdpi/splash.jpg` | Android 启动图 960×1600 | splash | `d6537fc4-b67c-42a1-a937-777c1c20f3b0` | `d6537fc4-b67c-42a1-a937-777c1c20f3b0_1.jpg` | 69.6 KB | 0 |
| `android/app/src/main/res/drawable-port-xxxhdpi/splash.jpg` | Android 启动图 1280×1920 | splash | `d6537fc4-b67c-42a1-a937-777c1c20f3b0` | `d6537fc4-b67c-42a1-a937-777c1c20f3b0_1.jpg` | 102.5 KB | 0 |
| `android/app/src/main/res/drawable-land-mdpi/splash.jpg` | Android 启动图 480×320 | splash | `d6537fc4-b67c-42a1-a937-777c1c20f3b0` | `d6537fc4-b67c-42a1-a937-777c1c20f3b0_1.jpg` | 16.0 KB | 0 |
| `android/app/src/main/res/drawable-land-hdpi/splash.jpg` | Android 启动图 800×480 | splash | `d6537fc4-b67c-42a1-a937-777c1c20f3b0` | `d6537fc4-b67c-42a1-a937-777c1c20f3b0_1.jpg` | 28.9 KB | 0 |
| `android/app/src/main/res/drawable-land-xhdpi/splash.jpg` | Android 启动图 1280×720 | splash | `d6537fc4-b67c-42a1-a937-777c1c20f3b0` | `d6537fc4-b67c-42a1-a937-777c1c20f3b0_1.jpg` | 52.1 KB | 0 |
| `android/app/src/main/res/drawable-land-xxhdpi/splash.jpg` | Android 启动图 1600×960 | splash | `d6537fc4-b67c-42a1-a937-777c1c20f3b0` | `d6537fc4-b67c-42a1-a937-777c1c20f3b0_1.jpg` | 76.3 KB | 0 |
| `android/app/src/main/res/drawable-land-xxxhdpi/splash.jpg` | Android 启动图 1920×1280 | splash | `d6537fc4-b67c-42a1-a937-777c1c20f3b0` | `d6537fc4-b67c-42a1-a937-777c1c20f3b0_1.jpg` | 110.5 KB | 0 |
| `public/favicon.png` | 网站 favicon 64×64 | app-icon | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112` | `b62b8f7d-ba30-4ec6-afcd-c688c40fc112_1.jpg` | 7.3 KB | 0 |

派生文件不再消耗 credits（均为已采用原图的缩放 / 裁切 / 转码）。

v0.2 替换批（8 张）：`node scripts/derive-art.mjs --mapping <mapping.json> --src-root <原图目录> --no-manifest --rows-json <path>`，mapping 只含这 8 个 key（`sourceFile` 指向 gflow `--out` 目录里的原图），输出 256×256 WebP 原地覆盖上表 8 个目标文件；清单行由 `--rows-json` 导出后并入上表。

## 提示词

### logo

- 模型：NARWHAL，media id：`1e72e404-f0fd-4ea5-acda-1762755c8b95`，生成日期：2026-12-24，credits 消耗：0
- prompt：Game logo emblem for an original astrology-themed poker card roguelite: two overlapping five-pointed stars, one ivory white and one brass gold, inside a thin brass ring with a dotted orbit, centered on a deep indigo night-sky background, flat vector style, clean shapes, centered, no text, no letters, high contrast, square composition

### card-back

- 模型：NARWHAL，media id：`a499d1f9-6ad6-490b-a73f-e682e4aeecbd`，生成日期：2026-12-24，credits 消耗：0
- prompt：Ornate playing card back design, perfectly symmetrical, deep indigo field with a thin brass gold double border, a central brass eight-pointed star seal, small ivory stars scattered in a regular pattern, no face, no text. Original digital illustration for an astrology-themed poker roguelite card game, clean flat-shaded painterly style, no letters, no watermark.

### table-bg

- 模型：NARWHAL，media id：`694e18cf-90b3-460a-9951-ba25dfdc804d`，生成日期：2026-12-24，credits 消耗：0
- prompt：Empty game table background, dark indigo felt with a subtle starfield and faint thin brass gold constellation lines, very dark and low contrast so UI text stays readable, no objects, no cards, no text, no characters. Original digital illustration, soft painterly texture.

### app-icon

- 模型：NARWHAL，media id：`b62b8f7d-ba30-4ec6-afcd-c688c40fc112`，生成日期：2026-12-24，credits 消耗：0
- prompt：Mobile app icon art: a brass gold five-pointed star overlapping a warm ivory five-pointed star, centered on a deep indigo rounded square with a thin brass ring, bold simple shapes, high contrast, fills the frame edge to edge, no text. Original digital illustration, clean flat style.

### splash

- 模型：NARWHAL，media id：`d6537fc4-b67c-42a1-a937-777c1c20f3b0`，生成日期：2026-12-24，credits 消耗：0
- prompt：Vertical phone splash screen art: a brass gold star seal with a thin dotted orbit ring centered in the upper middle of a deep indigo starfield, lots of empty dark space at the bottom, tiny ivory stars, no text, no characters. Original digital illustration, clean flat style, low contrast background.

### stardust

- 模型：NARWHAL，media id：`23bafa05-dba5-418b-950a-64ecf53d9192`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A swirling cluster of glittering star dust motes spiraling into a small bright star, brass gold and ivory sparkles on deep indigo.

### gravel

- 模型：NARWHAL，media id：`2c6b434d-9835-4c2a-a169-068c4f03fa8d`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a small pile of rough gravel stones flecked with brass gold nuggets, lit from above, deep indigo background.

### twin-star

- 模型：NARWHAL，media id：`6bd8f091-5406-4cef-a8d4-e7f741ea672d`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: two equally bright stars, one ivory and one brass gold, bound together by a thin thread of light, deep indigo night sky.

### tri-glow

- 模型：NARWHAL，media id：`b95aa0e1-4377-4748-8740-260515f72444`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: three radiant stars arranged in a perfect triangle, each glowing brass gold with a soft halo, connected by thin light lines, deep indigo night sky.

### prism

- 模型：NARWHAL，media id：`020d2837-4676-46e4-a125-94b9e41151fe`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a tall crystal prism splitting a beam of starlight into a fan of brass, coral and ivory rays, deep indigo background.

### afterglow

- 模型：NARWHAL，media id：`8405fe44-880d-4f3d-a23b-c2789929e8d6`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: the last warm afterglow of a sunset fading into a starry indigo night, a thin band of brass gold light on the horizon.

### stockpile

- 模型：NARWHAL，media id：`454254be-9f3f-4514-989c-a8944241a7c7`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a neat stack of glowing ivory stone tablets bound with a brass gold band, deep indigo background.

### spatter

- 模型：NARWHAL，media id：`9f07e344-7e99-42e5-9259-af296737448d`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a dynamic splash of liquid starlight, ivory droplets with brass gold highlights scattering outward, deep indigo background.

### ember-heart

- 模型：NARWHAL，media id：`d2f89e43-e098-448b-a28f-95cd8b24c21c`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a heart-shaped ember glowing coral red with small flames and drifting sparks, deep indigo background.

### dusk-blade

- 模型：NARWHAL，media id：`1e5af08e-099c-4bb2-9356-0cea8cb82b24`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a slender elegant dagger with a dusk-blue blade and a brass gold guard shaped like a spade, deep indigo background.

### gilt

- 模型：NARWHAL，media id：`93d4e880-4f7d-4c21-8070-affc48fab204`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a gilded rhombus-shaped amulet of layered gold leaf with a warm sheen, hanging on a thin chain, deep indigo background.

### root-cudgel

- 模型：NARWHAL，media id：`c7038ebe-fec8-4d0b-a779-deb5c30bd34d`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a short wooden cudgel overgrown with twisting roots and small three-lobed clover leaves, brass gold highlights, deep indigo background.

### even-cadence

- 模型：NARWHAL，media id：`68629d3b-c571-403b-8adf-c677a01ba8d9`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a pair of brass balance scales holding two identical ivory stones, perfectly even, with subtle sound-wave rings, deep indigo background.

### odd-cadence

- 模型：NARWHAL，media id：`fd287e21-1b77-4372-b851-e41e1dbae8a1`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: three odd-shaped ivory rune stones of different sizes in a row, each carved with a single star mark, deep indigo background.

### guise

- 模型：NARWHAL，media id：`b9852851-59d4-4a7e-a12c-f4c52953e5c2`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a porcelain theater mask with starry eye holes and a brass gold trim, floating, deep indigo background.

### grin

- 模型：NARWHAL，media id：`bbe29218-76de-44a6-ab56-c76d112fe843`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a warm ivory crescent moon face with a wide friendly grin, brass gold cheek highlights, deep indigo night sky.

### coffer

- 模型：NARWHAL，media id：`ed879b84-6fd4-4f3c-a27f-f7885cf31deb`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: an ornate brass treasure chest slightly open with starlight spilling out, deep indigo background.

### echo

- 模型：NARWHAL，media id：`391a0564-12b4-48c6-a5e2-63dda3bced1a`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: concentric ripples of sound in starlight, ivory and brass gold rings spreading from a small bright point, deep indigo background.

### night-veil

- 模型：NARWHAL，media id：`5c8d47b3-03d6-4754-849b-71daae218fbd`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a flowing translucent dark veil with constellations woven into its fabric, deep indigo night sky.

### fourfold

- 模型：NARWHAL，media id：`753a2ccb-7b9f-4a47-8689-a45e0b358c65`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a four-pointed brass compass rose with an ivory star at its center, four long points reaching the frame edges, deep indigo background.

### byway

- 模型：NARWHAL，media id：`4db08dc9-89dd-42bc-bacc-298061ab57f1`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a winding shortcut path of brass gold light cutting between two bright stars through a nebula, deep indigo background.

### mayhem

- 模型：NARWHAL，media id：`d7ae61aa-9d57-422d-bebc-c6dda5cde3a3`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a chaotic swirl of clashing stars in brass, coral, ivory and violet, colliding with sparks, deep indigo background.

### hoard

- 模型：NARWHAL，media id：`05b8d736-db0e-4489-a74a-3885575c32d3`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: three stacked ivory bowls filled with brass gold coins, deep indigo background.

### nine-sky

- 模型：NARWHAL，media id：`4a7de5e7-d527-412e-9951-4a79c883d52e`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: nine layered luminous clouds rising toward the stars, brass gold edges, deep indigo night sky.

### flower-vase

- 模型：NARWHAL，media id：`9d9eebd1-f146-472e-9ec5-3c82cac3436e`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass vase holding four stylized flowers of four different shapes and colors, deep indigo background.

### minstrel

- 模型：NARWHAL，media id：`c1a7ca55-362a-4090-a0f2-40641671cbdc`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a wandering bard's lute with brass gold inlays resting under a starry sky, deep indigo background.

### corona

- 模型：NARWHAL，media id：`079b747d-5053-437c-adb7-85c1e0794818`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a radiant solar corona, a ring of brass gold flames around a dark disc, deep indigo night sky.

### eclipse

- 模型：NARWHAL，media id：`9a94effb-82aa-48dd-b1e5-512ccd712194`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a total eclipse, a black disc rimmed by a thin brilliant brass gold glow, deep indigo night sky.

### crown

- 模型：NARWHAL，media id：`5ada4cee-8e8c-4c33-9770-e2be4ad09904`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: an ornate brass gold crown with five points tipped by small ivory stars, deep indigo background.

### reprise

- 模型：NARWHAL，media id：`b66beb79-dec1-4230-b5a9-a2da59f74730`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: an endless knot of two intertwined ribbons, one ivory and one brass gold, deep indigo background.

### grapple

- 模型：NARWHAL，media id：`d87fcb64-7101-434f-91bd-6e79c540f2b6`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a shadowy iron hook descending from a dark eclipse, trailing black smoke, menacing, deep indigo and black.

### flame-sever

- 模型：NARWHAL，media id：`bcca96e3-a7d4-47c7-bdde-4e0cf5a64d28`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a coral red flame cleanly severed in two, the halves drifting apart with embers, deep indigo and black.

### dim-gold

- 模型：NARWHAL，media id：`f957a61c-b8d9-44c9-abe8-2bae11b700b1`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a tarnished, dimmed golden rhombus coin corroded and losing its shine, deep indigo and black.

### withered-vine

- 模型：NARWHAL，media id：`ed66b4de-2311-4862-afaf-3b25e03c8d9f`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a withered leafless vine curled into a dry knot, brittle and grey-brown, deep indigo and black.

### black-thorn

- 模型：NARWHAL，media id：`332c284f-2d16-4c72-9696-69887de642d9`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a black bramble of sharp thorns shaped like a spade, menacing silhouette, deep indigo and black.

### mind-read

- 模型：NARWHAL，media id：`ba1f396d-b9e4-4dfc-974d-f15e9b1a5463`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a large all-seeing eye with a brass gold iris inside a dark eclipse, piercing gaze, deep indigo and black.

### shackle

- 模型：NARWHAL，media id：`c4176379-e475-46e9-a778-f8f3c7a5f57a`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: heavy iron shackles on a short chain binding two small stars, deep indigo and black.

### old-scar

- 模型：NARWHAL，media id：`e2d91bf2-533f-4f22-a022-e8b517be9866`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: an ancient stone tablet cracked by a long old scar, faint star carvings, deep indigo and black.

### rampart

- 模型：NARWHAL，media id：`3fe5dd94-9299-49c4-81c0-992e23e4c756`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a towering indigo fortress wall with brass gold battlements, imposing, deep indigo and black.

### silver-pin

- 模型：NARWHAL，media id：`85357a2d-277b-45a7-ac76-0af9f6466f0d`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a single long gleaming silver needle piercing through a card-shaped shadow, deep indigo and black.

### crystal-etch

- 模型：NARWHAL，media id：`95b030a7-6186-478b-96d9-3ba1d57ce263`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a large cracked crystal with glowing etched fracture lines across its facets, deep indigo and black.

### sun-fruit

- 模型：NARWHAL，media id：`cbad44e5-b4ea-4e4f-916d-4ea17b85ad3f`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a golden sun-shaped fruit with radiating spikes hanging from a dark branch, deep indigo and black.

### shadow-frond

- 模型：NARWHAL，media id：`9eae3995-50b3-4b24-8713-1f83ba93ab86`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a ghostly translucent pale leaf frond floating in darkness, faint veins, deep indigo and black.

### amethyst-colossus

- 模型：NARWHAL，media id：`66982496-3660-457b-9d64-719ef5897027`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a giant colossus made of violet amethyst crystal, towering and faceless, deep indigo and black.

### blue-chime

- 模型：NARWHAL，media id：`715a6b13-5d3c-4b27-b9fe-8cfaad357c44`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: an azure blue bell with a brass gold rim, glowing, deep indigo and black.

### card-face

- 模型：NARWHAL，media id：`f62747d5-2fc8-4d4d-b0b3-86444613552d`，生成日期：2026-12-24，credits 消耗：0
- prompt：Playing card face background texture only, warm ivory parchment with a very faint star-chart pattern and a thin brass gold inner border near the edges, perfectly centered portrait card shape filling the frame, no symbols, no pips, no letters, no numbers, no characters, clean and mostly light so dark text stays readable. Original digital illustration, subtle flat style.

### scarlet-core

- 模型：NARWHAL，media id：`22dc849c-3170-4b60-a894-d5ef4bf9e59e`，生成日期：2026-12-24，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a crimson heart-shaped core of molten light, cracked and pulsing, deep indigo and black.
### lone-star

- 序号 #53（v0.2）；模型：NARWHAL，media id：`5fd24c20-401a-4e80-be6a-6faed63683a0`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A single large brass gold five-pointed star shining alone at the exact center of one thin circular orbit ring, a few tiny ivory tick marks along the ring, vast quiet space around it

### twin-birth

- 序号 #54（v0.2）；模型：NARWHAL，media id：`e65b1f04-a8e8-4023-8b92-2660fb7a4e0a`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Two identical brass gold stars side by side, joined by a short glowing arc, enclosed together in one thin orbit ring

### co-shine

- 序号 #55（v0.2）；模型：NARWHAL，media id：`e258d40b-dba8-47a5-beed-cc8c12454149`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Two separate pairs of brass gold stars, each pair linked by a short arc, both pairs resting on the same shared orbit ring

### tri-star

- 序号 #56（v0.2）；模型：NARWHAL，media id：`08fb86d0-c5be-4fd5-a9db-f41ff3debe5b`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Three equal brass gold stars arranged in a triangle and connected by thin constellation lines inside a circular orbit ring

### flow-order

- 序号 #57（v0.2）；模型：NARWHAL，media id：`0c81c7bf-49c2-480c-a527-4472239a0f9c`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Five stars of steadily growing size placed one after another along a sweeping curved orbit path, like stepping stones rising to the right

### even-glow

- 序号 #58（v0.2）；模型：NARWHAL，media id：`299b63e6-4002-4578-943f-0762b17d7bd0`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Five matching stars with identical warm ivory halos arranged in a gentle arc, all glowing the same color inside one orbit ring

### full-hall

- 序号 #59（v0.2）；模型：NARWHAL，media id：`574e69c9-ab6d-440f-87a6-e16ccaa66d71`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Three brass gold stars clustered tightly together above two smaller stars below, all gathered inside a grand double orbit ring like a full hall

### four-signs

- 序号 #60（v0.2）；模型：NARWHAL，media id：`a6b74e37-b5ba-46ec-bfef-791b826d71ac`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Four brass gold stars standing at the four cardinal points of a compass-like orbit ring, thin lines marking the four directions

### silver-river

- 序号 #61（v0.2）；模型：NARWHAL，media id：`15c07746-0551-4ec8-87aa-f37b13e82183`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A flowing river of tiny ivory and silver stars winding along a spiral orbit band, like a milky river in the sky

### five-lights

- 序号 #62（v0.2）；模型：NARWHAL，media id：`0210997c-6338-472d-8eb5-1055b445dc73`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Five bright brass lantern-like stars burning in a tight ring formation, evenly spaced, strong glow

### canopy

- 序号 #63（v0.2）；模型：NARWHAL，media id：`dfed4e28-cdcf-4fac-ae28-3a4b95d3f0b6`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A domed canopy of stars, curved constellation lines forming an awning overhead with brass gold stars hanging beneath it

### sky-vault

- 序号 #64（v0.2）；模型：NARWHAL，media id：`a8a3377d-4bea-45cb-9472-ba19e45d6983`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A grand vaulted dome of night sky with five brass gold stars shining at its apex, brass ribs curving upward

### forge-star

- 序号 #65（v0.2）；模型：NARWHAL，media id：`d337ff9d-095a-42ca-b694-1bf23d6a7fee`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold hammer striking a small glowing star on an anvil, bright sparks flying, star being forged

### spark-flame

- 序号 #66（v0.2）；模型：NARWHAL，media id：`6e89fa45-d972-452d-aa5c-dc1f20e4895c`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold taper lighting a star like a candle, a warm flame blooming at the star's tip

### melt-form

- 序号 #67（v0.2）；模型：NARWHAL，media id：`8b3cffb7-b343-4a8c-8706-da7009957f6a`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold star melting into liquid gold that drips down and reshapes into a new form

### night-watch

- 序号 #68（v0.2）；模型：NARWHAL，media id：`9bb612ed-19a0-48b3-8083-7fe732570eff`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold lantern with a bright star glowing inside, standing watch over a quiet night

### gather-gold

- 序号 #69（v0.2）；模型：NARWHAL，media id：`c96513c8-9ae0-4b52-8dd5-89faa6f6a397`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold lodestone compass pulling golden star-shaped coins toward it from all sides

### split-crystal

- 序号 #70（v0.2）；模型：NARWHAL，media id：`ef6cb0be-0ed1-4372-a925-2cdf2e9faf3c`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A translucent crystal star splitting into two clean halves, glassy facets catching ivory light

### frost-etch

- 序号 #71（v0.2）；模型：NARWHAL，media id：`62ab4903-4130-43a4-bd4e-09642b084349`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A star etched into frosted ice by a brass gold stylus, fine frost crystals and cold ivory light

### flame-etch

- 序号 #72（v0.2）；模型：NARWHAL，media id：`63a1b3b4-7964-446b-8cc8-4d3e84dcbfc9`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A star etched into a brass gold tablet by a small bright flame, glowing ember lines

### rainbow-etch

- 序号 #73（v0.2）；模型：NARWHAL，media id：`dd2e091f-7bb6-4fcc-b08c-21876c898b9e`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A star etched by a prism that splits light into soft rainbow streaks, brass gold prism

### star-fall

- 序号 #74（v0.2）；模型：NARWHAL，media id：`caf31b6d-547b-4c3d-a912-8c9aea122551`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A shooting star falling and burning down through the night sky, breaking into fragments with a long glowing trail

### guide-star

- 序号 #75（v0.2）；模型：NARWHAL，media id：`f96114ac-c849-46f9-8447-d6b078bf998e`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold compass rose whose needle points to one bright guiding star above

### mirror-shade

- 序号 #76（v0.2）；模型：NARWHAL，media id：`165666de-46c1-404b-8385-2eab84e6bc7a`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Two identical stars facing each other across a brass gold mirror, one real and one reflection

### myriad-form

- 序号 #77（v0.2）；模型：NARWHAL，media id：`d84c0c74-0282-4117-9444-c42df5ae5c37`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold kaleidoscope revealing a shifting pattern of many different star shapes inside, ivory and gold

### star-cluster

- 序号 #78（v0.2）；模型：NARWHAL，media id：`62aa25bb-09b0-4c36-b4bb-53c707bcff1e`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A dense tight cluster of many brass gold stars bound together by thin constellation lines

### void-return

- 序号 #79（v0.2）；模型：NARWHAL，media id：`08e1b67f-c8ae-450f-b00a-4b66b8f45d7a`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A dark void pulling fragments of stars inward, a thin brass gold ring marking its edge, deep indigo darkness at the center

### quench-star

- 序号 #80（v0.2）；模型：NARWHAL，media id：`0a57f760-b735-4b44-a3b2-45bc2c50421d`，生成日期：2026-12-25，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A red-hot glowing star being plunged into water, steam rising, brass gold tongs holding it

### spirit-gather

- 序号 #81（v0.2 替换，2026-12-26）；模型：NARWHAL，media id：`e0fb6ce8-8a25-4f2e-90e9-c223cdb2e81b`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Three thin wisps of warm ivory light drifting inward along a brass gold spiral orbit and gathering into one small empty brass gold vessel at the center

### bounty

- 序号 #82（v0.2 替换，2026-12-26）；模型：NARWHAL，media id：`9da86326-decf-452c-9065-d78d732fcfb8`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold horn of plenty overflowing with small ivory stars and star-shaped gold coins, a few spilling out

### time-extend

- 序号 #83（v0.2 替换，2026-12-26）；模型：NARWHAL，media id：`fafaccc1-7038-4684-b67c-d7ed9a5928dd`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold hourglass with fine golden star sand streaming from the upper bulb into the lower, a thin constellation ring encircling its waist

### star-mantle

- 序号 #84（v0.2 替换，2026-12-26）；模型：NARWHAL，media id：`d10aa5fe-2e98-4f73-a444-9e596c414289`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A deep indigo cloak sprinkled with tiny ivory stars, fastened at the neck by a round brass gold clasp, spread open to show its whole shape

### orbit

- 序号 #85（v0.2 替换，2026-12-26）；模型：NARWHAL，media id：`83c22912-febb-41d9-926f-2f92a6d3bf1f`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A closed star casket of brass gold and deep indigo, its lid inlaid with two thin crossing orbit rings around one ivory star

### oracle

- 序号 #86（v0.2 替换，2026-12-26）；模型：NARWHAL，media id：`e55134ce-29c9-44a9-b783-35df5e10bead`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A closed star casket of brass gold and deep indigo, its lid inlaid with a brass gold diamond-shaped star emblem sending out eight thin rays

### mutation

- 序号 #87（v0.2 替换，2026-12-26）；模型：NARWHAL，media id：`c7c59dee-cf7a-4319-8b9a-e8ed1dbcc028`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A closed star casket of brass gold and deep indigo, its lid inlaid with a six-petal pinwheel in violet and gold

### joker

- 序号 #88（v0.2 替换，2026-12-26）；模型：NARWHAL，media id：`ce04fa4a-7800-4ad9-91b6-459e2f810ac2`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A closed star casket of brass gold and deep indigo, its lid inlaid with two fanned brass gold cards, the front card bearing one small star

### polish

- 序号 #89（v0.3，2026-12-26）；模型：NARWHAL，media id：`e5a79564-f9d2-4681-835a-ffed25c0b9a8`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A deep indigo playing card with one brass gold diamond pip, buffed to a soft mirror gleam, a small ivory polishing cloth resting on its corner and three tiny stars sparkling off its surface

### inscription

- 序号 #90（v0.3，2026-12-26）；模型：NARWHAL，media id：`99d86e41-0d6f-40b5-8084-c426464437c9`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A deep indigo playing card pressed with a round brass gold wax seal stamped with a small five-pointed star, a thin ring of tiny ivory stars circling the seal

### short-chapter

- 序号 #91（v0.3，2026-12-26）；模型：NARWHAL，media id：`d79c9564-f765-4281-9ca5-4aec7edfd078`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Two small overlapping deep indigo playing cards, the front bearing one ivory heart pip and the back one brass gold club pip, joined by a slender brass gold bookmark ribbon

### dawn-dew

- 序号 #92（v0.3，2026-12-26）；模型：NARWHAL，media id：`2a4a6c5c-eeb3-4d39-bf7a-7cd514c1676a`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A single large clear dew drop cradling a tiny ivory star, resting on a green leaf above a thin brass gold horizon line, lit by a soft peach dawn glow

### star-weave

- 序号 #93（v0.3，2026-12-26）；模型：NARWHAL，media id：`04512210-204e-462f-9b50-dbfbebd20faa`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: Two small constellations linked by crossing threads of brass gold and ivory light, one bright star shining at every crossing point

### lone-stake

- 序号 #94（v0.3，2026-12-26）；模型：NARWHAL，media id：`88b3e254-1686-4b55-83bb-f3a091e579ee`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A single deep indigo playing card with one brass gold spade pip standing upright on a small brass gold easel, surrounded by quiet empty starry space

### star-interest

- 序号 #95（v0.3，2026-12-26）；模型：NARWHAL，media id：`9e7aeab7-8305-4614-955a-9fb22151260a`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: One large brass gold star coin lying flat with a small ivory star sprout growing up out of its center, two tiny green leaves at its base

### resonance

- 序号 #96（v0.3，2026-12-26）；模型：NARWHAL，media id：`cce6fbb4-4de2-41e0-9d8c-6514ff292d3c`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold tuning fork with a small ivory star on the top of its stem, three thin concentric ivory rings spreading outward from its prongs

### dark-lamp

- 序号 #97（v0.3，2026-12-26）；模型：NARWHAL，media id：`8dce7338-a795-4c78-8fcc-f16ed5141d12`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: three grey blank-faced court cards slumped in the weak flickering glow of a dying black iron oil lamp, its flame nearly out, menacing, deep indigo and black.

### star-leak

- 序号 #98（v0.3，2026-12-26）；模型：NARWHAL，media id：`11a869bd-2a20-46f1-8cfe-48245a349873`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a cracked deep indigo clay coin jar tipped on its side, brass gold star coins slipping one by one through the dark fissure and vanishing into blackness, menacing, deep indigo and black.

### mute-rite

- 序号 #99（v0.3，2026-12-26）；模型：NARWHAL，media id：`089369db-2e5f-4164-aa35-1eed383e3f06`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: an ivory star chart scroll bound shut by a broad brass gold seal strap carrying a small closed padlock, its constellations dimmed to grey, menacing, deep indigo and black.

### silent-echo

- 序号 #100（v0.3，2026-12-26）；模型：NARWHAL，media id：`2804b4bf-c4e5-4150-ac6e-b3c43e8b7c63`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass war horn split by a jagged crack, hanging mute and motionless with a thin coral red slash across it and no sound rings at all, menacing, deep indigo and black.

### lingering-interest

- 序号 #101（v0.3，2026-12-26）；模型：NARWHAL，media id：`69c39aab-61cf-4b6b-99a6-56cb730e4f66`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold admission ticket with notched ends, its face showing a thin ivory crescent moon drifting above a short row of three brass gold coins, a faint ivory afterglow trailing behind it

### light-shake

- 序号 #102（v0.3，2026-12-26）；模型：NARWHAL，media id：`6774e5a2-8e6c-495f-88aa-cf62d7ee908c`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold admission ticket with notched ends, its face showing a small ivory star shaken side to side by two thin curved brass gold arrows circling it

### merchant-pact

- 序号 #103（v0.3，2026-12-26）；模型：NARWHAL，media id：`067d1ede-0f14-4a90-ac50-b99088fd5af0`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold admission ticket with notched ends, its face showing a slender brass gold balance scale with a small deep indigo card on one pan and two stacked coins on the other

### broad-pact

- 序号 #104（v0.3，2026-12-26）；模型：NARWHAL，media id：`996f46b9-aa92-462c-86a2-6be86c699fcb`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold admission ticket with notched ends, its face showing a row of six small empty card slots outlined in brass gold, the two center slots glowing warm ivory

### instrument-voucher

- 序号 #105（v0.3，2026-12-26）；模型：NARWHAL，media id：`7c3e1c30-4d01-4469-a139-be2fb7e16f8d`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold admission ticket with notched ends, its face showing three slim parallel brass gold orbit tracks, each carrying one small ivory star

### full-hand

- 序号 #106（v0.3，2026-12-26）；模型：NARWHAL，media id：`20974607-1e56-47cc-ae3a-29caea15938f`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold admission ticket with notched ends, its face showing a wide fan of plain deep indigo cards with blank faces, the rightmost card glowing warm ivory

### returning-spin

- 序号 #107（v0.3，2026-12-26）；模型：NARWHAL，media id：`dab785dd-480a-450c-a7eb-066daa4dddf8`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold admission ticket with notched ends, its face showing a small deep indigo card following a looping brass gold arrow that curves out and comes back to its starting point

### extended-battle

- 序号 #108（v0.3，2026-12-26）；模型：NARWHAL，media id：`80f73aee-57a8-4127-83a9-f4074d1cb4bb`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A brass gold admission ticket with notched ends, its face showing a row of faint deep indigo card outlines with one extra solid card glowing warm ivory at the end of the row

### glean

- 序号 #109（v0.3，2026-12-26）；模型：NARWHAL，media id：`b9ff65a6-ec23-46c7-84ed-3a8de1a5d2ce`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A small hanging deep indigo plaque on a short brass gold chain, a plump ivory coin pouch tied with brass cord resting against it, a few brass gold coins gathered in a neat little pile below

### daybreak

- 序号 #110（v0.3，2026-12-26）；模型：NARWHAL，media id：`11088e77-4b47-4b4e-ba9d-ed4ef0366e0d`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A small hanging deep indigo plaque on a short brass gold chain, a bright ivory morning star rising above a thin brass gold horizon, a slender ivory arrow curving upward beside it

### orbit-trace

- 序号 #111（v0.3，2026-12-26）；模型：NARWHAL，media id：`f3840996-2e24-4044-97e2-754170fdc961`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A small hanging deep indigo plaque on a short brass gold chain, a single ivory star racing along a long elliptical brass gold orbit and leaving a bright dotted trail behind it

### oracle-heed

- 序号 #112（v0.3，2026-12-26）；模型：NARWHAL，media id：`6c90c02b-7cef-448e-8cd6-906b8ab437f2`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A small hanging deep indigo plaque on a short brass gold chain, a glowing ivory star encircled by a curved brass gold listening arc shaped like a cupped ear

### mutation-drift

- 序号 #113（v0.3，2026-12-26）；模型：NARWHAL，media id：`064e9199-241f-4a67-8f2c-20a8fe846983`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A small hanging deep indigo plaque on a short brass gold chain, a small violet crystal chrysalis cracked open with a tiny moth with star-shaped wings emerging from it

### whet-card

- 序号 #114（v0.3，2026-12-26）；模型：NARWHAL，media id：`a66a2735-3fdb-4b52-8a6e-03e88ea6fc72`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A small hanging deep indigo plaque on a short brass gold chain, a grey whetstone honing the edge of a deep indigo playing card so that tiny ivory sparks fly from its edge

### standard

- 序号 #115（v0.3，2026-12-26）；模型：NARWHAL，media id：`4946bc86-4d31-4d92-8005-c593ed063c61`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-26，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: A closed star casket of brass gold and deep indigo, its lid inlaid with three small ivory cards fanned side by side, each bearing a single brass gold emblem of hearts, spades and diamonds

## 派生

`node scripts/derive-art.mjs --mapping <mapping.json> --src-root <原图目录> --android --electron` 用 Playwright Chromium 把原图缩放/转码为上表文件（WebP/PNG）；Android 启动器图标（mipmap 48–192）、自适应图标前景（108–432，Logo 居中留安全区）、各密度启动图（JPG）、Electron 图标与 favicon 均由同一批产物派生。派生处理：`table-bg` 裁边 7% 去画框；`app-icon` 裁边 9% 去白边并做圆角。

v0.3 换图批（27 张）：`node scripts/derive-art.mjs --mapping <mapping.json> --src-root <原图目录> --no-manifest --rows-json <path>`，mapping 只含这 27 个 key（`sourceFile` 指向 gflow `--out` 目录里的原图），输出 256×256 WebP 原地覆盖上表 27 个目标文件（`vouchers/`、`tags/` 为 v0.3 新增目录）；清单行由 `--rows-json` 导出后并入上表。

### first-light

- 序号 #116（v0.7，2026-12-30）；模型：NARWHAL，media id：`fc60da14-0d7b-437f-b7a8-88c9b9515829`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: the first ray of dawn breaking over a dark horizon, a thin brass gold beam of light rising from a small ivory star, a few faint stars still visible above

### seven-star

- 序号 #117（v0.7，2026-12-30）；模型：NARWHAL，media id：`fec5b9ad-f9a3-4a02-a99b-0fa593186837`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: seven ivory stars arranged in a neat brass gold circle like a small constellation wheel, each star with a tiny gold ring around it

### star-keeper

- 序号 #118（v0.7，2026-12-30）；模型：NARWHAL，media id：`97b41292-6b41-4568-982b-56f3ace7857e`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a small brass gold treasure chest with its lid slightly open, warm ivory starlight glowing out from inside, two tiny stars peeking out of the opening

### twin-flow

- 序号 #119（v0.7，2026-12-30）；模型：NARWHAL，media id：`4d877366-333c-4e62-a52d-d48622ffe0e5`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: two parallel rivers of starlight flowing side by side across the frame, one warm brass gold and one pale ivory, small stars drifting along both currents

### many-hues

- 序号 #120（v0.7，2026-12-30）；模型：NARWHAL，media id：`051ae1bd-117f-4717-9009-76a9cec68077`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass gold prism splitting a single ivory starbeam into a fan of many soft muted colors, small stars scattered in the fan

### star-vault

- 序号 #121（v0.7，2026-12-30）；模型：NARWHAL，media id：`ab45d4fd-57a7-40d6-8254-0fd0490f0c09`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a vast domed night sky inside a brass gold vaulted arch, the dome filled with layered rings of ivory stars, grand and imposing

### stacked-ridges

- 序号 #122（v0.7，2026-12-30）；模型：NARWHAL，media id：`cd7a1694-22bb-495e-b596-b493ecfdec4b`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: towering mountain ridges stacked in three dark layers one behind another, each ridge topped with a thin line of dim coral light, a small pale moon trapped behind the highest ridge, menacing

### red-eclipse

- 序号 #123（v0.7，2026-12-30）；模型：NARWHAL，media id：`766055e5-8b71-403c-87ff-4291053c5e28`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a black eclipse disc ringed by a deep red corona, two red-tinted suit emblems, a heart and a diamond, dissolving into red mist beneath it, menacing

### heavy-shackle

- 序号 #124（v0.7，2026-12-30）；模型：NARWHAL，media id：`c8b1645a-68a8-4d31-9f95-f40e78e47da2`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a massive black iron shackle and chain weighing down a small pale ivory star, the chain links thick and heavy, a faint coral glow in the chain's seams, menacing

### dual-etch

- 序号 #125（v0.7，2026-12-30）；模型：NARWHAL，media id：`dc267eb3-faa8-4d13-9c78-6589decdf7ee`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass gold etching stylus carving two parallel glowing lines into a small ivory star tile, one line shimmering with soft color, the other rimmed with frost

### star-condense

- 序号 #126（v0.7，2026-12-30）；模型：NARWHAL，media id：`b687e6cb-6e3b-42e1-9b98-8ca1ecfd93bc`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass gold funnel condensing a cloud of scattered starlight into one small dense glowing ivory star, faint rainbow glints on the star's surface

### star-engrave

- 序号 #127（v0.7，2026-12-30）；模型：NARWHAL，media id：`ae2f500f-9c81-47a5-a923-71a2b845b221`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass gold engraving burin inscribing a small flame-shaped mark onto an ivory star tile, a second finished tile beside it glowing faintly

### star-return

- 序号 #128（v0.7，2026-12-30）；模型：NARWHAL，media id：`bb8d7881-5df2-4b43-a4a9-2fbb6e008f25`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a small ivory star circling back along a brass gold orbital track, returning toward a larger waiting star, a dotted trail behind it

### star-cast

- 序号 #129（v0.7，2026-12-30）；模型：NARWHAL，media id：`f2181240-82a1-4f49-bea5-856553b62311`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass gold casting mold open on a workbench, a freshly cast ivory star still glowing warm inside it, a small rainbow glint on its edge

### star-surge

- 序号 #130（v0.7，2026-12-30）；模型：NARWHAL，media id：`4638c1a8-74f4-40b4-80a8-bf2cc7d1c4a9`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-30，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass gold cup overflowing with ivory starlight, stars spilling over its rim and rising upward, a few gold coins among the stars

### ebb-tide

- 序号 #131（v0.9，2026-12-31）；模型：NARWHAL，media id：`fad1d3bc-852b-44b1-9553-3b1ee090928a`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a tide pulling away from a shore made of stars, exposing brass gold shells and ridges of wet sand under a night sky, the very last wave sliding back into darkness

### cinder-keep

- 序号 #132（v0.9，2026-12-31）；模型：NARWHAL，media id：`824b453e-a3f0-4732-a56d-748a7d1d44d8`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a small ivory lantern jar holding glowing embers, a pair of brass tongs lifting one ember from a dying campfire, tiny sparks rising like small stars

### star-etch

- 序号 #133（v0.9，2026-12-31）；模型：NARWHAL，media id：`c7388c40-66ab-479d-a7f5-3b5a91fab28f`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass astrolabe disc with a star pattern freshly engraved across its face, fine etched lines glowing ivory, a small engraving stylus resting beside it

### shimmer

- 序号 #134（v0.9，2026-12-31）；模型：NARWHAL，media id：`877d5daf-379f-4100-8562-162628e890f2`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a ribbon of flowing light streaming across the night sky, shifting between gold and ivory, a trail of tiny sparkles behind it

### one-hue

- 序号 #135（v0.9，2026-12-31）；模型：NARWHAL，media id：`9fafc730-2775-48f3-8c54-9b7e333428c6`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a single sapphire-blue flower blooming alone on a dark blue field, everything around it in shades of the same blue, only its brass stem in gold

### zenith

- 序号 #136（v0.9，2026-12-31）；模型：NARWHAL，media id：`2c07bff8-6dce-44f6-9fbf-fa1ab06727e1`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a bright star at the very top of the sky directly above a small brass sundial, one vertical beam of light connecting them, the rest of the sky dim

### afternote

- 序号 #137（v0.9，2026-12-31）；模型：NARWHAL，media id：`6130ba3e-7f83-4060-84ee-752a3ea08f5d`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass tuning fork standing upright with soft concentric sound rings fading into the night, a few small stars vibrating inside the rings

### lampkeeper

- 序号 #138（v0.9，2026-12-31）；模型：NARWHAL，media id：`f4888868-515c-4a0f-ab05-995b707bbec9`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a keeper's brass oil lamp with a steady warm ivory flame, a small hand shielding it from the wind, a slender brass lighthouse tower far behind

### twin-reflection

- 序号 #139（v0.9，2026-12-31）；模型：NARWHAL，media id：`1b9bc804-5a7e-43a3-af58-cdda52cdd2a6`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: two identical brass mirrors facing each other, each reflecting the same small ivory star, an endless corridor of reflections between them

### linked-pearls

- 序号 #140（v0.9，2026-12-31）；模型：NARWHAL，media id：`55a44459-1741-4b88-823e-61799f34ba3b`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a string of ivory pearls threaded on a brass wire, arranged in a rising arc like a constellation, each pearl glowing softly

### abiding-light

- 序号 #141（v0.9，2026-12-31）；模型：NARWHAL，media id：`f7287620-3193-40f2-954d-4ea4cde76d96`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: an old brass candlestick holding a tall candle that has burned long yet keeps a steady flame, wax drips like falling stars, calm and patient

### nurture

- 序号 #142（v0.9，2026-12-31）；模型：NARWHAL，media id：`f8964c41-f961-43d0-aa13-da947c3f1c6a`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a pair of cupped brass hands holding a small glowing star seed, tiny sprouts of light growing from it, gentle and warm

### all-adorned

- 序号 #143（v0.9，2026-12-31）；模型：NARWHAL，media id：`2fb49e09-2fc9-436d-b237-45b55f7dcc18`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: an ornate playing card decorated across its entire face with brass filigree, ivory gems and tiny stars, not a plain spot left, radiant

### celestial-pivot

- 序号 #144（v0.9，2026-12-31）；模型：NARWHAL，media id：`e32efa03-fb4e-4132-914b-01c4b409d9a1`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass celestial axis at the center of a rotating star chart, concentric rings of constellations turning around a bright ivory pivot star

### starcrown

- 序号 #145（v0.9，2026-12-31）；模型：NARWHAL，media id：`b9806840-057e-4889-9c1e-1ef940501e25`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass crown whose points are small stars, a soft corona of light around it, resting on a dark indigo cushion

### nightfall

- 序号 #146（v0.9，2026-12-31）；模型：NARWHAL，media id：`2b112f37-3e85-4453-853b-f21e316b08f7`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: the moment the last sliver of sun disappears behind a dark horizon, the sky fully turned to indigo with a dense field of stars, one thin brass line of light left at the edge

### ink-eclipse

- 序号 #147（v0.9，2026-12-31）；模型：NARWHAL，media id：`193e2d0f-c92f-49e2-ab62-816de6b710e8`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a black eclipse disc dripping ink-like darkness, two black suit emblems, a spade and a club, dissolving into ink mist beneath it, menacing

### even-eclipse

- 序号 #148（v0.9，2026-12-31）；模型：NARWHAL，media id：`bd78f0c7-e64b-4cda-8caf-bda9596591ca`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a dark eclipse disc split by a brass balance scale holding pairs of ivory dice showing even pips, everything in twos, cold and symmetric, menacing

### brief-day

- 序号 #149（v0.9，2026-12-31）；模型：NARWHAL，media id：`24f22dbf-978c-4672-adda-6a8f6c67acec`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a dark eclipse disc with a tiny short-lived sun on its rim, a thin brass horizon line and a sun that is almost already set, a compressed day, menacing

### severed-flow

- 序号 #150（v0.9，2026-12-31）；模型：NARWHAL，media id：`b4a90017-84e2-4a9b-88cd-d8347dbd0ca3`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, a dark eclipse boss entity, deep indigo and black background with brass gold and coral accents, clean flat-shaded painterly style, single centered subject, ominous soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a dark eclipse disc above a river of stars cut in two by a brass blade, the flow stopped at a dark gap, menacing

### gilded-frost

- 序号 #151（v0.9，2026-12-31）；模型：NARWHAL，media id：`c41e3ec0-9c59-4cd1-82cd-7e60485da2b0`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass gold ingot covered in delicate ivory frost crystals, cold mist and warm metal together, a small star reflected in the frost

### iron-flame

- 序号 #152（v0.9，2026-12-31）；模型：NARWHAL，media id：`52764ade-fed6-40ce-a461-4340865f2781`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a dark iron star-shaped charm with a coral flame burning at its center, brass sparks and a comet tail behind it

### glass-frost

- 序号 #153（v0.9，2026-12-31）；模型：NARWHAL，media id：`246eeeba-815c-4c19-8322-37fd128e7f42`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a translucent crystal shard rimmed with ivory frost, a snowflake pattern inside, the light of a star refracting through it

### flamehue

- 序号 #154（v0.9，2026-12-31）；模型：NARWHAL，media id：`8e760e89-bd27-427c-8ad5-8cd78bb55f02`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a flowing ribbon of flame shifting through gold, coral and violet hues, like colors swirling in a candle flame

### flow-weave

- 序号 #155（v0.9，2026-12-31）；模型：NARWHAL，media id：`94783894-eaf4-43c7-88fa-d06d398abf4b`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, mysterious soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a robe woven from flowing ribbons of colored light, three small star marks of different colors woven into the fabric

### star-offering

- 序号 #156（v0.9，2026-12-31）；模型：NARWHAL，media id：`895e3213-52c2-4ab8-9579-e5a11c111c7a`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, mysterious soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a brass offering bowl holding a single small ivory star, two hands releasing the star upward, a few coins at the bowl's base

### iron-weave

- 序号 #157（v0.9，2026-12-31）；模型：NARWHAL，media id：`fa0fef7d-494c-4616-8fce-0534ce12f701`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, mysterious soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a garment woven from dark iron links and threads of starlight, three differently colored star marks set into the weave

### glassflame

- 序号 #158（v0.9，2026-12-31）；模型：NARWHAL，media id：`192eef69-9901-4787-b99c-f8f39dad508a`，项目：`e0143777-0d2b-4eca-a4db-df7fcdb5f92b`，生成日期：2026-12-31，credits 消耗：0
- prompt：Original digital illustration for an astrology-themed poker roguelite card game, deep indigo night-sky background with brass gold and warm ivory accents, clean flat-shaded painterly style, single centered subject, mysterious soft glow, no border, no frame, no text, no letters, no watermark, no logo. Subject: a translucent crystal chalice holding a coral flame that does not melt it, frost and fire together