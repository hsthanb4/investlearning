/**
 * InvestLearning Interactive Quant Research & Historical Crisis Lab Controller.
 * Zero-server ES module powered by real public FRED JSON datasets + lazy Pyodide WASM.
 */

import {
  computeWindowPercentiles,
  computeDrawdownSeries,
  computePerformanceStats,
  detectPeriodsPerYear,
  findSimilarRegimes,
  BlindReplayEngine,
  stripPythonComments,
  auditBacktestCode,
} from "./sim-core.mjs";

const PYODIDE_VERSION = "0.26.4";
const PYODIDE_CDN_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const PYODIDE_SCRIPT_TIMEOUT_MS = 25000;
const PYODIDE_INIT_TIMEOUT_MS = 60000;
const MACRO_COLUMNS = [
  "net_liquidity",
  "nl_4w_pct",
  "yield_spread_bps",
  "dgs10",
  "dgs2",
  "vix",
  "credit_spread",
  "hy_oas",
  "dxy",
];

const SUN_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
const MOON_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

const I18N = {
  en: {
    nav_radar: "Regime Radar",
    nav_replay: "Crisis Replay",
    nav_backtest: "Pyodide Backtest",
    nav_home: "Curriculum",
    nav_deepdives: "Deep Dives",
    nav_pricing: "Pricing",
    btn_share: "Copy Link",
    btn_copied: "Copied",
    disc_tag: "Educational Only",
    disc_text:
      "Educational & Historical Reference Only — Not Financial Advice. Powered exclusively by public Federal Reserve (FRED) historical time series.",
    hero_eyebrow: "ZERO-SERVER QUANTITATIVE RESEARCH LAB",
    hero_title: "Macro Regime Radar, Crisis Replay & Client-Side Backtest Lab",
    hero_sub:
      "Inspect 20 years of Federal Reserve liquidity and credit cycles, stress-test portfolio discipline in blind historical crises, and run anti-lookahead NumPy/Pandas backtests locally in WebAssembly.",
    meta_cost: "$0/mo · 100% Client-Side",
    kicker_radar: "01 · FRED MACRO",
    kicker_replay: "02 · BEHAVIORAL SIM",
    kicker_backtest: "03 · PYODIDE WASM",
    tab_radar: "Macro Regime Percentile & Similarity Radar",
    tab_replay: "Blind Historical Crisis Replay",
    tab_backtest: "Zero-Server Real-Data Backtest Lab",
    radar_inspect_date: "Inspect Week",
    jump_latest: "Latest",
    win_all: "All (20Y)",
    radar_chart_title: "Multi-Year FRED Historical Series & Similar Regime Markers",
    radar_chart_sub:
      "Strictly causal Wednesday alignment (2007–2026). Vertical callouts mark the inspected week and Top 3 historically similar regimes.",
    m_nl: "Net Liquidity",
    m_yc: "10Y-2Y",
    m_cs: "Credit Spread",
    similar_title: "Top 3 Historically Similar Macro Regimes",
    similar_sub:
      "Matched via z-score RMS Euclidean distance across Net Liquidity 4W impulse, 10Y-2Y spread, VIX, and Baa-10Y credit spread with 52-week minimum separation. Forward NASDAQ statistics are historical reference distributions only — not predictions.",
    hud_equity: "Portfolio Equity",
    hud_dd: "Max Drawdown",
    hud_blind_mode: "Blind Period Active",
    hud_alloc: "Equity / Cash",
    hud_cost: "Tx Cost (10 bps)",
    hud_progress: "Horizon",
    replay_chart_sub:
      "Real weekly FRED NASDAQ Composite (price index, ex-dividends) normalized to 100.0 at Week 0. Cash yield uses FRED 2Y (DGS2) reference rate. Dates remain masked until completion.",
    leg_price: "Indexed Price",
    ctrl_target_alloc: "Target Equity Allocation",
    alloc_cash: "Cash 0%",
    alloc_def: "Def 20%",
    alloc_bal: "Bal 60%",
    alloc_full: "Full 100%",
    ctrl_stop: "Trailing Stop",
    stop_off: "Off",
    stop_10: "10% Equity DD",
    stop_15: "15% Equity DD",
    stop_20: "20% Equity DD",
    ctrl_cash_yield: "Cash Yield",
    cash_dgs2: "FRED 2Y Ref (DGS2)",
    cash_zero: "0% Idle Cash",
    ctrl_step: "Step Forward",
    btn_step1: "+1 Week",
    btn_step4: "+4 Weeks",
    btn_autoplay: "Auto Play",
    btn_pause: "Pause",
    btn_finish: "Complete & Reveal",
    btn_reset: "Reset Episode",
    sc_title: "Behavioral Post-Mortem Scorecard",
    sc_sub:
      "Your net-of-cost equity path vs 100% Buy & Hold (NASDAQ Composite price index, ex-dividends), scored strictly on ex-ante risk discipline (ex-post Half-Kelly shown for reference only, unpenalized).",
    btn_copy_sc: "Copy Scorecard Summary",
    bt_preset: "Preset",
    bt_cost_bps: "Cost (bps)",
    p_dual_ma: "Dual MA Trend",
    p_macro: "Macro Liquidity Regime",
    p_inv_vol: "Inverse-Vol Target",
    bt_upload_csv: "Upload CSV",
    bt_use_fred: "Use FRED Data",
    bt_reset: "Reset",
    bt_run: "Run Python Backtest",
    bt_audit_title: "Automated Backtest Audit Lights",
    bt_audit_sub: "Static anti-lookahead check + turnover, drawdown, and statistical realism gates.",
    bt_eq_title: "Equity Curve & Underwater Drawdown",
    leg_strat: "Strategy",
    leg_bh: "Buy & Hold",
    bt_metrics_title: "Performance Attribution (Net of Transaction Costs)",
    th_metric: "Metric",
    th_strat: "Strategy",
    th_bh: "Buy & Hold",
    footer_copy:
      "InvestLearning Open-Source Quantitative Lab · Public Federal Reserve (FRED) Data · Educational Use Only",
    footer_en: "English Home",
    footer_zh: "Interactive Curriculum",
    footer_disc: "Disclaimer",
    footer_fred: "FRED Source",
  },
  zh: {
    nav_radar: "宏观体制雷达",
    nav_replay: "危机盲测演练",
    nav_backtest: "Pyodide 实盘回测",
    nav_home: "课程主站",
    nav_deepdives: "英文精讲",
    nav_pricing: "方案",
    btn_share: "复制链接",
    btn_copied: "已复制",
    disc_tag: "仅限教学参考",
    disc_text:
      "仅用于量化教学与历史统计研究 — 不构成任何投资建议。全部数据来自公开合法的美联储 FRED 历史序列。",
    hero_eyebrow: "零服务器成本量化研究实验室",
    hero_title: "宏观分位相似雷达、历史危机盲测与浏览器实盘回测",
    hero_sub:
      "检视近 20 年美联储净流动性与信用周期，在匿名真实历史危机中训练仓位与心理纪律，并在浏览器 WebAssembly 中直接运行防未来函数 NumPy/Pandas 回测。",
    meta_cost: "$0/月 · 100% 浏览器本地计算",
    kicker_radar: "01 · 美联储宏观数据",
    kicker_replay: "02 · 行为危机盲测",
    kicker_backtest: "03 · 浏览器 PYTHON 回测",
    tab_radar: "宏观体制分位与历史相似雷达",
    tab_replay: "匿名历史危机盲测模拟器",
    tab_backtest: "零服务器 Pyodide 真实数据回测台",
    radar_inspect_date: "检视日期",
    jump_latest: "最新一周",
    win_all: "全周期 (20年)",
    radar_chart_title: "美联储 FRED 历史长周期走势与相似体制标记",
    radar_chart_sub: "严格因果周三对齐（2007–2026）。竖线标出当前检视周及历史上最相似的 3 个宏观节点。",
    m_nl: "净流动性",
    m_yc: "10Y-2Y 利差",
    m_cs: "信用利差",
    similar_title: "历史上最相似的 3 个宏观体制窗口",
    similar_sub:
      "基于净流动性4周脉冲、10Y-2Y利差、VIX 与 Baa-10Y 信用利差的 Z-Score 欧氏距离匹配（强制 52 周间隔避免重叠）。后续纳指收益仅为历史客观统计分布，绝非未来预测。",
    hud_equity: "虚拟账户净值",
    hud_dd: "最大回撤",
    hud_blind_mode: "盲测模式进行中",
    hud_alloc: "权益 / 现金",
    hud_cost: "交易成本 (10 bps)",
    hud_progress: "演练进度",
    replay_chart_sub:
      "基于真实 FRED 纳斯达克综合指数（价格指数，不含股息；第 0 周标准化为 100.0）；现金收益参考 FRED 2Y 国债收益率（DGS2，非 3M 短债）。完成前隐藏具体年份。",
    leg_price: "标准化净值",
    ctrl_target_alloc: "目标权益仓位",
    alloc_cash: "空仓 0%",
    alloc_def: "防御 20%",
    alloc_bal: "均衡 60%",
    alloc_full: "满仓 100%",
    ctrl_stop: "移动止损线",
    stop_off: "关闭",
    stop_10: "10% 净值回撤止损",
    stop_15: "15% 净值回撤止损",
    stop_20: "20% 净值回撤止损",
    ctrl_cash_yield: "现金收益",
    cash_dgs2: "FRED 2Y 参考利率 (DGS2)",
    cash_zero: "0% 无息现金",
    ctrl_step: "时间推进",
    btn_step1: "+1 周",
    btn_step4: "+4 周",
    btn_autoplay: "自动播放",
    btn_pause: "暂停播放",
    btn_finish: "结束并揭晓历史",
    btn_reset: "重置本轮",
    sc_title: "行为金融与风控复盘成绩单",
    sc_sub:
      "扣除真实交易费用后的净值曲线对比纳指价格指数（不含股息）买入持有；纪律评分仅基于事前风控标准（事后半凯利仅作复盘参考，不计入扣分）。",
    btn_copy_sc: "复制成绩单摘要",
    bt_preset: "策略模板",
    bt_cost_bps: "交易成本 (bps)",
    p_dual_ma: "双均线趋势",
    p_macro: "宏观流动性体制",
    p_inv_vol: "波动率倒数目标",
    bt_upload_csv: "上传本地 CSV",
    bt_use_fred: "切回 FRED 数据",
    bt_reset: "恢复默认",
    bt_run: "运行 Python 回测",
    bt_audit_title: "回测自动化风控审计灯",
    bt_audit_sub: "静态未来函数检查 + 换手损耗、最大回撤与统计显著性校验。",
    bt_eq_title: "策略净值曲线与水下回撤",
    leg_strat: "策略净值",
    leg_bh: "买入持有",
    bt_metrics_title: "绩效归因对比（已扣交易成本）",
    th_metric: "核心指标",
    th_strat: "当前策略",
    th_bh: "买入持有基准",
    footer_copy: "InvestLearning 开源量化研究实验室 · 公开美联储 FRED 数据 · 仅限教育研究",
    footer_en: "英文主页",
    footer_zh: "互动课程平台",
    footer_disc: "免责声明",
    footer_fred: "FRED 数据源",
  },
};

