# 课标 2022 小学二级词汇（零基础主题排序）

供 EnglishBuddy /「小学生伴读助手APP」导入的词库。本目录只提供数据文件，不改 App 代码。

## 来源

- 《义务教育英语课程标准（2022年版）》附录3
- 二级词汇表：505 个官方词目（官方页码 88–97，扫描 PDF 第 95–104 页）
- 其后单列的「数词表」（基数词、序数词）和「月份、星期词汇表」（官方页码 128–130，扫描 PDF 第 135–137 页）

未收录：部分地理名称及相关信息、部分国家与组织机构名称缩写、部分重要节日名称与中国文化专有名词、不规则动词表（除非该词已出现在 505 词或上述单列表中）。

中文释义由整理者配制，课标原文不标注词性与中文。一词多义只保留最常用、适合小学的一两个义项，用中文分号分隔。

## 校对方式

PDF 为图像型扫描件，文本层和 OCR 均不可靠（已知错误如 aple→apple、basketall→basketball、bg→bag、fth→fifth、cighth→eighth、Wednesay→Wednesday、fty→fifty、200→zoo 等）。

本词库以 `pdftoppm` 渲染的页面图像逐词核对：

- 二级词表：PDF 第 95–104 页（官方页码 88–97）。第 104 页（官方 97）以 zoo 收束；PDF 第 105 页起为「三级词汇表」，未收入。
- 数词表：PDF 第 135–136 页（官方 128–129），自 one / first 起，基数词至 million，序数词至 hundredth（thousand、million 无对应序数词）。
- 月份、星期：PDF 第 137 页（官方 130）。其后的地理名称等单列表未收入。

栏目字母（A–Z，含 W）只是检索标题，不是词目。代词 I（官方第 92 页）和 zoo（官方第 97 页）均在二级表中，已收入。

## 收录数量

- 官方二级词目：恰好 **505** 个（`officialHeadwordCount`）
- 单列补充词条：**77** 个（基数词 30，含 thousand、million；序数词 28，first…hundredth；星期 7；月份 12）
- 练习词条总数：**583**（`practiceEntryCount`）= 505 个官方词目将 `a/an` 拆成 `a`、`an` 两条之后的 506 条，再加 77 条单列表词

505 个官方词目与单列表无交叉。`may`（情态动词，属 505 词）与 `May`（月份，属单列表）按大小写区分，分属不同单元。

## 特殊词形

- 保留课标英式拼写（colour、favourite、maths、Mr / Mrs / Ms 无句点等）。美式拼写若官方用括号标注，写入 `note`，不另算官方词目。
- 官方括号注释一并写入 `note`，例如：`be (am, is, are)`、`child (pl. children)`、`bike (=bicycle)`、`PE (=physical education)`、`mother (mum AmE mom)`（原文 mum 与 AmE 之间无逗号，按原样转录）。
- `a / an` 为 1 个官方词目（数据中 `official` 写作 `a/an`）。练习词拆成 `a`、`an` 两条，zh 均为「一个」。
- `ice cream` 等官方多词词目保持一条。
- 大小写按官方词表：`I`、`Internet`、`China`、`Chinese`、`English`、`Miss`、`Mr`、`Mrs`、`Ms`、`OK`、`PE`、`TV`。
- `o'clock` 使用 ASCII 撇号。

## 单元顺序与去重

按零基础路径由易到难主题分组，不假设一、二年级已会而跳过起点。每个 505 官方词目只出现在一个单元（`a` / `an` 同在「指示和数量」单元）。

单列的数词、月份、星期使用独立单元。默认规则：已在 505 中的词只保留 505 单元中的那条；单列表只补 505 没有的词。经核对，数词、月份、星期均不在 505 正文中，因此全部收入独立单元。各词条带 `list` 字段：`level2` / `numerals` / `months` / `weekdays`，导入时可用此字段避免重复朗读。

未为凑主题编造课标没有的词。

