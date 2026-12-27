/**
 * InvestLearning A9 Practical Dojo Engine
 * Shared by SPA (`web/index.html`) and static lesson pages (`web/lessons/mXX_lYY.html`).
 * Full bilingual support (`zh` / `en`) with zero cross-language leakage.
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "investlearning_a9_dojo_v1";
  const M01_CATALOG = [
    { id: "m01_l01", num: "L01", modIdx: 0, lIdx: 0, title_zh: "央行资产负债表与净流动性", title_en: "Central Bank Balance Sheet & Net Liquidity", hasVideo: true },
    { id: "m01_l02", num: "L02", modIdx: 0, lIdx: 1, title_zh: "国债收益率曲线与利差倒挂", title_en: "Treasury Yield Curve & Spread Inversions", hasVideo: false },
    { id: "m01_l03", num: "L03", modIdx: 0, lIdx: 2, title_zh: "库存周期与大类资产轮动", title_en: "Inventory Cycles & Asset Rotation", hasVideo: false },
    { id: "m01_l04", num: "L04", modIdx: 0, lIdx: 3, title_zh: "汇率机制与跨境资本流动", title_en: "FX Regimes & Cross-Border Capital Flows", hasVideo: false },
    { id: "m01_l05", num: "L05", modIdx: 0, lIdx: 4, title_zh: "全天候资产配置策略", title_en: "All-Weather Portfolio Allocation", hasVideo: false },
  ];

  const STAGES = [
    {
      code: "A6",
      name_zh: "生存防爆仓",
      name_en: "Capital Survival",
      desc_zh: "看懂宏观水源与回撤边界，绝不在紧缩期盲目加杠杆，守住本金生命线。",
      desc_en: "Read macro liquidity and drawdown limits first; never over-leverage into tightening.",
      minCleared: 0,
    },
    {
      code: "A7",
      name_zh: "体系与风控",
      name_en: "Process & Risk Rules",
      desc_zh: "80/20 哑铃成型，用量化清单与 ≤1.5% 单笔止损替代情绪直觉。",
      desc_en: "Build an 80/20 barbell with hard checklists and <=1.5% per-trade stop rules.",
      minCleared: 1,
    },
    {
      code: "A8",
      name_zh: "多因子与期权复利",
      name_en: "Multi-Factor Compounding",
      desc_zh: "跨资产低相关底仓复利叠加周期拐点非对称凸性，平滑净值曲线。",
      desc_en: "Pair low-correlation core compounding with defined-risk convexity at inflection points.",
      minCleared: 3,
    },
    {
      code: "A9",
      name_zh: "大周期与非对称收割",
      name_en: "Cycle & Asymmetric Capture",
      desc_zh: "识别宏观体制切换，以底仓守江山、用高赔率投机仓捕捉时代级错杀。",
      desc_en: "Spot regime shifts early: defend wealth with the core and capture rare mispricings asymmetrically.",
      minCleared: 5,
    },
  ];

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getLocale(opts) {
    if (opts && (opts.locale === "en" || opts.locale === "zh")) return opts.locale;
    if (typeof document !== "undefined") {
      const attr = document.documentElement.getAttribute("data-locale");
      if (attr === "en" || attr === "zh") return attr;
    }
    return "zh";
  }

  function resolveLessonData(doc, locale) {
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

  function fmtMoney(val, isEn) {
    const n = Number(val) || 0;
    return (isEn ? "$" : "¥") + Math.round(n).toLocaleString("en-US");
  }

  function fmtPct(val, showSign) {
    const n = Number(val) || 0;
    const prefix = showSign && n > 0 ? "+" : "";
    return `${prefix}${n.toFixed(1)}%`;
  }

  function defaultState() {
    return {
      version: 1,
      checklists: {},
      sims: {},
      quizzes: {},
      modePref: "practical",
    };
  }

  class A9DojoEngine {
    constructor() {
      this.state = this.loadState();
      this._manifestPromise = null;
      this._manifestSet = null;
      this._enrichCache = new Map();
      this._simRuntime = new Map();
      this._overviewContainer = null;
      this._overviewOptions = {};
      this._lastLessonOpts = null;
    }

    loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaultState();
        const parsed = JSON.parse(raw);
        return {
          ...defaultState(),
          ...(parsed && typeof parsed === "object" ? parsed : {}),
        };
      } catch {
        return defaultState();
      }
    }

    saveState() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch (e) {
        console.warn("A9Dojo saveState warning:", e);
      }
      if (this._overviewContainer) {
        this.renderOverviewDashboard(this._overviewContainer, this._overviewOptions);
      }
    }

    async loadManifest(basePrefix = "") {
      if (this._manifestSet) return this._manifestSet;
      if (!this._manifestPromise) {
        this._manifestPromise = fetch(`${basePrefix}data/enrich/index.json`)
          .then((r) => (r.ok ? r.json() : { lessons: [] }))
          .then((d) => {
            this._manifestSet = new Set(Array.isArray(d.lessons) ? d.lessons : []);
            return this._manifestSet;
          })
          .catch(() => {
            this._manifestSet = new Set();
            return this._manifestSet;
          });
      }
      return this._manifestPromise;
    }

    async loadLessonEnrich(lessonId, basePrefix = "") {
      if (!lessonId) return null;
      if (this._enrichCache.has(lessonId)) return this._enrichCache.get(lessonId);
      const manifest = await this.loadManifest(basePrefix);
      if (manifest.size > 0 && !manifest.has(lessonId)) {
        return null;
      }
      try {
        const res = await fetch(`${basePrefix}data/enrich/${lessonId}.json`);
        if (!res.ok) return null;
        const doc = await res.json();
        this._enrichCache.set(lessonId, doc);
        return doc;
      } catch {
        return null;
      }
    }

    isLessonCleared(lessonId) {
      const simDone = Boolean(this.state.sims?.[lessonId]);
      const quizObj = this.state.quizzes?.[lessonId];
      const quizDone = Boolean(quizObj && quizObj.answeredCount >= 3);
      return simDone && quizDone;
    }

    computeSummaryStats() {
      const lessonIds = M01_CATALOG.map((x) => x.id);
      let clearedCount = 0;
      let checkedCount = 0;
      const totalChecklist = lessonIds.length * 5;
      let simDoneCount = 0;
      let simCapitalSum = 0;
      let bestSimReturn = null;

      lessonIds.forEach((lid) => {
        if (this.isLessonCleared(lid)) clearedCount += 1;
        const chk = this.state.checklists?.[lid] || {};
        checkedCount += Object.values(chk).filter(Boolean).length;
        const sim = this.state.sims?.[lid];
        if (sim) {
          simDoneCount += 1;
          simCapitalSum += Number(sim.finalCapital || 1000000);
          if (bestSimReturn === null || sim.returnPct > bestSimReturn) {
            bestSimReturn = sim.returnPct;
          }
        }
      });

      let currentStageIdx = 0;
      STAGES.forEach((st, idx) => {
        if (clearedCount >= st.minCleared) currentStageIdx = idx;
      });

      return {
        totalLessons: lessonIds.length,
        clearedCount,
        checkedCount,
        totalChecklist,
        checklistPct: totalChecklist > 0 ? Math.min(100, Math.round((checkedCount / totalChecklist) * 100)) : 0,
        simDoneCount,
        avgSimCapital: simDoneCount > 0 ? simCapitalSum / simDoneCount : null,
        bestSimReturn,
        currentStageIdx,
        currentStage: STAGES[currentStageIdx],
      };
    }

    /* ===============================================================
       Homepage Overview Dashboard (A6 -> A9 Barbell Compounding Dojo)
       =============================================================== */
    renderOverviewDashboard(container, options = {}) {
      if (!container) return;
      this._overviewContainer = container;
      this._overviewOptions = options;
      const locale = getLocale(options);
      const isEn = locale === "en";
      const t = (zh, en) => (isEn ? en : zh);
      const stats = this.computeSummaryStats();
      const onOpenLesson = options.onOpenLesson;

      const ladderHtml = STAGES.map((st, idx) => {
        const isCurrent = idx === stats.currentStageIdx;
        const isUnlocked = idx < stats.currentStageIdx;
        const cls = isCurrent ? "is-current" : isUnlocked ? "is-unlocked" : "";
        const statusText = isCurrent
          ? t("当前段位", "Current Tier")
          : isUnlocked
          ? t("已跨越", "Unlocked")
          : t(`通关 ${st.minCleared} 课解锁`, `Clear ${st.minCleared} to unlock`);
        return `
          <div class="dojo-stage-card ${cls}">
            <div class="dojo-stage-top">
              <span class="dojo-stage-code">${st.code}</span>
              <span class="dojo-stage-status">${statusText}</span>
            </div>
            <div class="dojo-stage-name">${esc(isEn ? st.name_en : st.name_zh)}</div>
            <div class="dojo-stage-desc">${esc(isEn ? st.desc_en : st.desc_zh)}</div>
          </div>
        `;
      }).join("");

      const lessonCardsHtml = M01_CATALOG.map((item) => {
        const sim = this.state.sims?.[item.id];
        const quiz = this.state.quizzes?.[item.id];
        const chkMap = this.state.checklists?.[item.id] || {};
        const chkDone = Object.values(chkMap).filter(Boolean).length;
        const cleared = this.isLessonCleared(item.id);
        const statusPill = cleared
          ? `<span class="dojo-pill dojo-pill-spruce">${t("已通关", "Cleared")}</span>`
          : item.hasVideo
          ? `<span class="dojo-pill dojo-pill-terracotta">${t("音画动画", "Video Lab")}</span>`
          : `<span class="dojo-pill dojo-pill-slate">${t("实战样板", "Dojo Lab")}</span>`;

        const simTxt = sim
          ? t(`模拟 ${fmtPct(sim.returnPct, true)}`, `Sim ${fmtPct(sim.returnPct, true)}`)
          : t("待推演", "Sim Ready");
        const quizTxt = quiz
          ? t(`快测 ${quiz.score}/${quiz.total}`, `Quiz ${quiz.score}/${quiz.total}`)
          : t(`清单 ${chkDone}/5`, `Checks ${chkDone}/5`);

        return `
          <button type="button" class="dojo-lesson-card ${cleared ? "is-cleared" : ""}" data-dojo-open-mod="${item.modIdx}" data-dojo-open-lesson="${item.lIdx}" data-dojo-lesson-id="${item.id}">
            <div>
              <div class="dojo-lesson-card-top">
                <span class="dojo-sec-num">${item.num}</span>
                ${statusPill}
              </div>
              <div class="dojo-lesson-card-title">${esc(isEn ? item.title_en : item.title_zh)}</div>
            </div>
            <div class="dojo-lesson-card-meta">
              <span>${simTxt}</span>
              <span>${quizTxt}</span>
            </div>
          </button>
        `;
      }).join("");

      const simStatVal = stats.avgSimCapital ? fmtMoney(stats.avgSimCapital, isEn) : fmtMoney(1000000, isEn);
      const simStatSub =
        stats.simDoneCount > 0
          ? t(
              `已完成 ${stats.simDoneCount}/${stats.totalLessons} 场 · 最佳 ${fmtPct(stats.bestSimReturn, true)}`,
              `${stats.simDoneCount}/${stats.totalLessons} runs · Best ${fmtPct(stats.bestSimReturn, true)}`
            )
          : t("起始 100 万匿名历史实战推演", "$1M blind historical decision simulator");

      const currentStageName = isEn ? stats.currentStage.name_en : stats.currentStage.name_zh;

      container.innerHTML = `
        <section class="dojo-overview-panel" aria-label="${t("A6 至 A9 哑铃复利实战道场", "A6 to A9 Barbell Compounding Dojo")}">
          <div class="dojo-overview-head">
            <div>
              <div class="dojo-eyebrow">${t("A6 → A9 哑铃复利实战道场", "A6 → A9 · BARBELL COMPOUNDING DOJO")}</div>
              <h2 class="dojo-overview-title">${t("A6 → A9 哑铃复利与适量投机成长道场", "A6 → A9 Barbell Compounding & Asymmetric Practice Dojo")}</h2>
              <p class="dojo-overview-sub">
                ${
                  isEn
                    ? "Structure ongoing cash flow into an <strong>80% resilient compounding core</strong> and a <strong>20% asymmetric tactical sleeve (hard stop <= 1%-2% equity per trade)</strong>, practiced across real historical market regimes."
                    : "把持续主动现金流与主业储蓄，系统化拆分为 <strong>80% 稳健复利底仓</strong> 与 <strong>20% 受控高赔率投机仓（单笔硬止损 ≤ 总净值 1%–2%）</strong>，在真实历史关头演练纪律、穿越周期。"
                }
              </p>
            </div>
            <div class="dojo-backup-actions">
              <button type="button" class="dojo-btn" id="dojoExportBtn">${t("导出进度 JSON", "Export JSON")}</button>
              <button type="button" class="dojo-btn" id="dojoImportBtn">${t("导入备份", "Import Backup")}</button>
              <input type="file" id="dojoImportFile" accept="application/json,.json" class="dojo-is-hidden" aria-label="${t("导入道场进度文件", "Import dojo progress JSON")}">
            </div>
          </div>

          <div class="dojo-ladder-grid">${ladderHtml}</div>

          <div class="dojo-stats-strip">
            <div class="dojo-stat-box">
              <div class="dojo-stat-label">${t("已通关实战样板课", "Core Flagship Cleared")}</div>
              <div class="dojo-stat-val" id="dojoStatCleared">${stats.clearedCount} / ${stats.totalLessons}</div>
              <div class="dojo-stat-sub">${t("完成历史模拟器 + 情景快测即点亮", "Complete case simulator + quiz to clear")}</div>
            </div>
            <div class="dojo-stat-box">
              <div class="dojo-stat-label">${t("实盘清单完成度", "Execution Checklist")}</div>
              <div class="dojo-stat-val" id="dojoStatChecklist">${stats.checkedCount} / ${stats.totalChecklist} (${stats.checklistPct}%)</div>
              <div class="dojo-progress-track"><div class="dojo-progress-fill" style="width:${stats.checklistPct}%"></div></div>
            </div>
            <div class="dojo-stat-box">
              <div class="dojo-stat-label">${t("历史模拟器累计战绩", "Case Simulator Equity")}</div>
              <div class="dojo-stat-val" id="dojoStatSim">${simStatVal}</div>
              <div class="dojo-stat-sub">${simStatSub}</div>
            </div>
            <div class="dojo-stat-box">
              <div class="dojo-stat-label">${t("当前成长阶梯", "Current Progression")}</div>
              <div class="dojo-stat-val" id="dojoStatStage">${stats.currentStage.code} · ${esc(currentStageName)}</div>
              <div class="dojo-stat-sub">${t("本地持久化 · 随时 JSON 备份", "Saved locally · Portable JSON backup")}</div>
            </div>
          </div>

          <div class="dojo-quick-head">
            <div class="dojo-quick-title">
              <span>${t("模块 01 · 宏观流动性实战样板课直达", "Module 01 · Macro Liquidity Flagship Lessons")}</span>
              <span class="dojo-pill dojo-pill-terracotta">${t("5 课全升级 · 含双轨模式", "5 Flagship Lessons · Dual-Track")}</span>
            </div>
            <button type="button" class="dojo-btn dojo-btn-primary" id="dojoLaunchM01Btn">${t("进入第 01 课实战模式 →", "Launch Lesson 01 Practical Mode →")}</button>
          </div>

          <div class="dojo-m01-grid">${lessonCardsHtml}</div>
        </section>
      `;

      container.querySelectorAll("[data-dojo-open-lesson]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const modIdx = Number(btn.getAttribute("data-dojo-open-mod"));
          const lIdx = Number(btn.getAttribute("data-dojo-open-lesson"));
          const lid = btn.getAttribute("data-dojo-lesson-id");
          if (typeof onOpenLesson === "function") {
            onOpenLesson(modIdx, lIdx, lid);
          } else {
            window.location.hash = `#${lid}`;
          }
        });
      });

      const launchBtn = container.querySelector("#dojoLaunchM01Btn");
      if (launchBtn) {
        launchBtn.addEventListener("click", () => {
          if (typeof onOpenLesson === "function") onOpenLesson(0, 0, "m01_l01");
        });
      }

      const exportBtn = container.querySelector("#dojoExportBtn");
      if (exportBtn) {
        exportBtn.addEventListener("click", () => this.exportProgress(isEn));
      }

      const importBtn = container.querySelector("#dojoImportBtn");
      const importInput = container.querySelector("#dojoImportFile");
      if (importBtn && importInput) {
        importBtn.addEventListener("click", () => importInput.click());
        importInput.addEventListener("change", (ev) => {
          const file = ev.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(String(reader.result || "{}"));
              if (!parsed || typeof parsed !== "object") throw new Error("Invalid JSON");
              this.state = { ...defaultState(), ...parsed };
              this.saveState();
              this.notify(t("已恢复 A6 → A9 道场进度备份", "Restored A6 → A9 Dojo progress backup"));
            } catch {
              this.notify(t("导入失败：请检查 JSON 备份文件格式", "Import failed: invalid JSON backup file"), "warning");
            }
          };
          reader.readAsText(file);
          importInput.value = "";
        });
      }
    }

    exportProgress(isEn = false) {
      const payload = JSON.stringify(this.state, null, 2);
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "investlearning-a9-dojo-progress.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.notify(isEn ? "Exported Dojo progress JSON backup" : "已导出道场进度 JSON 备份");
    }

    notify(msg, type = "success") {
      if (global.app && typeof global.app.showToast === "function") {
        global.app.showToast(msg, type);
      }
    }

    /* ===============================================================
       Lesson Dual-Track Mounting (SPA & Static Pages)
       =============================================================== */
    mountLessonDualMode(opts) {
      const {
        lessonId,
        enrichData,
        switcherMount,
        practicalMount,
        academicElements = [],
        assetPrefix = "",
        interactiveSpaHref = "",
      } = opts;

      this._lastLessonOpts = opts;
      if (!switcherMount || !practicalMount) return;

      if (!enrichData) {
        switcherMount.innerHTML = "";
        switcherMount.classList.add("dojo-is-hidden");
        practicalMount.innerHTML = "";
        practicalMount.classList.add("dojo-is-hidden");
        academicElements.forEach((el) => {
          if (el) el.classList.remove("dojo-is-hidden");
        });
        return;
      }

      const locale = getLocale(opts);
      const isEn = locale === "en";
      const t = (zh, en) => (isEn ? en : zh);
      const activeData = resolveLessonData(enrichData, locale);

      switcherMount.classList.remove("dojo-is-hidden");
      const activeMode = this.state.modePref === "academic" ? "academic" : "practical";

      const applyMode = (mode) => {
        this.state.modePref = mode;
        this.saveState();
        const isPrac = mode === "practical";
        switcherMount.querySelectorAll(".dojo-mode-btn").forEach((b) => {
          b.classList.toggle("active", b.getAttribute("data-dojo-mode") === mode);
        });
        practicalMount.classList.toggle("dojo-is-hidden", !isPrac);
        academicElements.forEach((el) => {
          if (el) el.classList.toggle("dojo-is-hidden", isPrac);
        });
      };

      const cleared = this.isLessonCleared(lessonId);
      switcherMount.innerHTML = `
        <div class="dojo-mode-bar" role="region" aria-label="${t("课程学习模式切换", "Lesson mode switcher")}">
          <div class="dojo-mode-switch" role="tablist">
            <button type="button" class="dojo-mode-btn ${activeMode === "practical" ? "active" : ""}" role="tab" data-dojo-mode="practical" id="dojoModePracticalBtn">${t("⚡ A9 实战干货模式", "⚡ Practical Dojo Mode")}</button>
            <button type="button" class="dojo-mode-btn ${activeMode === "academic" ? "active" : ""}" role="tab" data-dojo-mode="academic" id="dojoModeAcademicBtn">${t("🔬 学术硬核模式", "🔬 Academic & Python Mode")}</button>
          </div>
          <div class="dojo-mode-meta">
            <span class="dojo-pill ${cleared ? "dojo-pill-spruce" : "dojo-pill-terracotta"}" id="dojoLessonStatusBadge">${cleared ? t("本课实战已通关", "Lesson Cleared") : t("哑铃实战样板课", "Barbell Practical Lab")}</span>
            <span>${t("随时一键切换学术公式与 Python 沙盒", "Switch anytime to formulas & Pyodide Python lab")}</span>
          </div>
        </div>
      `;

      switcherMount.querySelectorAll(".dojo-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          applyMode(btn.getAttribute("data-dojo-mode"));
        });
      });

      this.renderPracticalContent(practicalMount, activeData, {
        assetPrefix,
        locale,
        onSwitchAcademic: () => applyMode("academic"),
        interactiveSpaHref,
      });

      applyMode(activeMode);
    }

    renderPracticalContent(container, data, opts = {}) {
      const lid = data.lesson_id;
      const prefix = opts.assetPrefix || "";
      const locale = getLocale(opts);
      const isEn = locale === "en";
      const t = (zh, en) => (isEn ? en : zh);

      const coverSrc = `${prefix}${data.media.cover}`;
      const comicSrc = `${prefix}${data.media.comic}`;
      const video = data.media.video || null;
      const posterSrc = video ? `${prefix}${video.poster || data.media.cover}` : coverSrc;

      const tldr = data.tldr_a9;
      const core80 = data.barbell_playbook.core_80;
      const spec20 = data.barbell_playbook.spec_20;
      const ws = data.war_story;
      const cp = data.comic_panel;

      const heroCaption = isEn
        ? (video ? `${video.duration_sec}s mechanism explainer animation` : data.title_zh)
        : (video ? video.caption : data.media.cover_alt || data.title_zh);

      container.innerHTML = `
        <div class="dojo-practical-root" data-lesson-id="${esc(lid)}">
          <!-- 1. Visual Hero + Optional Mechanism Video -->
          <div class="dojo-media-card dojo-hero-card">
            <div class="dojo-media-stage" id="dojoHeroMediaStage">
              <img src="${esc(coverSrc)}" alt="${esc(heroCaption)}" loading="eager" fetchpriority="high" id="dojoHeroCoverImg">
              ${
                video
                  ? `<div class="dojo-video-overlay" id="dojoVideoOverlay">
                      <button type="button" class="dojo-play-btn" id="dojoPlayVideoBtn">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                        <span>${t(`播放 ${esc(video.duration_sec)}s 机制动画短片`, `Play ${esc(video.duration_sec)}s Mechanism Animation`)}</span>
                      </button>
                    </div>`
                  : ""
              }
            </div>
            <div class="dojo-media-caption">
              <span id="dojoHeroCaptionText">${esc(heroCaption)}</span>
              <span class="dojo-pill dojo-pill-slate">${video ? t(`${esc(video.duration_sec)}s 音画动画 · 懒加载`, `${esc(video.duration_sec)}s Animation · Lazy-loaded`) : t("编辑部视觉隐喻", "Editorial Visual Metaphor")}</span>
            </div>
          </div>

          <!-- 2. 30s Plain Intuition (hidden when v2 Feynman pack mounts above) -->
          <section class="dojo-card dojo-tldr-card">
            <div class="dojo-sec-head">
              <div>
                <div class="dojo-sec-num">${t("模块一 · 30 秒人话直觉", "SECTION 01 · 30-SECOND INTUITION")}</div>
                <h3 class="dojo-sec-title">${t("先看懂钱怎么赚、怎么亏", "How Money Is Made — and Lost")}</h3>
              </div>
              <span class="dojo-pill dojo-pill-terracotta">${t("第一性原理", "First Principles")}</span>
            </div>
            <blockquote class="dojo-hook-quote">${esc(tldr.hook)}</blockquote>
            <p class="dojo-intuition-text">${esc(tldr.plain_intuition)}</p>
            <div class="dojo-metaphor-box">
              <div class="dojo-metaphor-label">${t("生活隐喻", "Everyday Analogy")}</div>
              <div>${esc(tldr.metaphor)}</div>
            </div>
          </section>

          <!-- 3. Barbell 80/20 Playbook -->
          <section class="dojo-card">
            <div class="dojo-sec-head">
              <div>
                <div class="dojo-sec-num">${t("实战框架 · A6 → A9 哑铃用法", "PLAYBOOK · A6 → A9 BARBELL EXECUTION")}</div>
                <h3 class="dojo-sec-title">${t("持续主动现金流的 80% 底仓 + 20% 高赔率投机", "80% Resilient Compounding Core + 20% Asymmetric Tactical Sleeve")}</h3>
              </div>
              <span class="dojo-pill dojo-pill-spruce">${t("80/20 哑铃架构", "80/20 Barbell")}</span>
            </div>
            <div class="dojo-barbell-grid">
              <div class="dojo-barbell-col dojo-barbell-core">
                <span class="dojo-pill dojo-pill-spruce" style="align-self:flex-start;">${t("80% 稳健复利底仓", "80% Core Compounding")}</span>
                <h4>${esc(core80.title)}</h4>
                <ul class="dojo-bullet-list">
                  ${core80.actions.map((a) => `<li>${esc(a)}</li>`).join("")}
                </ul>
                <div class="dojo-threshold-box">
                  <strong>${t("核心红绿灯阈值：", "Key Regime Thresholds: ")}</strong>${esc(core80.metrics_threshold)}
                </div>
              </div>

              <div class="dojo-barbell-col dojo-barbell-spec">
                <span class="dojo-pill dojo-pill-terracotta" style="align-self:flex-start;">${t("20% 适量高赔率投机 · 赔率 ≥ 3:1", "20% Asymmetric Sleeve · Payoff >= 3:1")}</span>
                <h4>${esc(spec20.title)}</h4>
                <ul class="dojo-bullet-list">
                  ${spec20.asymmetric_setups.map((s) => `<li>${esc(s)}</li>`).join("")}
                </ul>
                <div class="dojo-redline-box">
                  <strong>${t("硬止损红线（≤ 总净值 1%–2%）：", "Hard Risk Cap (<= 1%-2% Equity): ")}</strong>${esc(spec20.risk_cap)}
                </div>
                <div class="dojo-invalidation-box">
                  <strong>${t("逻辑失效撤退条件：", "Thesis Invalidation Exit: ")}</strong>${esc(spec20.invalidation)}
                </div>
              </div>
            </div>
          </section>

          <!-- 4. War Story + Comic Diptych -->
          <section class="dojo-card">
            <div class="dojo-sec-head">
              <div>
                <div class="dojo-sec-num">${t("历史档案 · 真实金融史大案", "CASE FILE · REAL MARKET HISTORY")}</div>
                <h3 class="dojo-sec-title">${esc(ws.title)}</h3>
              </div>
              <span class="dojo-pill dojo-pill-slate">${t("历史年份 · ", "Period · ")}${esc(ws.year)}</span>
            </div>
            <div class="dojo-story-grid">
              <div class="dojo-dossier-grid">
                <div class="dojo-dossier-cell">
                  <div class="dojo-dossier-cell-label">${t("盘面与数据异常信号", "Tape & Data Anomaly")}</div>
                  <p>${esc(ws.signal_on_tape)}</p>
                </div>
                <div class="dojo-dossier-cell">
                  <div class="dojo-dossier-cell-label">${t("暴赚与爆仓胜负手", "Decisive Turning Point")}</div>
                  <p>${esc(ws.turning_point)}</p>
                </div>
                <div class="dojo-dossier-cell">
                  <div class="dojo-dossier-cell-label">${t("A9 实盘启发", "Practitioner Takeaway")}</div>
                  <p>${esc(ws.a9_takeaway)}</p>
                </div>
              </div>

              <div class="dojo-comic-frame dojo-comic-card">
                <div class="dojo-comic-img-wrap">
                  <img src="${esc(comicSrc)}" alt="${esc(cp.title)}" loading="lazy">
                </div>
                <div class="dojo-comic-labels">
                  <div class="dojo-comic-label-cell is-left">← ${esc(cp.left_label)}</div>
                  <div class="dojo-comic-label-cell is-right">${esc(cp.right_label)} →</div>
                </div>
                <div class="dojo-comic-caption">
                  <strong>${esc(cp.title)}${isEn ? ": " : "："}</strong>${esc(cp.caption)}
                </div>
              </div>
            </div>
          </section>

          <!-- 5. Interactive A9 Checklist + 3 Pitfalls -->
          <section class="dojo-card">
            <div class="dojo-sec-head">
              <div>
                <div class="dojo-sec-num">${t("执行防线 · 实盘清单与致命误区", "EXECUTION · PRE-TRADE CHECKLIST & PITFALLS")}</div>
                <h3 class="dojo-sec-title">${t("开仓前逐项核对，阻断情绪决策", "Verify Before Entry to Block Emotional Trades")}</h3>
              </div>
              <span class="dojo-pill dojo-pill-spruce" id="dojoChecklistCounter">0 / ${data.a9_checklist.length} ${t("已核对", "Checked")}</span>
            </div>
            <div class="dojo-checklist-list" id="dojoChecklistMount"></div>

            <div class="dojo-pitfalls-grid">
              ${data.pitfalls
                .map(
                  (p) => `
                <div class="dojo-pitfall-card">
                  <div class="dojo-pitfall-trap">
                    <span class="dojo-tag-bad">${t("散户直觉陷阱", "Retail Trap")}</span>
                    <div>${esc(p.retail_trap)}</div>
                  </div>
                  <div class="dojo-pitfall-lens">
                    <span class="dojo-tag-good">${t("A9 职业视角", "Institutional Lens")}</span>
                    <div>${esc(p.a9_lens)}</div>
                  </div>
                </div>`
                )
                .join("")}
            </div>
          </section>

          <!-- 6. 3-Round Anonymous Historical Case Simulator -->
          <section class="dojo-sim-card" id="dojoPlayableCaseMount"></section>

          <!-- 7. 3 Situational Quick Quiz Questions -->
          <section class="dojo-card" id="dojoQuizMount"></section>

          <!-- 8. Bridge to Academic Mode -->
          <div class="dojo-bridge-footer">
            <div>
              <strong>${t("想深挖底层数学公式、完整架构图与 Python 回测代码？", "Want full mathematical derivations, diagrams, and executable Python backtests?")}</strong>
              <div style="font-size:0.83rem; color:var(--dojo-ink-muted); margin-top:3px;">${t("本课完整学术推导、实测数据与浏览器 Pyodide 沙盒零删减保留。", "Full derivations, empirical datasets, and browser Pyodide Python sandbox remain intact.")}</div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="dojo-btn dojo-btn-primary" id="dojoJumpAcademicBtn">${t("🔬 切换学术硬核模式", "🔬 Switch to Academic Mode")}</button>
              ${
                opts.interactiveSpaHref
                  ? `<a class="dojo-btn" href="${esc(opts.interactiveSpaHref)}">${t("打开交互式 Python 沙盒 →", "Open Interactive Python Lab →")}</a>`
                  : ""
              }
            </div>
          </div>
        </div>
      `;

      if (video) {
        const playBtn = container.querySelector("#dojoPlayVideoBtn");
        const stage = container.querySelector("#dojoHeroMediaStage");
        const capText = container.querySelector("#dojoHeroCaptionText");
        if (playBtn && stage) {
          playBtn.addEventListener("click", () => {
            const vidEl = document.createElement("video");
            vidEl.controls = true;
            vidEl.playsInline = true;
            vidEl.preload = "none";
            vidEl.poster = posterSrc;
            vidEl.src = video.url;
            vidEl.setAttribute("aria-label", heroCaption);
            vidEl.addEventListener("error", () => {
              stage.innerHTML = `<img src="${esc(coverSrc)}" alt="${esc(heroCaption)}">`;
              if (capText) {
                capText.textContent = isEn
                  ? `${heroCaption} (video stream unavailable on current network; showing static cover)`
                  : `${video.caption}（当前网络无法拉取视频流，已自动降级为高清封面图）`;
              }
            });
            stage.innerHTML = "";
            stage.appendChild(vidEl);
            vidEl.play().catch(() => {});
          });
        }
      }

      const jumpBtn = container.querySelector("#dojoJumpAcademicBtn");
      if (jumpBtn && typeof opts.onSwitchAcademic === "function") {
        jumpBtn.addEventListener("click", () => {
          opts.onSwitchAcademic();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      }

      this.renderChecklist(container.querySelector("#dojoChecklistMount"), container.querySelector("#dojoChecklistCounter"), data, locale);
      this.renderPlayableCase(container.querySelector("#dojoPlayableCaseMount"), data, locale);
      this.renderQuiz(container.querySelector("#dojoQuizMount"), data, locale);
    }

    renderChecklist(mountEl, counterEl, data, locale = "zh") {
      if (!mountEl) return;
      const lid = data.lesson_id;
      const isEn = locale === "en";
      const savedMap = this.state.checklists[lid] || {};

      const updateCounter = () => {
        const done = Object.values(this.state.checklists[lid] || {}).filter(Boolean).length;
        if (counterEl) {
          counterEl.textContent = isEn
            ? `${done} / ${data.a9_checklist.length} Checked`
            : `${done} / ${data.a9_checklist.length} 已核对`;
        }
      };

      mountEl.innerHTML = data.a9_checklist
        .map((c) => {
          const checked = Boolean(savedMap[c.id]);
          return `
          <label class="dojo-check-item ${checked ? "is-checked" : ""}" data-check-row="${esc(c.id)}">
            <span class="dojo-check-left">
              <input type="checkbox" data-check-id="${esc(c.id)}" ${checked ? "checked" : ""}>
              <span class="dojo-check-text">${esc(c.item)}</span>
            </span>
            <span class="dojo-threshold-tag">${esc(c.threshold)}</span>
          </label>`;
        })
        .join("");

      updateCounter();

      mountEl.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.addEventListener("change", () => {
          const cid = cb.getAttribute("data-check-id");
          if (!this.state.checklists[lid]) this.state.checklists[lid] = {};
          this.state.checklists[lid][cid] = cb.checked;
          const row = mountEl.querySelector(`[data-check-row="${cid}"]`);
          if (row) row.classList.toggle("is-checked", cb.checked);
          updateCounter();
          this.saveState();
        });
      });
    }

    buildEquityChartSvg(points, isEn = false) {
      const w = 520;
      const h = 110;
      const padX = 36;
      const padY = 18;
      const vals = points.map((p) => p.capital);
      const minV = Math.min(...vals, 850000);
      const maxV = Math.max(...vals, 1150000);
      const span = Math.max(maxV - minV, 100000);
      const stepX = (w - padX * 2) / 3;

      const coords = points.map((p, idx) => {
        const x = padX + idx * stepX;
        const y = h - padY - ((p.capital - minV) / span) * (h - padY * 2);
        return { x, y, ...p };
      });

      const baseLineY = h - padY - ((1000000 - minV) / span) * (h - padY * 2);
      const polyPoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
      const bars = coords
        .map((c) => {
          const barW = 28;
          const barH = Math.max(4, h - padY - c.y);
          const fill = c.capital >= 1000000 ? "var(--dojo-spruce-soft)" : "var(--dojo-crimson-soft)";
          const stroke = c.capital >= 1000000 ? "var(--dojo-spruce)" : "var(--dojo-crimson)";
          const valLabel = isEn
            ? `$${(c.capital / 1000000).toFixed(2)}M`
            : `${Math.round(c.capital / 10000)}万`;
          return `
            <rect x="${(c.x - barW / 2).toFixed(1)}" y="${c.y.toFixed(1)}" width="${barW}" height="${barH.toFixed(1)}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1"/>
            <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="${stroke}"/>
            <text x="${c.x.toFixed(1)}" y="${Math.max(12, c.y - 6).toFixed(1)}" text-anchor="middle" font-size="10" font-family="var(--font-mono)" fill="var(--dojo-ink)">${valLabel}</text>
            <text x="${c.x.toFixed(1)}" y="${h - 4}" text-anchor="middle" font-size="10" font-family="var(--font-mono)" fill="var(--dojo-ink-muted)">${esc(c.label)}</text>
          `;
        })
        .join("");

      return `
        <svg viewBox="0 0 ${w} ${h}" width="100%" height="110" role="img" aria-label="${isEn ? "Simulator equity curve" : "模拟器净值演进曲线"}" style="display:block; max-height:120px;">
          <line x1="${padX - 10}" y1="${baseLineY.toFixed(1)}" x2="${w - padX + 10}" y2="${baseLineY.toFixed(1)}" stroke="var(--dojo-border-strong)" stroke-dasharray="4 3" stroke-width="1"/>
          <polyline points="${polyPoints}" fill="none" stroke="var(--dojo-terracotta)" stroke-width="2"/>
          ${bars}
        </svg>
      `;
    }

    renderPlayableCase(mountEl, data, locale = "zh") {
      if (!mountEl) return;
      const lid = data.lesson_id;
      const pc = data.playable_case;
      const isEn = locale === "en";
      const t = (zh, en) => (isEn ? en : zh);

      if (!this._simRuntime.has(lid)) {
        this._simRuntime.set(lid, {
          roundIdx: 0,
          capital: pc.initial_capital,
          peak: pc.initial_capital,
          maxDrawdownPct: 0,
          history: [],
          awaitingNext: false,
          finished: false,
        });
      }

      const rt = this._simRuntime.get(lid);
      const cumRetPct = ((rt.capital - pc.initial_capital) / pc.initial_capital) * 100;
      const chartPoints = [{ label: t("起点", "Start"), capital: pc.initial_capital }].concat(
        rt.history.map((h) => ({ label: `R${h.round}`, capital: h.capitalAfter }))
      );

      const retClass = cumRetPct > 0.05 ? "is-pos" : cumRetPct < -0.05 ? "is-neg" : "";

      let bodyHtml = "";
      if (!rt.finished) {
        const rnd = pc.rounds[rt.roundIdx];
        const chosenEntry = rt.awaitingNext ? rt.history[rt.history.length - 1] : null;
        // Resolve localized choice text if locale toggled mid-run
        const chosenChoice = chosenEntry
          ? (rnd.choices.find((c) => c.id === chosenEntry.choice.id) || chosenEntry.choice)
          : null;

        const signalsHtml = rnd.signals
          .map(
            (s) => `
          <div class="dojo-signal-card">
            <div class="dojo-signal-label"><span class="dojo-sig-dot tone-${esc(s.tone || "neutral")}"></span><span>${esc(s.label)}</span></div>
            <div class="dojo-signal-val">${esc(s.value)}</div>
          </div>`
          )
          .join("");

        const choicesHtml = rnd.choices
          .map((ch, idx) => {
            const isPicked = chosenChoice && chosenChoice.id === ch.id;
            return `
            <button type="button" class="dojo-choice-btn ${isPicked ? "is-selected" : ""}" data-choice-idx="${idx}" ${rt.awaitingNext ? "disabled" : ""}>
              <div class="dojo-sec-num">${t("决策 ", "Option ")}${esc(ch.id)}</div>
              <div class="dojo-choice-title">${esc(ch.label)}</div>
              <div class="dojo-choice-detail">${esc(ch.detail)}</div>
            </button>`;
          })
          .join("");

        const feedbackHtml = chosenEntry && chosenChoice
          ? `
          <div class="dojo-round-feedback" id="dojoRoundFeedback">
            <div class="dojo-round-feedback-head">
              <div>
                <strong>${t("本轮结果：", "Round Result: ")}</strong>
                <span class="dojo-pill ${chosenChoice.return_pct >= 0 ? "dojo-pill-spruce" : "dojo-pill-terracotta"}">
                  ${t("本轮盈亏 ", "P&L ")}${fmtPct(chosenChoice.return_pct, true)} (${chosenEntry.deltaMoney >= 0 ? "+" : ""}${fmtMoney(chosenEntry.deltaMoney, isEn)})
                </span>
                <span class="dojo-pill dojo-pill-slate">${t("盘中最大回撤 ", "Max Drawdown ")}${fmtPct(chosenChoice.drawdown_pct, false)}</span>
              </div>
              <button type="button" class="dojo-btn dojo-btn-primary" id="dojoSimNextBtn">
                ${rt.roundIdx + 1 < pc.rounds.length ? t("进入下一轮推演 →", "Next Round →") : t("揭晓真实历史事件与诊断 →", "Reveal Historical Case & Diagnosis →")}
              </button>
            </div>
            <p style="margin:0; font-size:0.87rem; line-height:1.65; color:var(--dojo-ink-secondary);">${esc(chosenChoice.feedback)}</p>
          </div>`
          : "";

        bodyHtml = `
          <div class="dojo-sim-briefing">
            <strong>${t("匿名任务代号 · ", "Blind Case Codename · ")}${esc(pc.codename)}${isEn ? ": " : "："}</strong>${esc(pc.briefing)}
          </div>
          <div>
            <div class="dojo-sec-num" style="margin-bottom:4px;">${esc(rnd.phase_label)}${t(`（第 ${rt.roundIdx + 1} / ${pc.rounds.length} 轮）`, ` (Round ${rt.roundIdx + 1} / ${pc.rounds.length})`)}</div>
            <p style="margin:0; font-size:0.92rem; line-height:1.7; color:var(--dojo-ink);">${esc(rnd.situation)}</p>
            <div class="dojo-signals-grid">${signalsHtml}</div>
            <div class="dojo-choices-grid">${choicesHtml}</div>
            ${feedbackHtml}
          </div>
        `;
      } else {
        const counts = { core: 0, barbell: 0, degen: 0 };
        rt.history.forEach((h) => {
          if (counts[h.choice.style] !== undefined) counts[h.choice.style] += 1;
        });
        let domStyle = "mixed";
        if (counts.barbell >= 2) domStyle = "barbell";
        else if (counts.core >= 2) domStyle = "core";
        else if (counts.degen >= 2) domStyle = "degen";

        const arch = pc.reveal.archetypes[domStyle] || pc.reveal.archetypes.mixed;
        const roundLogHtml = rt.history
          .map((h, i) => {
            const locRnd = pc.rounds[i];
            const locChoice = (locRnd && locRnd.choices.find((c) => c.id === h.choice.id)) || h.choice;
            return `
          <li>
            <strong>${t(`第 ${h.round} 轮：`, `Round ${h.round}: `)}</strong>${esc(locChoice.label)} →
            <span style="font-family:var(--font-mono); color:${h.choice.return_pct >= 0 ? "var(--dojo-spruce)" : "var(--dojo-crimson)"};">${fmtPct(h.choice.return_pct, true)}</span>
            ${t(`（期末 ${fmtMoney(h.capitalAfter, isEn)}）`, ` (Equity ${fmtMoney(h.capitalAfter, isEn)})`)}
          </li>`;
          })
          .join("");

        bodyHtml = `
          <div class="dojo-reveal-card" id="dojoSimRevealCard">
            <div class="dojo-reveal-badge-row">
              <span class="dojo-pill dojo-pill-terracotta">${t("历史真相揭晓", "Historical Reveal")}</span>
              <span class="dojo-pill dojo-pill-slate">${esc(pc.reveal.period)}</span>
              <span class="dojo-pill dojo-pill-spruce">${esc(pc.reveal.asset_focus)}</span>
            </div>
            <h4 style="margin:0; font-family:var(--dojo-serif); font-size:1.18rem;">${esc(pc.reveal.historical_event)}</h4>
            <p style="margin:0; font-size:0.9rem; line-height:1.7; color:var(--dojo-ink-secondary);">${esc(pc.reveal.what_actually_happened)}</p>

            <div class="dojo-diagnosis-box">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                <span class="dojo-sec-num">${t("行为偏差诊断与风格称号", "Behavioral Diagnosis & Archetype")}</span>
                <span class="dojo-pill dojo-pill-terracotta">${esc(arch.title)}</span>
              </div>
              <p style="margin:0; font-size:0.88rem; line-height:1.65; color:var(--dojo-ink);">${esc(arch.diagnosis)}</p>
            </div>

            <ul class="dojo-bullet-list" style="margin-top:2px;">${roundLogHtml}</ul>

            <div style="display:flex; justify-content:flex-end;">
              <button type="button" class="dojo-btn" id="dojoSimResetBtn">${t("重新推演本关", "Replay Case")}</button>
            </div>
          </div>
        `;
      }

      mountEl.innerHTML = `
        <div class="dojo-sec-head">
          <div>
            <div class="dojo-sec-num">${t("实盘推演 · 3 轮匿名历史关头模拟器", "SIMULATOR · 3-ROUND BLIND HISTORICAL CASE")}</div>
            <h3 class="dojo-sec-title">${esc(pc.title)}</h3>
          </div>
          <span class="dojo-pill dojo-pill-terracotta">${t("防剧透盲测 · 100 万起步", "Blind Test · $1M Start")}</span>
        </div>

        <div class="dojo-sim-hud">
          <div class="dojo-hud-cell">
            <div class="dojo-hud-label">${t("当前模拟净值", "Current Equity")}</div>
            <div class="dojo-hud-val ${retClass}" id="dojoSimCapital">${fmtMoney(rt.capital, isEn)}</div>
          </div>
          <div class="dojo-hud-cell">
            <div class="dojo-hud-label">${t("累计收益率", "Total Return")}</div>
            <div class="dojo-hud-val ${retClass}" id="dojoSimReturn">${fmtPct(cumRetPct, true)}</div>
          </div>
          <div class="dojo-hud-cell">
            <div class="dojo-hud-label">${t("最大回撤", "Max Drawdown")}</div>
            <div class="dojo-hud-val" id="dojoSimDD">${fmtPct(rt.maxDrawdownPct, false)}</div>
          </div>
          <div class="dojo-hud-cell">
            <div class="dojo-hud-label">${t("推演进度", "Progress")}</div>
            <div class="dojo-hud-val">${rt.finished ? t("已揭晓 3/3", "Revealed 3/3") : t(`第 ${rt.roundIdx + 1} / ${pc.rounds.length} 轮`, `Round ${rt.roundIdx + 1} / ${pc.rounds.length}`)}</div>
          </div>
        </div>

        <div class="dojo-equity-chart-wrap">${this.buildEquityChartSvg(chartPoints, isEn)}</div>
        ${bodyHtml}
      `;

      mountEl.querySelectorAll("[data-choice-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (rt.awaitingNext || rt.finished) return;
          const idx = Number(btn.getAttribute("data-choice-idx"));
          const rnd = pc.rounds[rt.roundIdx];
          const ch = rnd.choices[idx];
          if (!ch) return;

          const prevCap = rt.capital;
          const nextCap = Math.max(10000, prevCap * (1 + Number(ch.return_pct) / 100));
          const deltaMoney = nextCap - prevCap;
          rt.capital = nextCap;
          if (nextCap > rt.peak) rt.peak = nextCap;
          const eqDD = rt.peak > 0 ? ((rt.peak - nextCap) / rt.peak) * 100 : 0;
          rt.maxDrawdownPct = Math.max(rt.maxDrawdownPct, Number(ch.drawdown_pct || 0), eqDD);
          rt.history.push({
            round: rnd.round,
            choice: ch,
            capitalAfter: nextCap,
            deltaMoney,
          });
          rt.awaitingNext = true;
          this.renderPlayableCase(mountEl, data, locale);
        });
      });

      const nextBtn = mountEl.querySelector("#dojoSimNextBtn");
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          rt.awaitingNext = false;
          if (rt.roundIdx + 1 < pc.rounds.length) {
            rt.roundIdx += 1;
          } else {
            rt.finished = true;
            const counts = { core: 0, barbell: 0, degen: 0 };
            rt.history.forEach((h) => {
              if (counts[h.choice.style] !== undefined) counts[h.choice.style] += 1;
            });
            const domStyle =
              counts.barbell >= 2 ? "barbell" : counts.core >= 2 ? "core" : counts.degen >= 2 ? "degen" : "mixed";
            const arch = pc.reveal.archetypes[domStyle] || pc.reveal.archetypes.mixed;
            this.state.sims[lid] = {
              finalCapital: Math.round(rt.capital),
              returnPct: Number((((rt.capital - pc.initial_capital) / pc.initial_capital) * 100).toFixed(2)),
              maxDrawdownPct: Number(rt.maxDrawdownPct.toFixed(2)),
              style: domStyle,
              archetypeTitle: arch.title,
              completedAt: new Date().toISOString(),
            };
            this.saveState();
            this.refreshLessonBadge(lid, locale);
            this.notify(t(`模拟器通关！称号：${arch.title}`, `Case complete! Archetype: ${arch.title}`));
          }
          this.renderPlayableCase(mountEl, data, locale);
        });
      }

      const resetBtn = mountEl.querySelector("#dojoSimResetBtn");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          this._simRuntime.delete(lid);
          this.renderPlayableCase(mountEl, data, locale);
        });
      }
    }

    renderQuiz(mountEl, data, locale = "zh") {
      if (!mountEl) return;
      const lid = data.lesson_id;
      const isEn = locale === "en";
      const t = (zh, en) => (isEn ? en : zh);
      const saved = this.state.quizzes[lid] || { answers: {}, score: 0, total: data.quiz.length, answeredCount: 0 };

      const renderInner = () => {
        const answers = saved.answers || {};
        let score = 0;
        let answeredCount = 0;
        data.quiz.forEach((q, idx) => {
          if (answers[idx] !== undefined) {
            answeredCount += 1;
            if (answers[idx] === q.correct_index) score += 1;
          }
        });
        saved.score = score;
        saved.answeredCount = answeredCount;
        saved.total = data.quiz.length;

        mountEl.innerHTML = `
          <div class="dojo-sec-head">
            <div>
              <div class="dojo-sec-num">${t("实战快测 · 情景条件反射检验", "QUICK QUIZ · SITUATIONAL REFLEX CHECK")}</div>
              <h3 class="dojo-sec-title">${t("检验实盘条件反射（非死记定义）", "Test Real-Time Decision Reflexes (Not Rote Definitions)")}</h3>
            </div>
            <span class="dojo-pill ${answeredCount === data.quiz.length ? "dojo-pill-spruce" : "dojo-pill-slate"}" id="dojoQuizScoreBadge">
              ${t(`得分 ${score} / ${data.quiz.length}（已答 ${answeredCount}/${data.quiz.length}）`, `Score ${score} / ${data.quiz.length} (${answeredCount}/${data.quiz.length} answered)`)}
            </span>
          </div>

          <div class="dojo-quiz-list">
            ${data.quiz
              .map((q, qIdx) => {
                const picked = answers[qIdx];
                const isAnswered = picked !== undefined;
                return `
                <div class="dojo-quiz-item" data-quiz-q="${qIdx}">
                  <p class="dojo-quiz-q">Q${qIdx + 1}. ${esc(q.scenario)}</p>
                  <div class="dojo-quiz-opts">
                    ${q.options
                      .map((opt, oIdx) => {
                        let cls = "";
                        if (isAnswered) {
                          if (oIdx === q.correct_index) cls = "is-correct";
                          else if (oIdx === picked) cls = "is-wrong";
                        }
                        return `<button type="button" class="dojo-quiz-opt ${cls}" data-q-idx="${qIdx}" data-o-idx="${oIdx}" ${isAnswered ? "disabled" : ""}>${esc(opt)}</button>`;
                      })
                      .join("")}
                  </div>
                  ${
                    isAnswered
                      ? `<div class="dojo-quiz-explain"><strong>${picked === q.correct_index ? t("回答正确：", "Correct: ") : t("复盘纠偏：", "Debrief: ")}</strong>${esc(q.explanation)}</div>`
                      : ""
                  }
                </div>`;
              })
              .join("")}
          </div>
          ${
            answeredCount > 0
              ? `<div style="margin-top:14px; display:flex; justify-content:flex-end;"><button type="button" class="dojo-btn" id="dojoQuizResetBtn">${t("重置本课快测", "Reset Quiz")}</button></div>`
              : ""
          }
        `;

        mountEl.querySelectorAll(".dojo-quiz-opt").forEach((btn) => {
          btn.addEventListener("click", () => {
            const qIdx = Number(btn.getAttribute("data-q-idx"));
            const oIdx = Number(btn.getAttribute("data-o-idx"));
            saved.answers[qIdx] = oIdx;
            this.state.quizzes[lid] = saved;
            renderInner();
            this.saveState();
            this.refreshLessonBadge(lid, locale);
          });
        });

        const resetBtn = mountEl.querySelector("#dojoQuizResetBtn");
        if (resetBtn) {
          resetBtn.addEventListener("click", () => {
            saved.answers = {};
            saved.score = 0;
            saved.answeredCount = 0;
            this.state.quizzes[lid] = saved;
            renderInner();
            this.saveState();
            this.refreshLessonBadge(lid, locale);
          });
        }
      };

      renderInner();
    }

    refreshLessonBadge(lid, locale = "zh") {
      const badge = document.getElementById("dojoLessonStatusBadge");
      if (!badge) return;
      const isEn = locale === "en";
      const cleared = this.isLessonCleared(lid);
      badge.textContent = cleared
        ? (isEn ? "Lesson Cleared" : "本课实战已通关")
        : (isEn ? "Barbell Practical Lab" : "哑铃实战样板课");
      badge.className = `dojo-pill ${cleared ? "dojo-pill-spruce" : "dojo-pill-terracotta"}`;
    }
  }

  global.A9Dojo = new A9DojoEngine();
})(window);