const STRATEGY_PRESETS = {
  dual_ma: `# Preset 1: Dual Moving Average Trend Filter (Weekly FRED NASDAQ Comp / IXIC)
# DataFrame \`df\` columns: date, close (NASDAQCOM / IXIC), net_liquidity, nl_4w_pct,
# yield_spread_bps, dgs10, dgs2, vix, credit_spread, hy_oas, dxy (USD Broad DTWEXBGS)
import numpy as np
import pandas as pd

fast_ma = df["close"].rolling(13, min_periods=13).mean()
slow_ma = df["close"].rolling(52, min_periods=52).mean()

# Raw target weight at week t close: 100% when uptrend, 25% defensive core otherwise
raw_signal = pd.Series(np.where(fast_ma > slow_ma, 1.0, 0.25), index=df.index)

# Strictly causal execution: signal computed at t executes over week t+1
position = raw_signal.shift(1).fillna(0.0)
print(f"Dual MA active >=100% weeks: {(position >= 0.99).sum()} / {len(position)}")
`,
  macro_regime: `# Preset 2: Federal Reserve Liquidity + Yield Curve + VIX Regime Allocator
# Reduces equity risk when Fed net liquidity contracts, VIX spikes, or curve inverts.
import numpy as np
import pandas as pd

liq_ok = df["nl_4w_pct"] > -1.0
vix_calm = df["vix"] < 26.0
curve_ok = df["yield_spread_bps"] > -25.0
credit_ok = df["credit_spread"] < 3.2

regime_score = (
    liq_ok.astype(float) * 0.35
    + vix_calm.astype(float) * 0.30
    + curve_ok.astype(float) * 0.15
    + credit_ok.astype(float) * 0.20
)
raw_signal = regime_score.clip(0.15, 1.0)

# Anti-lookahead lag: trade next week's return using prior week's observable macro tape
position = raw_signal.shift(1).fillna(0.5)
print(f"Mean macro target weight: {position.mean()*100:.1f}% | Min: {position.min()*100:.0f}%")
`,
  inv_vol: `# Preset 3: Inverse-Volatility 14% Annualized Risk Target
# Scales equity weight inversely with 13-week realized annualized volatility.
import numpy as np
import pandas as pd

weekly_ret = df["close"].pct_change().fillna(0.0)
realized_vol = weekly_ret.rolling(13, min_periods=8).std() * np.sqrt(52.0)

target_vol = 0.14
raw_signal = (target_vol / realized_vol.replace(0, np.nan)).clip(0.10, 1.0).fillna(0.5)

# Strictly causal 1-week execution shift
position = raw_signal.shift(1).fillna(0.5)
print(f"Avg vol-targeted weight: {position.mean()*100:.1f}% | Median 13W vol: {realized_vol.median()*100:.1f}%")
`,
};

const state = {
  lang: "en",
  tab: "radar",
  macro: null,
  crisis: null,
  // Tab 1 state
  radarIdx: 0,
  radarWindow: "p5y",
  radarMetric: "nl",
  radarSimilar: [],
  // Tab 2 state
  episodeId: "episode_a",
  engine: null,
  autoTimer: null,
  // Tab 3 state
  btPreset: "dual_ma",
  btCustomCsv: null,
  btCustomName: null,
  btCustomHasMacro: true,
  pyodide: null,
  pyodidePromise: null,
  btRunning: false,
  lastBacktestResult: null,
};

const fmtNum = (v, d = 1) =>
  typeof v === "number" && Number.isFinite(v)
    ? v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })
    : "--";
const fmtSigned = (v, d = 1, suffix = "") =>
  typeof v === "number" && Number.isFinite(v)
    ? `${v >= 0 ? "+" : ""}${fmtNum(v, d)}${suffix}`
    : "--";
const fmtMoney = (v) =>
  typeof v === "number" && Number.isFinite(v)
    ? `$${Math.round(v).toLocaleString("en-US")}`
    : "--";

function t(key) {
  return (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function syncThemeIcon() {
  const btn = document.getElementById("themeToggleBtn");
  if (!btn) return;
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  btn.innerHTML = dark ? SUN_ICON : MOON_ICON;
}

function applyTranslations() {
  document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key) el.textContent = t(key);
  });
  const langBtn = document.getElementById("langToggleBtn");
  if (langBtn) langBtn.textContent = state.lang === "zh" ? "EN" : "中文";
  if (state.macro?.meta?.date_range) {
    const dr = state.macro.meta.date_range;
    const wkEl = document.getElementById("metaWeeksPill");
    const latEl = document.getElementById("metaLatestPill");
    if (wkEl) wkEl.textContent = state.lang === "zh" ? `${dr.weeks} 周历史观测` : `${dr.weeks} weekly obs`;
    if (latEl) latEl.textContent = state.lang === "zh" ? `最新：${dr.end}` : `Latest: ${dr.end}`;
  }
  if (state.macro) renderRadar();
  if (state.crisis) {
    renderEpisodeButtons();
    renderReplay();
  }
  if (state.lastBacktestResult) renderBacktestOutput(state.lastBacktestResult);
}

function switchTab(tabName) {
  if (!["radar", "replay", "backtest"].includes(tabName)) tabName = "radar";
  state.tab = tabName;
  stopAutoPlay();
  document.querySelectorAll(".lab-tab-btn").forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  document.querySelectorAll(".lab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `panel-${tabName}`);
  });
  document.querySelectorAll("[data-nav-tab]").forEach((a) => {
    a.classList.toggle("active", a.dataset.navTab === tabName);
  });
  if (window.location.hash !== `#${tabName}`) {
    history.replaceState(null, "", `#${tabName}`);
  }
}

/* ============================================================================
   TAB 1: MACRO REGIME PERCENTILE & SIMILARITY RADAR
   ============================================================================ */

function renderRadar() {
  const rows = state.macro.series;
  const idx = state.radarIdx;
  const row = rows[idx];

  document.getElementById("radarSelectedDate").textContent = row.d;
  document.getElementById("radarDateSlider").value = String(idx);

  const pNl = computeWindowPercentiles(rows, idx, "nl");
  const pYc = computeWindowPercentiles(rows, idx, "yc");
  const pVix = computeWindowPercentiles(rows, idx, "vix");
  const pCs = computeWindowPercentiles(rows, idx, "cs");
  const pHy = computeWindowPercentiles(rows, idx, "hy");

  const winKey = state.radarWindow;
  const pickPct = (p) => p[winKey] ?? p.pAll ?? 50;

  const gauges = [
    {
      name: state.lang === "zh" ? "美联储净流动性 (Net Liq)" : "Fed Net Liquidity",
      value: `$${fmtNum(row.nl, 1)}B`,
      sub: `4W: ${fmtSigned(row.nl4w, 2, "%")} · WALCL $${fmtNum(row.walcl, 0)}B`,
      pct: pickPct(pNl),
      allPcts: pNl,
      badge:
        row.nl4w >= 1
          ? { text: state.lang === "zh" ? "扩张" : "Expanding", cls: "badge-emerald" }
          : row.nl4w <= -1
            ? { text: state.lang === "zh" ? "收缩" : "Draining", cls: "badge-crimson" }
            : { text: state.lang === "zh" ? "平衡" : "Neutral", cls: "badge-amber" },
    },
    {
      name: state.lang === "zh" ? "美债 10Y-2Y 收益率利差" : "US 10Y - 2Y Yield Spread",
      value: `${fmtSigned(row.yc, 1, " bps")}`,
      sub: `10Y ${fmtNum(row.y10, 2)}% / 2Y ${fmtNum(row.y2, 2)}%`,
      pct: pickPct(pYc),
      allPcts: pYc,
      badge:
        row.yc < 0
          ? { text: state.lang === "zh" ? "倒挂" : "Inverted", cls: "badge-crimson" }
          : row.yc < 35
            ? { text: state.lang === "zh" ? "平坦" : "Flat", cls: "badge-amber" }
            : { text: state.lang === "zh" ? "陡峭" : "Steep", cls: "badge-emerald" },
    },
    {
      name: state.lang === "zh" ? "CBOE VIX 隐含波动率" : "CBOE VIX Volatility",
      value: fmtNum(row.vix, 2),
      sub: `NASDAQ Comp (IXIC): ${fmtNum(row.ndx, 0)}`,
      pct: pickPct(pVix),
      allPcts: pVix,
      badge:
        row.vix >= 30
          ? { text: state.lang === "zh" ? "高压恐慌" : "Stress", cls: "badge-crimson" }
          : row.vix >= 20
            ? { text: state.lang === "zh" ? "偏高警戒" : "Elevated", cls: "badge-amber" }
            : { text: state.lang === "zh" ? "平稳区间" : "Calm", cls: "badge-emerald" },
    },
    (() => {
      const baaPct = pickPct(pCs);
      const hyPct3y = row.hy !== null && pHy.pAll !== null ? pHy.pAll : null;
      const baaTier =
        row.cs >= 3.0 ? "wide" : row.cs >= 2.2 ? "moderate" : "tight";
      const hyDivergedWide = hyPct3y !== null && hyPct3y >= 75 && baaTier === "tight";
      const badge = hyDivergedWide
        ? { text: state.lang === "zh" ? "Baa 紧 / HY 宽" : "Baa Tight / HY Wide", cls: "badge-amber" }
        : baaTier === "wide"
          ? { text: state.lang === "zh" ? "Baa 信用紧张" : "Baa Wide", cls: "badge-crimson" }
          : baaTier === "moderate"
            ? { text: state.lang === "zh" ? "Baa 中等溢价" : "Baa Moderate", cls: "badge-amber" }
            : { text: state.lang === "zh" ? "Baa 紧致区间" : "Baa Tight", cls: "badge-emerald" };
      const hyTag =
        hyPct3y !== null
          ? hyPct3y >= 75
            ? state.lang === "zh"
              ? "3Y 偏宽"
              : "3Y Wide"
            : hyPct3y <= 25
              ? state.lang === "zh"
                ? "3Y 偏紧"
                : "3Y Tight"
              : state.lang === "zh"
                ? "3Y 中性"
                : "3Y Mid"
          : "";
      return {
        name: state.lang === "zh" ? "信用利差 (Moody's Baa-10Y)" : "Credit Spread (Baa-10Y)",
        value: `${fmtNum(row.cs, 2)}%`,
        sub:
          row.hy !== null
            ? `Baa-10Y P${fmtNum(baaPct, 0)} · ICE HY OAS ${fmtNum(row.hy, 2)}% (3Y P${fmtNum(hyPct3y, 0)}, ${hyTag})`
            : state.lang === "zh"
              ? "Moody's Baa-10Y 20年序列"
              : "Moody's Baa-10Y (20Y FRED series)",
        pct: baaPct,
        allPcts: pCs,
        badge,
      };
    })(),
  ];

  const gaugeEl = document.getElementById("radarGauges");
  gaugeEl.innerHTML = gauges
    .map(
      (g) => `
      <article class="gauge-card">
        <div class="gauge-head">
          <span class="gauge-name">${escapeHtml(g.name)}</span>
          <span class="gauge-badge ${g.badge.cls}">${escapeHtml(g.badge.text)}</span>
        </div>
        <div class="gauge-val">${escapeHtml(g.value)}</div>
        <div class="gauge-sub">${escapeHtml(g.sub)}</div>
        <div class="gauge-track" aria-label="Percentile ${g.pct}%">
          <div class="gauge-fill" style="width:${Math.max(2, Math.min(100, g.pct))}%"></div>
          <span class="gauge-tick" style="left:25%"></span>
          <span class="gauge-tick" style="left:50%"></span>
          <span class="gauge-tick" style="left:75%"></span>
        </div>
        <div class="gauge-foot">
          <span>P${fmtNum(g.pct, 0)} (${winKey === "p5y" ? "5Y" : winKey === "p10y" ? "10Y" : "All"})</span>
          <span>5Y:${g.allPcts.p5y !== null ? `P${Math.round(g.allPcts.p5y)}` : "--"} · 10Y:${g.allPcts.p10y !== null ? `P${Math.round(g.allPcts.p10y)}` : "--"}</span>
        </div>
      </article>`
    )
    .join("");

  state.radarSimilar = findSimilarRegimes(rows, idx, {
    topK: 3,
    minGapWeeks: 52,
    horizonShort: 13,
    horizonLong: 26,
  });

  renderRadarChart();
  renderSimilarCards(row, state.radarSimilar);
}