| 序号 | id | 中文名 | 来源 | 练习词数 |
| --- | --- | --- | --- | ---: |
| 1 | `greetings` | 打招呼 | level2 | 12 |
| 2 | `pronouns` | 我、你、他 | level2 | 19 |
| 3 | `numbers-1-10` | 数字 1–10 | numerals | 10 |
| 4 | `numbers-11-20` | 数字 11–20 | numerals | 10 |
| 5 | `colours` | 颜色 | level2 | 10 |
| 6 | `family` | 家庭 | level2 | 20 |
| 7 | `school-things` | 学习用品 | level2 | 10 |
| 8 | `animals` | 动物（一） | level2 | 14 |
| 9 | `animals-wild` | 动物（二） | level2 | 8 |
| 10 | `food-fruit` | 水果和零食 | level2 | 8 |
| 11 | `food-meals` | 食物和餐食 | level2 | 19 |
| 12 | `body` | 身体 | level2 | 12 |
| 13 | `clothes` | 衣服 | level2 | 13 |
| 14 | `home` | 家和房间 | level2 | 12 |
| 15 | `weekdays` | 星期 | weekdays | 7 |
| 16 | `months` | 月份 | months | 12 |
| 17 | `numbers-tens` | 几十、百、千和百万 | numerals | 10 |
| 18 | `ordinals-1-10` | 序数词 1–10 | numerals | 10 |
| 19 | `ordinals-11-20` | 序数词 11–20 | numerals | 10 |
| 20 | `ordinals-tens` | 整十和第一百 | numerals | 8 |
| 21 | `time` | 时间 | level2 | 20 |
| 22 | `weather` | 天气和季节 | level2 | 16 |
| 23 | `school-life` | 学校生活 | level2 | 17 |
| 24 | `sports-arts` | 运动、艺术和学习 | level2 | 14 |
| 25 | `places` | 地方 | level2 | 18 |
| 26 | `transport` | 出行 | level2 | 12 |
| 27 | `actions-1` | 常用动作（一） | level2 | 19 |
| 28 | `actions-2` | 常用动作（二） | level2 | 14 |
| 29 | `actions-3` | 常用动作（三） | level2 | 12 |
| 30 | `appearance` | 样子 | level2 | 18 |
| 31 | `feelings` | 感觉和品质 | level2 | 20 |
| 32 | `qualities` | 难易和状态 | level2 | 15 |
| 33 | `questions` | 问一问 | level2 | 10 |
| 34 | `determiners` | 指示和数量 | level2 | 14 |
| 35 | `function-link` | 连接词和介词（一） | level2 | 14 |
| 36 | `function-prep` | 介词和位置词 | level2 | 13 |
| 37 | `function-adv` | 常用副词 | level2 | 14 |
| 38 | `function-modals` | 能愿词 | level2 | 9 |
| 39 | `positions` | 位置和顺序 | level2 | 9 |
| 40 | `jobs` | 工作和称呼 | level2 | 13 |
| 41 | `nature` | 自然 | level2 | 10 |
| 42 | `daily-toys` | 玩具和用品 | level2 | 12 |
| 43 | `daily-info` | 信息用品 | level2 | 11 |
| 44 | `actions-more-1` | 更多动作（一） | level2 | 13 |
| 45 | `actions-more-2` | 更多动作（二） | level2 | 12 |

二级 505 词对应的练习词条 506 条（含 a / an 拆分）；其余 77 条来自单列表。

## 文件说明

- `kebiao-2022-level2.json`：结构化词库，含 `meta` 与 `units`。词条字段：`en`、`zh`、`official`，有官方注释则有 `note`，并用 `list` 标明来源。
- `kebiao-2022-level2.ts`：供 App 导入。同时提供带单元的 `UNITS`，以及按单元顺序展开、形状为 `{ en, zh }` 的扁平 `WORDS`（兼容当前 EnglishBuddy 的 `WordEntry`）。
- 本 README 不重复抄录完整 505 词表。

工作脚本见仓库中的 `../build_words.py`，交付以本目录三个文件为准。
