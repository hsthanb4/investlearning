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
    var s = Object.assign({ ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueMs: now }, state || {});
    var day = 86400000;
    if (rating === "forgot") {
      s.lapses += 1;
      s.reps = 0;
      s.intervalDays = 1;
      s.ease = Math.max(1.3, Number((s.ease - 0.2).toFixed(2)));
    } else if (rating === "hard") {
      s.reps += 1;
      s.intervalDays = s.intervalDays ? Math.max(2, Math.round(s.intervalDays * 1.2)) : 2;
      s.ease = Math.max(1.3, Number((s.ease - 0.05).toFixed(2)));
    } else if (rating === "easy") {
      s.reps += 1;
      s.intervalDays = s.reps === 1 ? 3 : s.reps === 2 ? 7 : Math.round((s.intervalDays || 7) * s.ease);
      s.ease = Math.min(2.8, Number((s.ease + 0.05).toFixed(2)));
    } else {
      throw new Error("Invalid SRS rating: " + rating);
    }
    s.dueMs = now + s.intervalDays * day;
    return s;
  }

  function evaluateToy(toy, values, locale) {
    var isEn = locale === "en";
    var sliders = (toy && toy.sliders) || [];
    var score = 0;
    var maxW = 0;
    sliders.forEach(function (sl) {
      var v = values && values[sl.id] != null ? Number(values[sl.id]) : Number(sl.default || 0);
      var span = (Number(sl.max) - Number(sl.min)) || 1;
      var norm = clamp((v - Number(sl.min)) / span, 0, 1);
      var w = Number(sl.weight == null ? 1 : sl.weight);
      score += (norm * 2 - 1) * w;
      maxW += Math.abs(w);
    });
    var index = maxW ? clamp(score / maxW, -1, 1) : 0;
    var percent = Math.round((index + 1) * 50);
    var label = String((toy && toy.output_label) || "");
    var lowerBetter = /回撤|风险|波动|亏损|虚增|滑点|成本|偏差|倒挂|risk|drawdown|volatil|loss|slippage|cost|bias|invers|stress/i.test(label);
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
    return { index: index, percent: percent, state: state, tone: tone, lowerBetter: lowerBetter };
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
    ctx.fillText(isEn ? "INVESTLEARNING · A9 COGNITIVE DOJO" : "INVESTLEARNING · A9 实战认知道场", 64, 100);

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
    ctx.fillText("hsthanb4.github.io/investlearning · MIT Open-Source", 64, 594);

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
      '<section class="a9v2 a9v2-card a9v2-comic-section">' +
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

  function toyVisual(kind, r, values, sliders, locale) {
    var isEn = locale === "en";
    var p = r.percent;
    var s0 = sliders[0] ? clamp(((Number(values[sliders[0].id]) - Number(sliders[0].min)) / ((Number(sliders[0].max) - Number(sliders[0].min)) || 1)) * 100, 5, 100) : p;
    var s1 = sliders[1] ? clamp(((Number(values[sliders[1].id]) - Number(sliders[1].min)) / ((Number(sliders[1].max) - Number(sliders[1].min)) || 1)) * 100, 5, 100) : 100 - p;

    if (kind === "curve_bend") {
      var y1 = Math.round(98 - s0 * 0.72);
      var y2 = Math.round(78 - p * 0.35);
      var y3 = Math.round(96 - s1 * 0.72);
      var inverted = y3 > y1 + 4;
      return (
        '<svg class="a9v2-svg" viewBox="0 0 360 130" aria-hidden="true">' +
        '<line x1="20" y1="108" x2="340" y2="108" stroke="var(--a9v2-border-strong)" stroke-width="1.5"/>' +
        '<line x1="20" y1="20" x2="20" y2="108" stroke="var(--a9v2-border-strong)" stroke-width="1.5"/>' +
        '<path d="M28 ' + y1 + " Q180 " + y2 + " 332 " + y3 + '" fill="none" stroke="' + (inverted ? "var(--a9v2-warn)" : "var(--a9v2-green)") + '" stroke-width="4" stroke-linecap="round"/>' +
        '<circle cx="28" cy="' + y1 + '" r="6" fill="var(--a9v2-accent)"/>' +
        '<circle cx="332" cy="' + y3 + '" r="6" fill="' + (inverted ? "var(--a9v2-warn)" : "var(--a9v2-green)") + '"/>' +
        '<text x="26" y="124" font-size="11" fill="var(--a9v2-muted)">' + (isEn ? "Short / Near End" : "短端/左端") + "</text>" +
        '<text x="266" y="124" font-size="11" fill="var(--a9v2-muted)">' + (isEn ? "Long / Far End" : "长端/右端") + "</text>" +
        "</svg>"
      );
    }

    if (kind === "quadrant_clock") {
      var cx = Math.round(35 + s0 * 2.9);
      var cy = Math.round(115 - s1 * 0.95);
      return (
        '<svg class="a9v2-svg" viewBox="0 0 360 136" aria-hidden="true">' +
        '<rect x="180" y="8" width="168" height="58" rx="6" fill="var(--a9v2-green-soft)"/>' +
        '<rect x="12" y="8" width="168" height="58" rx="6" fill="var(--a9v2-amber-soft)"/>' +
        '<rect x="180" y="66" width="168" height="58" rx="6" fill="var(--a9v2-accent-soft)"/>' +
        '<rect x="12" y="66" width="168" height="58" rx="6" fill="var(--a9v2-warn-soft)"/>' +
        '<line x1="180" y1="6" x2="180" y2="128" stroke="var(--a9v2-border-strong)" stroke-dasharray="4 3"/>' +
        '<line x1="10" y1="66" x2="350" y2="66" stroke="var(--a9v2-border-strong)" stroke-dasharray="4 3"/>' +
        '<line x1="180" y1="66" x2="' + cx + '" y2="' + cy + '" stroke="var(--a9v2-accent)" stroke-width="2.5"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="8" fill="var(--a9v2-accent)" stroke="var(--a9v2-card)" stroke-width="2.5"/>' +
        '<text x="22" y="24" font-size="11" fill="var(--a9v2-amber)">' + (isEn ? "Stagflation / Drag" : "高通胀/逆风") + "</text>" +
        '<text x="242" y="24" font-size="11" fill="var(--a9v2-green)">' + (isEn ? "Overheat / Cyclical" : "过热/顺周期") + "</text>" +
        '<text x="22" y="116" font-size="11" fill="var(--a9v2-warn)">' + (isEn ? "Recession / Defense" : "衰退/防御") + "</text>" +
        '<text x="246" y="116" font-size="11" fill="var(--a9v2-accent)">' + (isEn ? "Recovery / Growth" : "复苏/成长") + "</text>" +
        "</svg>"
      );
    }

    if (kind === "orderbook_tape") {
      var bars = "";
      for (var i = 0; i < 6; i++) {
        var isBid = i < 3;
        var base = isBid ? s0 : s1;
        var h = clamp(Math.round(18 + ((base * (isBid ? i + 1 : 6 - i)) / 3.4)), 14, 92);
        bars +=
          '<rect x="' + (24 + i * 54) + '" y="' + (106 - h) + '" width="36" height="' + h + '" rx="4" fill="' +
          (isBid ? "var(--a9v2-green)" : "var(--a9v2-warn)") + '" opacity="' + (0.55 + (i % 3) * 0.15) + '"/>';
      }
      return (
        '<svg class="a9v2-svg" viewBox="0 0 360 124" aria-hidden="true">' +
        bars +
        '<line x1="180" y1="8" x2="180" y2="112" stroke="var(--a9v2-border-strong)" stroke-dasharray="4 3"/>' +
        '<text x="42" y="120" font-size="11" fill="var(--a9v2-green)">' + (isEn ? "Bid Absorption Depth" : "买盘承接深度") + "</text>" +
        '<text x="214" y="120" font-size="11" fill="var(--a9v2-warn)">' + (isEn ? "Ask Impact Pressure" : "卖盘冲击压力") + "</text>" +
        "</svg>"
      );
    }

    if (kind === "barbell_stress") {
      var singleW = clamp(Math.round(100 - Math.abs(p - 50) * 1.45), 8, 96);
      var barbellW = clamp(Math.round(62 + p * 0.34), 38, 98);
      var unit = isEn ? " pts" : "分";
      return (
        '<div class="a9v2-stress-bars">' +
        '<div class="a9v2-stress-row"><span>' + (isEn ? "Concentrated Resilience" : "全仓单押波动承受") + '</span><div class="a9v2-meter"><i style="width:' + singleW + '%;background:var(--a9v2-warn)"></i></div><b>' + singleW + unit + "</b></div>" +
        '<div class="a9v2-stress-row"><span>' + (isEn ? "80/20 Barbell Resilience" : "80/20 哑铃净值韧性") + '</span><div class="a9v2-meter"><i style="width:' + barbellW + '%;background:var(--a9v2-green)"></i></div><b>' + barbellW + unit + "</b></div>" +
        "</div>"
      );
    }

    // default: reservoir_flow
    var h1 = Math.round(18 + s0 * 0.78);
    var h2 = Math.round(18 + s1 * 0.72);
    var hNet = Math.round(18 + p * 0.82);
    return (
      '<svg class="a9v2-svg" viewBox="0 0 360 132" aria-hidden="true">' +
      '<rect x="24" y="16" width="84" height="90" rx="8" fill="var(--a9v2-subtle)" stroke="var(--a9v2-border-strong)"/>' +
      '<rect x="26" y="' + (104 - h1) + '" width="80" height="' + h1 + '" rx="6" fill="var(--a9v2-accent)"/>' +
      '<rect x="138" y="16" width="84" height="90" rx="8" fill="var(--a9v2-subtle)" stroke="var(--a9v2-border-strong)"/>' +
      '<rect x="140" y="' + (104 - h2) + '" width="80" height="' + h2 + '" rx="6" fill="var(--a9v2-warn)"/>' +
      '<rect x="252" y="16" width="84" height="90" rx="8" fill="var(--a9v2-subtle)" stroke="var(--a9v2-border-strong)"/>' +
      '<rect x="254" y="' + (104 - hNet) + '" width="80" height="' + hNet + '" rx="6" fill="var(--a9v2-green)"/>' +
      '<text x="34" y="124" font-size="11" fill="var(--a9v2-accent)">' + (isEn ? "Gross Supply" : "上游供给") + "</text>" +
      '<text x="148" y="124" font-size="11" fill="var(--a9v2-warn)">' + (isEn ? "Drain / Lock" : "截留/抽水") + "</text>" +
      '<text x="260" y="124" font-size="11" fill="var(--a9v2-green)">' + (isEn ? "Net Pool" : "市场活钱池") + "</text>" +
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
        ? '<button type="button" class="a9v2-btn a9v2-btn-primary" data-live-fred>⚡ ' +
          (isEn ? "Load Today's Live FRED Data" : "载入今日真实美联储水位") +
          "</button>"
        : "") +
      "</div>" +
      '<div class="a9v2-preset-note" data-note style="display:none"></div>';

    var stageEl = root.querySelector("[data-stage]");
    var readoutEl = root.querySelector("[data-readout]");
    var noteEl = root.querySelector("[data-note]");

    function updateVisual(noteText) {
      var r = evaluateToy(toy, values, locale);
      stageEl.innerHTML = toyVisual(toy.archetype, r, values, sliders, locale);
      var badgeCls = r.tone === "warn" ? "a9v2-badge-warn" : r.tone === "ok" ? "a9v2-badge-ok" : "a9v2-badge-mid";
      var sep = isEn ? ": " : "：";
      readoutEl.innerHTML =
        '<div class="a9v2-readout-line"><strong>' + esc(toy.output_label || (isEn ? "Composite Signal" : "综合信号")) + sep + r.percent + " / 100</strong>" +
        '<span class="a9v2-tag ' + badgeCls + '">' + esc(r.state) + "</span></div>" +
        '<div class="a9v2-meter"><i style="width:' + r.percent + '%"></i></div>';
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
        ? '<button type="button" class="a9v2-audio-btn" data-audio-toggle>🔊 ' +
          (isEn ? "Listen (Audio Brief)" : "语音导读（通勤听）") +
          "</button>"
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
          audioBtn.textContent = isEn ? "🔊 Listen (Audio Brief)" : "🔊 语音导读（通勤听）";
          return;
        }
        var script = [f.hook_question, f.everyday_scene, f.mnemonic].filter(Boolean).join(isEn ? ". " : "。");
        var utt = new SpeechSynthesisUtterance(script);
        utt.lang = isEn ? "en-US" : "zh-CN";
        utt.rate = isEn ? 1.0 : 1.05;
        utt.onend = utt.onerror = function () {
          speaking = false;
          audioBtn.textContent = isEn ? "🔊 Listen (Audio Brief)" : "🔊 语音导读（通勤听）";
        };
        speaking = true;
        audioBtn.textContent = isEn ? "⏹ Stop Audio" : "⏹ 停止朗读";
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
            '<button type="button" class="a9v2-fc-front" data-toggle="' + i + '"><strong>Q' + (i + 1) + " · " + esc(c.front) + "</strong><small>" + (isEn ? "Tap to reveal answer ↻" : "点击翻面查看直觉答案 ↻") + "</small></button>" +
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
      "</div>";

    root.querySelectorAll("[data-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var i = btn.getAttribute("data-toggle");
        var back = root.querySelector('[data-back="' + i + '"]');
        var isOpen = back.style.display !== "none";
        back.style.display = isOpen ? "none" : "block";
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
    var streakDays = touchStreak();

    function summaryHtml(dueLen, totalLen) {
      if (isEn) {
        return "<strong>" + dueLen + "</strong> due now · <strong>" + totalLen + "</strong> saved in deck (138 practical flashcards across all 46 lessons)";
      }
      return "到期闪卡 <strong>" + dueLen + "</strong> 张 · 个人记忆库共 <strong>" + totalLen + "</strong> 张（全站 46 课共 138 张实战闪卡）";
    }

    var srsBox = document.createElement("section");
    srsBox.className = "a9v2-card a9v2-srs-home";
    srsBox.innerHTML =
      '<div class="a9v2-srs-home-top">' +
      '<div><span class="a9v2-kicker">' + (isEn ? "DAILY 2-MIN REVIEW · SPACED REPETITION" : "每日 2 分钟复习 · 艾宾浩斯间隔记忆") + "</span>" +
      '<span class="a9v2-streak-pill">' + (isEn ? "Streak " + streakDays + "d" : "连续学习 " + streakDays + " 天") + "</span>" +
      "<h3>" + (isEn ? "2-Minute Daily Memory Drill" : "今日 2 分钟记忆复习") + "</h3>" +
      '<p class="a9v2-sub" data-srs-summary>' + summaryHtml(due.length, totalSaved) + "</p></div>" +
      '<div class="a9v2-srs-actions">' +
      '<button type="button" class="a9v2-btn a9v2-btn-primary" data-act="start">' + (isEn ? "Start 2-Min Review" : "开始 2 分钟复习") + "</button>" +
      '<button type="button" class="a9v2-btn" data-act="export">' + (isEn ? "Export Deck JSON" : "导出闪卡 JSON") + "</button>" +
      '<label class="a9v2-btn">' + (isEn ? "Import Deck" : "导入备份") + '<input type="file" accept=".json" hidden></label>' +
      "</div></div>" +
      '<div data-srs-drawer></div>';

    var drawer = srsBox.querySelector("[data-srs-drawer]");
    var summary = srsBox.querySelector("[data-srs-summary]");

    function refreshSummary() {
      var st = loadSrs();
      var d = getDueCards(st, Date.now());
      summary.innerHTML = summaryHtml(d.length, Object.keys(st).length);
    }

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

    // 30-Second Adaptive Diagnostic Path Card
    var diagBox = document.createElement("section");
    diagBox.className = "a9v2-card a9v2-diag-card";
    diagBox.innerHTML =
      '<div class="a9v2-sec-head"><span class="a9v2-kicker">' +
      (isEn ? "ADAPTIVE DIAGNOSTIC · 30-SECOND PERSONALIZED ROUTE" : "30 秒实盘体检 · 定制专属跳课路线") +
      "</span><h3>" +
      (isEn ? "Pick Your #1 Bottleneck to Generate a 5-Lesson Sprint" : "选出你当前最痛的一点，立即生成 5 课精准突破路线") +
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

    var modBox = document.createElement("section");
    modBox.className = "a9v2-card a9v2-mod-catalog";
    modBox.innerHTML =
      '<div class="a9v2-sec-head"><span class="a9v2-kicker">' +
      (isEn ? "FULL CURRICULUM · 10 MODULES UPGRADED" : "全站 10 大模块 · 全量认知升级") +
      "</span><h3>" +
      (isEn ? "All 46 Practical Dojo Lessons Direct Access" : "全站 46 课 A9 实战道场直达") +
      "</h3></div>" +
      '<div class="a9v2-mod-grid" data-mod-grid></div>';
    var gridEl = modBox.querySelector("[data-mod-grid]");

    fetch("data/enrich/index.json")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (idx) {
        var lessons = (idx && Array.isArray(idx.lessons)) ? idx.lessons : [];
        var byMod = {};
        lessons.forEach(function (lid) {
          var mid = String(lid).split("_")[0];
          byMod[mid] = byMod[mid] || [];
          byMod[mid].push(lid);
        });
        gridEl.innerHTML = MODULE_META.map(function (m) {
          var list = byMod[m.id] || [];
          var firstLid = list[0] || (m.id + "_l01");
          var badge = list.length
            ? (isEn ? list.length + " lessons ready" : "已升级 " + list.length + " 课")
            : (isEn ? "Standard" : "基础版");
          return (
            '<a class="a9v2-mod-link" href="lessons/' + esc(firstLid) + ".html?lang=" + esc(locale) + '">' +
            '<span class="a9v2-mod-num">M' + esc(m.num) + "</span>" +
            '<strong class="a9v2-mod-title">' + esc(isEn ? m.title_en : m.title_zh) + "</strong>" +
            '<small class="a9v2-mod-badge">' + esc(badge) + " →</small>" +
            "</a>"
          );
        }).join("");
      })
      .catch(function () {});

    wrap.appendChild(modBox);
    container.insertBefore(wrap, container.firstChild);
  }

  function enhance() {
    if (typeof document === "undefined" || !global.A9Dojo || global.A9Dojo.__v2) return;
    global.A9Dojo.__v2 = true;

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

          view.querySelectorAll(".dojo-tldr-card, .dojo-comic-card, .dojo-comic").forEach(function (el) {
            el.style.display = "none";
          });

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

          var fc = renderFlashcards(data.flashcards, data.lesson_id || "lesson", null, locale);
          if (fc) pack.appendChild(fc);

          var hero = view.querySelector(".dojo-hero-card");
          if (hero && hero.parentNode) {
            hero.parentNode.insertBefore(pack, hero.nextSibling);
          } else {
            view.insertBefore(pack, view.firstChild);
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
    getDueCards: getDueCards,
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