function renderRadarChart() {
  const rows = state.macro.series;
  const metric = state.radarMetric;
  const svg = document.getElementById("radarSvg");
  const W = 960;
  const H = 280;
  const pad = { l: 58, r: 22, t: 24, b: 32 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const vals = rows.map((r) => r[metric]);
  let minV = Math.min(...vals);
  let maxV = Math.max(...vals);
  if (maxV - minV < 1e-6) {
    minV -= 1;
    maxV += 1;
  }
  const margin = (maxV - minV) * 0.08;
  minV -= margin;
  maxV += margin;

  const xOf = (i) => pad.l + (i / (rows.length - 1)) * plotW;
  const yOf = (v) => pad.t + (1 - (v - minV) / (maxV - minV)) * plotH;

  const linePts = rows.map((r, i) => `${xOf(i).toFixed(1)},${yOf(r[metric]).toFixed(1)}`).join(" ");
  const areaPts = `${pad.l},${pad.t + plotH} ${linePts} ${(pad.l + plotW).toFixed(1)},${pad.t + plotH}`;

  const yTicks = 4;
  let gridHtml = "";
  for (let k = 0; k <= yTicks; k += 1) {
    const val = minV + (k / yTicks) * (maxV - minV);
    const y = yOf(val);
    const label =
      metric === "nl" ? `$${Math.round(val)}B` : metric === "yc" ? `${Math.round(val)}` : fmtNum(val, metric === "ndx" ? 0 : 1);
    gridHtml += `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${W - pad.r}" y2="${y.toFixed(1)}" stroke="var(--border-hairline)" stroke-width="1"/>`;
    gridHtml += `<text x="${pad.l - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="var(--ink-muted)" font-family="var(--font-mono)" font-size="10">${label}</text>`;
  }

  // Year ticks along X-axis
  let xTickHtml = "";
  let lastYr = "";
  for (let i = 0; i < rows.length; i += 1) {
    const yr = rows[i].d.slice(0, 4);
    if (yr !== lastYr && Number(yr) % 2 === 1) {
      lastYr = yr;
      const x = xOf(i);
      xTickHtml += `<text x="${x.toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="var(--ink-muted)" font-family="var(--font-mono)" font-size="10">${yr}</text>`;
    }
  }

  let zeroHtml = "";
  if (minV < 0 && maxV > 0) {
    const zy = yOf(0);
    zeroHtml = `<line x1="${pad.l}" y1="${zy.toFixed(1)}" x2="${W - pad.r}" y2="${zy.toFixed(1)}" stroke="var(--status-crimson)" stroke-dasharray="4 4" stroke-width="1" opacity="0.7"/>`;
  }

  const simMarkersHtml = state.radarSimilar
    .map((m, rank) => {
      const mx = xOf(m.index);
      const my = yOf(rows[m.index][metric]);
      return `
        <line x1="${mx.toFixed(1)}" y1="${pad.t}" x2="${mx.toFixed(1)}" y2="${pad.t + plotH}" stroke="var(--status-amber)" stroke-dasharray="3 3" stroke-width="1.2" opacity="0.85"/>
        <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="4.5" fill="var(--status-amber)" stroke="var(--bg-surface)" stroke-width="1.5"/>
        <text x="${mx.toFixed(1)}" y="${pad.t - 6}" text-anchor="middle" fill="var(--status-amber)" font-family="var(--font-mono)" font-size="10" font-weight="700">#${rank + 1}</text>
      `;
    })
    .join("");

  const curX = xOf(state.radarIdx);
  const curY = yOf(rows[state.radarIdx][metric]);

  svg.innerHTML = `
    <defs>
      <linearGradient id="radarAreaGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.01"/>
      </linearGradient>
    </defs>
    ${gridHtml}
    ${zeroHtml}
    ${xTickHtml}
    <polygon points="${areaPts}" fill="url(#radarAreaGrad)"/>
    <polyline points="${linePts}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/>
    ${simMarkersHtml}
    <line x1="${curX.toFixed(1)}" y1="${pad.t}" x2="${curX.toFixed(1)}" y2="${pad.t + plotH}" stroke="var(--accent)" stroke-width="1.5"/>
    <circle cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="5" fill="var(--accent)" stroke="var(--bg-surface)" stroke-width="2"/>
    <line id="radarCrosshair" x1="0" y1="${pad.t}" x2="0" y2="${pad.t + plotH}" stroke="var(--ink-muted)" stroke-width="1" stroke-dasharray="2 2" opacity="0"/>
    <rect id="radarHitbox" x="${pad.l}" y="${pad.t}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair;"/>
  `;

  const hitbox = document.getElementById("radarHitbox");
  const crosshair = document.getElementById("radarCrosshair");
  const hoverDate = document.getElementById("radarHoverDate");
  const hoverVals = document.getElementById("radarHoverVals");

  const showRowReadout = (r) => {
    hoverDate.textContent = `${r.d}`;
    hoverVals.textContent = `NL $${fmtNum(r.nl, 0)}B (${fmtSigned(r.nl4w, 2, "%")}) · 10Y-2Y ${fmtSigned(r.yc, 0, "bps")} · VIX ${fmtNum(r.vix, 1)} · Baa ${fmtNum(r.cs, 2)}% · NASDAQ Comp (IXIC) ${fmtNum(r.ndx, 0)}`;
  };
  showRowReadout(rows[state.radarIdx]);

  hitbox.onmousemove = (evt) => {
    const rect = svg.getBoundingClientRect();
    const relX = ((evt.clientX - rect.left) / rect.width) * W;
    const frac = Math.max(0, Math.min(1, (relX - pad.l) / plotW));
    const hi = Math.round(frac * (rows.length - 1));
    const hx = xOf(hi);
    crosshair.setAttribute("x1", hx.toFixed(1));
    crosshair.setAttribute("x2", hx.toFixed(1));
    crosshair.setAttribute("opacity", "0.75");
    showRowReadout(rows[hi]);
  };
  hitbox.onmouseleave = () => {
    crosshair.setAttribute("opacity", "0");
    showRowReadout(rows[state.radarIdx]);
  };
  hitbox.onclick = (evt) => {
    const rect = svg.getBoundingClientRect();
    const relX = ((evt.clientX - rect.left) / rect.width) * W;
    const frac = Math.max(0, Math.min(1, (relX - pad.l) / plotW));
    state.radarIdx = Math.max(52, Math.round(frac * (rows.length - 1)));
    document.querySelectorAll("[data-radar-jump]").forEach((b) => b.classList.remove("active"));
    renderRadar();
  };
}

function renderSimilarCards(targetRow, matches) {
  const grid = document.getElementById("similarRegimesGrid");
  const zh = state.lang === "zh";
  if (!matches || matches.length === 0) {
    grid.innerHTML = `<article class="similar-card"><p class="gauge-sub">${
      zh
        ? "当前所选日期之前的严格历史样本不足（需至少提前 52 周且不引入未来数据），请选择更晚的历史节点查看严格因果相似体制。"
        : "Insufficient strictly prior history before this date to match non-overlapping past regimes (causal mode excludes future dates and enforces 52-week separation). Select a later date to inspect prior analogs."
    }</p></article>`;
    return;
  }
  grid.innerHTML = matches
    .map((m, i) => {
      const s = m.snapshot;
      const o = m.historical_outcomes;
      const cls3 = o && o.fwd_3m_return_pct >= 0 ? "val-pos" : "val-neg";
      const cls6 = o && o.fwd_6m_return_pct >= 0 ? "val-pos" : "val-neg";
      return `
        <article class="similar-card">
          <div class="similar-head">
            <div>
              <div class="similar-rank">${zh ? `历史相似 #${i + 1}` : `ANALOG #${i + 1}`} · RMS z=${fmtNum(m.rms_z_distance, 2)}</div>
              <div class="similar-date">${escapeHtml(m.date)}</div>
            </div>
            <span class="similar-score">${fmtNum(m.similarity_pct, 1)}% ${zh ? "相似" : "Match"}</span>
          </div>
          <table class="similar-table">
            <thead>
              <tr>
                <th>${zh ? "因子" : "Factor"}</th>
                <th>${zh ? "当前检视" : "Inspected"}</th>
                <th>${escapeHtml(m.date)}</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>${zh ? "净流动性 4W" : "Net Liq 4W"}</td><td>${fmtSigned(targetRow.nl4w, 2, "%")}</td><td>${fmtSigned(s.nl4w, 2, "%")}</td></tr>
              <tr><td>10Y - 2Y</td><td>${fmtSigned(targetRow.yc, 0, " bps")}</td><td>${fmtSigned(s.yc, 0, " bps")}</td></tr>
              <tr><td>CBOE VIX</td><td>${fmtNum(targetRow.vix, 1)}</td><td>${fmtNum(s.vix, 1)}</td></tr>
              <tr><td>Baa - 10Y</td><td>${fmtNum(targetRow.cs, 2)}%</td><td>${fmtNum(s.cs, 2)}%</td></tr>
            </tbody>
          </table>
          ${
            o
              ? `<div class="outcome-grid">
                  <div class="outcome-cell">
                    <div class="outcome-label">${zh ? "随后3月纳指(历史统计)" : "Hist. +3M NASDAQ"}</div>
                    <div class="outcome-val ${cls3}">${fmtSigned(o.fwd_3m_return_pct, 1, "%")}</div>
                  </div>
                  <div class="outcome-cell">
                    <div class="outcome-label">${zh ? "随后6月纳指(历史统计)" : "Hist. +6M NASDAQ"}</div>
                    <div class="outcome-val ${cls6}">${fmtSigned(o.fwd_6m_return_pct, 1, "%")}</div>
                  </div>
                  <div class="outcome-cell">
                    <div class="outcome-label">${zh ? "随后6月最大回撤" : "Hist. 6M Max DD"}</div>
                    <div class="outcome-val val-neg">${fmtNum(o.fwd_6m_max_drawdown_pct, 1)}%</div>
                  </div>
                  <div class="outcome-cell">
                    <div class="outcome-label">${zh ? "随后6月年化波动" : "Hist. 6M Ann Vol"}</div>
                    <div class="outcome-val">${fmtNum(o.fwd_6m_ann_vol_pct, 1)}%</div>
                  </div>
                </div>`
              : ""
          }
          <button type="button" class="ed-btn ed-btn-sm" data-inspect-analog="${m.index}">
            ${zh ? "跳转检视该历史节点" : "Inspect This Date"}
          </button>
        </article>`;
    })
    .join("");

  grid.querySelectorAll("[data-inspect-analog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.radarIdx = Math.max(52, Number(btn.dataset.inspectAnalog));
      document.querySelectorAll("[data-radar-jump]").forEach((b) => b.classList.remove("active"));
      renderRadar();
    });
  });
}

/* ============================================================================
   TAB 2: BLIND HISTORICAL CRISIS REPLAY SIMULATOR
   ============================================================================ */

function getCurrentEpisode() {
  return state.crisis.episodes.find((ep) => ep.id === state.episodeId) || state.crisis.episodes[0];
}

function initReplayEpisode(episodeId) {
  stopAutoPlay();
  state.episodeId = episodeId;
  const ep = getCurrentEpisode();
  const alloc = Number(document.getElementById("allocSlider").value) / 100;
  const stopVal = Number(document.getElementById("trailingStopSelect").value);
  const useRf = document.getElementById("cashYieldSelect").value === "1";

  state.engine = new BlindReplayEngine(ep, {
    initialCapital: 100000,
    txCostBps: 10,
    initialAllocation: alloc,
    useRiskFreeCash: useRf,
    trailingStopPct: stopVal > 0 ? stopVal : null,
  });

  document.getElementById("replayRevealPanel").classList.remove("visible");
  renderEpisodeButtons();
  renderReplay();
}

function renderEpisodeButtons() {
  const wrap = document.getElementById("episodeSelector");
  const zh = state.lang === "zh";
  wrap.innerHTML = state.crisis.episodes
    .map(
      (ep) => `
      <button type="button" class="episode-btn ${ep.id === state.episodeId ? "active" : ""}" data-ep-id="${ep.id}">
        <span class="episode-btn-title">${escapeHtml(zh ? ep.masked_title_zh : ep.masked_title_en)}</span>
        <span class="episode-btn-sub">${escapeHtml(zh ? ep.masked_subtitle_zh : ep.masked_subtitle_en)}</span>
        <span class="episode-btn-meta">${ep.weeks_count} ${zh ? "周 · 匿名实盘" : "weeks · blind tape"}</span>
      </button>`
    )
    .join("");

  wrap.querySelectorAll("[data-ep-id]").forEach((btn) => {
    btn.addEventListener("click", () => initReplayEpisode(btn.dataset.epId));
  });
}

function stopAutoPlay() {
  if (state.autoTimer) {
    clearInterval(state.autoTimer);
    state.autoTimer = null;
  }
  const btn = document.getElementById("autoPlayBtn");
  if (btn) btn.textContent = t("btn_autoplay");
}

function renderReplay() {
  const ep = getCurrentEpisode();
  const st = state.engine.getState();
  const cur = st.currentStep;
  const zh = state.lang === "zh";

  document.getElementById("replayChartTitle").textContent = st.finished
    ? `${zh ? ep.reveal.title_zh : ep.reveal.title_en} (${ep.reveal.period_label})`
    : `${zh ? ep.masked_title_zh : ep.masked_title_en} — ${zh ? "渐进盲测走势" : "Progressive Blind Tape"}`;

  const eqEl = document.getElementById("hudEquity");
  eqEl.textContent = fmtMoney(st.equity);
  const retEl = document.getElementById("hudReturn");
  retEl.textContent = fmtSigned(st.totalReturnPct, 2, "%");
  retEl.className = `hud-sub ${st.totalReturnPct >= 0 ? "val-pos" : "val-neg"}`;

  document.getElementById("hudMaxDd").textContent = `${fmtNum(st.maxDrawdownPct, 2)}%`;
  document.getElementById("hudStatusNote").textContent = st.finished
    ? zh
      ? `已揭晓: ${ep.reveal.period_label}`
      : `Revealed: ${ep.reveal.period_label}`
    : t("hud_blind_mode");

  const targetPct = Math.round(st.targetAlloc * 100);
  const actualPct = st.stepIndex === 0 ? targetPct : Math.round(st.currentAlloc * 100);
  const allocDriftDiff = Math.abs(actualPct - targetPct);
  document.getElementById("hudAlloc").textContent =
    allocDriftDiff >= 1
      ? `${actualPct}% / ${100 - actualPct}% (${zh ? "目标" : "Tgt"} ${targetPct}%)`
      : `${actualPct}% / ${100 - actualPct}%`;

  const rateRegimeLabel = (y2) => {
    if (!Number.isFinite(y2)) return zh ? "利率区间: --" : "Rate Regime: --";
    if (y2 < 1.5) return zh ? "利率体制: 低利率" : "Rate Regime: Low";
    if (y2 <= 3.5) return zh ? "利率体制: 中性" : "Rate Regime: Mid";
    return zh ? "利率体制: 高利率" : "Rate Regime: High";
  };
  document.getElementById("hudCashRate").textContent = state.engine.useRiskFreeCash
    ? st.finished
      ? `2Y: ${fmtNum(cur.y2, 2)}%`
      : rateRegimeLabel(cur.y2)
    : zh
      ? "现金收益: 0%"
      : "Cash: 0.00%";
  document.getElementById("hudTxCost").textContent = fmtMoney(st.totalTxCost);
  document.getElementById("hudTrades").textContent = `${st.rebalanceCount} ${zh ? "次调仓" : "rebalances"}`;
  document.getElementById("hudProgress").textContent = `W${st.stepIndex} / ${st.totalSteps}`;
  document.getElementById("hudProgressPct").textContent = `${Math.round((st.stepIndex / st.totalSteps) * 100)}%`;

  document.getElementById("allocSlider").value = String(targetPct);
  document.getElementById("allocValueLabel").textContent = `${targetPct}%`;

  const stopAlert = document.getElementById("replayStopAlert");
  if (st.stopEvents.length > 0) {
    const lastStop = st.stopEvents[st.stopEvents.length - 1];
    stopAlert.textContent = zh
      ? `移动止损已于第 ${lastStop.stepIndex} 周触发（回撤 ${lastStop.drawdownPct}%），仓位自动清零至现金。`
      : `Trailing stop triggered at Week ${lastStop.stepIndex} (${lastStop.drawdownPct}% DD) — equity shifted to 0%.`;
    stopAlert.classList.add("visible");
  } else {
    stopAlert.classList.remove("visible");
  }

  document.getElementById("replayTelemetryStrip").innerHTML = [
    { label: zh ? "标准化指数" : "Indexed Price", val: fmtNum(cur.p, 1) },
    { label: "CBOE VIX", val: fmtNum(cur.vix, 1) },
    { label: "10Y - 2Y", val: fmtSigned(cur.yc, 0, " bps") },
    { label: "Baa - 10Y", val: `${fmtNum(cur.cs, 2)}%` },
    { label: zh ? "净流动性 4W" : "Net Liq 4W", val: fmtSigned(cur.nl4w, 2, "%") },
  ]
    .map(
      (item) => `<div class="telemetry-pill-box"><div class="label">${item.label}</div><div class="val">${item.val}</div></div>`
    )
    .join("");

  renderReplayChart(ep, st);

  if (st.finished) {
    stopAutoPlay();
    renderRevealScorecard(ep, st);
  }
}

function renderReplayChart(ep, st) {
  const svg = document.getElementById("replaySvg");
  const W = 740;
  const H = 340;
  const pad = { l: 48, r: 42, t: 18, midTop: 204, b: 24 };
  const plotW = W - pad.l - pad.r;
  const topH = 166;
  const botH = 98;
  const totalN = ep.steps.length - 1;
  const revealed = ep.steps.slice(0, st.stepIndex + 1);

  const xOf = (w) => pad.l + (w / totalN) * plotW;

  // Upper panel: Revealed Indexed Price (scale dynamically to revealed data so future range is NEVER leaked!)
  const prices = revealed.map((s) => s.p);
  let pMin = Math.min(...prices, 92);
  let pMax = Math.max(...prices, 108);
  const pPad = (pMax - pMin) * 0.1;
  pMin -= pPad;
  pMax += pPad;
  const yPrice = (p) => pad.t + (1 - (p - pMin) / (pMax - pMin)) * topH;

  // Lower panel: VIX (left) and 10Y-2Y (right)
  const vixArr = revealed.map((s) => s.vix);
  const vMin = 8;
  const vMax = Math.max(45, ...vixArr) * 1.06;
  const yVix = (v) => pad.midTop + (1 - (v - vMin) / (vMax - vMin)) * botH;

  const ycArr = revealed.map((s) => s.yc);
  const ycMin = Math.min(-60, ...ycArr) - 15;
  const ycMax = Math.max(120, ...ycArr) + 15;
  const yYc = (v) => pad.midTop + (1 - (v - ycMin) / (ycMax - ycMin)) * botH;

  const pricePts = revealed.map((s) => `${xOf(s.w).toFixed(1)},${yPrice(s.p).toFixed(1)}`).join(" ");
  const vixPts = revealed.map((s) => `${xOf(s.w).toFixed(1)},${yVix(s.vix).toFixed(1)}`).join(" ");
  const ycPts = revealed.map((s) => `${xOf(s.w).toFixed(1)},${yYc(s.yc).toFixed(1)}`).join(" ");

  // Subtle allocation bars along bottom of upper chart
  const barW = Math.max(2, plotW / totalN);
  const allocBars = st.allocHistory
    .map((alloc, i) => {
      const h = alloc * 26;
      return `<rect x="${(xOf(i) - barW / 2).toFixed(1)}" y="${(pad.t + topH - h).toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" fill="var(--accent)" opacity="0.16"/>`;
    })
    .join("");

  const stopLines = st.stopEvents
    .map((ev) => {
      const sx = xOf(ev.stepIndex);
      return `<line x1="${sx.toFixed(1)}" y1="${pad.t}" x2="${sx.toFixed(1)}" y2="${pad.t + topH}" stroke="var(--status-crimson)" stroke-width="1.4" stroke-dasharray="3 2"/>`;
    })
    .join("");

  const last = revealed[revealed.length - 1];
  const maskX = xOf(last.w);
  const maskW = Math.max(0, pad.l + plotW - maskX);

  let topGrid = "";
  for (let k = 0; k <= 3; k += 1) {
    const val = pMin + (k / 3) * (pMax - pMin);
    const y = yPrice(val);
    topGrid += `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${W - pad.r}" y2="${y.toFixed(1)}" stroke="var(--border-hairline)" stroke-width="1"/>`;
    topGrid += `<text x="${pad.l - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="var(--ink-muted)" font-family="var(--font-mono)" font-size="10">${Math.round(val)}</text>`;
  }

  const ycZeroY = yYc(0);

  svg.innerHTML = `
    ${topGrid}
    <rect x="${maskX.toFixed(1)}" y="${pad.t}" width="${maskW.toFixed(1)}" height="${topH}" fill="var(--bg-subtle)" opacity="0.55"/>
    <line x1="${pad.l}" y1="${yPrice(100).toFixed(1)}" x2="${W - pad.r}" y2="${yPrice(100).toFixed(1)}" stroke="var(--border-strong)" stroke-dasharray="3 3" stroke-width="1"/>
    ${allocBars}
    ${stopLines}
    <polyline points="${pricePts}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="${xOf(last.w).toFixed(1)}" cy="${yPrice(last.p).toFixed(1)}" r="4.5" fill="var(--accent)" stroke="var(--bg-surface)" stroke-width="1.5"/>

    <line x1="${pad.l}" y1="${pad.midTop}" x2="${W - pad.r}" y2="${pad.midTop}" stroke="var(--border-hairline)"/>
    <line x1="${pad.l}" y1="${pad.midTop + botH}" x2="${W - pad.r}" y2="${pad.midTop + botH}" stroke="var(--border-hairline)"/>
    <rect x="${maskX.toFixed(1)}" y="${pad.midTop}" width="${maskW.toFixed(1)}" height="${botH}" fill="var(--bg-subtle)" opacity="0.55"/>
    ${
      ycMin < 0 && ycMax > 0
        ? `<line x1="${pad.l}" y1="${ycZeroY.toFixed(1)}" x2="${W - pad.r}" y2="${ycZeroY.toFixed(1)}" stroke="var(--status-crimson)" stroke-dasharray="3 3" stroke-width="1" opacity="0.65"/>`
        : ""
    }
    <polyline points="${vixPts}" fill="none" stroke="var(--status-amber)" stroke-width="1.7" stroke-linejoin="round"/>
    <polyline points="${ycPts}" fill="none" stroke="var(--status-emerald)" stroke-width="1.5" stroke-linejoin="round"/>
    <text x="${pad.l - 6}" y="${pad.midTop + 10}" text-anchor="end" fill="var(--status-amber)" font-family="var(--font-mono)" font-size="9">VIX ${Math.round(vMax)}</text>
    <text x="${pad.l - 6}" y="${pad.midTop + botH}" text-anchor="end" fill="var(--status-amber)" font-family="var(--font-mono)" font-size="9">${vMin}</text>
    <text x="${W - pad.r + 6}" y="${pad.midTop + 10}" text-anchor="start" fill="var(--status-emerald)" font-family="var(--font-mono)" font-size="9">${Math.round(ycMax)}</text>
    <text x="${W - pad.r + 6}" y="${pad.midTop + botH}" text-anchor="start" fill="var(--status-emerald)" font-family="var(--font-mono)" font-size="9">${Math.round(ycMin)}</text>
    <text x="${pad.l}" y="${H - 6}" fill="var(--ink-muted)" font-family="var(--font-mono)" font-size="10">W0</text>
    <text x="${W - pad.r}" y="${H - 6}" text-anchor="end" fill="var(--ink-muted)" font-family="var(--font-mono)" font-size="10">W${totalN}</text>
  `;
}

function renderRevealScorecard(ep, st) {
  const card = state.engine.getScorecard();
  const zh = state.lang === "zh";
  const panel = document.getElementById("replayRevealPanel");
  panel.classList.add("visible");

  document.getElementById("revealPeriodTag").textContent = `${zh ? "真实历史揭晓" : "HISTORICAL REVEAL"} · ${ep.reveal.period_label}`;
  document.getElementById("revealTitle").textContent = zh ? ep.reveal.title_zh : ep.reveal.title_en;
  document.getElementById("revealSummary").textContent = zh ? ep.reveal.summary_zh : ep.reveal.summary_en;
  document.getElementById("revealLessons").innerHTML = (zh ? ep.reveal.key_lessons_zh : ep.reveal.key_lessons_en)
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");

  renderDualEquitySvg("scorecardSvg", st.equityCurve, st.bhCurve, ep.steps.map((s) => s.d), 920, 260, false);

  const dispPinPct = Math.max(4, Math.min(96, ((card.dispositionIndex + 1) / 2) * 100));
  const dispText =
    card.dispositionLabel === "disposition_prone"
      ? zh
        ? "偏处置效应（过早止盈 / 亏损扛单）"
        : "Disposition-Prone (sold winners / held losers)"
      : card.dispositionLabel === "loss_cutting_disciplined"
        ? zh
          ? "纪律截亏（及时止损 / 让盈利奔跑）"
          : "Disciplined Trend / Loss-Cutting"
        : zh
          ? "中性均衡"
          : "Neutral / Balanced";

  const metricsEl = document.getElementById("scorecardMetrics");
  metricsEl.innerHTML = `
    <div class="score-card">
      <div class="lab-label">${zh ? "累计收益 vs 买入持有" : "Total Return vs B&H"}</div>
      <div class="gauge-val ${card.userStats.totalReturn >= 0 ? "val-pos" : "val-neg"}" style="margin-top:6px;">${fmtSigned(card.userStats.totalReturn * 100, 2, "%")}</div>
      <div class="gauge-sub" style="margin-top:4px;">B&amp;H: ${fmtSigned(card.benchmarkStats.totalReturn * 100, 2, "%")} · ${zh ? "超额" : "Excess"}: ${fmtSigned(card.excessReturn * 100, 2, "%")}</div>
    </div>
    <div class="score-card">
      <div class="lab-label">${zh ? "最大回撤 & 风险控制" : "Max Drawdown & Sharpe"}</div>
      <div class="gauge-val" style="margin-top:6px;">${fmtNum(card.userStats.maxDrawdown * 100, 2)}%</div>
      <div class="gauge-sub" style="margin-top:4px;">B&amp;H DD: ${fmtNum(card.benchmarkStats.maxDrawdown * 100, 2)}% · Sharpe ${fmtNum(card.userStats.sharpe, 2)} vs ${fmtNum(card.benchmarkStats.sharpe, 2)}</div>
    </div>
    <div class="score-card">
      <div class="lab-label">${zh ? "风控纪律评级" : "Risk Discipline Grade"}</div>
      <div style="display:flex; align-items:baseline; gap:10px; margin-top:6px;">
        <span class="score-grade">${card.disciplineGrade}</span>
        <span class="tabular" style="font-size:0.9rem; color:var(--ink-secondary);">${card.disciplineScore} / 100</span>
      </div>
      <div class="gauge-sub" style="margin-top:4px;">${zh ? "交易成本" : "Tx Cost"}: ${fmtMoney(card.totalTxCost)} · ${zh ? "换手" : "Turnover"} ${fmtNum(card.totalTurnover, 2)}x${
        card.lowParticipationCapped
          ? zh
            ? " · 低参与度封顶 (≤55)"
            : " · Low-participation cap (≤55)"
          : ""
      }</div>
    </div>
    <div class="score-card">
      <div class="lab-label">${zh ? "处置效应指数 (-1 到 +1)" : "Disposition Effect Index"}</div>
      <div class="gauge-val" style="margin-top:6px;">${fmtSigned(card.dispositionIndex, 2)}</div>
      <div class="meter-bar"><span class="meter-pin" style="left:${dispPinPct.toFixed(1)}%"></span></div>
      <div class="gauge-sub">${escapeHtml(dispText)} (${card.dispositionBreakdown.gainReductions}G / ${card.dispositionBreakdown.lossReductions}L)</div>
    </div>
    <div class="score-card">
      <div class="lab-label">${zh ? "事后半凯利参考（不计入扣分）" : "Ex-Post Half-Kelly Ref (Unpenalized)"}</div>
      <div class="gauge-val" style="margin-top:6px;">${fmtSigned(card.kellyDeviation * 100, 1, "%")}</div>
      <div class="gauge-sub" style="margin-top:4px;">${zh ? "平均仓位" : "Avg Alloc"} ${fmtNum(card.avgAllocation * 100, 1)}% vs ${zh ? "事后半凯利" : "Ex-Post Half-Kelly"} ${fmtNum(card.kellyOptimalHalf * 100, 1)}%</div>
    </div>
    <div class="score-card">
      <div class="lab-label">${zh ? "执行与止损统计" : "Execution Summary"}</div>
      <div class="gauge-val" style="margin-top:6px;">${card.rebalanceCount} ${zh ? "次调仓" : "Trades"}</div>
      <div class="gauge-sub" style="margin-top:4px;">${zh ? "止损触发" : "Stop Triggers"}: ${card.stopTriggers} · ${zh ? "回撤减免" : "DD Saved"}: ${fmtSigned(card.drawdownSaved * 100, 1, "%")}</div>
    </div>
  `;

  const copyBtn = document.getElementById("copyScorecardBtn");
  copyBtn.onclick = () => {
    const summary = [
      `InvestLearning Blind Crisis Replay — ${ep.reveal.title_en} (${ep.reveal.period_label})`,
      `Grade: ${card.disciplineGrade} (${card.disciplineScore}/100)`,
      `Portfolio Return: ${fmtSigned(card.userStats.totalReturn * 100, 2, "%")} vs Buy & Hold: ${fmtSigned(card.benchmarkStats.totalReturn * 100, 2, "%")}`,
      `Max Drawdown: ${fmtNum(card.userStats.maxDrawdown * 100, 2)}% vs B&H: ${fmtNum(card.benchmarkStats.maxDrawdown * 100, 2)}%`,
      `Sharpe: ${fmtNum(card.userStats.sharpe, 2)} | Disposition Index: ${fmtSigned(card.dispositionIndex, 2)} | Half-Kelly Dev: ${fmtSigned(card.kellyDeviation * 100, 1, "%")}`,
      `Source: Public Federal Reserve (FRED) historical data. Educational only.`,
    ].join("\n");
    navigator.clipboard?.writeText(summary).then(
      () => {
        copyBtn.textContent = zh ? "已复制到剪贴板" : "Copied";
        setTimeout(() => {
          copyBtn.textContent = t("btn_copy_sc");
        }, 1800);
      },
      () => {}
    );
  };
}

/* ============================================================================
   SHARED DUAL EQUITY + DRAWDOWN SVG RENDERER
   ============================================================================ */

function renderDualEquitySvg(svgId, stratCurve, bhCurve, dates, W, H, includeDrawdown) {
  const svg = document.getElementById(svgId);
  if (!svg || stratCurve.length < 2) return;
  const pad = { l: 58, r: 18, t: 16, b: 24 };
  const plotW = W - pad.l - pad.r;
  const n = stratCurve.length - 1;
  const xOf = (i) => pad.l + (i / n) * plotW;

  const eqH = includeDrawdown ? Math.round((H - pad.t - pad.b - 24) * 0.64) : H - pad.t - pad.b;
  const ddTop = pad.t + eqH + 22;
  const ddH = H - ddTop - pad.b;

  const allEq = [...stratCurve, ...bhCurve];
  let eMin = Math.min(...allEq);
  let eMax = Math.max(...allEq);
  const ePad = Math.max(1, (eMax - eMin) * 0.08);
  eMin = Math.max(0, eMin - ePad);
  eMax += ePad;
  const yEq = (v) => pad.t + (1 - (v - eMin) / (eMax - eMin)) * eqH;

  const sPts = stratCurve.map((v, i) => `${xOf(i).toFixed(1)},${yEq(v).toFixed(1)}`).join(" ");
  const bPts = bhCurve.map((v, i) => `${xOf(i).toFixed(1)},${yEq(v).toFixed(1)}`).join(" ");

  let grid = "";
  for (let k = 0; k <= 3; k += 1) {
    const val = eMin + (k / 3) * (eMax - eMin);
    const y = yEq(val);
    grid += `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${W - pad.r}" y2="${y.toFixed(1)}" stroke="var(--border-hairline)"/>`;
    grid += `<text x="${pad.l - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="var(--ink-muted)" font-family="var(--font-mono)" font-size="10">$${Math.round(val / 1000)}k</text>`;
  }

  let ddSvg = "";
  if (includeDrawdown) {
    const sDd = computeDrawdownSeries(stratCurve).series;
    const bDd = computeDrawdownSeries(bhCurve).series;
    const minDd = Math.min(-0.1, ...sDd, ...bDd) * 1.08;
    const yDd = (v) => ddTop + (v / minDd) * ddH;
    const sDdPts = sDd.map((v, i) => `${xOf(i).toFixed(1)},${yDd(v).toFixed(1)}`).join(" ");
    const bDdPts = bDd.map((v, i) => `${xOf(i).toFixed(1)},${yDd(v).toFixed(1)}`).join(" ");
    const sDdArea = `${pad.l},${ddTop} ${sDdPts} ${(pad.l + plotW).toFixed(1)},${ddTop}`;
    ddSvg = `
      <line x1="${pad.l}" y1="${ddTop}" x2="${W - pad.r}" y2="${ddTop}" stroke="var(--border-strong)"/>
      <line x1="${pad.l}" y1="${ddTop + ddH}" x2="${W - pad.r}" y2="${ddTop + ddH}" stroke="var(--border-hairline)"/>
      <polygon points="${sDdArea}" fill="var(--status-crimson)" opacity="0.16"/>
      <polyline points="${bDdPts}" fill="none" stroke="var(--ink-muted)" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.8"/>
      <polyline points="${sDdPts}" fill="none" stroke="var(--status-crimson)" stroke-width="1.6"/>
      <text x="${pad.l - 6}" y="${ddTop + 9}" text-anchor="end" fill="var(--ink-muted)" font-family="var(--font-mono)" font-size="9">0%</text>
      <text x="${pad.l - 6}" y="${ddTop + ddH}" text-anchor="end" fill="var(--status-crimson)" font-family="var(--font-mono)" font-size="9">${Math.round(minDd * 100)}%</text>
    `;
  }

  const startLabel = dates[0] || "Start";
  const endLabel = dates[dates.length - 1] || "End";

  svg.innerHTML = `
    ${grid}
    <polyline points="${bPts}" fill="none" stroke="var(--ink-muted)" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.85"/>
    <polyline points="${sPts}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round"/>
    ${ddSvg}
    <text x="${pad.l}" y="${H - 6}" fill="var(--ink-muted)" font-family="var(--font-mono)" font-size="10">${escapeHtml(startLabel)}</text>
    <text x="${W - pad.r}" y="${H - 6}" text-anchor="end" fill="var(--ink-muted)" font-family="var(--font-mono)" font-size="10">${escapeHtml(endLabel)}</text>
  `;
}

/* ============================================================================
   TAB 3: ZERO-SERVER PYODIDE REAL-DATA BACKTEST LAB
   ============================================================================ */

function withTimeout(promise, ms, label) {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s.`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function loadPyodideScript() {
  if (typeof window.loadPyodide === "function") return Promise.resolve();
  const loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-pyodide-loader="1"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load Pyodide CDN script.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = `${PYODIDE_CDN_BASE}pyodide.js`;
    script.async = true;
    script.dataset.pyodideLoader = "1";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Unable to load ${PYODIDE_CDN_BASE}pyodide.js (offline or blocked).`));
    document.head.appendChild(script);
  });
  return withTimeout(loadPromise, PYODIDE_SCRIPT_TIMEOUT_MS, "Pyodide CDN script load");
}

