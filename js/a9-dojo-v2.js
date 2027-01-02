/**
 * InvestLearning A9 Cognitive Dojo v2 Addon
 * Theme-aligned (Light & Dark CSS tokens) and 100% bilingual (`zh` / `en`).
 * Augments window.A9Dojo with:
 *  - Feynman 3-step zero-jargon breakdown + interactive jargon-bridge flip cards + mnemonic rhyme
 *  - 5 data-driven interactive mechanism toys (60fps non-destructive slider updates + history presets)
 *  - 3-panel expressive character comic with crisp HTML speech bubbles
 *  - SM-2 spaced repetition flashcards (in-lesson + homepage 2-minute daily review drawer)
 *  - Dynamic 10-module / 46-lesson overview catalog from data/enrich/index.json
 */
(function (global) {
  "use strict";

  var SRS_KEY = "investlearning_a9_srs_v1";
  var STREAK_KEY = "investlearning_a9_streak_v1";
  var MISTAKES_KEY = "investlearning_a9_mistakes_v1";
  var ICON_AUDIO =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  var ICON_STOP =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
  var ICON_BOLT =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';

  var ALL_LESSONS_ORDER = [
    { id: "m01_l01", zh: "央行资产负债表与净流动性", en: "Central Bank Balance Sheet & Net Liquidity", lab: "radar", labZh: "FRED 净流动性分位雷达", labEn: "FRED Net Liquidity Radar" },
    { id: "m01_l02", zh: "国债收益率曲线与利差倒挂", en: "Treasury Yield Curve & Inversions", lab: "radar", labZh: "FRED 10Y-2Y 曲线雷达", labEn: "FRED 10Y-2Y Curve Radar" },
    { id: "m01_l03", zh: "库存周期与大类资产轮动", en: "Inventory Cycles & Asset Rotation", lab: "radar", labZh: "历史宏观体制相似匹配", labEn: "Historical Regime Similarity" },
    { id: "m01_l04", zh: "汇率机制与跨境资本流动", en: "FX Regimes & Cross-Border Flows", lab: "radar", labZh: "美元与利率宏观雷达", labEn: "USD & Rates Macro Radar" },
    { id: "m01_l05", zh: "全天候资产配置策略", en: "All-Weather Portfolio Allocation", lab: "replay", labZh: "危机盲测：全天候仓位演练", labEn: "Crisis Replay: All-Weather Drill" },
    { id: "m02_l01", zh: "限价订单簿与微观流动性", en: "Limit Order Book & Microstructure", lab: "replay", labZh: "危机盲测：流动性枯竭滑点", labEn: "Crisis Replay: Liquidity Slippage" },
    { id: "m02_l02", zh: "交易制度边界与成本结构", en: "Market Rules & Friction Costs", lab: "backtest", labZh: "Pyodide 交易摩擦成本回测", labEn: "Pyodide Friction Cost Backtest" },
    { id: "m02_l03", zh: "订单流不平衡 (OFI) 建模", en: "Order Flow Imbalance (OFI)", lab: "backtest", labZh: "Pyodide 量化信号回测台", labEn: "Pyodide Signal Backtest Lab" },
    { id: "m02_l04", zh: "市场冲击与最优拆单执行", en: "Market Impact & Optimal Slicing", lab: "backtest", labZh: "Pyodide 换手与滑点审计", labEn: "Pyodide Turnover & Slippage Audit" },
    { id: "m02_l05", zh: "两融与机构资金席位博弈", en: "Margin Flow & Institutional Tape", lab: "replay", labZh: "危机盲测：去杠杆踩踏演练", labEn: "Crisis Replay: Deleveraging Tape" },
    { id: "m03_l01", zh: "三表勾稽与杜邦财务拆解", en: "Three Statements & DuPont Analysis", lab: "backtest", labZh: "Pyodide 策略收益归因", labEn: "Pyodide Strategy Attribution" },
    { id: "m03_l02", zh: "盈利质量与 Beneish M-Score 排雷", en: "Earnings Quality & M-Score Forensics", lab: "replay", labZh: "危机盲测：信用利差违约周期", labEn: "Crisis Replay: Credit Stress Cycle" },
    { id: "m03_l03", zh: "护城河量化与 ROIC-WACC", en: "Economic Moats & ROIC-WACC", lab: "backtest", labZh: "Pyodide 长期复利回测", labEn: "Pyodide Compounding Backtest" },
    { id: "m03_l04", zh: "自由现金流两阶段 DCF 估值", en: "Free Cash Flow & DCF Valuation", lab: "radar", labZh: "美债折现率与估值分位雷达", labEn: "Treasury Discount Rate Radar" },
    { id: "m03_l05", zh: "相对估值矩阵与周期锚定", en: "Relative Valuation Multiples", lab: "radar", labZh: "20 年宏观估值体制雷达", labEn: "20-Year Valuation Regime Radar" },
    { id: "m04_l01", zh: "市场结构状态机 (BOS/CHoCH)", en: "Market Structure (BOS/CHoCH)", lab: "replay", labZh: "危机盲测：趋势拐点演练", labEn: "Crisis Replay: Trend Shift Drill" },
    { id: "m04_l02", zh: "机构供需区与流动性扫荡", en: "Supply/Demand & Liquidity Sweeps", lab: "replay", labZh: "危机盲测：恐慌插针盲测", labEn: "Crisis Replay: Panic Sweep Drill" },
    { id: "m04_l03", zh: "形态几何拓扑与收敛突破", en: "Pattern Geometry & Breakouts", lab: "backtest", labZh: "Pyodide 趋势突破回测台", labEn: "Pyodide Breakout Backtest Lab" },
    { id: "m04_l04", zh: "自适应动量滤波与降噪", en: "Adaptive Momentum Filtering", lab: "backtest", labZh: "Pyodide 双均线趋势回测", labEn: "Pyodide Dual-MA Backtest" },
    { id: "m04_l05", zh: "成交量分布与锚定 VWAP", en: "Volume Profile & Anchored VWAP", lab: "replay", labZh: "危机盲测：放量出清演练", labEn: "Crisis Replay: Capitulation Drill" },
    { id: "m05_l01", zh: "单因子 IC 与 Rank IC 检验", en: "Single-Factor IC & Rank IC Tests", lab: "backtest", labZh: "Pyodide 实盘因子回测审计", labEn: "Pyodide Factor Backtest Audit" },
    { id: "m05_l02", zh: "Fama-French 与 Barra 风险分解", en: "Fama-French & Barra Risk Model", lab: "backtest", labZh: "Pyodide 绩效与回撤归因", labEn: "Pyodide Risk Attribution Lab" },
    { id: "m05_l03", zh: "协整检验与 OU 统计套利", en: "Cointegration & OU StatArb", lab: "backtest", labZh: "Pyodide 均值回归策略回测", labEn: "Pyodide Mean-Reversion Backtest" },
    { id: "m05_l04", zh: "机器学习因子合成防过拟合", en: "ML Factor Synthesis & Overfit Gates", lab: "backtest", labZh: "Pyodide 防前视偏差审计", labEn: "Pyodide Anti-Lookahead Audit" },
    { id: "m05_l05", zh: "截面动量与时序双动量", en: "Cross-Sectional & Dual Momentum", lab: "backtest", labZh: "Pyodide 双动量趋势回测", labEn: "Pyodide Dual-Momentum Backtest" },
    { id: "m06_l01", zh: "马科维茨均值方差有效前沿", en: "Markowitz Efficient Frontier", lab: "backtest", labZh: "Pyodide 波动率目标组合回测", labEn: "Pyodide Inv-Vol Portfolio Lab" },
    { id: "m06_l02", zh: "风险平价与全天候权重分配", en: "Risk Parity Allocation", lab: "backtest", labZh: "Pyodide 波动率倒数回测", labEn: "Pyodide Inverse-Vol Backtest" },
    { id: "m06_l03", zh: "凯利公式与半凯利防破产", en: "Kelly Criterion & Ruin Bounds", lab: "replay", labZh: "危机盲测：半凯利仓位审计", labEn: "Crisis Replay: Half-Kelly Audit" },
    { id: "m06_l04", zh: "VaR / CVaR 肥尾风险熔断", en: "VaR / CVaR Fat-Tail Circuit Breakers", lab: "replay", labZh: "危机盲测：移动止损回撤演练", labEn: "Crisis Replay: Drawdown Stop Drill" },
    { id: "m06_l05", zh: "尾部风险与反脆弱哑铃配置", en: "Tail Risk & Antifragile Barbell", lab: "replay", labZh: "危机盲测：2008/2020 极端尾部", labEn: "Crisis Replay: 2008/2020 Tails" },
    { id: "m07_l01", zh: "前景理论与处置效应拆解", en: "Prospect Theory & Disposition Effect", lab: "replay", labZh: "危机盲测：处置效应指数打分", labEn: "Crisis Replay: Disposition Audit" },
    { id: "m07_l02", zh: "飞行员开仓清单与风控状态机", en: "Pre-Trade Checklist & Risk FSM", lab: "replay", labZh: "危机盲测：无情止损纪律测试", labEn: "Crisis Replay: Stop-Rule Drill" },
    { id: "m07_l03", zh: "贝叶斯交易日志与归因复盘", en: "Bayesian Trading Journal & Review", lab: "replay", labZh: "危机盲测：行为成绩单复盘", labEn: "Crisis Replay: Behavioral Review" },
    { id: "m07_l04", zh: "概率决策树与期望值思维", en: "Probabilistic Decision Trees", lab: "replay", labZh: "危机盲测：盲盘动态仓位博弈", labEn: "Crisis Replay: Blind Sizing Game" },
    { id: "m08_l01", zh: "BSM 期权定价与看跌保险策略", en: "BSM Pricing & Protective Puts", lab: "radar", labZh: "VIX 波动率分位与危机雷达", labEn: "VIX Percentile & Crisis Radar" },
    { id: "m08_l02", zh: "希腊字母 Delta/Gamma 动态对冲", en: "Greeks Dynamic Hedging", lab: "radar", labZh: "FRED VIX 波动率体制雷达", labEn: "FRED VIX Regime Radar" },
    { id: "m08_l03", zh: "多腿期权组合与备兑增厚矩阵", en: "Multi-Leg Options & Covered Calls", lab: "replay", labZh: "危机盲测：下行风险对冲演练", labEn: "Crisis Replay: Downside Hedge" },
    { id: "m08_l04", zh: "波动率曲面与 VIX 期限结构", en: "Volatility Surface & VIX Term Structure", lab: "radar", labZh: "FRED VIX 历史分位雷达", labEn: "FRED VIX History Radar" },
    { id: "m09_l01", zh: "现金并购要约利差套利", en: "Cash Merger Arbitrage Spreads", lab: "radar", labZh: "信用利差与并购环境雷达", labEn: "Credit Spread Regime Radar" },
    { id: "m09_l02", zh: "可转债纯债底与双低轮动", en: "Convertible Bond Floors & Double-Low", lab: "replay", labZh: "危机盲测：抗跌债底防御演练", labEn: "Crisis Replay: Defensive Floor" },
    { id: "m09_l03", zh: "指数成分股调仓被动冲击套利", en: "Index Rebalancing Flow Arbitrage", lab: "backtest", labZh: "Pyodide 事件冲击回测台", labEn: "Pyodide Event Flow Backtest" },
    { id: "m09_l04", zh: "企业分拆与困境反转深度价值", en: "Corporate Spin-Offs & Distressed Value", lab: "radar", labZh: "高收益信用利差周期雷达", labEn: "High-Yield Spread Cycle Radar" },
    { id: "m10_l01", zh: "回测防前视与幸存者偏差审计", en: "Anti-Lookahead & Survivorship Audits", lab: "backtest", labZh: "Pyodide 自动化回测红绿灯审计", labEn: "Pyodide Automated Audit Gates" },
    { id: "m10_l02", zh: "微观排队撮合与滑点仿真", en: "Queue-Priority Slippage Simulation", lab: "backtest", labZh: "Pyodide 真实成本净值回测", labEn: "Pyodide Net-of-Cost Backtest" },
    { id: "m10_l03", zh: "Point-in-Time 复权数据管道", en: "Point-in-Time Data Pipelines", lab: "radar", labZh: "因果对齐 FRED 20 年数据集", labEn: "Causal FRED 20-Year Dataset" },
    { id: "m10_l04", zh: "实盘订单状态机与熔断哨兵", en: "Live Order FSM & Kill Switches", lab: "replay", labZh: "危机盲测：移动止损熔断演练", labEn: "Crisis Replay: Kill-Switch Drill" },
  ];
  var LIVE_FRED_TOYS = { m01_l01: 1, m01_l02: 1, m01_l04: 1, m01_l05: 1, m08_l04: 1 };
  var DIAG_TRACKS = [
    {
      id: "macro",
      title_zh: "总在紧缩期接飞刀 / 踩错宏观大周期",
      title_en: "Caught Buying Into Liquidity Drains",
      sub_zh: "先打通流动性水源、美债倒挂与全天候防撤",
      sub_en: "Master net liquidity, yield curves & all-weather defense",
      lessons: [
        { id: "m01_l01", zh: "M01 央行净流动性", en: "M01 Net Liquidity" },
        { id: "m01_l02", zh: "M01 利率倒挂预警", en: "M01 Yield Curve" },
        { id: "m01_l05", zh: "M01 全天候配置", en: "M01 All-Weather" },
        { id: "m06_l04", zh: "M06 CVaR 熔断", en: "M06 VaR / CVaR" },
        { id: "m06_l05", zh: "M06 反脆弱哑铃", en: "M06 Tail Barbell" },
      ],
    },
    {
      id: "discipline",
      title_zh: "追高踏空、盈利拿不住、亏损爱死扛",
      title_en: "Chasing Rallies & Holding Losers Too Long",
      sub_zh: "用清单状态机、凯利控仓与右侧结构阻断情绪",
      sub_en: "Break emotional loops with checklists, Kelly sizing & structure",
      lessons: [
        { id: "m07_l01", zh: "M07 处置效应拆解", en: "M07 Prospect Biases" },
        { id: "m07_l02", zh: "M07 开仓清单状态机", en: "M07 Checklist FSM" },
        { id: "m06_l03", zh: "M06 凯利防破产", en: "M06 Kelly Sizing" },
        { id: "m04_l01", zh: "M04 市场结构 BOS", en: "M04 Market Structure" },
        { id: "m07_l03", zh: "M07 贝叶斯复盘", en: "M07 Bayesian Journal" },
      ],
    },
    {
      id: "convexity",
      title_zh: "已有稳定主业现金流，想系统化复利 + 期权增厚",
      title_en: "Build Systematic Compounding & Option Convexity",
      sub_zh: "多因子筛选 + BSM 希腊字母对冲 + 可转债/并购稳健垫",
      sub_en: "Combine multi-factor alpha, option hedges & event arbitrage",
      lessons: [
        { id: "m05_l01", zh: "M05 单因子 IC 检验", en: "M05 Factor IC Test" },
        { id: "m08_l01", zh: "M08 BSM 期权定价", en: "M08 BSM Pricing" },
        { id: "m08_l02", zh: "M08 希腊字母对冲", en: "M08 Greeks Hedging" },
        { id: "m09_l02", zh: "M09 可转债双低", en: "M09 Convertibles" },
        { id: "m10_l01", zh: "M10 回测防前视审计", en: "M10 Backtest Audits" },
      ],
    },
  ];
  var MODULE_META = [
    { id: "m01", num: "01", title_zh: "宏观经济与流动性传导", title_en: "Macroeconomics & Liquidity" },
    { id: "m02", num: "02", title_zh: "市场微观结构与订单流", title_en: "Market Microstructure & Order Flow" },
    { id: "m03", num: "03", title_zh: "现代基本面财务建模", title_en: "Fundamental Modeling & Valuation" },
    { id: "m04", num: "04", title_zh: "价格行为学与技术分析", title_en: "Price Action & Quantitative Technicals" },
    { id: "m05", num: "05", title_zh: "量化多因子与统计套利", title_en: "Multi-Factor & Statistical Arbitrage" },
    { id: "m06", num: "06", title_zh: "投资组合与仓位风控", title_en: "Portfolio Theory & Risk Sizing" },
    { id: "m07", num: "07", title_zh: "交易心理学与执行纪律", title_en: "Trading Psychology & Discipline" },
    { id: "m08", num: "08", title_zh: "衍生品定价与波动率对冲", title_en: "Derivatives & Volatility Hedging" },
    { id: "m09", num: "09", title_zh: "特殊事件驱动与套利", title_en: "Special Situations & Event Arbitrage" },
    { id: "m10", num: "10", title_zh: "量化系统架构与实盘工程", title_en: "Quant Systems & Execution Engineering" },
  ];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function getLocale(opts) {
    if (opts && (opts.locale === "en" || opts.locale === "zh")) return opts.locale;
    if (typeof document !== "undefined") {
      var attr = document.documentElement.getAttribute("data-locale");
      if (attr === "en" || attr === "zh") return attr;
    }
    return "zh";
  }

  function resolveData(doc, locale) {
    if (!doc) return null;
    if (locale === "en" && doc.en && typeof doc.en === "object") {
      return Object.assign({}, doc, doc.en, {
        lesson_id: doc.lesson_id,
        module_id: doc.module_id,
        title_zh: doc.en.title || doc.title_zh,
        media: doc.media,
      });
    }
    return doc;
  }

  function resolveAsset(rel, assetBase) {
    if (!rel) return "";
    if (/^https?:\/\//i.test(rel) || rel.startsWith("/") || rel.startsWith("../")) return rel;
    return (assetBase || "") + rel;
  }

  function computeNextSrs(state, rating, nowMs) {
    var now = Number(nowMs) || Date.now();
    var s = Object.assign({ ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueMs: now, lastRating: "" }, state || {});
    var day = 86400000;
    if (rating === "forgot") {
      s.lapses += 1;
      s.reps = 0;
      s.intervalDays = 1;
      s.ease = Math.max(1.3, Number((s.ease - 0.2).toFixed(2)));
      s.lastRating = "forgot";
    } else if (rating === "hard") {
      s.reps += 1;
      s.intervalDays = s.intervalDays ? Math.max(2, Math.round(s.intervalDays * 1.2)) : 2;
      s.ease = Math.max(1.3, Number((s.ease - 0.05).toFixed(2)));
      s.lastRating = "hard";
    } else if (rating === "easy") {
      s.reps += 1;
      s.intervalDays = s.reps === 1 ? 3 : s.reps === 2 ? 7 : Math.round((s.intervalDays || 7) * s.ease);
      s.ease = Math.min(2.8, Number((s.ease + 0.05).toFixed(2)));
      s.lastRating = "easy";
    } else {
      throw new Error("Invalid SRS rating: " + rating);
    }
    s.dueMs = now + s.intervalDays * day;
    return s;
  }

  function recordQuizMistake(store, entry, nowMs) {
    var next = Object.assign({}, store || {});
    if (!entry || !entry.id) return next;
    var existing = next[entry.id];
    next[entry.id] = {
      id: entry.id,
      type: "quiz",
      lessonId: entry.lessonId || "",
      lessonTitle: entry.lessonTitle || entry.lessonId || "",
      scenario: entry.scenario || "",
      options: Array.isArray(entry.options) ? entry.options.slice() : [],
      correctIndex: Number(entry.correctIndex || 0),
      pickedIndex: Number(entry.pickedIndex || 0),
      explanation: entry.explanation || "",
      locale: entry.locale || "zh",
      wrongCount: (existing ? Number(existing.wrongCount || 0) : 0) + 1,
      updatedAt: Number(nowMs) || Date.now(),
    };
    return next;
  }

  function resolveQuizMistake(store, id) {
    var next = Object.assign({}, store || {});
    if (id && Object.prototype.hasOwnProperty.call(next, id)) {
      delete next[id];
    }
    return next;
  }

  function buildMistakeQueue(mistakesStore, srsStore) {
    var quizItems = Object.keys(mistakesStore || {})
      .map(function (k) {
        return mistakesStore[k];
      })
      .filter(function (item) {
        return item && item.scenario && Array.isArray(item.options) && item.options.length >= 2;
      })
      .sort(function (a, b) {
        return Number(b.updatedAt || 0) - Number(a.updatedAt || 0);
      });

    var srsItems = Object.keys(srsStore || {})
      .map(function (id) {
        var c = srsStore[id];
        return c ? Object.assign({ id: id, type: "flashcard" }, c) : null;
      })
      .filter(function (c) {
        return c && (c.lastRating === "forgot" || (Number(c.lapses || 0) > 0 && c.lastRating !== "easy"));
      })
      .sort(function (a, b) {
        return Number(b.lapses || 0) - Number(a.lapses || 0);
      });

    return {
      quizMistakes: quizItems,
      forgotCards: srsItems,
      totalCount: quizItems.length + srsItems.length,
    };
  }

  function computeModuleMastery(dojoState, completedLessonIds, allLessons) {
    var state = dojoState || {};
    var sims = state.sims || {};
    var quizzes = state.quizzes || {};
    var checklists = state.checklists || {};
    var doneSet = new Set(Array.isArray(completedLessonIds) ? completedLessonIds : []);
    var list = Array.isArray(allLessons) && allLessons.length ? allLessons : ALL_LESSONS_ORDER.map(function (x) { return x.id; });
    var byMod = {};
    var totalCleared = 0;

    list.forEach(function (lid) {
      var mid = String(lid).split("_")[0];
      if (!byMod[mid]) byMod[mid] = { total: 0, cleared: 0, touched: 0, pct: 0 };
      byMod[mid].total += 1;
      var simDone = Boolean(sims[lid]);
      var qObj = quizzes[lid];
      var quizDone = Boolean(qObj && Number(qObj.answeredCount || 0) >= 3);
      var chkObj = checklists[lid] || {};
      var chkAny = Object.values(chkObj).some(Boolean);
      var isCleared = (simDone && quizDone) || doneSet.has(lid);
      if (isCleared) {
        byMod[mid].cleared += 1;
        totalCleared += 1;
      }
      if (isCleared || simDone || (qObj && qObj.answeredCount > 0) || chkAny) {
        byMod[mid].touched += 1;
      }
    });

    Object.keys(byMod).forEach(function (mid) {
      var m = byMod[mid];
      m.pct = m.total > 0 ? Math.round((m.cleared / m.total) * 100) : 0;
    });

    return {
      byMod: byMod,
      totalLessons: list.length,
      totalCleared: totalCleared,
      overallPct: list.length > 0 ? Math.round((totalCleared / list.length) * 100) : 0,
    };
  }

  function getLessonKnowledgeGraph(lessonId, locale) {
    var isEn = locale === "en";
    var idx = ALL_LESSONS_ORDER.findIndex(function (x) { return x.id === lessonId; });
    if (idx < 0) return null;
    var curr = ALL_LESSONS_ORDER[idx];
    var prev = idx > 0 ? ALL_LESSONS_ORDER[idx - 1] : null;
    var next = idx + 1 < ALL_LESSONS_ORDER.length ? ALL_LESSONS_ORDER[idx + 1] : null;
    var labHash = curr.lab === "replay" ? "#replay" : curr.lab === "backtest" ? "#backtest" : "#radar";
    return {
      prereq: prev ? { id: prev.id, title: isEn ? prev.en : prev.zh } : null,
      current: { id: curr.id, title: isEn ? curr.en : curr.zh },
      next: next ? { id: next.id, title: isEn ? next.en : next.zh } : null,
      lab: {
        tab: curr.lab,
        hash: labHash,
        title: isEn ? curr.labEn : curr.labZh,
      },
    };
  }

  function shouldIgnoreShortcut(target, evt) {
    if (evt && (evt.ctrlKey || evt.metaKey || evt.altKey)) return true;
    if (!target) return false;
    var tag = String(target.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "OPTION") return true;
    if (target.isContentEditable) return true;
    return false;
  }

  function loadMistakes() {
    try {
      var parsed = JSON.parse(localStorage.getItem(MISTAKES_KEY) || "{}");
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveMistakes(store) {
    if (!store || typeof store !== "object" || Array.isArray(store)) return;
    try {
      localStorage.setItem(MISTAKES_KEY, JSON.stringify(store));
    } catch (e) {
      // ignore quota errors
    }
  }

  function recordQuizMistakeToStore(entry) {
    var updated = recordQuizMistake(loadMistakes(), entry, Date.now());
    saveMistakes(updated);
    return updated;
  }

  function resolveQuizMistakeInStore(id) {
    var updated = resolveQuizMistake(loadMistakes(), id);
    saveMistakes(updated);
    return updated;
  }

  function evaluateToy(toy, values, locale) {
    var isEn = locale === "en";
    var sliders = (toy && toy.sliders) || [];
    var score = 0;
    var maxW = 0;
    var rawLinear = Number(toy && toy.base != null ? toy.base : 0);
    var minLin = rawLinear;
    var maxLin = rawLinear;

    sliders.forEach(function (sl) {
      var mn = Number(sl.min);
      var mx = Number(sl.max);
      var v = values && values[sl.id] != null ? Number(values[sl.id]) : Number(sl.default || 0);
      var span = (mx - mn) || 1;
      var norm = clamp((v - mn) / span, 0, 1);
      var w = Number(sl.weight == null ? 1 : sl.weight);
      score += (norm * 2 - 1) * w;
      maxW += Math.abs(w);
      rawLinear += v * w;
      var endA = mn * w;
      var endB = mx * w;
      minLin += Math.min(endA, endB);
      maxLin += Math.max(endA, endB);
    });

    var unit = String((toy && toy.output_unit) || "").trim();
    var hasPhysical =
      (toy && toy.base != null) ||
      (toy && (toy.output_min != null || toy.output_max != null)) ||
      (unit !== "" && !/^(分|pts?)$/i.test(unit));

    var rawValue = rawLinear;
    if (toy && toy.output_min != null && !isNaN(Number(toy.output_min))) {
      rawValue = Math.max(Number(toy.output_min), rawValue);
      minLin = Math.max(Number(toy.output_min), minLin);
    }
    if (toy && toy.output_max != null && !isNaN(Number(toy.output_max))) {
      rawValue = Math.min(Number(toy.output_max), rawValue);
      maxLin = Math.min(Number(toy.output_max), maxLin);
    }

    var index;
    var percent;
    if (hasPhysical && maxLin > minLin) {
      var physFrac = clamp((rawValue - minLin) / (maxLin - minLin), 0, 1);
      percent = Math.round(physFrac * 100);
      index = clamp(physFrac * 2 - 1, -1, 1);
    } else {
      index = maxW ? clamp(score / maxW, -1, 1) : 0;
      percent = Math.round((index + 1) * 50);
    }

    var displayValue;
    if (hasPhysical) {
      var showPlus = minLin < 0 && rawValue > 0.05;
      var prefix = showPlus ? "+" : "";
      if (/^bps?$/i.test(unit)) {
        displayValue = prefix + Math.round(rawValue) + " " + unit;
      } else if (/^R$/i.test(unit)) {
        displayValue = prefix + rawValue.toFixed(2) + " R";
      } else if (unit === "%") {
        var rounded = Number(rawValue.toFixed(1));
        displayValue = prefix + (Math.abs(rounded) < 10 ? rounded.toFixed(1) : String(rounded)) + "%";
      } else {
        var fmtNum = Math.abs(rawValue) < 10 ? rawValue.toFixed(1) : String(Number(rawValue.toFixed(1)));
        displayValue = prefix + fmtNum + (unit ? " " + unit : "");
      }
    } else {
      displayValue = percent + " / 100";
    }

    var label = String((toy && toy.output_label) || "");
    var lowerBetter = /回撤|风险|波动|亏损|虚增|滑点|成本|偏差|倒挂|保费|失真|risk|drawdown|volatil|loss|slippage|cost|bias|invers|stress|premium|distortion/i.test(label);
    var tone;
    var state;
    if (lowerBetter) {
      if (index > 0.25) {
        tone = "warn";
        state = isEn ? "Elevated Risk" : "风险升温";
      } else if (index < -0.25) {
        tone = "ok";
        state = isEn ? "Safe Zone" : "安全区";
      } else {
        tone = "mid";
        state = isEn ? "Watch Zone" : "观察区";
      }
    } else {
      if (index > 0.25) {
        tone = "ok";
        state = isEn ? "Tailwind" : "顺风区";
      } else if (index < -0.25) {
        tone = "warn";
        state = isEn ? "Headwind Alert" : "逆风警戒";
      } else {
        tone = "mid";
        state = isEn ? "Neutral Balance" : "中性拉锯";
      }
    }
    return {
      index: index,
      percent: percent,
      rawValue: Number(rawValue.toFixed(3)),
      displayValue: displayValue,
      hasPhysical: hasPhysical,
      unit: unit,
      state: state,
      tone: tone,
      lowerBetter: lowerBetter,
    };
  }

  function getDueCards(store, nowMs) {
    var now = Number(nowMs) || Date.now();
    return Object.keys(store || {})
      .filter(function (id) {
        var card = store[id];
        return card && (!card.dueMs || Number(card.dueMs) <= now);
      })
      .map(function (id) {
        return Object.assign({ id: id }, store[id]);
      });
  }

  function loadSrs() {
    try {
      var parsed = JSON.parse(localStorage.getItem(SRS_KEY) || "{}");
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveSrs(s) {
    if (!s || typeof s !== "object" || Array.isArray(s)) return;
    try {
      localStorage.setItem(SRS_KEY, JSON.stringify(s));
    } catch (e) {
      // ignore storage quota errors
    }
  }

  function touchStreak() {
    try {
      var today = new Date().toISOString().slice(0, 10);
      var raw = JSON.parse(localStorage.getItem(STREAK_KEY) || "{}");
      if (raw.lastDate === today) return Math.max(1, Number(raw.days || 1));
      var yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      var days = raw.lastDate === yest ? Number(raw.days || 1) + 1 : 1;
      localStorage.setItem(STREAK_KEY, JSON.stringify({ lastDate: today, days: days }));
      return days;
    } catch (e) {
      return 1;
    }
  }

  function downloadSharePoster(opts) {
    if (typeof document === "undefined") return;
    var isEn = opts.locale === "en";
    var canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Stripe Press Oxford Navy Editorial Poster
    ctx.fillStyle = "#0F2942";
    ctx.fillRect(0, 0, 1200, 630);
    ctx.fillStyle = "#0F766E";
    ctx.fillRect(64, 56, 72, 6);

    ctx.fillStyle = "#93C5FD";
    ctx.font = "700 20px 'JetBrains Mono', monospace";
    ctx.fillText(isEn ? "INVESTLEARNING · QUANTITATIVE DOJO" : "INVESTLEARNING · A9 实战认知道场", 64, 100);

    ctx.fillStyle = "#FAFAFA";
    ctx.font = "700 34px 'Plus Jakarta Sans', 'PingFang SC', sans-serif";
    ctx.fillText(String(opts.title || "").slice(0, 42), 64, 158);

    // Wrap quote text cleanly
    function drawWrapped(text, x, y, maxW, lineH, maxLines) {
      var chars = Array.from(String(text || ""));
      var line = "";
      var drawn = 0;
      for (var i = 0; i < chars.length; i++) {
        var test = line + chars[i];
        if (ctx.measureText(test).width > maxW && line) {
          ctx.fillText(line, x, y + drawn * lineH);
          line = chars[i];
          drawn++;
          if (drawn >= maxLines) return y + drawn * lineH;
        } else {
          line = test;
        }
      }
      if (line && drawn < maxLines) {
        ctx.fillText(line, x, y + drawn * lineH);
        drawn++;
      }
      return y + drawn * lineH;
    }

    // Card surface for mnemonic
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(64, 198, 1072, 260);
    ctx.strokeStyle = "rgba(96,165,250,0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(64, 198, 1072, 260);

    ctx.fillStyle = "#2DD4BF";
    ctx.font = "700 18px 'JetBrains Mono', monospace";
    ctx.fillText(isEn ? "CORE MEMORY ANCHOR" : "核心实盘口诀", 100, 246);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 38px 'Plus Jakarta Sans', 'PingFang SC', sans-serif";
    drawWrapped(isEn ? "“" + (opts.mnemonic || "") + "”" : "「" + (opts.mnemonic || "") + "」", 100, 308, 1000, 54, 3);

    ctx.fillStyle = "#CBD5E1";
    ctx.font = "500 22px 'Plus Jakarta Sans', 'PingFang SC', sans-serif";
    drawWrapped(opts.hook || "", 64, 512, 1072, 32, 2);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 18px 'JetBrains Mono', monospace";
    ctx.fillText("invest.payai.win · MIT Open-Source", 64, 594);

    var a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "investlearning-" + (opts.lessonId || "card") + "-quote.png";
    a.click();
  }

  function buildComicHtml(comic, media, assetBase, locale) {
    if (!comic || !Array.isArray(comic.panels) || comic.panels.length !== 3) return "";
    var isEn = locale === "en";
    var imgSrc = media && media.comic ? resolveAsset(media.comic, assetBase) : "";
    var imgHtml = imgSrc
      ? '<div class="a9v2-comic-art-wrap"><img class="a9v2-comic-art" alt="' +
        esc(comic.title || (isEn ? "Three-panel visual storyboard" : "一图秒懂三格漫画")) +
        '" src="' +
        esc(imgSrc) +
        '"></div>'
      : "";
    var panelsHtml = comic.panels
      .map(function (p, i) {
        var openQ = isEn ? "“" : "“";
        var closeQ = isEn ? "”" : "”";
        return (
          '<article class="a9v2-bubble">' +
          '<div class="a9v2-bubble-meta">' +
          '<span class="a9v2-tag a9v2-tag-step">' + (isEn ? "Panel " + (i + 1) : "第 " + (i + 1) + " 格") + "</span>" +
          '<span class="a9v2-tag a9v2-tag-role">' + esc(p.speaker || "") + "</span>" +
          (p.mood ? '<span class="a9v2-tag a9v2-tag-mood">' + esc(p.mood) + "</span>" : "") +
          "</div>" +
          '<p class="a9v2-bubble-text">' + openQ + esc(p.bubble || "") + closeQ + "</p>" +
          "</article>"
        );
      })
      .join("");
    return (
      '<section class="a9v2 a9v2-card a9v2-comic-section" id="dojo-sec-comic">' +
      '<div class="a9v2-sec-head"><span class="a9v2-kicker">' +
      (isEn ? "STORYBOARD · 3-PANEL CONTRAST COMIC" : "三格漫画 · 人物反差一图秒懂") +
      "</span><h3>" +
      esc(comic.title || (isEn ? "Visual Contrast" : "一图秒懂")) +
      "</h3></div>" +
      imgHtml +
      '<div class="a9v2-comic-grid">' +
      panelsHtml +
      "</div>" +
      (comic.caption ? '<p class="a9v2-comic-caption">' + esc(comic.caption) + "</p>" : "") +
      "</section>"
    );
  }

  function shortAxisLabel(str, maxLen) {
    var clean = String(str || "")
      .replace(/[（(][^）)]*[）)]/g, "")
      .trim();
    if (!clean) return "";
    return clean.length > maxLen ? clean.slice(0, maxLen - 1) + "…" : clean;
  }

  function toyVisual(kindOrToy, r, values, sliders, locale) {
    var isEn = locale === "en";
    var toyObj = typeof kindOrToy === "object" && kindOrToy ? kindOrToy : { archetype: String(kindOrToy || "reservoir_flow") };
    var kind = toyObj.archetype || "reservoir_flow";
    var ax = isEn ? (toyObj.axis_labels_en || toyObj.axis_labels || null) : (toyObj.axis_labels || null);
    function pickAx(val) {
      if (val == null) return "";
      var s = String(val).trim();
      if (!s) return "";
      if (isEn && /[\u4e00-\u9fff]/.test(s)) return "";
      return s;
    }
    var p = r.percent;
    var s0 = sliders[0] ? clamp(((Number(values[sliders[0].id]) - Number(sliders[0].min)) / ((Number(sliders[0].max) - Number(sliders[0].min)) || 1)) * 100, 5, 100) : p;
    var s1 = sliders[1] ? clamp(((Number(values[sliders[1].id]) - Number(sliders[1].min)) / ((Number(sliders[1].max) - Number(sliders[1].min)) || 1)) * 100, 5, 100) : 100 - p;
    var v0Txt = sliders[0] ? String(values[sliders[0].id]) + (sliders[0].unit || "") : Math.round(s0) + "%";
    var v1Txt = sliders[1] ? String(values[sliders[1].id]) + (sliders[1].unit || "") : Math.round(s1) + "%";
    var s0Lbl = shortAxisLabel(sliders[0] && sliders[0].label, isEn ? 18 : 10) || (isEn ? "Factor A" : "驱动项 A");
    var s1Lbl = shortAxisLabel(sliders[1] && sliders[1].label, isEn ? 18 : 10) || (isEn ? "Factor B" : "驱动项 B");
    var outLbl = shortAxisLabel(toyObj.output_label, isEn ? 20 : 10) || (isEn ? "Net Signal" : "综合读数");
    var readoutTxt = r.displayValue || (p + " / 100");
    var toneStroke = r.tone === "warn" ? "var(--a9v2-warn)" : r.tone === "ok" ? "var(--a9v2-green)" : "var(--a9v2-accent)";
    var toneFill = r.tone === "warn" ? "var(--a9v2-warn-soft)" : r.tone === "ok" ? "var(--a9v2-green-soft)" : "var(--a9v2-accent-soft)";

    if (kind === "curve_bend") {
      var y1 = Math.round(108 - s0 * 0.78);
      var y2 = Math.round(88 - p * 0.42);
      var y3 = Math.round(106 - s1 * 0.78);
      var isYieldCurve = /利差|曲线|curve|spread|yield/i.test(String(toyObj.output_label || "") + " " + s0Lbl + " " + s1Lbl);
      var inverted = y3 > y1 + 4;
      var strokeC = isYieldCurve ? (inverted ? "var(--a9v2-warn)" : "var(--a9v2-green)") : toneStroke;
      var fillC = isYieldCurve ? (inverted ? "var(--a9v2-warn-soft)" : "var(--a9v2-green-soft)") : toneFill;
      var leftLabel = pickAx((Array.isArray(ax) && ax[0]) || (ax && ax.left)) || s0Lbl;
      var rightLabel = pickAx((Array.isArray(ax) && ax[2]) || (ax && ax.right)) || s1Lbl;
      var customCenter = pickAx((Array.isArray(ax) && ax[1]) || (ax && ax.center));
      var customNormal = pickAx(ax && ax.normal);
      var customInverted = pickAx(ax && ax.inverted);
      var centerLabel =
        customCenter ||
        (isYieldCurve
          ? (inverted ? (customInverted || (isEn ? "INVERTED SLOPE" : "倒挂 / 负斜率")) : (customNormal || (isEn ? "NORMAL SLOPE" : "常态 / 正斜率")))
          : (r.tone === "warn" && customInverted
              ? customInverted
              : r.tone === "ok" && customNormal
                ? customNormal
                : r.state + " · " + readoutTxt));
      return (
        '<svg class="a9v2-svg" viewBox="0 0 420 148" aria-hidden="true">' +
        '<line x1="42" y1="24" x2="396" y2="24" stroke="var(--a9v2-border)" stroke-dasharray="3 3"/>' +
        '<line x1="42" y1="70" x2="396" y2="70" stroke="var(--a9v2-border)" stroke-dasharray="3 3"/>' +
        '<line x1="42" y1="116" x2="396" y2="116" stroke="var(--a9v2-border-strong)" stroke-width="1.2"/>' +
        '<line x1="42" y1="18" x2="42" y2="116" stroke="var(--a9v2-border-strong)" stroke-width="1.2"/>' +
        '<text x="34" y="27" text-anchor="end" font-size="9.5" font-family="var(--font-mono)" fill="var(--a9v2-muted)">' + (isEn ? "High" : "高") + "</text>" +
        '<text x="34" y="73" text-anchor="end" font-size="9.5" font-family="var(--font-mono)" fill="var(--a9v2-muted)">' + (isEn ? "Mid" : "中") + "</text>" +
        '<text x="34" y="119" text-anchor="end" font-size="9.5" font-family="var(--font-mono)" fill="var(--a9v2-muted)">' + (isEn ? "Low" : "低") + "</text>" +
        '<path d="M54 116 L54 ' + y1 + " Q224 " + y2 + " 386 " + y3 + ' L386 116 Z" fill="' + fillC + '" opacity="0.65"/>' +
        '<path d="M54 ' + y1 + " Q224 " + y2 + " 386 " + y3 + '" fill="none" stroke="' + strokeC + '" stroke-width="3.2" stroke-linecap="round"/>' +
        '<circle cx="54" cy="' + y1 + '" r="5.5" fill="var(--a9v2-card)" stroke="var(--a9v2-accent)" stroke-width="2.5"/>' +
        '<circle cx="220" cy="' + Math.round((y1 + 2 * y2 + y3) / 4) + '" r="4" fill="' + strokeC + '"/>' +
        '<circle cx="386" cy="' + y3 + '" r="5.5" fill="var(--a9v2-card)" stroke="' + strokeC + '" stroke-width="2.5"/>' +
        '<text x="58" y="' + Math.max(16, y1 - 10) + '" font-size="10" font-weight="700" font-family="var(--font-mono)" fill="var(--a9v2-text)">' + esc(v0Txt) + "</text>" +
        '<text x="386" y="' + Math.max(16, y3 - 10) + '" text-anchor="end" font-size="10" font-weight="700" font-family="var(--font-mono)" fill="' + strokeC + '">' + esc(v1Txt) + "</text>" +
        '<text x="54" y="135" font-size="10" font-family="var(--font-mono)" fill="var(--a9v2-muted)">' + esc(leftLabel) + "</text>" +
        '<text x="220" y="135" text-anchor="middle" font-size="10" font-weight="600" font-family="var(--font-mono)" fill="' + strokeC + '">' + esc(centerLabel) + "</text>" +
        '<text x="386" y="135" text-anchor="end" font-size="10" font-family="var(--font-mono)" fill="var(--a9v2-muted)">' + esc(rightLabel) + "</text>" +
        "</svg>"
      );
    }

    if (kind === "quadrant_clock") {
      var cx = Math.round(36 + s0 * 3.48);
      var cy = Math.round(126 - s1 * 1.06);
      var qRight = cx >= 210;
      var qTop = cy < 72;
      var isMacroClock = /通胀|inflation|经济|growth/i.test(s0Lbl + " " + s1Lbl);
      var qTL = pickAx((Array.isArray(ax) && ax[0]) || (ax && (ax.top_left || ax.tl))) || (isMacroClock ? (isEn ? "Stagflation / Drag" : "高通胀 / 逆风") : (isEn ? "Low " + shortAxisLabel(s0Lbl, 10) + " · High " + shortAxisLabel(s1Lbl, 10) : "低" + shortAxisLabel(s0Lbl, 5) + " · 高" + shortAxisLabel(s1Lbl, 5)));
      var qTR = pickAx((Array.isArray(ax) && ax[1]) || (ax && (ax.top_right || ax.tr))) || (isMacroClock ? (isEn ? "Overheat / Cyclical" : "过热 / 顺周期") : (isEn ? "High " + shortAxisLabel(s0Lbl, 10) + " · High " + shortAxisLabel(s1Lbl, 10) : "高" + shortAxisLabel(s0Lbl, 5) + " · 高" + shortAxisLabel(s1Lbl, 5)));
      var qBL = pickAx((Array.isArray(ax) && ax[2]) || (ax && (ax.bottom_left || ax.bl))) || (isMacroClock ? (isEn ? "Recession / Defense" : "衰退 / 防御") : (isEn ? "Low " + shortAxisLabel(s0Lbl, 10) + " · Low " + shortAxisLabel(s1Lbl, 10) : "低" + shortAxisLabel(s0Lbl, 5) + " · 低" + shortAxisLabel(s1Lbl, 5)));
      var qBR = pickAx((Array.isArray(ax) && ax[3]) || (ax && (ax.bottom_right || ax.br))) || (isMacroClock ? (isEn ? "Recovery / Growth" : "复苏 / 成长") : (isEn ? "High " + shortAxisLabel(s0Lbl, 10) + " · Low " + shortAxisLabel(s1Lbl, 10) : "高" + shortAxisLabel(s0Lbl, 5) + " · 低" + shortAxisLabel(s1Lbl, 5)));
      return (
        '<svg class="a9v2-svg" viewBox="0 0 420 150" aria-hidden="true">' +
        '<rect x="212" y="10" width="196" height="60" rx="6" fill="var(--a9v2-green-soft)" stroke="' + (qRight && qTop ? "var(--a9v2-green)" : "transparent") + '" stroke-width="1.5"/>' +
        '<rect x="12" y="10" width="196" height="60" rx="6" fill="var(--a9v2-amber-soft)" stroke="' + (!qRight && qTop ? "var(--a9v2-amber)" : "transparent") + '" stroke-width="1.5"/>' +
        '<rect x="212" y="74" width="196" height="60" rx="6" fill="var(--a9v2-accent-soft)" stroke="' + (qRight && !qTop ? "var(--a9v2-accent)" : "transparent") + '" stroke-width="1.5"/>' +
        '<rect x="12" y="74" width="196" height="60" rx="6" fill="var(--a9v2-warn-soft)" stroke="' + (!qRight && !qTop ? "var(--a9v2-warn)" : "transparent") + '" stroke-width="1.5"/>' +
        '<line x1="210" y1="8" x2="210" y2="138" stroke="var(--a9v2-border-strong)" stroke-dasharray="4 3"/>' +
        '<line x1="10" y1="72" x2="410" y2="72" stroke="var(--a9v2-border-strong)" stroke-dasharray="4 3"/>' +
        '<line x1="210" y1="72" x2="' + cx + '" y2="' + cy + '" stroke="var(--a9v2-accent)" stroke-width="2.2"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="11" fill="var(--a9v2-accent-soft)"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="6.5" fill="var(--a9v2-accent)" stroke="var(--a9v2-card)" stroke-width="2"/>' +
        '<text x="22" y="27" font-size="10" font-weight="600" fill="var(--a9v2-amber)">' + esc(qTL) + "</text>" +
        '<text x="398" y="27" text-anchor="end" font-size="10" font-weight="600" fill="var(--a9v2-green)">' + esc(qTR) + "</text>" +
        '<text x="22" y="125" font-size="10" font-weight="600" fill="var(--a9v2-warn)">' + esc(qBL) + "</text>" +
        '<text x="398" y="125" text-anchor="end" font-size="10" font-weight="600" fill="var(--a9v2-accent)">' + esc(qBR) + "</text>" +
        '<text x="210" y="147" text-anchor="middle" font-size="9.5" font-family="var(--font-mono)" fill="var(--a9v2-muted)">' + esc(s0Lbl) + ": " + esc(v0Txt) + " · " + esc(s1Lbl) + ": " + esc(v1Txt) + "</text>" +
        "</svg>"
      );
    }

    if (kind === "orderbook_tape") {
      var bars = "";
      for (var i = 0; i < 6; i++) {
        var isBid = i < 3;
        var base = isBid ? s0 : s1;
        var depthVal = clamp(Math.round(18 + ((base * (isBid ? i + 1 : 6 - i)) / 3.4)), 14, 90);
        var bx = 36 + i * 60 + (isBid ? 0 : 12);
        var by = 114 - depthVal;
        bars +=
          '<rect x="' + bx + '" y="' + by + '" width="42" height="' + depthVal + '" rx="4" fill="' +
          (isBid ? "var(--a9v2-green)" : "var(--a9v2-warn)") + '" opacity="' + (0.62 + (i % 3) * 0.14) + '"/>' +
          '<text x="' + (bx + 21) + '" y="' + (by - 5) + '" text-anchor="middle" font-size="9.5" font-weight="600" font-family="var(--font-mono)" fill="var(--a9v2-text)">' + depthVal + "</text>";
      }
      var leftBookLbl = pickAx((Array.isArray(ax) && ax[0]) || (ax && ax.left)) || s0Lbl;
      var rightBookLbl = pickAx((Array.isArray(ax) && ax[1]) || (ax && ax.right)) || s1Lbl;
      return (
        '<svg class="a9v2-svg" viewBox="0 0 420 144" aria-hidden="true">' +
        '<line x1="20" y1="38" x2="400" y2="38" stroke="var(--a9v2-border)" stroke-dasharray="3 3"/>' +
        '<line x1="20" y1="76" x2="400" y2="76" stroke="var(--a9v2-border)" stroke-dasharray="3 3"/>' +
        '<line x1="20" y1="114" x2="400" y2="114" stroke="var(--a9v2-border-strong)" stroke-width="1.2"/>' +
        bars +
        '<line x1="214" y1="12" x2="214" y2="118" stroke="var(--a9v2-accent)" stroke-dasharray="4 3" stroke-width="1.3"/>' +
        '<text x="115" y="132" text-anchor="middle" font-size="10" font-weight="600" fill="var(--a9v2-green)">' + esc(leftBookLbl) + "</text>" +
        '<text x="214" y="132" text-anchor="middle" font-size="9.5" font-weight="700" font-family="var(--font-mono)" fill="' + toneStroke + '">' + esc(readoutTxt) + "</text>" +
        '<text x="315" y="132" text-anchor="middle" font-size="10" font-weight="600" fill="var(--a9v2-warn)">' + esc(rightBookLbl) + "</text>" +
        "</svg>"
      );
    }

    if (kind === "barbell_stress") {
      var singleW = clamp(Math.round(r.lowerBetter ? (100 - p * 0.85) : (100 - Math.abs(p - 50) * 1.45)), 8, 96);
      var barbellW = clamp(Math.round(r.lowerBetter ? (94 - p * 0.32) : (62 + p * 0.34)), 38, 98);
      var edge = barbellW - singleW;
      var unit = isEn ? " pts" : "分";
      return (
        '<div class="a9v2-stress-bars">' +
        '<div class="a9v2-stress-row"><span>' + (isEn ? "Concentrated Exposure" : "全仓单押承受度") + '</span><div class="a9v2-meter"><i style="width:' + singleW + '%;background:var(--a9v2-warn)"></i></div><b>' + singleW + unit + "</b></div>" +
        '<div class="a9v2-stress-row"><span>' + (isEn ? "80/20 Barbell Resilience" : "80/20 哑铃净值韧性") + '</span><div class="a9v2-meter"><i style="width:' + barbellW + '%;background:var(--a9v2-green)"></i></div><b>' + barbellW + unit + "</b></div>" +
        '<div class="a9v2-toy-legend"><span>' + esc(outLbl) + ' · ' + esc(readoutTxt) + '</span><strong style="color:var(--a9v2-green)">' + (isEn ? "Barbell Edge " : "哑铃韧性差 ") + (edge >= 0 ? "+" : "") + edge + unit + "</strong></div>" +
        "</div>"
      );
    }

    // default: reservoir_flow (Normalized factor gauges -> composite readout; zero misleading arithmetic operators)
    var h1 = Math.round(14 + s0 * 0.78);
    var h2 = Math.round(14 + s1 * 0.78);
    var hNet = Math.round(14 + p * 0.78);
    var resLbl1 = pickAx((Array.isArray(ax) && ax[0]) || (ax && ax.left)) || s0Lbl;
    var resLbl2 = pickAx((Array.isArray(ax) && ax[1]) || (ax && (ax.middle || ax.mid))) || s1Lbl;
    var resLbl3 = pickAx((Array.isArray(ax) && ax[2]) || (ax && ax.right)) || outLbl;
    return (
      '<svg class="a9v2-svg" viewBox="0 0 420 150" aria-hidden="true">' +
      '<line x1="36" y1="22" x2="398" y2="22" stroke="var(--a9v2-border)" stroke-dasharray="3 3"/>' +
      '<line x1="36" y1="68" x2="398" y2="68" stroke="var(--a9v2-border)" stroke-dasharray="3 3"/>' +
      '<line x1="36" y1="114" x2="398" y2="114" stroke="var(--a9v2-border-strong)" stroke-width="1.2"/>' +
      '<text x="30" y="25" text-anchor="end" font-size="9" font-family="var(--font-mono)" fill="var(--a9v2-muted)">' + (isEn ? "High" : "高") + "</text>" +
      '<text x="30" y="71" text-anchor="end" font-size="9" font-family="var(--font-mono)" fill="var(--a9v2-muted)">' + (isEn ? "Mid" : "中") + "</text>" +
      '<text x="30" y="117" text-anchor="end" font-size="9" font-family="var(--font-mono)" fill="var(--a9v2-muted)">' + (isEn ? "Low" : "低") + "</text>" +
      '<rect x="46" y="20" width="90" height="94" rx="8" fill="var(--a9v2-card)" stroke="var(--a9v2-border-strong)"/>' +
      '<rect x="49" y="' + (112 - h1) + '" width="84" height="' + h1 + '" rx="5" fill="var(--a9v2-accent)" opacity="0.9"/>' +
      '<text x="91" y="14" text-anchor="middle" font-size="10" font-weight="700" font-family="var(--font-mono)" fill="var(--a9v2-accent)">' + esc(v0Txt) + "</text>" +
      '<path d="M150 62 L159 68 L150 74" fill="none" stroke="var(--a9v2-border-strong)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<rect x="174" y="20" width="90" height="94" rx="8" fill="var(--a9v2-card)" stroke="var(--a9v2-border-strong)"/>' +
      '<rect x="177" y="' + (112 - h2) + '" width="84" height="' + h2 + '" rx="5" fill="var(--a9v2-warn)" opacity="0.88"/>' +
      '<text x="219" y="14" text-anchor="middle" font-size="10" font-weight="700" font-family="var(--font-mono)" fill="var(--a9v2-warn)">' + esc(v1Txt) + "</text>" +
      '<path d="M278 62 L287 68 L278 74" fill="none" stroke="var(--a9v2-border-strong)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<rect x="302" y="20" width="90" height="94" rx="8" fill="var(--a9v2-card)" stroke="' + toneStroke + '"/>' +
      '<rect x="305" y="' + (112 - hNet) + '" width="84" height="' + hNet + '" rx="5" fill="' + toneStroke + '" opacity="0.92"/>' +
      '<text x="347" y="14" text-anchor="middle" font-size="10" font-weight="700" font-family="var(--font-mono)" fill="' + toneStroke + '">' + esc(readoutTxt) + "</text>" +
      '<text x="91" y="134" text-anchor="middle" font-size="10" font-weight="600" fill="var(--a9v2-accent)">' + esc(resLbl1) + "</text>" +
      '<text x="219" y="134" text-anchor="middle" font-size="10" font-weight="600" fill="var(--a9v2-warn)">' + esc(resLbl2) + "</text>" +
      '<text x="347" y="134" text-anchor="middle" font-size="10" font-weight="600" fill="' + toneStroke + '">' + esc(resLbl3) + "</text>" +
      "</svg>"
    );
  }

  function renderInteractiveToy(toy, locale, lessonId, assetBase) {
    if (typeof document === "undefined" || !toy) return null;
    var isEn = locale === "en";
    var sliders = toy.sliders || [];
    var presets = (toy.presets || []).slice(0, 2);
    var values = {};
    sliders.forEach(function (s) {
      values[s.id] = Number(s.default || 0);
    });
    var hasLiveFred = Boolean(lessonId && LIVE_FRED_TOYS[lessonId]);

    var root = document.createElement("section");
    root.className = "a9v2 a9v2-card a9v2-toy";
    root.id = "dojo-sec-toy";

    root.innerHTML =
      '<div class="a9v2-sec-head"><span class="a9v2-kicker">' +
      (isEn ? "INTERACTIVE SANDBOX · DRAG TO FEEL THE MECHANISM" : "互动机制沙盒 · 动手推两下就彻底懂") +
      "</span><h3>" +
      esc(toy.title || (isEn ? "Interactive Mechanism Sandbox" : "互动机制玩具")) +
      '</h3><p class="a9v2-sub">' +
      esc(toy.subtitle || "") +
      "</p></div>" +
      '<div class="a9v2-toy-stage" data-stage></div>' +
      '<div class="a9v2-toy-readout" data-readout aria-live="polite" aria-atomic="true"></div>' +
      '<div class="a9v2-toy-sliders">' +
      sliders
        .map(function (s) {
          return (
            '<label class="a9v2-slider-row">' +
            '<span class="a9v2-slider-meta"><span>' + esc(s.label) + '</span><b data-val-for="' + esc(s.id) + '">' + esc(values[s.id]) + esc(s.unit || "") + "</b></span>" +
            '<input type="range" aria-label="' + esc(s.label) + '" data-id="' + esc(s.id) + '" min="' + esc(s.min) + '" max="' + esc(s.max) + '" step="' + esc(s.step || 1) + '" value="' + esc(values[s.id]) + '">' +
            "</label>"
          );
        })
        .join("") +
      "</div>" +
      '<div class="a9v2-preset-row">' +
      presets
        .map(function (pr, i) {
          return '<button type="button" class="a9v2-btn" data-preset="' + i + '">▶ ' + esc(pr.label) + "</button>";
        })
        .join("") +
      (hasLiveFred
        ? '<button type="button" class="a9v2-btn a9v2-btn-primary" data-live-fred>' + ICON_BOLT + '<span>' +
          (isEn ? "Load Today's Live FRED Data" : "载入今日真实美联储水位") +
          "</span></button>"
        : "") +
      "</div>" +
      '<div class="a9v2-preset-note" data-note style="display:none"></div>';

    var stageEl = root.querySelector("[data-stage]");
    var readoutEl = root.querySelector("[data-readout]");
    var noteEl = root.querySelector("[data-note]");

    function updateVisual(noteText) {
      var r = evaluateToy(toy, values, locale);
      stageEl.innerHTML = toyVisual(toy, r, values, sliders, locale);
      var badgeCls = r.tone === "warn" ? "a9v2-badge-warn" : r.tone === "ok" ? "a9v2-badge-ok" : "a9v2-badge-mid";
      var sep = isEn ? ": " : "：";
      var meterBg = r.tone === "warn" ? "var(--a9v2-warn)" : r.tone === "ok" ? "var(--a9v2-green)" : "var(--a9v2-accent)";
      var indexNoteTag = !r.hasPhysical
        ? '<span class="a9v2-tag a9v2-badge-mid">' + (isEn ? "Illustrative Index" : "示意指数") + "</span>"
        : "";
      readoutEl.innerHTML =
        '<div class="a9v2-readout-line"><strong>' + esc(toy.output_label || (isEn ? "Composite Signal" : "综合信号")) + sep + esc(r.displayValue) + "</strong>" +
        '<span style="display:inline-flex; gap:6px; flex-wrap:wrap; align-items:center;">' +
        indexNoteTag +
        '<span class="a9v2-tag ' + badgeCls + '">' + esc(r.state) + "</span></span></div>" +
        '<div class="a9v2-meter"><i style="width:' + r.percent + "%;background:" + meterBg + '"></i></div>';
      sliders.forEach(function (s) {
        var b = root.querySelector('[data-val-for="' + s.id + '"]');
        if (b) b.textContent = String(values[s.id]) + (s.unit || "");
      });
      if (noteText) {
        noteEl.textContent = noteText;
        noteEl.style.display = "block";
      }
    }

    root.querySelectorAll('input[type="range"]').forEach(function (inp) {
      inp.addEventListener("input", function () {
        values[inp.dataset.id] = Number(inp.value);
        updateVisual("");
      });
    });

    root.querySelectorAll("[data-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pr = presets[Number(btn.dataset.preset)];
        if (!pr) return;
        var pv = pr.values || {};
        sliders.forEach(function (s) {
          if (pv[s.id] != null) {
            values[s.id] = clamp(Number(pv[s.id]), Number(s.min), Number(s.max));
            var inp = root.querySelector('input[data-id="' + s.id + '"]');
            if (inp) inp.value = String(values[s.id]);
          }
        });
        updateVisual((isEn ? "Historical Replay Note: " : "历史回放解读：") + (pr.note || ""));
      });
    });

    var fredBtn = root.querySelector("[data-live-fred]");
    if (fredBtn) {
      fredBtn.addEventListener("click", function () {
        fetch((assetBase || "") + "js/live-market-data.json")
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (live) {
            if (!live || !live.metrics) return;
            var m = live.metrics;
            var fed = m.fed_liquidity || {};
            var yc = m.yield_curve || {};
            var vix = m.vix || {};
            var usd = m.usd_broad || m.dxy || {};
            var mapByNorm = [0.5, 0.5, 0.5];
            var note = "";
            if (lessonId === "m01_l01") {
              mapByNorm = [clamp(((Number(fed.walcl_b) || 6800) - 4000) / 5000, 0.05, 0.95), clamp(((Number(fed.tga_b) || 800) + (Number(fed.rrp_b) || 10)) / 2500, 0.05, 0.95)];
              note = isEn
                ? "Live FRED (" + (fed.date || live.updated_at) + "): Fed Net Liquidity $" + fed.net_liquidity_b + "B (WALCL $" + fed.walcl_b + "B - TGA $" + fed.tga_b + "B - RRP $" + fed.rrp_b + "B), 4W impulse " + fed.impulse_4w_pct + "%."
                : "今日 FRED 实盘水位（" + (fed.date || live.updated_at) + "）：美联储净流动性 $" + fed.net_liquidity_b + "B（WALCL $" + fed.walcl_b + "B − TGA $" + fed.tga_b + "B − RRP $" + fed.rrp_b + "B），4周脉冲 " + fed.impulse_4w_pct + "%。";
            } else if (lessonId === "m01_l02") {
              mapByNorm = [clamp((Number(yc.us02y) || 4.5) / 6.5, 0.05, 0.95), clamp((Number(yc.us10y) || 4.8) / 6.5, 0.05, 0.95)];
              note = isEn
                ? "Live FRED (" + (yc.date || live.updated_at) + "): US 2Y " + yc.us02y + "% vs 10Y " + yc.us10y + "% (spread " + yc.spread_bps + " bps)."
                : "今日 FRED 实盘曲线（" + (yc.date || live.updated_at) + "）：美债 2Y " + yc.us02y + "% / 10Y " + yc.us10y + "%（利差 " + yc.spread_bps + " bps）。";
            } else if (lessonId === "m01_l04") {
              mapByNorm = [clamp(((Number(usd.value) || 120) - 100) / 35, 0.05, 0.95), clamp((Number(yc.us02y) || 4.5) / 6.5, 0.05, 0.95)];
              note = isEn
                ? "Live FRED (" + (usd.date || live.updated_at) + "): USD Broad (DTWEXBGS) " + usd.value + ", US 2Y " + yc.us02y + "%."
                : "今日 FRED 实盘汇率（" + (usd.date || live.updated_at) + "）：广义美元指数 " + usd.value + "，美债 2Y " + yc.us02y + "%。";
            } else {
              mapByNorm = [clamp(((Number(vix.value) || 20) - 10) / 40, 0.05, 0.95), clamp(((Number(fed.impulse_4w_pct) || 0) + 4) / 8, 0.05, 0.95)];
              note = isEn
                ? "Live FRED (" + (vix.date || live.updated_at) + "): VIX " + vix.value + ", Net Liquidity 4W impulse " + fed.impulse_4w_pct + "%, 10Y-2Y " + yc.spread_bps + " bps."
                : "今日 FRED 实盘环境（" + (vix.date || live.updated_at) + "）：VIX " + vix.value + "，净流动性 4周脉冲 " + fed.impulse_4w_pct + "%，10Y-2Y " + yc.spread_bps + " bps。";
            }
            sliders.forEach(function (s, idx) {
              var frac = mapByNorm[idx] != null ? mapByNorm[idx] : 0.5;
              var raw = Number(s.min) + frac * (Number(s.max) - Number(s.min));
              var stp = Number(s.step || 1);
              values[s.id] = clamp(Math.round(raw / stp) * stp, Number(s.min), Number(s.max));
              var inp = root.querySelector('input[data-id="' + s.id + '"]');
              if (inp) inp.value = String(values[s.id]);
            });
            updateVisual(note);
          })
          .catch(function () {});
      });
    }

    updateVisual("");
    return root;
  }

  function renderFeynman(f, lessonId, titleDisplay, locale) {
    if (typeof document === "undefined" || !f) return null;
    var isEn = locale === "en";
    var canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;
    var root = document.createElement("section");
    root.className = "a9v2 a9v2-feynman";
    root.id = "dojo-sec-feynman";
    root.innerHTML =
      '<div class="a9v2-card a9v2-hook"><span class="a9v2-kicker">' +
      (isEn ? "STEP 01 · COUNTER-INTUITIVE HOOK" : "第一步 · 反常识钩子") +
      "</span><p>" +
      esc(f.hook_question) +
      "</p></div>" +
      '<div class="a9v2-card a9v2-scene"><div class="a9v2-scene-head"><span class="a9v2-kicker">' +
      (isEn ? "STEP 02 · ZERO-JARGON EVERYDAY SCENE (30s INTUITION)" : "第二步 · 零术语生活画面（30 秒秒懂）") +
      "</span>" +
      (canSpeak
        ? '<button type="button" class="a9v2-audio-btn" data-audio-toggle>' + ICON_AUDIO + '<span>' +
          (isEn ? "Listen (Audio Brief)" : "语音导读（通勤听）") +
          "</span></button>"
        : "") +
      "</div><p>" +
      esc(f.everyday_scene) +
      "</p></div>" +
      '<div class="a9v2-card"><span class="a9v2-kicker">' +
      (isEn ? "STEP 03 · PLAIN ENGLISH → WALL STREET JARGON (TAP TO FLIP)" : "第三步 · 生活白话 → 金融黑话（点击翻转对照）") +
      '</span><div class="a9v2-grid">' +
      (f.jargon_bridge || [])
        .map(function (j, idx) {
          return (
            '<button type="button" class="a9v2-flip" data-jidx="' + idx + '" data-flipped="0">' +
            '<span class="a9v2-flip-front"><strong>' + esc(j.plain) + "</strong><small>" + (isEn ? "Tap to reveal term ↻" : "点击翻看专业词 ↻") + "</small></span>" +
            '<span class="a9v2-flip-back" style="display:none"><strong>' + esc(j.term) + "</strong><small>" + esc(j.role) + "</small></span>" +
            "</button>"
          );
        })
        .join("") +
      "</div></div>" +
      '<div class="a9v2-mnemonic">' +
      '<span class="a9v2-mnemonic-kicker">' + (isEn ? "MEMORY ANCHOR" : "核心顺口溜口诀") + "</span>" +
      '<div class="a9v2-mnemonic-text">' + (isEn ? "“" + esc(f.mnemonic) + "”" : "「" + esc(f.mnemonic) + "」") + "</div>" +
      '<div class="a9v2-mnemonic-actions">' +
      '<button type="button" class="a9v2-mnemonic-save" data-save-mnemonic>' + (isEn ? "+ Add to Daily Review Queue" : "＋ 记入今日复习闪卡") + "</button>" +
      '<button type="button" class="a9v2-mnemonic-save" data-share-poster>' + (isEn ? "Save Quote Poster PNG" : "生成金句分享卡 PNG") + "</button>" +
      "</div></div>";

    root.querySelectorAll(".a9v2-flip").forEach(function (card) {
      card.addEventListener("click", function () {
        var flipped = card.getAttribute("data-flipped") === "1";
        card.setAttribute("data-flipped", flipped ? "0" : "1");
        card.querySelector(".a9v2-flip-front").style.display = flipped ? "block" : "none";
        card.querySelector(".a9v2-flip-back").style.display = flipped ? "none" : "block";
      });
    });

    var audioBtn = root.querySelector("[data-audio-toggle]");
    if (audioBtn && canSpeak) {
      var speaking = false;
      audioBtn.addEventListener("click", function () {
        if (speaking || window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          speaking = false;
          audioBtn.innerHTML = ICON_AUDIO + "<span>" + (isEn ? "Listen (Audio Brief)" : "语音导读（通勤听）") + "</span>";
          return;
        }
        var script = [f.hook_question, f.everyday_scene, f.mnemonic].filter(Boolean).join(isEn ? ". " : "。");
        var utt = new SpeechSynthesisUtterance(script);
        utt.lang = isEn ? "en-US" : "zh-CN";
        utt.rate = isEn ? 1.0 : 1.05;
        utt.onend = utt.onerror = function () {
          speaking = false;
          audioBtn.innerHTML = ICON_AUDIO + "<span>" + (isEn ? "Listen (Audio Brief)" : "语音导读（通勤听）") + "</span>";
        };
        speaking = true;
        audioBtn.innerHTML = ICON_STOP + "<span>" + (isEn ? "Stop Audio" : "停止朗读") + "</span>";
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utt);
      });
    }

    var saveBtn = root.querySelector("[data-save-mnemonic]");
    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        var store = loadSrs();
        var cid = (lessonId || "lesson") + "_mnemonic";
        store[cid] = {
          id: cid,
          front: (isEn ? "[Mnemonic] " + (titleDisplay || "") + ": " : "【口诀回忆】" + (titleDisplay || "") + "：") + (f.hook_question || ""),
          back_answer: f.everyday_scene || "",
          back_mnemonic: f.mnemonic || "",
          back_action: isEn ? "Review the 80% core rules and 20% hard risk cap for this lesson." : "复盘本课 80% 稳健底仓与 20% 投机止损红线",
          ease: 2.5,
          intervalDays: 0,
          reps: 0,
          lapses: 0,
          dueMs: Date.now(),
        };
        saveSrs(store);
        saveBtn.textContent = isEn ? "Added to Review Queue ✓" : "已加入今日复习队列 ✓";
        saveBtn.disabled = true;
      });
    }

    var shareBtn = root.querySelector("[data-share-poster]");
    if (shareBtn) {
      shareBtn.addEventListener("click", function () {
        downloadSharePoster({
          lessonId: lessonId,
          title: titleDisplay,
          hook: f.hook_question,
          mnemonic: f.mnemonic,
          locale: locale,
        });
      });
    }
    return root;
  }

  function renderFlashcards(cards, lessonId, onRated, locale) {
    if (typeof document === "undefined" || !cards || !cards.length) return null;
    var isEn = locale === "en";
    var root = document.createElement("section");
    root.className = "a9v2 a9v2-card a9v2-srs-section";
    root.id = "dojo-sec-srs";
    root.innerHTML =
      '<div class="a9v2-sec-head"><span class="a9v2-kicker">' +
      (isEn ? "SPACED REPETITION · SM-2 MEMORY CARDS" : "艾宾浩斯间隔记忆 · 实战闪卡（SM-2）") +
      "</span><h3>" +
      (isEn ? "Active Recall Drill (Tap to Flip)" : "主动回忆巩固（点击翻面自测）") +
      "</h3></div>" +
      '<div class="a9v2-fc-list">' +
      cards
        .map(function (c, i) {
          return (
            '<div class="a9v2-fc-card" data-i="' + i + '" data-open="0">' +
            '<button type="button" class="a9v2-fc-front" aria-expanded="false" data-toggle="' + i + '"><strong>Q' + (i + 1) + " · " + esc(c.front) + "</strong><small>" + (isEn ? "Tap or press Space to reveal answer ↻" : "点击或按 Space 翻面查看答案 ↻") + "</small></button>" +
            '<div class="a9v2-fc-back" data-back="' + i + '" style="display:none">' +
            '<p class="a9v2-fc-ans">' + esc(c.back_answer) + "</p>" +
            '<p class="a9v2-fc-mn">' + (isEn ? "Anchor: " : "口诀：") + "<strong>" + esc(c.back_mnemonic) + "</strong></p>" +
            '<p class="a9v2-fc-act">' + (isEn ? "Execution Rule: " : "实盘动作：") + esc(c.back_action) + "</p>" +
            '<div class="a9v2-fc-rate">' +
            '<button type="button" class="a9v2-btn a9v2-btn-forgot" data-r="forgot" data-i="' + i + '">' + (isEn ? "Forgot · 1d" : "忘了 · 1天后") + "</button>" +
            '<button type="button" class="a9v2-btn a9v2-btn-hard" data-r="hard" data-i="' + i + '">' + (isEn ? "Shaky · 2d" : "模糊 · 2天后") + "</button>" +
            '<button type="button" class="a9v2-btn a9v2-btn-easy" data-r="easy" data-i="' + i + '">' + (isEn ? "Got It · Longer" : "秒懂 · 拉长间隔") + "</button>" +
            "</div>" +
            '<div class="a9v2-fc-status" data-st="' + i + '"></div>' +
            "</div></div>"
          );
        })
        .join("") +
      "</div>" +
      '<div class="a9v2-kbd-hint" aria-hidden="true"><span><kbd>Space</kbd> ' +
      (isEn ? "Flip visible flashcard" : "翻开当前闪卡") +
      '</span><span><kbd>←</kbd> <kbd>→</kbd> ' +
      (isEn ? "Prev / Next lesson" : "切换上下课") +
      "</span></div>";

    root.querySelectorAll("[data-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var i = btn.getAttribute("data-toggle");
        var back = root.querySelector('[data-back="' + i + '"]');
        var card = btn.closest(".a9v2-fc-card");
        var isOpen = back.style.display !== "none";
        back.style.display = isOpen ? "none" : "block";
        btn.setAttribute("aria-expanded", isOpen ? "false" : "true");
        if (card) card.setAttribute("data-open", isOpen ? "0" : "1");
      });
    });

    root.querySelectorAll("[data-r]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var idx = Number(btn.getAttribute("data-i"));
        var rating = btn.getAttribute("data-r");
        var c = cards[idx];
        var store = loadSrs();
        var id = c.id || (lessonId + "_fc" + (idx + 1));
        var next = computeNextSrs(store[id], rating, Date.now());
        store[id] = Object.assign({}, c, next);
        saveSrs(store);
        var st = root.querySelector('[data-st="' + idx + '"]');
        if (st) {
          st.textContent = isEn
            ? "Scheduled ✓ Next review in " + next.intervalDays + " day(s) (" + new Date(next.dueMs).toLocaleDateString("en-US") + ")"
            : "已按艾宾浩斯排期 ✓ 下次复习：" + next.intervalDays + " 天后（" + new Date(next.dueMs).toLocaleDateString() + "）";
        }
        if (typeof onRated === "function") onRated();
      });
    });
    return root;
  }

  function renderMistakeDrawer(drawerEl, locale, onUpdated) {
    if (!drawerEl) return;
    var isEn = locale === "en";
    var q = buildMistakeQueue(loadMistakes(), loadSrs());
    if (!q.totalCount) {
      drawerEl.innerHTML =
        '<div class="a9v2-mistake-drawer"><p class="a9v2-sub" style="margin:0;">' +
        (isEn
          ? "Zero pending mistakes! Wrong quiz answers and flashcards marked 'Forgot' automatically appear here."
          : "当前错题队列已清空！在课程快测中答错的题目、或在闪卡中点「忘了」的卡片都会自动汇聚到这里。") +
        "</p></div>";
      return;
    }

    var wrap = document.createElement("div");
    wrap.className = "a9v2-mistake-drawer";

    if (q.quizMistakes.length) {
      var qTitle = document.createElement("div");
      qTitle.className = "a9v2-kicker";
      qTitle.textContent = isEn
        ? "QUIZ MISTAKES TO CLEAR (" + q.quizMistakes.length + ")"
        : "快测错题纠偏（答对即自动移出 · " + q.quizMistakes.length + " 题）";
      wrap.appendChild(qTitle);

      q.quizMistakes.slice(0, 6).forEach(function (item) {
        var card = document.createElement("div");
        card.className = "a9v2-mistake-item";
        var presentedOpts =
          typeof global !== "undefined" &&
          global.A9Dojo &&
          typeof global.A9Dojo.getShuffledQuizOptions === "function"
            ? global.A9Dojo.getShuffledQuizOptions(item.id || item.lessonId, item.wrongCount || 0, item.options)
            : item.options.map(function (opt, idx) {
                return { text: opt, origIdx: idx, displayLetter: ["A", "B", "C", "D"][idx] || String(idx + 1) };
              });
        card.innerHTML =
          '<div class="a9v2-mistake-meta"><strong>' +
          esc(item.lessonTitle || item.lessonId) +
          '</strong><span>' +
          (isEn ? "Missed " + item.wrongCount + "x" : "累计答错 " + item.wrongCount + " 次") +
          "</span></div>" +
          '<p style="margin:0 0 6px; font-size:13.5px; font-weight:600; color:var(--a9v2-text);">' +
          esc(item.scenario) +
          "</p>" +
          '<div class="a9v2-mistake-opts">' +
          presentedOpts
            .map(function (optObj) {
              return (
                '<button type="button" class="a9v2-mistake-opt" data-m-opt="' +
                optObj.origIdx +
                '">' +
                esc(optObj.displayLetter) + ". " + esc(optObj.text) +
                "</button>"
              );
            })
            .join("") +
          '</div><div data-m-fb style="margin-top:8px; font-size:12.5px; color:var(--a9v2-secondary);"></div>';

        card.querySelectorAll("[data-m-opt]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var picked = Number(btn.getAttribute("data-m-opt"));
            var isRight = picked === item.correctIndex;
            card.querySelectorAll("[data-m-opt]").forEach(function (b) {
              var origIdx = Number(b.getAttribute("data-m-opt"));
              b.disabled = true;
              if (origIdx === item.correctIndex) b.classList.add("is-correct");
              else if (origIdx === picked) b.classList.add("is-wrong");
            });
            var fb = card.querySelector("[data-m-fb]");
            if (isRight) {
              card.classList.add("is-resolved");
              resolveQuizMistakeInStore(item.id);
              if (fb) {
                fb.innerHTML =
                  '<strong style="color:var(--a9v2-green)">' +
                  (isEn ? "Cleared! " : "已攻克并移出错题队列：") +
                  "</strong>" +
                  esc(item.explanation || "");
              }
            } else {
              recordQuizMistakeToStore(item);
              if (fb) {
                fb.innerHTML =
                  '<strong style="color:var(--a9v2-warn)">' +
                  (isEn ? "Review Debrief: " : "仍需巩固：") +
                  "</strong>" +
                  esc(item.explanation || "");
              }
            }
            if (typeof onUpdated === "function") onUpdated();
          });
        });
        wrap.appendChild(card);
      });
    }

    if (q.forgotCards.length) {
      var fTitle = document.createElement("div");
      fTitle.className = "a9v2-kicker";
      fTitle.style.marginTop = q.quizMistakes.length ? "6px" : "0";
      fTitle.textContent = isEn
        ? "FORGOTTEN SM-2 FLASHCARDS (" + q.forgotCards.length + ")"
        : "艾宾浩斯遗忘闪卡强化（" + q.forgotCards.length + " 张）";
      wrap.appendChild(fTitle);
      wrap.appendChild(renderFlashcards(q.forgotCards.slice(0, 6), "mistakes", onUpdated, locale));
    }

    drawerEl.innerHTML = "";
    drawerEl.appendChild(wrap);
  }

  function renderAnchorRail(view, locale) {
    if (typeof document === "undefined" || !view) return null;
    var isEn = locale === "en";
    var items = [
      { id: "dojo-sec-feynman", num: "01", zh: "费曼", en: "Feynman" },
      { id: "dojo-sec-toy", num: "02", zh: "沙盒", en: "Sandbox" },
      { id: "dojo-sec-comic", num: "03", zh: "漫画", en: "Comic" },
      { id: "dojo-sec-barbell", num: "04", zh: "哑铃", en: "Barbell" },
      { id: "dojo-sec-story", num: "05", zh: "案例", en: "Case" },
      { id: "dojo-sec-checklist", num: "06", zh: "清单", en: "Checks" },
      { id: "dojoPlayableCaseMount", num: "07", zh: "模拟", en: "Sim" },
      { id: "dojoQuizMount", num: "08", zh: "快测", en: "Quiz" },
      { id: "dojo-sec-srs", num: "09", zh: "闪卡", en: "Cards" },
    ];
    var nav = document.createElement("nav");
    nav.className = "a9v2-anchor-rail";
    nav.setAttribute("aria-label", isEn ? "Lesson section jump links" : "本课章节快速导航");
    nav.innerHTML = items
      .map(function (it, idx) {
        return (
          '<a class="a9v2-anchor-chip' +
          (idx === 0 ? " is-active" : "") +
          '" href="#' +
          it.id +
          '" data-anchor-target="' +
          it.id +
          '"><span class="a9v2-anchor-num">' +
          it.num +
          "</span><span>" +
          (isEn ? it.en : it.zh) +
          "</span></a>"
        );
      })
      .join("");

    nav.querySelectorAll("[data-anchor-target]").forEach(function (link) {
      link.addEventListener("click", function (ev) {
        var tid = link.getAttribute("data-anchor-target");
        var targetEl = view.querySelector("#" + tid) || document.getElementById(tid);
        if (targetEl) {
          ev.preventDefault();
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
          nav.querySelectorAll(".a9v2-anchor-chip").forEach(function (c) {
            c.classList.toggle("is-active", c === link);
          });
        }
      });
    });

    if (typeof IntersectionObserver !== "undefined") {
      if (global.__a9v2AnchorObs) {
        try { global.__a9v2AnchorObs.disconnect(); } catch (e) {}
      }
      var obs = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting && entry.target && entry.target.id) {
              var match = nav.querySelector('[data-anchor-target="' + entry.target.id + '"]');
              if (match) {
                nav.querySelectorAll(".a9v2-anchor-chip").forEach(function (c) {
                  c.classList.toggle("is-active", c === match);
                });
              }
            }
          });
        },
        { rootMargin: "-20% 0px -65% 0px", threshold: 0.01 }
      );
      items.forEach(function (it) {
        var el = view.querySelector("#" + it.id) || document.getElementById(it.id);
        if (el) obs.observe(el);
      });
      global.__a9v2AnchorObs = obs;
    }

    return nav;
  }

  function renderKnowledgeGraph(lessonId, locale, assetBase) {
    if (typeof document === "undefined") return null;
    var g = getLessonKnowledgeGraph(lessonId, locale);
    if (!g) return null;
    var isEn = locale === "en";
    var isStatic = String(assetBase || "").indexOf("../") === 0;
    var lessonHref = function (lid) {
      return isStatic ? lid + ".html?lang=" + locale : "#" + lid;
    };
    var labHref = (isStatic ? "../lab/index.html" : "lab/index.html") + "?lang=" + locale + g.lab.hash;

    var sec = document.createElement("section");
    sec.className = "a9v2 a9v2-graph-card";
    sec.id = "dojo-sec-graph";
    sec.innerHTML =
      '<div class="a9v2-sec-head"><span class="a9v2-kicker">' +
      (isEn ? "KNOWLEDGE GRAPH · CAUSAL LEARNING CHAIN" : "跨课知识图谱 · 因果进阶导航") +
      "</span><h3>" +
      (isEn ? "Prerequisite → Current → Next → Quant Lab Practice" : "前置概念 → 本课 → 下一延伸课 → 对应 Quant Lab 实战") +
      '</h3></div><div class="a9v2-graph-grid">' +
      (g.prereq
        ? '<a class="a9v2-graph-node" href="' +
          esc(lessonHref(g.prereq.id)) +
          '" data-graph-lesson="' +
          esc(g.prereq.id) +
          '"><span class="a9v2-graph-role">' +
          (isEn ? "PREREQUISITE" : "前置概念") +
          '</span><span class="a9v2-graph-title">← ' +
          esc(g.prereq.title) +
          '</span><span class="a9v2-graph-meta">' +
          esc(g.prereq.id.toUpperCase()) +
          "</span></a>"
        : '<div class="a9v2-graph-node"><span class="a9v2-graph-role">' +
          (isEn ? "FOUNDATION" : "体系起点") +
          '</span><span class="a9v2-graph-title">' +
          (isEn ? "Module 01 Entry Point" : "全课程第一课 · 宏观水源起点") +
          '</span><span class="a9v2-graph-meta">START</span></div>') +
      '<div class="a9v2-graph-node is-current"><span class="a9v2-graph-role">' +
      (isEn ? "CURRENT LESSON" : "当前定位") +
      '</span><span class="a9v2-graph-title">' +
      esc(g.current.title) +
      '</span><span class="a9v2-graph-meta">' +
      esc(g.current.id.toUpperCase()) +
      "</span></div>" +
      (g.next
        ? '<a class="a9v2-graph-node" href="' +
          esc(lessonHref(g.next.id)) +
          '" data-graph-lesson="' +
          esc(g.next.id) +
          '"><span class="a9v2-graph-role">' +
          (isEn ? "NEXT EXTENSION" : "下一延伸课") +
          '</span><span class="a9v2-graph-title">' +
          esc(g.next.title) +
          ' →</span><span class="a9v2-graph-meta">' +
          esc(g.next.id.toUpperCase()) +
          "</span></a>"
        : '<a class="a9v2-graph-node" href="' +
          (isStatic ? "../index.html?lang=" + locale : "#overview") +
          '"><span class="a9v2-graph-role">' +
          (isEn ? "CAPSTONE COMPLETE" : "终局收官") +
          '</span><span class="a9v2-graph-title">' +
          (isEn ? "Return to Curriculum Overview →" : "返回 10 大模块总览 →") +
          '</span><span class="a9v2-graph-meta">46 / 46</span></a>') +
      '<a class="a9v2-graph-node is-lab" href="' +
      esc(labHref) +
      '"><span class="a9v2-graph-role">' +
      (isEn ? "QUANT LAB PRACTICE" : "对应 QUANT LAB 实战") +
      '</span><span class="a9v2-graph-title">' +
      esc(g.lab.title) +
      ' →</span><span class="a9v2-graph-meta">FRED · 20Y DATA</span></a>' +
      "</div>";

    if (!isStatic) {
      sec.querySelectorAll("[data-graph-lesson]").forEach(function (a) {
        a.addEventListener("click", function (ev) {
          var lid = a.getAttribute("data-graph-lesson");
          if (global.app && typeof global.app.findLessonById === "function") {
            var found = global.app.findLessonById(lid);
            if (found) {
              ev.preventDefault();
              global.app.selectLesson(found.modIdx, found.lIdx);
            }
          }
        });
      });
    }
    return sec;
  }

  function installKeyboardShortcuts() {
    if (typeof document === "undefined" || global.__a9v2KbdInstalled) return;
    global.__a9v2KbdInstalled = true;
    document.addEventListener("keydown", function (ev) {
      if (shouldIgnoreShortcut(ev.target, ev)) return;

      // Space: Flip first visible SM-2 flashcard in viewport
      if (ev.code === "Space" || ev.key === " ") {
        var tag = String((ev.target && ev.target.tagName) || "").toUpperCase();
        if (tag === "BUTTON" || tag === "A") return;
        var cards = Array.from(document.querySelectorAll(".a9v2-fc-card"));
        var vh = window.innerHeight || 800;
        var targetCard = cards.find(function (c) {
          var rect = c.getBoundingClientRect();
          return rect.height > 0 && rect.bottom > 80 && rect.top < vh - 40;
        });
        if (targetCard) {
          var toggleBtn = targetCard.querySelector("[data-toggle]");
          if (toggleBtn) {
            ev.preventDefault();
            toggleBtn.click();
          }
        }
        return;
      }

      // ArrowLeft / ArrowRight: Navigate Previous / Next Lesson
      if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
        var dir = ev.key === "ArrowLeft" ? -1 : 1;
        // Case 1: SPA lesson view active
        if (global.app && global.app.currentView === "curriculum" && Array.isArray(global.app.curriculumIndex)) {
          var modIdx = global.app.currentModuleIndex;
          var lesIdx = global.app.currentLessonIndex + dir;
          var mod = global.app.curriculumIndex[modIdx];
          if (!mod) return;
          if (lesIdx < 0) {
            modIdx -= 1;
            if (modIdx >= 0 && global.app.curriculumIndex[modIdx]) {
              lesIdx = global.app.curriculumIndex[modIdx].lessons.length - 1;
            }
          } else if (lesIdx >= mod.lessons.length) {
            modIdx += 1;
            lesIdx = 0;
          }
          if (modIdx >= 0 && modIdx < global.app.curriculumIndex.length && lesIdx >= 0) {
            ev.preventDefault();
            global.app.selectLesson(modIdx, lesIdx);
          }
          return;
        }
        // Case 2: Static lesson page (.ed-pager)
        var pager = document.querySelector(".ed-pager");
        if (pager) {
          var children = Array.from(pager.children);
          var link = dir < 0 ? children[0] : children[1];
          if (link && link.tagName === "A" && link.getAttribute("href")) {
            ev.preventDefault();
            var loc = getLocale({});
            var href = link.getAttribute("href");
            window.location.href = href.indexOf("?") >= 0 ? href : href + "?lang=" + loc;
          }
        }
      }
    });
  }

  function initReadingProgressBar() {
    if (typeof document === "undefined" || global.__a9v2ProgressInstalled) return;
    global.__a9v2ProgressInstalled = true;
    var bar = document.getElementById("ilReadingProgress");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "ilReadingProgress";
      bar.className = "il-reading-progress";
      bar.setAttribute("role", "progressbar");
      bar.setAttribute("aria-label", "Reading progress");
      bar.setAttribute("aria-valuemin", "0");
      bar.setAttribute("aria-valuemax", "100");
      bar.innerHTML = '<div class="il-reading-progress-fill" id="ilReadingProgressFill"></div>';
      document.body.appendChild(bar);
    }
    var fill = bar.querySelector(".il-reading-progress-fill");
    var rafPending = false;

    function update() {
      rafPending = false;
      var scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      var maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var pct = clamp(scrollTop / maxScroll, 0, 1);
      if (fill) fill.style.transform = "scaleX(" + pct.toFixed(4) + ")";
      bar.setAttribute("aria-valuenow", String(Math.round(pct * 100)));
      bar.classList.toggle("is-visible", scrollTop > 48);
    }

    window.addEventListener(
      "scroll",
      function () {
        if (!rafPending) {
          rafPending = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  function buildOverviewPanel(container, options) {
    if (typeof document === "undefined" || !container) return;
    var old = container.querySelector("[data-a9v2-overview]");
    if (old) old.remove();

    var locale = getLocale(options);
    var isEn = locale === "en";

    var wrap = document.createElement("div");
    wrap.setAttribute("data-a9v2-overview", "1");
    wrap.className = "a9v2";

    var store = loadSrs();
    var due = getDueCards(store, Date.now());
    var totalSaved = Object.keys(store).length;
    var mistakeQueue = buildMistakeQueue(loadMistakes(), store);
    var streakDays = touchStreak();

    function summaryHtml(dueLen, totalLen, mistakeLen) {
      if (isEn) {
        return (
          "<strong>" + dueLen + "</strong> due · <strong>" + mistakeLen + "</strong> in mistake queue · <strong>" +
          totalLen + "</strong> saved (138 cards across 46 lessons)"
        );
      }
      return (
        "到期闪卡 <strong>" + dueLen + "</strong> 张 · 错题强化 <strong>" + mistakeLen + "</strong> 项 · 记忆库 <strong>" +
        totalLen + "</strong> 张（46 课共 138 闪卡）"
      );
    }

    var srsBox = document.createElement("section");
    srsBox.className = "a9v2-card a9v2-srs-home";
    srsBox.innerHTML =
      '<div class="a9v2-srs-home-top">' +
      '<div><span class="a9v2-kicker">' + (isEn ? "DAILY 2-MIN REVIEW · SPACED REPETITION" : "每日 2 分钟复习 · 艾宾浩斯间隔记忆") + "</span>" +
      '<span class="a9v2-streak-pill">' + (isEn ? "Streak " + streakDays + "d" : "连续打卡 " + streakDays + " 天") + "</span>" +
      "<h3>" + (isEn ? "2-Minute Daily Review & Mistake Reinforcement" : "今日 2 分钟复习与错题强化") + "</h3>" +
      '<p class="a9v2-sub" data-srs-summary>' + summaryHtml(due.length, totalSaved, mistakeQueue.totalCount) + "</p></div>" +
      '<div class="a9v2-srs-actions">' +
      '<button type="button" class="a9v2-btn a9v2-btn-primary" data-act="start">' + (isEn ? "Start 2-Min Review" : "开始 2 分钟复习") + "</button>" +
      '<button type="button" class="a9v2-btn a9v2-mistake-btn" data-act="mistakes">' +
      "<span>" + (isEn ? "Mistake Queue" : "一键刷错题") + "</span>" +
      '<span class="a9v2-mistake-badge" data-mistake-count>' + mistakeQueue.totalCount + "</span></button>" +
      '<button type="button" class="a9v2-btn" data-act="export">' + (isEn ? "Export Deck JSON" : "导出闪卡 JSON") + "</button>" +
      '<label class="a9v2-btn">' + (isEn ? "Import Deck" : "导入备份") + '<input type="file" accept=".json" hidden></label>' +
      "</div></div>" +
      '<div data-srs-drawer></div>';

    var drawer = srsBox.querySelector("[data-srs-drawer]");
    var summary = srsBox.querySelector("[data-srs-summary]");
    var mistakeCountEl = srsBox.querySelector("[data-mistake-count]");

    function refreshSummary() {
      var st = loadSrs();
      var d = getDueCards(st, Date.now());
      var mq = buildMistakeQueue(loadMistakes(), st);
      summary.innerHTML = summaryHtml(d.length, Object.keys(st).length, mq.totalCount);
      if (mistakeCountEl) mistakeCountEl.textContent = String(mq.totalCount);
    }

    srsBox.querySelector('[data-act="mistakes"]').addEventListener("click", function () {
      renderMistakeDrawer(drawer, locale, refreshSummary);
    });

    srsBox.querySelector('[data-act="start"]').addEventListener("click", function () {
      var list = getDueCards(loadSrs(), Date.now());
      if (list.length) {
        drawer.innerHTML = "";
        drawer.appendChild(renderFlashcards(list.slice(0, 8), "daily", refreshSummary, locale));
        return;
      }
      drawer.innerHTML = '<p class="a9v2-sub">' + (isEn ? "Loading 6 warm-up flashcards from the curriculum..." : "正在从全站实战库抽取 6 张热身闪卡…") + "</p>";
      Promise.all(
        ["m01_l01", "m02_l01", "m06_l01"].map(function (lid) {
          return fetch("data/enrich/" + lid + ".json")
            .then(function (r) { return r.ok ? r.json() : null; })
            .catch(function () { return null; });
        })
      ).then(function (docs) {
        var starter = [];
        docs.forEach(function (d) {
          var active = resolveData(d, locale);
          if (active && Array.isArray(active.flashcards)) {
            starter = starter.concat(active.flashcards.slice(0, 2));
          }
        });
        if (!starter.length) {
          drawer.innerHTML = '<p class="a9v2-sub">' + (isEn ? "No cards due today. Open any lesson to start building your review deck." : "今天没有到期卡片，先进入任意课程学一课即可自动积累闪卡。") + "</p>";
          return;
        }
        drawer.innerHTML = "";
        drawer.appendChild(renderFlashcards(starter, "starter", refreshSummary, locale));
      });
    });

    srsBox.querySelector('[data-act="export"]').addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(loadSrs(), null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "investlearning-srs-backup.json";
      a.click();
    });

    srsBox.querySelector('input[type="file"]').addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      file
        .text()
        .then(function (txt) {
          var parsed = JSON.parse(txt);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            throw new Error("invalid shape");
          }
          saveSrs(parsed);
          refreshSummary();
          drawer.innerHTML = '<p class="a9v2-sub">' + (isEn ? "Flashcard deck imported ✓" : "闪卡记忆库导入成功 ✓") + "</p>";
        })
        .catch(function () {
          drawer.innerHTML = '<p class="a9v2-sub">' + (isEn ? "Import failed: please select a valid flashcard JSON backup." : "导入失败：请选择有效的闪卡 JSON 备份文件。") + "</p>";
        });
    });

    wrap.appendChild(srsBox);

    // 30-Second Adaptive Diagnostic Path Card (restrained header without redundant eyebrow)
    var diagBox = document.createElement("section");
    diagBox.className = "a9v2-card a9v2-diag-card";
    diagBox.innerHTML =
      '<div class="a9v2-sec-head"><h3>' +
      (isEn ? "30-Second Diagnostic: Pick Your #1 Bottleneck" : "30 秒实盘体检：选出当前最痛的一点，生成 5 课突破路线") +
      '</h3></div><div class="a9v2-diag-options">' +
      DIAG_TRACKS.map(function (tr) {
        return (
          '<button type="button" class="a9v2-diag-btn" data-diag-id="' + esc(tr.id) + '">' +
          "<strong>" + esc(isEn ? tr.title_en : tr.title_zh) + "</strong>" +
          "<small>" + esc(isEn ? tr.sub_en : tr.sub_zh) + "</small>" +
          "</button>"
        );
      }).join("") +
      '</div><div data-diag-out></div>';
    var diagOut = diagBox.querySelector("[data-diag-out]");
    diagBox.querySelectorAll("[data-diag-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var tid = btn.getAttribute("data-diag-id");
        diagBox.querySelectorAll("[data-diag-id]").forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
        });
        var tr = DIAG_TRACKS.find(function (x) { return x.id === tid; });
        if (!tr || !diagOut) return;
        diagOut.innerHTML =
          '<div class="a9v2-diag-plan"><strong>' +
          (isEn ? "Recommended 5-Lesson Sprint:" : "推荐 5 课精准突破顺序：") +
          '</strong><div class="a9v2-diag-links">' +
          tr.lessons.map(function (l, i) {
            return '<a class="a9v2-btn" href="lessons/' + esc(l.id) + ".html?lang=" + esc(locale) + '">' + (i + 1) + ". " + esc(isEn ? l.en : l.zh) + " →</a>";
          }).join("") +
          "</div></div>";
      });
    });
    wrap.appendChild(diagBox);

    // 10-Module Mastery Progress Overview
    var completedIds = [];
    try {
      var compRaw = JSON.parse(localStorage.getItem("investlearning_completed") || "[]");
      if (Array.isArray(compRaw)) completedIds = compRaw;
    } catch (e) {}
    var dojoState = (global.A9Dojo && global.A9Dojo.state) || {};
    var mastery = computeModuleMastery(dojoState, completedIds);

    var modBox = document.createElement("section");
    modBox.className = "a9v2-card a9v2-mod-catalog";
    modBox.innerHTML =
      '<div class="a9v2-mastery-head"><div><h3 style="margin:0 0 2px; font-size:18px;">' +
      (isEn ? "10-Module Mastery & 46-Lesson Dojo Map" : "十大模块能力进度总览（全站 46 课实战道场）") +
      '</h3><p class="a9v2-sub" style="margin:0;">' +
      (isEn
        ? mastery.totalCleared + " / " + mastery.totalLessons + " lessons cleared · " + streakDays + "-day streak"
        : "全站已通关 " + mastery.totalCleared + " / " + mastery.totalLessons + " 课 · 连续学习 " + streakDays + " 天") +
      '</p></div><div class="a9v2-mastery-bar-wrap"><div class="a9v2-mastery-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
      mastery.overallPct +
      '"><div class="a9v2-mastery-fill" style="width:' +
      mastery.overallPct +
      '%"></div></div><span class="a9v2-mod-pct">' +
      mastery.overallPct +
      "%</span></div></div>" +
      '<div class="a9v2-mod-grid" data-mod-grid></div>';
    var gridEl = modBox.querySelector("[data-mod-grid]");

    function renderModCards(lessonsList) {
      var byMod = {};
      (lessonsList || []).forEach(function (lid) {
        var mid = String(lid).split("_")[0];
        byMod[mid] = byMod[mid] || [];
        byMod[mid].push(lid);
      });
      var mStats = computeModuleMastery(dojoState, completedIds, lessonsList);
      gridEl.innerHTML = MODULE_META.map(function (m) {
        var list = byMod[m.id] || [];
        var firstLid = list[0] || (m.id + "_l01");
        var st = mStats.byMod[m.id] || { total: list.length || 4, cleared: 0, pct: 0 };
        var isFull = st.total > 0 && st.cleared >= st.total;
        var badge = isEn
          ? st.cleared + "/" + st.total + " cleared"
          : "已通关 " + st.cleared + "/" + st.total + " 课";
        return (
          '<a class="a9v2-mod-link' + (isFull ? " is-complete" : "") + '" href="lessons/' + esc(firstLid) + ".html?lang=" + esc(locale) + '">' +
          '<span class="a9v2-mod-num">M' + esc(m.num) + "</span>" +
          '<strong class="a9v2-mod-title">' + esc(isEn ? m.title_en : m.title_zh) + "</strong>" +
          '<small class="a9v2-mod-badge">' + esc(badge) + " →</small>" +
          '<div class="a9v2-mod-progress-row"><div class="a9v2-mod-mini-track"><div class="a9v2-mod-mini-fill" style="width:' + st.pct + '%"></div></div><span class="a9v2-mod-pct">' + st.pct + "%</span></div>" +
          "</a>"
        );
      }).join("");
    }

    renderModCards(ALL_LESSONS_ORDER.map(function (x) { return x.id; }));
    fetch("data/enrich/index.json")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (idx) {
        if (idx && Array.isArray(idx.lessons) && idx.lessons.length) {
          renderModCards(idx.lessons);
        }
      })
      .catch(function () {});

    wrap.appendChild(modBox);
    container.insertBefore(wrap, container.firstChild);
  }

  function enhance() {
    if (typeof document === "undefined" || !global.A9Dojo || global.A9Dojo.__v2) return;
    global.A9Dojo.__v2 = true;

    installKeyboardShortcuts();
    initReadingProgressBar();

    var origRenderOverview = global.A9Dojo.renderOverviewDashboard || global.A9Dojo.mountOverview;
    var origLesson = global.A9Dojo.mountLessonDualMode;

    if (typeof origRenderOverview === "function") {
      var wrappedOverview = function (container, options) {
        var res = origRenderOverview.apply(this, arguments);
        if (container) buildOverviewPanel(container, options);
        return res;
      };
      if (typeof global.A9Dojo.renderOverviewDashboard === "function") {
        global.A9Dojo.renderOverviewDashboard = wrappedOverview;
      }
      if (typeof global.A9Dojo.mountOverview === "function") {
        global.A9Dojo.mountOverview = wrappedOverview;
      }
    }

    if (typeof origLesson === "function") {
      global.A9Dojo.mountLessonDualMode = function (opts) {
        var res = origLesson.apply(this, arguments);
        var o = opts || {};
        var locale = getLocale(o);
        var rawData = o.enrichData || global.A9Dojo.currentEnrich || null;
        var data = resolveData(rawData, locale);
        var view = o.practicalMount || document.getElementById("a9DojoPracticalView");
        var assetBase =
          o.assetPrefix != null
            ? o.assetPrefix
            : o.assetBase != null
            ? o.assetBase
            : typeof location !== "undefined" && String(location.pathname || "").indexOf("/lessons/") >= 0
            ? "../"
            : "";

        if (view && data && data.feynman) {
          var prev = view.querySelector("[data-a9v2-lesson]");
          if (prev) prev.remove();
          var prevRail = view.querySelector(".a9v2-anchor-rail");
          if (prevRail) prevRail.remove();

          view.querySelectorAll(".dojo-tldr-card, .dojo-comic-card, .dojo-comic").forEach(function (el) {
            el.style.display = "none";
          });

          // 1. Feynman 3-step -> Interactive Toy -> 3-Panel Comic right after Hero
          var pack = document.createElement("div");
          pack.setAttribute("data-a9v2-lesson", "1");
          pack.className = "a9v2-lesson-pack";

          var feyn = renderFeynman(data.feynman, data.lesson_id, data.title_zh, locale);
          if (feyn) pack.appendChild(feyn);

          var toy = renderInteractiveToy(data.interactive_toy, locale, data.lesson_id, assetBase);
          if (toy) pack.appendChild(toy);

          var comicWrap = document.createElement("div");
          comicWrap.innerHTML = buildComicHtml(data.comic_panel, data.media, assetBase, locale);
          if (comicWrap.firstChild) pack.appendChild(comicWrap.firstChild);

          var hero = view.querySelector(".dojo-hero-card");
          if (hero && hero.parentNode) {
            hero.parentNode.insertBefore(pack, hero.nextSibling);
          } else {
            view.insertBefore(pack, view.firstChild);
          }

          // 2. SM-2 Flashcards + Cross-Lesson Knowledge Graph right after Quick Quiz
          var afterQuiz = view.querySelector("#dojoV2AfterQuizMount");
          var targetAfter = afterQuiz || pack;
          if (afterQuiz) afterQuiz.innerHTML = "";

          var fc = renderFlashcards(data.flashcards, data.lesson_id || "lesson", null, locale);
          if (fc) targetAfter.appendChild(fc);

          var graph = renderKnowledgeGraph(data.lesson_id, locale, assetBase);
          if (graph) targetAfter.appendChild(graph);

          // 3. Sticky Quick-Anchor Jump Rail at top of practical mode
          var rail = renderAnchorRail(view, locale);
          var rootPrac = view.querySelector(".dojo-practical-root") || view;
          if (rail && rootPrac) {
            rootPrac.insertBefore(rail, rootPrac.firstChild);
          }
        }
        return res;
      };
    }

    var existingOverview = document.getElementById("a9DojoOverviewMount");
    if (existingOverview && existingOverview.children.length > 0 && !existingOverview.querySelector("[data-a9v2-overview]")) {
      buildOverviewPanel(existingOverview, {});
    }
  }

  var api = {
    computeNextSrs: computeNextSrs,
    evaluateToy: evaluateToy,
    toyVisual: toyVisual,
    getDueCards: getDueCards,
    recordQuizMistake: recordQuizMistake,
    resolveQuizMistake: resolveQuizMistake,
    buildMistakeQueue: buildMistakeQueue,
    computeModuleMastery: computeModuleMastery,
    getLessonKnowledgeGraph: getLessonKnowledgeGraph,
    shouldIgnoreShortcut: shouldIgnoreShortcut,
    recordQuizMistakeToStore: recordQuizMistakeToStore,
    resolveQuizMistakeInStore: resolveQuizMistakeInStore,
    buildComicHtml: buildComicHtml,
    renderInteractiveToy: renderInteractiveToy,
    renderFeynman: renderFeynman,
    renderFlashcards: renderFlashcards,
    enhance: enhance,
  };

  global.A9DojoV2 = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof document !== "undefined") {
    enhance();
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", enhance);
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
