# 投资与量化金融体系课程 (InvestLearning)

> **免责声明 / Disclaimer**：本项目所有课程、回测实验、历史统计与量化工具均仅用于金融工程教学与量化研究，不构成任何投资或交易建议。

## 📖 平台架构与核心模块

- **在线互动课程平台（中文主站）**：[https://hsthanb4.github.io/investlearning/](https://hsthanb4.github.io/investlearning/) 或本地静态服务打开 `web/index.html`（46 节硬核课程，按模块拆分懒加载 `web/data/m01.json`–`m10.json`，含交互图表、计算器与静态 SEO 镜像）。
- **A6 → A9 哑铃复利实战道场（Phase 1 · Module 01 全升级）**：首页新增「持续主动现金流 / 主业储蓄 → 80% 稳健复利底仓 + 20% 适量高赔率投机（单笔硬止损 ≤ 总净值 1%–2%）」成长阶梯进度看板（支持 `localStorage` 持久化与 JSON 导入导出）；Module 01 全部 5 课（`m01_l01`–`m01_l05`）支持 **「⚡ A9 实战干货模式 / 🔬 学术硬核模式」双轨切换**，内置 30 秒人话直觉、80/20 哑铃实盘卡、真实金融史大案与编辑部对比插画、可交互 Checklist、3 轮防剧透匿名历史关头实盘模拟器、3 道情景快测，以及 `m01_l01` 15 秒机制动画短片（独立托管于 GitHub Release `media-v1`，零大文件污染 Git 历史）。
- **English Portal & 10 Deep-Dive Flagship Lessons (`web/en/`)**：英文门户首页与 10 篇旗舰深度专题课（`web/en/lessons/m01_l01.html`–`m10_l01.html`），覆盖全部 10 个核心模块的首课深度解析与定价/MCP 接入页。
- **零服务器量化研究与危机实验室 (`web/lab/`)**：100% 浏览器端运行（`$0/月` 静态托管 + 公开美联储 FRED 周度因果数据集 `web/data/macro-history.json` / `crisis-episodes.json`）：
  1. **Macro Regime Percentile & Similarity Radar**：基于近 20 年 FRED 数据（美联储净流动性、10Y-2Y、VIX、Moody's Baa-10Y / ICE HY OAS、NASDAQ Comp `IXIC`、USD Broad `DTWEXBGS`）的严格因果分位与历史相似体制雷达；
  2. **Blind Historical Crisis Replay**：匿名真实历史危机周度推演模拟器，内置交易成本、移动止损、处置效应指数与半凯利仓位纪律审计；
  3. **Zero-Server Pyodide Backtest Lab**：懒加载浏览器端 Pyodide WebAssembly（NumPy / Pandas），支持 FRED 数据或本地 CSV 自动识别频率、强制执行滞后防未来函数校验与扣费绩效归因。
- **确定性量化金融 MCP Server (`mcp-server/`)**：零外部依赖的 Node.js (>= 18) ESM Model Context Protocol 服务，支持 `stdio` 与 Streamable HTTP JSON-RPC 2.0（可选 `X-API-Key` 计量鉴权，协议握手与发现方法免扣配额），提供 **6 个确定性量化工具**：
  1. `get_macro_liquidity`：读取统一 FRED 快照（`WALCL - TGA - ON RRP`、10Y-2Y 利差、VIX、USD Broad `DTWEXBGS`）；
  2. `calc_kelly_position`：二项博弈与连续高斯凯利仓位、波动率拖累与破产区预警；
  3. `calc_portfolio_risk`：CAGR、年化波动率、Sharpe、Sortino、最大回撤与经验 VaR/CVaR (95%/99%)；
  4. `calc_option_greeks`：Black-Scholes-Merton 欧式期权定价、全套希腊字母与安全 Newton-Raphson 隐含波动率求解；
  5. `run_backtest_audit`：严格因果 `position[t] = signal[t-1]` 回测审计、样本外 Walk-Forward 留存、往返摩擦盈亏平衡矩阵与分体制归因；
  6. `run_strategy_stress_test`：面向 `ma_cross` / `momentum` / `vol_target` 策略的机构级过拟合压测（`±20%` 参数悬崖检测、确定性 Mulberry32 蒙特卡洛置换检验与 `PASS` / `CAUTION` / `REJECT` 准入裁决）。
- **AI Agent 量化风控审计技能 (`skills/quant-risk-auditor/`)**：配套 MCP Server 的强制 5 关上线前风控与过拟合审计工作流（`SKILL.md` + Claude plugin manifest），防止智能体凭直觉编造夏普比率或跳过未来函数校验。
- **诚实透明的数据管道 (`scripts/`)**：通过 GitHub Actions（`.github/workflows/update-live-data.yml`）直接拉取圣路易斯联储 FRED 公开 CSV，先构建因果对齐的 `web/data/macro-history.json` 与 `crisis-episodes.json`，再由单一事实来源统一派生 `web/js/live-market-data.json` 并同步至 `mcp-server/vendor/live-market-data.json`。

---

## 课程学习与练习方式

题目版：只包含讲解、一个代码填空题和三个待答深度思考题。

1. 按模块内编号循序渐进学习，一次只做一课。
2. 每课提交唯一代码填空题、运行输出和 Q1～Q3 思考题回答；环境不可用时明确写“静态审查，运行待验证”。
3. 评分为代码 4 分、三个问答各 2 分；达到 8/10 且无关键误解才算通过。
4. 仓库根目录模块文件为题目练习版；各模块 `answers/` 目录包含标准参考答案。不要在第一次独立尝试前查看参考答案。

## 🎨 视觉与排版美学规范 (Anthropic-Style & Quarto Publication Standards)

全套课程与在线交互平台遵循三项统一出版规范：
1. **语言调性（冷静、第一性原理）**：围绕商业本质、财务会计守恒、资本回报率（ROIC）与风险定价展开，杜绝口号或无依据预测。
2. **图文并茂与就近排版**：每课配置概念架构图、分析曲线图或 Mermaid 决策流，遵循“引导句锚点 -> 图像 -> 要点拆解”的就近结构。
3. **极简低饱和配色与数学排版**：采用石墨黑（`#1F1E1B`）、陶土褐（`#CC5A36`）、冷杉绿（`#5F7355`）与灰钴蓝（`#486A7D`）调色板，公式使用 KaTeX 独立行排版并注明变量定义域。

## 十大核心主线

| 模块 | 课数 | 核心产出与算法 | 前置知识要求 |
|---|---:|---|---|
| [`01_macro_cycle/`](./01_macro_cycle/) 宏观经济与流动性传导 | 5 | 能构建央行净流动性监控方程、收益率曲线倒挂预警与全天候对冲配置 | 基础宏观经济学、货币银行学基础 |
| [`02_micro_market/`](./02_micro_market/) 市场微观结构与订单簿 | 5 | 能手写限价订单簿 (LOB) 撮合引擎、OFI 订单流不平衡与 Almgren-Chriss 拆单 | 数据结构、微积分、市场交易规则 |
| [`03_fundamental/`](./03_fundamental/) 财务报表解剖与估值建模 | 5 | 能做三张表杜邦拆解、Beneish M-Score 舞弊排雷、两阶段 DCF 估值 | 会计学基础、公司金融 |
| [`04_technical_pa/`](./04_technical_pa/) 价格行为学与技术指标量化 | 5 | 能基于市场结构 (BOS/CHoCH)、流动性扫荡与 Volume Profile 编写无未来函数交易信号 | 概率统计、K线基础、Python 向量化 |
| [`05_quant_trading/`](./05_quant_trading/) 量化多因子与统计套利 | 5 | 能完成单因子 IC/RankIC 评价、Fama-French 回归、配对协整检验与机器学习因子挖掘 | 线性代数、计量经济学、时间序列分析 |
| [`06_risk_portfolio/`](./06_risk_portfolio/) 现代投资组合与仓位风控 | 5 | 能求解马科维茨有效前沿、全天候风险平价、凯利公式推导与极值肥尾风控 | 二次规划、多元统计、微积分 |
| [`07_psychology_execution/`](./07_psychology_execution/) 行为金融学与交易纪律 | 4 | 能度量处置效应 (PGR/PLR)、设计报复性交易锁定状态机与贝叶斯复盘日志 | 认知心理学基础、概率思维 |
| [`08_derivatives_hedge/`](./08_derivatives_hedge/) 期权衍生品与波动率对冲 | 4 | 能求解 BSM 欧式期权解析解、动态 Delta 对冲仿真、组合 Payoff 矩阵与 IV 迭代 | 随机微积分基础、BSM 定价理论 |
| [`09_special_situations/`](./09_special_situations/) 特殊事件驱动与低风险套利 | 4 | 能测算并购套利利差、可转债双低轮动算法、指数调整被动资金冲击与保守清算价值 | 证券法规、事件研究法 |
| [`10_system_infra/`](./10_system_infra/) 量化回测避坑与实盘工程 | 4 | 能审计前视偏差/未来函数、构建真实滑点与排队撮合仿真、搭建硬风控网关 | 软件工程、事件驱动架构、高可用系统 |

## 推荐学习顺序

1. **第一阶段（认清市场物理现实）**：`01_macro_cycle`（第 1~3 课） → `02_micro_market`（限价订单簿与交易规则）
2. **第二阶段（建立价值与价格基准）**：`03_fundamental`（财报勾稽与估值建模） → `04_technical_pa`（价格行为与供需区）
3. **第三阶段（科学工程化与风控护城河）**：`06_risk_portfolio`（仓位管理与凯利公式） → `05_quant_trading`（多因子与统计套利）
4. **第四阶段（高维武器与绝对收益）**：`08_derivatives_hedge`（期权对冲） → `09_special_situations`（转债与事件套利）
5. **第五阶段（操盘心性与实盘系统落地）**：`07_psychology_execution`（克服人性偏差） → `10_system_infra`（搭建实盘风控系统）

## 📚 开源经典资料库与正版文献索引

课程配套的权威参考书单详见 [`resources/books_curated.md`](./resources/books_curated.md)，包含全球 50+ 本投资经典的详细导读，以及 Open Library、Amazon、Google Scholar 与官方开放获取链接：
- **宏观与流动性**：曼昆《宏观经济学》、盛松成《中央银行与货币供给》、达利欧《债务危机》
- **微观结构**：Larry Harris《Trading and Exchanges》、Maureen O'Hara《Market Microstructure Theory》
- **基本面估值**：格雷厄姆《证券分析》、达摩达兰《Damodaran on Valuation》、薛云奎《怎样阅读财务报表》
- **量化与多因子**：Grinold & Kahn《Active Portfolio Management》、Prado《Advances in Financial Machine Learning》
- **风险与心理**：Ralph Vince《The Mathematics of Money Management》、塔勒布《反脆弱》、卡尼曼《思考，快与慢》

## 本地测试与校验命令

```bash
# 1. 运行 Quant Lab 核心数学与盲测引擎单元测试
node --test web/lab/test/sim-core.test.mjs

# 2. 运行 Quant MCP Server 全量 6 工具、压测与 HTTP/stdio 协议测试
node --test mcp-server/test/server.test.mjs

# 3. 同步历史与实时 FRED 单一事实来源数据
python3 scripts/build_historical_datasets.py
python3 scripts/fetch_live_data.py --from-history

# 4. 运行 A9 实战道场数据 Schema 与静态页同步校验
node --test tests/enrich-dojo.test.mjs

# 5. 运行全部 46 节 Python 参考答案验证（需安装 numpy/pandas/scipy）
python3 test_all_answers.py
```

## 🛠️ 多模态实战内容批处理扩展流水线 (`scripts/enrich_pipeline.py`)

支持任意 OpenAI 兼容多模态接口（通过环境变量注入 `MULTIMODAL_API_BASE`、`MULTIMODAL_API_KEY`、`CHAT_MODEL`、`IMAGE_MODEL`、`VIDEO_MODEL`，严禁将密钥写入仓库），内置断点续跑、严格 JSON Schema 校验、自动重试与 WebP/MP4 轻量压缩：

```bash
# Phase 2 扩产：一键为 Module 02..10 批量生成实战 JSON 与编辑部 WebP 配图
MULTIMODAL_API_BASE="https://your-api-endpoint/v1" \
MULTIMODAL_API_KEY="<YOUR_KEY>" \
CHAT_MODEL="<CHAT_MODEL>" \
IMAGE_MODEL="<IMAGE_MODEL>" \
python3 scripts/enrich_pipeline.py --module m02 --text --images --workers 4

# 一次批量扩产全部模块，或为未来新增的 Module 11（放入 web/data/m11.json）生成实战增补
python3 scripts/enrich_pipeline.py --module all --text --images --workers 4
python3 scripts/enrich_pipeline.py --module m11 --text --images --workers 4

# 为指定重点课生成 15s 机制短片并上传至静态媒体 GitHub Release（不入 Git 仓库）
python3 scripts/enrich_pipeline.py --module m01 --video-lessons m01_l01 --upload-release media-v1

# 校验已生成的 enrich JSON 并重新同步静态课程页
python3 scripts/enrich_pipeline.py --module m01 --validate-only
python3 scripts/build_static_seo.py
```