async function ensurePyodide(setStatus) {
  if (state.pyodide) return state.pyodide;
  if (!state.pyodidePromise) {
    state.pyodidePromise = withTimeout(
      (async () => {
        setStatus("Loading Pyodide WASM runtime (~12 MB cached by browser)...");
        await loadPyodideScript();
        setStatus("Initializing Python WebAssembly VM...");
        const py = await window.loadPyodide({ indexURL: PYODIDE_CDN_BASE });
        setStatus("Loading numpy & pandas scientific packages...");
        await py.loadPackage(["numpy", "pandas"]);
        state.pyodide = py;
        return py;
      })(),
      PYODIDE_INIT_TIMEOUT_MS,
      "Pyodide runtime initialization"
    ).catch((err) => {
      state.pyodidePromise = null;
      throw err;
    });
  }
  return state.pyodidePromise;
}

function getBacktestRows() {
  if (state.btCustomCsv) return state.btCustomCsv;
  return state.macro.series.map((r) => ({
    date: r.d,
    close: r.ndx,
    net_liquidity: r.nl,
    nl_4w_pct: r.nl4w,
    yield_spread_bps: r.yc,
    dgs10: r.y10,
    dgs2: r.y2,
    vix: r.vix,
    credit_spread: r.cs,
    hy_oas: r.hy ?? null,
    dxy: r.dxy ?? null,
  }));
}

function parseUserCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 15) throw new Error("CSV must have a header and at least 14 data rows.");
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const dateIdx = headers.findIndex((h) => h === "date" || h === "observation_date" || h === "time");
  const closeIdx = headers.findIndex((h) => h === "close" || h === "price" || h === "adj close" || h === "value");
  if (dateIdx < 0 || closeIdx < 0) {
    throw new Error("CSV must contain 'date' (or 'observation_date') and 'close' (or 'price'/'value') columns.");
  }
  const macroIdx = Object.fromEntries(MACRO_COLUMNS.map((col) => [col, headers.indexOf(col)]));
  const hasAnyMacro = MACRO_COLUMNS.some((col) => macroIdx[col] >= 0);

  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(",");
    const d = (cols[dateIdx] || "").trim();
    const c = Number((cols[closeIdx] || "").trim());
    if (!d || !Number.isFinite(c) || c <= 0) continue;
    const row = { date: d, close: c };
    for (const col of MACRO_COLUMNS) {
      const idx = macroIdx[col];
      if (idx >= 0) {
        const v = Number((cols[idx] || "").trim());
        row[col] = Number.isFinite(v) ? v : null;
      } else {
        row[col] = null;
      }
    }
    rows.push(row);
  }
  if (rows.length < 15) throw new Error("Fewer than 15 valid positive price rows parsed from CSV.");
  return { rows, hasAnyMacro };
}

function renderBacktestBaselinePreview() {
  const rows = getBacktestRows();
  const dates = rows.map((r) => r.date);
  const periodsPerYear = state.btCustomCsv ? detectPeriodsPerYear(dates) : 52;
  const base = rows[0].close;
  const bhCurve = rows.map((r) => (r.close / base) * 100000);
  const bhStats = computePerformanceStats(bhCurve, periodsPerYear, 0);
  const zh = state.lang === "zh";
  const pendingMsg = zh
    ? "待运行 — 请点击「运行 Python 回测」后生成实测审计结论。"
    : "Pending — click Run Python Backtest to compute live audit results.";
  renderBacktestOutput({
    previewOnly: true,
    dates,
    periodsPerYear,
    stratCurve: bhCurve,
    bhCurve,
    stratStats: null,
    bhStats,
    annualizedTurnover: 0,
    costDragPct: 0,
    audits: [
      { id: "lookahead", status: "pending", reason: pendingMsg },
      { id: "turnover", status: "pending", reason: pendingMsg },
      { id: "drawdown", status: "pending", reason: pendingMsg },
      { id: "realism", status: "pending", reason: pendingMsg },
    ],
  });
}

async function runPyodideBacktest() {
  if (state.btRunning) return;
  const code = document.getElementById("btCodeEditor").value;
  const costBps = Math.max(0, Math.min(200, Number(document.getElementById("btCostBps").value) || 10));
  const statusEl = document.getElementById("btRuntimeStatus");
  const consoleEl = document.getElementById("btConsole");
  const runBtn = document.getElementById("btRunBtn");

  const setStatus = (msg) => {
    statusEl.textContent = msg;
  };

  state.btRunning = true;
  runBtn.disabled = true;
  const t0 = performance.now();

  try {
    const py = await ensurePyodide(setStatus);
    const rows = getBacktestRows();
    const dates = rows.map((r) => r.date);
    const periodsPerYear = state.btCustomCsv ? detectPeriodsPerYear(dates) : 52;
    const strippedCode = stripPythonComments(code);
    const codeHasExplicitLag = /\.shift\(\s*[1-9]\d*\s*\)/.test(strippedCode);

    // Warn clearly if custom CSV lacks macro columns referenced by the strategy code
    const missingMacroWarnings = [];
    if (state.btCustomCsv) {
      for (const col of MACRO_COLUMNS) {
        const colUsed = new RegExp(`["']${col}["']`).test(strippedCode);
        const colMissing = rows.every((r) => r[col] === null || r[col] === undefined);
        if (colUsed && colMissing) {
          missingMacroWarnings.push(col);
        }
      }
    }

    setStatus(`Executing Python backtest on ${rows.length} rows (${periodsPerYear}/yr)...`);

    py.globals.set("__ROWS_JSON__", JSON.stringify(rows));
    py.globals.set("__USER_CODE__", code);
    py.globals.set("__COST_BPS__", costBps);
    py.globals.set("__PERIODS_PER_YEAR__", periodsPerYear);
    py.globals.set("__CODE_HAS_EXPLICIT_LAG__", codeHasExplicitLag);

    const jsonOut = await py.runPythonAsync(`
import io, json, contextlib
import numpy as np
import pandas as pd

df = pd.DataFrame(json.loads(__ROWS_JSON__))
df["close"] = pd.to_numeric(df["close"], errors="coerce")
for _mc in ["net_liquidity", "nl_4w_pct", "yield_spread_bps", "dgs10", "dgs2", "vix", "credit_spread", "hy_oas", "dxy"]:
    if _mc in df.columns:
        df[_mc] = pd.to_numeric(df[_mc], errors="coerce")
    else:
        df[_mc] = np.nan

COST_BPS = float(__COST_BPS__)
PERIODS_PER_YEAR = float(__PERIODS_PER_YEAR__)
CODE_HAS_EXPLICIT_LAG = bool(__CODE_HAS_EXPLICIT_LAG__)

ns = {"df": df, "np": np, "pd": pd, "COST_BPS": COST_BPS, "PERIODS_PER_YEAR": PERIODS_PER_YEAR}
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    exec(__USER_CODE__, ns)

enforced_lag = False
if "position" in ns:
    raw_pos = pd.Series(ns["position"], index=df.index).astype(float)
    if not CODE_HAS_EXPLICIT_LAG:
        raw_pos = raw_pos.shift(1)
        enforced_lag = True
elif "signal" in ns:
    raw_pos = pd.Series(ns["signal"], index=df.index).astype(float).shift(1)
else:
    raise ValueError("Strategy must assign a pandas Series named \`position\` (shifted) or \`signal\` (engine-shifted).")

clipped_short = bool((raw_pos.dropna() < -1e-9).any())
clipped_leverage = bool((raw_pos.dropna() > 1.0 + 1e-9).any())
pos = raw_pos.clip(0.0, 1.0).fillna(0.0)

ret = df["close"].pct_change().fillna(0.0)
if df["dgs2"].notna().any():
    rf_period = (df["dgs2"].astype(float).clip(lower=0.0) / 100.0 / PERIODS_PER_YEAR).shift(1).fillna(0.0)
else:
    rf_period = pd.Series(0.0, index=df.index)

turnover = pos.diff().abs().fillna(pos.abs())
tx_cost = turnover * (COST_BPS / 10000.0)

strat_ret = pos * ret + (1.0 - pos) * rf_period - tx_cost
strat_eq = 100000.0 * (1.0 + strat_ret).cumprod()
bh_eq = 100000.0 * (1.0 + ret).cumprod()

ann_turnover = float(turnover.mean() * PERIODS_PER_YEAR)
cost_drag_pct = float(tx_cost.sum() * 100.0)
rf_list = [float(x) for x in rf_period.iloc[1:].tolist()]
avg_rf_annual = float(np.mean(rf_list) * PERIODS_PER_YEAR) if len(rf_list) > 0 else 0.0

json.dumps({
    "dates": df["date"].astype(str).tolist(),
    "stratCurve": [round(float(x), 2) for x in strat_eq.tolist()],
    "bhCurve": [round(float(x), 2) for x in bh_eq.tolist()],
    "rfSeries": rf_list,
    "avgRfAnnual": round(avg_rf_annual, 6),
    "annualizedTurnover": round(ann_turnover, 3),
    "costDragPct": round(cost_drag_pct, 3),
    "enforcedLag": enforced_lag,
    "clippedShort": clipped_short,
    "clippedLeverage": clipped_leverage,
    "stdout": buf.getvalue(),
})
`);

    const parsed = JSON.parse(jsonOut);
    const stratStats = computePerformanceStats(
      parsed.stratCurve,
      periodsPerYear,
      parsed.avgRfAnnual,
      parsed.rfSeries
    );
    const bhStats = computePerformanceStats(
      parsed.bhCurve,
      periodsPerYear,
      parsed.avgRfAnnual,
      parsed.rfSeries
    );
    const audits = auditBacktestCode(code, {
      annualizedTurnover: parsed.annualizedTurnover,
      costDragPct: parsed.costDragPct,
      maxDrawdown: stratStats.maxDrawdown,
      sharpe: stratStats.sharpe,
      periods: stratStats.periods,
      periodsPerYear,
      enforcedLag: parsed.enforcedLag,
    });

    const result = {
      previewOnly: false,
      dates: parsed.dates,
      periodsPerYear,
      stratCurve: parsed.stratCurve,
      bhCurve: parsed.bhCurve,
      stratStats,
      bhStats,
      annualizedTurnover: parsed.annualizedTurnover,
      costDragPct: parsed.costDragPct,
      avgRfAnnual: parsed.avgRfAnnual,
      enforcedLag: parsed.enforcedLag,
      clippedShort: parsed.clippedShort,
      clippedLeverage: parsed.clippedLeverage,
      audits,
    };
    state.lastBacktestResult = result;
    renderBacktestOutput(result);

    const notices = [];
    if (missingMacroWarnings.length > 0) {
      notices.push(
        `[WARNING] Custom CSV has no macro column(s): ${missingMacroWarnings.join(", ")} (filled as NaN, rf=0). Macro presets require FRED data or matching CSV columns.`
      );
    }
    if (parsed.enforcedLag) {
      notices.push(
        "[ANTI-LOOKAHEAD] Unshifted 'position' detected without .shift(1); engine enforced a 1-bar causal execution lag."
      );
    }
    if (parsed.clippedShort || parsed.clippedLeverage) {
      const bounds = [parsed.clippedShort ? "< 0 (short)" : "", parsed.clippedLeverage ? "> 1 (leverage)" : ""]
        .filter(Boolean)
        .join(" and ");
      notices.push(`[NOTICE] Strategy output contained ${bounds}; long-only [0.0, 1.0] clipping was applied.`);
    }

    const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
    setStatus(`Pyodide complete in ${elapsed}s (${rows.length} rows @ ${periodsPerYear}/yr, ${costBps} bps, avg rf ${(parsed.avgRfAnnual * 100).toFixed(2)}%)`);
    consoleEl.textContent =
      (parsed.stdout ? `${parsed.stdout.trim()}\n` : "") +
      (notices.length > 0 ? `${notices.join("\n")}\n` : "") +
      `[OK] Backtest executed in ${elapsed}s · Final Strategy Equity: ${fmtMoney(parsed.stratCurve[parsed.stratCurve.length - 1])} vs B&H ${fmtMoney(parsed.bhCurve[parsed.bhCurve.length - 1])}`;
  } catch (err) {
    setStatus("Pyodide execution error");
    consoleEl.textContent = `[ERROR] ${err.message || String(err)}`;
  } finally {
    state.btRunning = false;
    runBtn.disabled = false;
  }
}

function renderBacktestOutput(res) {
  const zh = state.lang === "zh";
  const titles = {
    lookahead: zh ? "防未来函数校验" : "Anti-Lookahead Check",
    turnover: zh ? "换手与费率损耗" : "Turnover & Cost Drag",
    drawdown: zh ? "最大回撤风险" : "Max Drawdown Risk",
    realism: zh ? "统计显著与过拟合" : "Statistical Realism",
  };
  const dotCls = {
    pass: "status-dot",
    warn: "status-dot status-dot-amber",
    fail: "status-dot status-dot-crimson",
    pending: "status-dot status-dot-muted",
  };

  document.getElementById("btAuditGrid").innerHTML = res.audits
    .map(
      (a) => `
      <div class="audit-card">
        <div class="audit-head">
          <span class="${dotCls[a.status] || "status-dot"}" ${a.status === "pending" ? 'style="background:var(--ink-muted);opacity:0.55;"' : ""} aria-hidden="true"></span>
          <span>${escapeHtml(titles[a.id] || a.id)}</span>
        </div>
        <p class="audit-reason">${escapeHtml(a.reason)}</p>
      </div>`
    )
    .join("");

  renderDualEquitySvg("btChartsSvg", res.stratCurve, res.bhCurve, res.dates, 580, 300, true);

  const s = res.stratStats;
  const b = res.bhStats;
  const rows = [
    [zh ? "总收益率" : "Total Return", s ? fmtSigned(s.totalReturn * 100, 1, "%") : "Run Pyodide", fmtSigned(b.totalReturn * 100, 1, "%")],
    [zh ? "年化复合收益 (CAGR)" : "CAGR", s ? fmtSigned(s.cagr * 100, 2, "%") : "--", fmtSigned(b.cagr * 100, 2, "%")],
    [zh ? "年化波动率" : "Annualized Volatility", s ? `${fmtNum(s.annualizedVol * 100, 2)}%` : "--", `${fmtNum(b.annualizedVol * 100, 2)}%`],
    [zh ? "夏普比率 (Sharpe)" : "Sharpe Ratio", s ? fmtNum(s.sharpe, 2) : "--", fmtNum(b.sharpe, 2)],
    [zh ? "索提诺比率 (Sortino)" : "Sortino Ratio", s ? fmtNum(s.sortino, 2) : "--", fmtNum(b.sortino, 2)],
    [zh ? "最大回撤 (Max DD)" : "Max Drawdown", s ? `${fmtNum(s.maxDrawdown * 100, 2)}%` : "--", `${fmtNum(b.maxDrawdown * 100, 2)}%`],
    [zh ? "卡玛比率 (Calmar)" : "Calmar Ratio", s ? fmtNum(s.calmar, 2) : "--", fmtNum(b.calmar, 2)],
    [zh ? "年化换手率" : "Annualized Turnover", s ? `${fmtNum(res.annualizedTurnover, 2)}x` : "--", "0.00x"],
    [zh ? "累计成本拖累" : "Cumulative Cost Drag", s ? `${fmtNum(res.costDragPct, 2)}%` : "--", "0.00%"],
  ];

  document.getElementById("btPerfBody").innerHTML = rows
    .map(([k, v1, v2]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v1)}</td><td>${escapeHtml(v2)}</td></tr>`)
    .join("");
}

/* ============================================================================
   WIRE EVENTS & INITIALIZE
   ============================================================================ */

function bindEvents() {
  document.getElementById("themeToggleBtn").addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("investlearning_theme", next);
    } catch (_) {}
    syncThemeIcon();
  });

  document.getElementById("langToggleBtn").addEventListener("click", () => {
    state.lang = state.lang === "en" ? "zh" : "en";
    applyTranslations();
  });

  document.querySelectorAll(".lab-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll("[data-nav-tab]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      switchTab(a.dataset.navTab);
    });
  });
  window.addEventListener("hashchange", () => {
    const h = window.location.hash.replace("#", "");
    if (["radar", "replay", "backtest"].includes(h)) switchTab(h);
  });

  // Tab 1 controls
  document.getElementById("radarDateSlider").addEventListener("input", (e) => {
    state.radarIdx = Number(e.target.value);
    document.querySelectorAll("[data-radar-jump]").forEach((b) => b.classList.remove("active"));
    renderRadar();
  });
  document.querySelectorAll("[data-radar-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.radarJump;
      const rows = state.macro.series;
      if (target === "latest") {
        state.radarIdx = rows.length - 1;
      } else {
        const found = rows.findIndex((r) => r.d >= target);
        state.radarIdx = found >= 52 ? found : rows.length - 1;
      }
      document.querySelectorAll("[data-radar-jump]").forEach((b) => b.classList.toggle("active", b === btn));
      renderRadar();
    });
  });
  document.querySelectorAll("[data-radar-window]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.radarWindow = btn.dataset.radarWindow;
      document.querySelectorAll("[data-radar-window]").forEach((b) => b.classList.toggle("active", b === btn));
      renderRadar();
    });
  });
  document.querySelectorAll("[data-radar-metric]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.radarMetric = btn.dataset.radarMetric;
      document.querySelectorAll("[data-radar-metric]").forEach((b) => b.classList.toggle("active", b === btn));
      renderRadarChart();
    });
  });

  // Tab 2 controls
  const updateAllocHudPreview = (pct) => {
    const st = state.engine.getState();
    const actualPct = st.stepIndex === 0 ? pct : Math.round(st.currentAlloc * 100);
    const zh = state.lang === "zh";
    document.getElementById("hudAlloc").textContent =
      Math.abs(actualPct - pct) >= 1
        ? `${actualPct}% / ${100 - actualPct}% (${zh ? "目标" : "Tgt"} ${pct}%)`
        : `${actualPct}% / ${100 - actualPct}%`;
  };
  const allocSlider = document.getElementById("allocSlider");
  allocSlider.addEventListener("input", () => {
    const pct = Number(allocSlider.value);
    document.getElementById("allocValueLabel").textContent = `${pct}%`;
    state.engine.setAllocation(pct / 100);
    updateAllocHudPreview(pct);
  });
  document.querySelectorAll("[data-quick-alloc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pct = Number(btn.dataset.quickAlloc);
      allocSlider.value = String(pct);
      document.getElementById("allocValueLabel").textContent = `${pct}%`;
      state.engine.setAllocation(pct / 100);
      updateAllocHudPreview(pct);
    });
  });
  document.getElementById("trailingStopSelect").addEventListener("change", (e) => {
    const v = Number(e.target.value);
    state.engine.setTrailingStop(v > 0 ? v : null);
  });
  document.getElementById("cashYieldSelect").addEventListener("change", (e) => {
    state.engine.setUseRiskFreeCash(e.target.value === "1");
    renderReplay();
  });
  document.getElementById("step1Btn").addEventListener("click", () => {
    state.engine.step(1);
    renderReplay();
  });
  document.getElementById("step4Btn").addEventListener("click", () => {
    state.engine.step(4);
    renderReplay();
  });
  document.getElementById("autoPlayBtn").addEventListener("click", () => {
    if (state.autoTimer) {
      stopAutoPlay();
      return;
    }
    if (state.engine.isFinished()) return;
    document.getElementById("autoPlayBtn").textContent = t("btn_pause");
    state.autoTimer = setInterval(() => {
      state.engine.step(2);
      renderReplay();
      if (state.engine.isFinished()) stopAutoPlay();
    }, 180);
  });
  document.getElementById("finishReplayBtn").addEventListener("click", () => {
    stopAutoPlay();
    state.engine.step(500);
    renderReplay();
  });
  document.getElementById("resetReplayBtn").addEventListener("click", () => initReplayEpisode(state.episodeId));

  const copyLabLink = (btnEl) => {
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("lang", state.lang);
      u.hash = "#" + state.tab;
      navigator.clipboard?.writeText(u.toString()).then(() => {
        if (btnEl) {
          btnEl.textContent = I18N[state.lang].btn_copied;
          setTimeout(() => { btnEl.textContent = I18N[state.lang].btn_share; }, 1600);
        }
      }).catch(() => {});
    } catch {}
  };
  const shareBtn = document.getElementById("labShareBtn");
  if (shareBtn) {
    shareBtn.addEventListener("click", () => copyLabLink(shareBtn));
  }
  const mobShareBtn = document.getElementById("labMobileShareBtn");
  if (mobShareBtn) {
    mobShareBtn.addEventListener("click", (e) => {
      e.preventDefault();
      copyLabLink(mobShareBtn);
    });
  }

  // Tab 3 controls
  document.querySelectorAll("[data-bt-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.btPreset = btn.dataset.btPreset;
      document.querySelectorAll("[data-bt-preset]").forEach((b) => b.classList.toggle("active", b === btn));
      document.getElementById("btCodeEditor").value = STRATEGY_PRESETS[state.btPreset];
      renderBacktestBaselinePreview();
    });
  });
  document.getElementById("btResetCodeBtn").addEventListener("click", () => {
    document.getElementById("btCodeEditor").value = STRATEGY_PRESETS[state.btPreset];
    renderBacktestBaselinePreview();
  });
  document.getElementById("btRunBtn").addEventListener("click", runPyodideBacktest);
  document.getElementById("btCsvInput").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { rows, hasAnyMacro } = parseUserCsv(text);
      const detectedPpy = detectPeriodsPerYear(rows.map((r) => r.date));
      state.btCustomCsv = rows;
      state.btCustomName = file.name;
      state.btCustomHasMacro = hasAnyMacro;
      document.getElementById("btDataSourceBadge").textContent = `Custom CSV: ${file.name} (${rows.length} rows @ ${detectedPpy}/yr)`;
      document.getElementById("btUseFredBtn").style.display = "inline-flex";
      const macroNote = hasAnyMacro
        ? ""
        : " Note: CSV has no macro columns (filled as NaN, rf=0); macro presets require FRED data.";
      document.getElementById("btConsole").textContent = `Loaded local CSV "${file.name}" (${rows.length} rows @ ${detectedPpy}/yr: ${rows[0].date} -> ${rows[rows.length - 1].date}).${macroNote} Click "Run Python Backtest".`;
      renderBacktestBaselinePreview();
    } catch (err) {
      document.getElementById("btConsole").textContent = `[CSV ERROR] ${err.message}`;
    }
  });
  document.getElementById("btUseFredBtn").addEventListener("click", () => {
    state.btCustomCsv = null;
    state.btCustomName = null;
    state.btCustomHasMacro = true;
    document.getElementById("btCsvInput").value = "";
    document.getElementById("btUseFredBtn").style.display = "none";
    document.getElementById("btDataSourceBadge").textContent = `FRED Weekly (${state.macro.series.length}w NASDAQ Comp / IXIC + Macro)`;
    renderBacktestBaselinePreview();
  });
}

function showBootErrorBanner(err) {
  const existing = document.getElementById("labBootErrorBanner");
  if (existing) existing.remove();
  const banner = document.createElement("div");
  banner.id = "labBootErrorBanner";
  banner.setAttribute("role", "alert");
  banner.style.cssText =
    "max-width:1120px;margin:16px auto;padding:14px 18px;border-radius:8px;border:1px solid var(--status-crimson,#c0392b);background:rgba(192,57,43,0.1);color:var(--ink-primary,#1f1e1b);font-size:0.9rem;line-height:1.5;";
  banner.innerHTML = `<strong>Quant Lab failed to initialize:</strong> ${escapeHtml(err.message || String(err))}`;
  const anchor = document.querySelector("main") || document.body;
  anchor.prepend(banner);
}

async function boot() {
  syncThemeIcon();
  const params = new URLSearchParams(window.location.search);
  if (params.get("lang") === "zh") state.lang = "zh";

  bindEvents();

  const [macroRes, crisisRes] = await Promise.all([
    fetch("../data/macro-history.json"),
    fetch("../data/crisis-episodes.json"),
  ]);
  if (!macroRes.ok || !crisisRes.ok) {
    throw new Error(`Failed to fetch FRED datasets (HTTP ${macroRes.status} / ${crisisRes.status})`);
  }
  state.macro = await macroRes.json();
  state.crisis = await crisisRes.json();

  const meta = state.macro.meta.date_range;
  document.getElementById("datasetMetaStamp").textContent = `FRED ${meta.start} .. ${meta.end}`;
  document.getElementById("metaWeeksPill").textContent = `${meta.weeks} weekly obs`;
  document.getElementById("metaLatestPill").textContent = `Latest: ${meta.end}`;

  const slider = document.getElementById("radarDateSlider");
  slider.min = "52";
  slider.max = String(state.macro.series.length - 1);
  state.radarIdx = state.macro.series.length - 1;

  document.getElementById("btCodeEditor").value = STRATEGY_PRESETS[state.btPreset];
  document.getElementById("btDataSourceBadge").textContent = `FRED Weekly (${meta.weeks}w NASDAQ Comp / IXIC + Macro)`;

  initReplayEpisode(state.crisis.episodes[0].id);
  renderBacktestBaselinePreview();
  applyTranslations();

  const initialHash = window.location.hash.replace("#", "");
  if (["radar", "replay", "backtest"].includes(initialHash)) {
    switchTab(initialHash);
  }
}

boot().catch((err) => {
  console.error("Quant Lab initialization error:", err);
  showBootErrorBanner(err);
  const el = document.getElementById("btConsole");
  if (el) el.textContent = `[BOOT ERROR] ${err.message}`;
});
