/**
 * InvestLearning A9 Practical Dojo Engine
 * Shared by SPA (`web/index.html`) and static lesson pages (`web/lessons/m01_l0*.html`).
 * Manages:
 *  - A6 -> A9 Barbell Compounding Progress Dashboard + JSON export/import
 *  - Enriched lesson manifest & lazy JSON loading (zero 404 for unenriched lessons)
 *  - Dual-track switcher (A9 Practical Mode / Academic Hardcore Mode)
 *  - Lazy video player with graceful WebP fallback
 *  - Persistent A9 Checklist, 3-Round Anonymous Historical Case Simulator, Situational Quiz
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "investlearning_a9_dojo_v1";
  const M01_CATALOG = [
    { id: "m01_l01", num: "L01", modIdx: 0, lIdx: 0, title: "央行资产负债表与净流动性", hasVideo: true },
    { id: "m01_l02", num: "L02", modIdx: 0, lIdx: 1, title: "国债收益率曲线与利差倒挂", hasVideo: false },
    { id: "m01_l03", num: "L03", modIdx: 0, lIdx: 2, title: "库存周期与大类资产轮动", hasVideo: false },
    { id: "m01_l04", num: "L04", modIdx: 0, lIdx: 3, title: "汇率机制与跨境资本流动", hasVideo: false },
    { id: "m01_l05", num: "L05", modIdx: 0, lIdx: 4, title: "全天候资产配置策略", hasVideo: false },
  ];

  const STAGES = [
    {
      code: "A6",
      name: "生存防爆仓",
      desc: "看懂宏观水源与回撤边界，绝不在紧缩期盲目加杠杆，守住本金生命线。",
      minCleared: 0,
    },
    {
      code: "A7",
      name: "体系与风控",
      desc: "80/20 哑铃成型，用量化 Checklist 与 <=1.5% 单笔止损替代情绪直觉。",
      minCleared: 1,
    },
    {
      code: "A8",
      name: "多因子与期权复利",
      desc: "跨资产低相关底仓复利叠加周期拐点非对称凸性，平滑净值曲线。",
      minCleared: 3,
    },
    {
      code: "A9",
      name: "大周期与非对称收割",
      desc: "识别宏观体制切换，以底仓守江山、用高赔率投机仓捕捉时代级错杀。",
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

  function fmtMoney(val) {
    const n = Number(val) || 0;
    return "¥" + Math.round(n).toLocaleString("en-US");
  }

  function fmtPct(val, showSign) {
    const n = Number(val) || 0;
    const prefix = showSign && n > 0 ? "+" : "";
    return `${prefix}${n.toFixed(1)}%`;
  }

  function defaultState() {
    return {
      version: 1,
      checklists: {}, // { lessonId: { checkId: true } }
      sims: {},       // { lessonId: { finalCapital, returnPct, maxDrawdownPct, style, archetypeTitle, completedAt } }
      quizzes: {},    // { lessonId: { answers: { idx: optIdx }, score, total } }
      modePref: "practical",
    };
  }

  class A9DojoEngine {
    constructor() {
      this.state = this.loadState();
      this._manifestPromise = null;
      this._manifestSet = null;
      this._enrichCache = new Map();
      this._simRuntime = new Map(); // per-lesson active simulator session
      this._overviewContainer = null;
      this._overviewOptions = {};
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
      const stats = this.computeSummaryStats();
      const onOpenLesson = options.onOpenLesson;

      const ladderHtml = STAGES.map((st, idx) => {
        const isCurrent = idx === stats.currentStageIdx;
        const isUnlocked = idx < stats.currentStageIdx;
        const cls = isCurrent ? "is-current" : isUnlocked ? "is-unlocked" : "";
        const statusText = isCurrent ? "当前段位" : isUnlocked ? "已跨越" : `通关 ${st.minCleared} 课解锁`;
        return `
          <div class="dojo-stage-card ${cls}">
            <div class="dojo-stage-top">
              <span class="dojo-stage-code">${st.code}</span>
              <span class="dojo-stage-status">${statusText}</span>
            </div>
            <div class="dojo-stage-name">${esc(st.name)}</div>
            <div class="dojo-stage-desc">${esc(st.desc)}</div>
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
          ? `<span class="dojo-pill dojo-pill-spruce">已通关</span>`
          : item.hasVideo
          ? `<span class="dojo-pill dojo-pill-terracotta">音画动画</span>`
          : `<span class="dojo-pill dojo-pill-slate">实战样板</span>`;

        const simTxt = sim ? `模拟 ${fmtPct(sim.returnPct, true)}` : "待推演";
        const quizTxt = quiz ? `快测 ${quiz.score}/${quiz.total}` : `清单 ${chkDone}/5`;

        return `
          <button type="button" class="dojo-lesson-card ${cleared ? "is-cleared" : ""}" data-dojo-open-mod="${item.modIdx}" data-dojo-open-lesson="${item.lIdx}" data-dojo-lesson-id="${item.id}">
            <div>
              <div class="dojo-lesson-card-top">
                <span class="dojo-sec-num">${item.num}</span>
                ${statusPill}
              </div>
              <div class="dojo-lesson-card-title">${esc(item.title)}</div>
            </div>
            <div class="dojo-lesson-card-meta">
              <span>${simTxt}</span>
              <span>${quizTxt}</span>
            </div>
          </button>
        `;
      }).join("");

      const simStatVal = stats.avgSimCapital ? fmtMoney(stats.avgSimCapital) : "¥1,000,000";
      const simStatSub =
        stats.simDoneCount > 0
          ? `已完成 ${stats.simDoneCount}/${stats.totalLessons} 场 · 最佳 ${fmtPct(stats.bestSimReturn, true)}`
          : "起始 100 万匿名历史实战推演";

      container.innerHTML = `
        <section class="dojo-overview-panel" aria-label="A6 至 A9 哑铃复利实战道场">
          <div class="dojo-overview-head">
            <div>
              <div class="dojo-eyebrow">A6 → A9 · BARBELL COMPOUNDING DOJO</div>
              <h2 class="dojo-overview-title">A6 → A9 哑铃复利与适量投机成长道场</h2>
              <p class="dojo-overview-sub">
                把持续主动现金流与主业储蓄，系统化拆分为 <strong>80% 稳健复利底仓</strong> 与 <strong>20% 受控高赔率投机仓（单笔硬止损 ≤ 总净值 1%–2%）</strong>，在真实历史关头演练纪律、穿越周期。
              </p>
            </div>
            <div class="dojo-backup-actions">
              <button type="button" class="dojo-btn" id="dojoExportBtn">导出进度 JSON</button>
              <button type="button" class="dojo-btn" id="dojoImportBtn">导入备份</button>
              <input type="file" id="dojoImportFile" accept="application/json,.json" class="dojo-is-hidden" aria-label="导入道场进度文件">
            </div>
          </div>

          <div class="dojo-ladder-grid">${ladderHtml}</div>

          <div class="dojo-stats-strip">
            <div class="dojo-stat-box">
              <div class="dojo-stat-label">已通关实战样板课</div>
              <div class="dojo-stat-val" id="dojoStatCleared">${stats.clearedCount} / ${stats.totalLessons}</div>
              <div class="dojo-stat-sub">完成历史模拟器 + 情景快测即点亮</div>
            </div>
            <div class="dojo-stat-box">
              <div class="dojo-stat-label">实盘 Checklist 完成度</div>
              <div class="dojo-stat-val" id="dojoStatChecklist">${stats.checkedCount} / ${stats.totalChecklist} (${stats.checklistPct}%)</div>
              <div class="dojo-progress-track"><div class="dojo-progress-fill" style="width:${stats.checklistPct}%"></div></div>
            </div>
            <div class="dojo-stat-box">
              <div class="dojo-stat-label">历史模拟器累计战绩</div>
              <div class="dojo-stat-val" id="dojoStatSim">${simStatVal}</div>
              <div class="dojo-stat-sub">${simStatSub}</div>
            </div>
            <div class="dojo-stat-box">
              <div class="dojo-stat-label">当前成长阶梯</div>
              <div class="dojo-stat-val" id="dojoStatStage">${stats.currentStage.code} · ${stats.currentStage.name}</div>
              <div class="dojo-stat-sub">本地持久化 · 随时 JSON 备份</div>
            </div>
          </div>

          <div class="dojo-quick-head">
            <div class="dojo-quick-title">
              <span>Module 01 · 宏观流动性实战样板课直达</span>
              <span class="dojo-pill dojo-pill-terracotta">5 课全升级 · 含双轨模式</span>
            </div>
            <button type="button" class="dojo-btn dojo-btn-primary" id="dojoLaunchM01Btn">进入第 01 课实战模式 →</button>
          </div>

          <div class="dojo-m01-grid">${lessonCardsHtml}</div>
        </section>
      `;

      // Bind lesson launch buttons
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
        exportBtn.addEventListener("click", () => this.exportProgress());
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
              this.notify("已恢复 A6 → A9 道场进度备份");
            } catch {
              this.notify("导入失败：请检查 JSON 备份文件格式", "warning");
            }
          };
          reader.readAsText(file);
          importInput.value = "";
        });
      }
    }

    exportProgress() {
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
      this.notify("已导出道场进度 JSON 备份");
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
        <div class="dojo-mode-bar" role="region" aria-label="课程学习模式切换">
          <div class="dojo-mode-switch" role="tablist">
            <button type="button" class="dojo-mode-btn ${activeMode === "practical" ? "active" : ""}" role="tab" data-dojo-mode="practical" id="dojoModePracticalBtn">⚡ A9 实战干货模式</button>
            <button type="button" class="dojo-mode-btn ${activeMode === "academic" ? "active" : ""}" role="tab" data-dojo-mode="academic" id="dojoModeAcademicBtn">🔬 学术硬核模式</button>
          </div>
          <div class="dojo-mode-meta">
            <span class="dojo-pill ${cleared ? "dojo-pill-spruce" : "dojo-pill-terracotta"}" id="dojoLessonStatusBadge">${cleared ? "本课实战已通关" : "哑铃实战样板课"}</span>
            <span>随时一键切换学术公式与 Python 沙盒</span>
          </div>
        </div>
      `;

      switcherMount.querySelectorAll(".dojo-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          applyMode(btn.getAttribute("data-dojo-mode"));
        });
      });

      this.renderPracticalContent(practicalMount, enrichData, {
        assetPrefix,
        onSwitchAcademic: () => applyMode("academic"),
        interactiveSpaHref,
      });

      applyMode(activeMode);
    }

    renderPracticalContent(container, data, opts = {}) {
      const lid = data.lesson_id;
      const prefix = opts.assetPrefix || "";
      const coverSrc = `${prefix}${data.media.cover}`;
      const comicSrc = `${prefix}${data.media.comic}`;
      const video = data.media.video || null;
      const posterSrc = video ? `${prefix}${video.poster || data.media.cover}` : coverSrc;

      const tldr = data.tldr_a9;
      const core80 = data.barbell_playbook.core_80;
      const spec20 = data.barbell_playbook.spec_20;
      const ws = data.war_story;
      const cp = data.comic_panel;

      container.innerHTML = `
        <div class="dojo-practical-root" data-lesson-id="${esc(lid)}">
          <!-- 1. Visual Hero + Optional 15s Mechanism Video -->
          <div class="dojo-media-card">
            <div class="dojo-media-stage" id="dojoHeroMediaStage">
              <img src="${esc(coverSrc)}" alt="${esc(data.media.cover_alt || data.title_zh)}" loading="eager" id="dojoHeroCoverImg">
              ${
                video
                  ? `<div class="dojo-video-overlay" id="dojoVideoOverlay">
                      <button type="button" class="dojo-play-btn" id="dojoPlayVideoBtn">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                        <span>播放 ${esc(video.duration_sec)}s 机制动画短片</span>
                      </button>
                    </div>`
                  : ""
              }
            </div>
            <div class="dojo-media-caption">
              <span id="dojoHeroCaptionText">${esc(video ? video.caption : data.media.cover_alt || data.title_zh)}</span>
              <span class="dojo-pill dojo-pill-slate">${video ? `${esc(video.duration_sec)}s 音画动画 · 懒加载` : "编辑部视觉隐喻"}</span>
            </div>
          </div>

          <!-- 2. 30s Plain Intuition -->
          <section class="dojo-card">
            <div class="dojo-sec-head">
              <div>
                <div class="dojo-sec-num">STEP 01 · 30 秒人话直觉</div>
                <h3 class="dojo-sec-title">先看懂钱怎么赚、怎么亏</h3>
              </div>
              <span class="dojo-pill dojo-pill-terracotta">第一性原理</span>
            </div>
            <blockquote class="dojo-hook-quote">${esc(tldr.hook)}</blockquote>
            <p class="dojo-intuition-text">${esc(tldr.plain_intuition)}</p>
            <div class="dojo-metaphor-box">
              <div class="dojo-metaphor-label">生活隐喻</div>
              <div>${esc(tldr.metaphor)}</div>
            </div>
          </section>

          <!-- 3. Barbell 80/20 Playbook -->
          <section class="dojo-card">
            <div class="dojo-sec-head">
              <div>
                <div class="dojo-sec-num">STEP 02 · A6 → A9 哑铃实盘用法</div>
                <h3 class="dojo-sec-title">持续主动现金流的 80% 底仓 + 20% 高赔率投机</h3>
              </div>
              <span class="dojo-pill dojo-pill-spruce">80/20 哑铃架构</span>
            </div>
            <div class="dojo-barbell-grid">
              <div class="dojo-barbell-col dojo-barbell-core">
                <span class="dojo-pill dojo-pill-spruce" style="align-self:flex-start;">80% 稳健复利底仓</span>
                <h4>${esc(core80.title)}</h4>
                <ul class="dojo-bullet-list">
                  ${core80.actions.map((a) => `<li>${esc(a)}</li>`).join("")}
                </ul>
                <div class="dojo-threshold-box">
                  <strong>核心红绿灯阈值：</strong>${esc(core80.metrics_threshold)}
                </div>
              </div>

              <div class="dojo-barbell-col dojo-barbell-spec">
                <span class="dojo-pill dojo-pill-terracotta" style="align-self:flex-start;">20% 适量高赔率投机 · 赔率 ≥ 3:1</span>
                <h4>${esc(spec20.title)}</h4>
                <ul class="dojo-bullet-list">
                  ${spec20.asymmetric_setups.map((s) => `<li>${esc(s)}</li>`).join("")}
                </ul>
                <div class="dojo-redline-box">
                  <strong>硬止损红线（≤ 总净值 1%–2%）：</strong>${esc(spec20.risk_cap)}
                </div>
                <div class="dojo-invalidation-box">
                  <strong>逻辑失效撤退条件：</strong>${esc(spec20.invalidation)}
                </div>
              </div>
            </div>
          </section>

          <!-- 4. War Story + Comic Diptych -->
          <section class="dojo-card">
            <div class="dojo-sec-head">
              <div>
                <div class="dojo-sec-num">STEP 03 · 真实金融史大案 &amp; 一图秒懂</div>
                <h3 class="dojo-sec-title">${esc(ws.title)}</h3>
              </div>
              <span class="dojo-pill dojo-pill-slate">历史年份 · ${esc(ws.year)}</span>
            </div>
            <div class="dojo-story-grid">
              <div class="dojo-dossier-grid">
                <div class="dojo-dossier-cell">
                  <div class="dojo-dossier-cell-label">盘面与数据异常信号</div>
                  <p>${esc(ws.signal_on_tape)}</p>
                </div>
                <div class="dojo-dossier-cell">
                  <div class="dojo-dossier-cell-label">暴赚与爆仓胜负手</div>
                  <p>${esc(ws.turning_point)}</p>
                </div>
                <div class="dojo-dossier-cell">
                  <div class="dojo-dossier-cell-label">A9 实盘启发</div>
                  <p>${esc(ws.a9_takeaway)}</p>
                </div>
              </div>

              <div class="dojo-comic-frame">
                <div class="dojo-comic-img-wrap">
                  <img src="${esc(comicSrc)}" alt="${esc(data.media.comic_alt || cp.title)}" loading="lazy">
                </div>
                <div class="dojo-comic-labels">
                  <div class="dojo-comic-label-cell is-left">← ${esc(cp.left_label)}</div>
                  <div class="dojo-comic-label-cell is-right">${esc(cp.right_label)} →</div>
                </div>
                <div class="dojo-comic-caption">
                  <strong>${esc(cp.title)}：</strong>${esc(cp.caption)}
                </div>
              </div>
            </div>
          </section>

          <!-- 5. Interactive A9 Checklist + 3 Pitfalls -->
          <section class="dojo-card">
            <div class="dojo-sec-head">
              <div>
                <div class="dojo-sec-num">STEP 04 · A9 实盘检查清单 &amp; 致命误区</div>
                <h3 class="dojo-sec-title">开仓前逐项核对，阻断情绪决策</h3>
              </div>
              <span class="dojo-pill dojo-pill-spruce" id="dojoChecklistCounter">0 / ${data.a9_checklist.length} 已核对</span>
            </div>
            <div class="dojo-checklist-list" id="dojoChecklistMount"></div>

            <div class="dojo-pitfalls-grid">
              ${data.pitfalls
                .map(
                  (p) => `
                <div class="dojo-pitfall-card">
                  <div class="dojo-pitfall-trap">
                    <span class="dojo-tag-bad">散户 / A7 直觉陷阱</span>
                    <div>${esc(p.retail_trap)}</div>
                  </div>
                  <div class="dojo-pitfall-lens">
                    <span class="dojo-tag-good">A9 职业视角</span>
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
              <strong>想深挖底层数学公式、完整 SVG 架构图与 Python 回测代码？</strong>
              <div style="font-size:0.83rem; color:var(--dojo-ink-muted); margin-top:3px;">本课完整学术推导、FRED 实测数据与浏览器 Pyodide 沙盒零删减保留。</div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="dojo-btn dojo-btn-primary" id="dojoJumpAcademicBtn">🔬 切换学术硬核模式</button>
              ${
                opts.interactiveSpaHref
                  ? `<a class="dojo-btn" href="${esc(opts.interactiveSpaHref)}">打开交互式 Python 沙盒 →</a>`
                  : ""
              }
            </div>
          </div>
        </div>
      `;

      // Bind lazy video player with graceful fallback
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
            vidEl.setAttribute("aria-label", video.caption || data.title_zh);
            vidEl.addEventListener("error", () => {
              stage.innerHTML = `<img src="${esc(coverSrc)}" alt="${esc(data.media.cover_alt || data.title_zh)}">`;
              if (capText) {
                capText.textContent = `${video.caption}（当前网络无法拉取视频流，已自动降级为高清封面图）`;
              }
            });
            stage.innerHTML = "";
            stage.appendChild(vidEl);
            vidEl.play().catch(() => {});
          });
        }
      }

      // Bind academic bridge button
      const jumpBtn = container.querySelector("#dojoJumpAcademicBtn");
      if (jumpBtn && typeof opts.onSwitchAcademic === "function") {
        jumpBtn.addEventListener("click", () => {
          opts.onSwitchAcademic();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      }

      // Mount interactive checklist, playable case, and quiz
      this.renderChecklist(container.querySelector("#dojoChecklistMount"), container.querySelector("#dojoChecklistCounter"), data);
      this.renderPlayableCase(container.querySelector("#dojoPlayableCaseMount"), data);
      this.renderQuiz(container.querySelector("#dojoQuizMount"), data);
    }

    renderChecklist(mountEl, counterEl, data) {
      if (!mountEl) return;
      const lid = data.lesson_id;
      const savedMap = this.state.checklists[lid] || {};

      const updateCounter = () => {
        const done = Object.values(this.state.checklists[lid] || {}).filter(Boolean).length;
        if (counterEl) counterEl.textContent = `${done} / ${data.a9_checklist.length} 已核对`;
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

    buildEquityChartSvg(points) {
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
          return `
            <rect x="${(c.x - barW / 2).toFixed(1)}" y="${c.y.toFixed(1)}" width="${barW}" height="${barH.toFixed(1)}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1"/>
            <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="${stroke}"/>
            <text x="${c.x.toFixed(1)}" y="${Math.max(12, c.y - 6).toFixed(1)}" text-anchor="middle" font-size="10" font-family="var(--font-mono)" fill="var(--dojo-ink)">${Math.round(c.capital / 10000)}万</text>
            <text x="${c.x.toFixed(1)}" y="${h - 4}" text-anchor="middle" font-size="10" font-family="var(--font-mono)" fill="var(--dojo-ink-muted)">${esc(c.label)}</text>
          `;
        })
        .join("");

      return `
        <svg viewBox="0 0 ${w} ${h}" width="100%" height="110" role="img" aria-label="模拟器净值演进曲线" style="display:block; max-height:120px;">
          <line x1="${padX - 10}" y1="${baseLineY.toFixed(1)}" x2="${w - padX + 10}" y2="${baseLineY.toFixed(1)}" stroke="var(--dojo-border-strong)" stroke-dasharray="4 3" stroke-width="1"/>
          <polyline points="${polyPoints}" fill="none" stroke="var(--dojo-terracotta)" stroke-width="2"/>
          ${bars}
        </svg>
      `;
    }

    renderPlayableCase(mountEl, data) {
      if (!mountEl) return;
      const lid = data.lesson_id;
      const pc = data.playable_case;

      if (!this._simRuntime.has(lid)) {
        this._simRuntime.set(lid, {
          roundIdx: 0,
          capital: pc.initial_capital,
          peak: pc.initial_capital,
          maxDrawdownPct: 0,
          history: [], // { round, choice, capitalAfter, deltaMoney }
          awaitingNext: false,
          finished: false,
        });
      }

      const rt = this._simRuntime.get(lid);
      const cumRetPct = ((rt.capital - pc.initial_capital) / pc.initial_capital) * 100;
      const chartPoints = [{ label: "起点", capital: pc.initial_capital }].concat(
        rt.history.map((h) => ({ label: `R${h.round}`, capital: h.capitalAfter }))
      );

      const retClass = cumRetPct > 0.05 ? "is-pos" : cumRetPct < -0.05 ? "is-neg" : "";

      let bodyHtml = "";
      if (!rt.finished) {
        const rnd = pc.rounds[rt.roundIdx];
        const chosenEntry = rt.awaitingNext ? rt.history[rt.history.length - 1] : null;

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
            const isPicked = chosenEntry && chosenEntry.choice.id === ch.id;
            return `
            <button type="button" class="dojo-choice-btn ${isPicked ? "is-selected" : ""}" data-choice-idx="${idx}" ${rt.awaitingNext ? "disabled" : ""}>
              <div class="dojo-sec-num">决策 ${esc(ch.id)}</div>
              <div class="dojo-choice-title">${esc(ch.label)}</div>
              <div class="dojo-choice-detail">${esc(ch.detail)}</div>
            </button>`;
          })
          .join("");

        const feedbackHtml = chosenEntry
          ? `
          <div class="dojo-round-feedback" id="dojoRoundFeedback">
            <div class="dojo-round-feedback-head">
              <div>
                <strong>本轮结果：</strong>
                <span class="dojo-pill ${chosenEntry.choice.return_pct >= 0 ? "dojo-pill-spruce" : "dojo-pill-terracotta"}">
                  本轮盈亏 ${fmtPct(chosenEntry.choice.return_pct, true)} (${chosenEntry.deltaMoney >= 0 ? "+" : ""}${fmtMoney(chosenEntry.deltaMoney)})
                </span>
                <span class="dojo-pill dojo-pill-slate">盘中最大回撤 ${fmtPct(chosenEntry.choice.drawdown_pct, false)}</span>
              </div>
              <button type="button" class="dojo-btn dojo-btn-primary" id="dojoSimNextBtn">
                ${rt.roundIdx + 1 < pc.rounds.length ? "进入下一轮推演 →" : "揭晓真实历史事件与诊断 →"}
              </button>
            </div>
            <p style="margin:0; font-size:0.87rem; line-height:1.65; color:var(--dojo-ink-secondary);">${esc(chosenEntry.choice.feedback)}</p>
          </div>`
          : "";

        bodyHtml = `
          <div class="dojo-sim-briefing">
            <strong>匿名任务代号 · ${esc(pc.codename)}：</strong>${esc(pc.briefing)}
          </div>
          <div>
            <div class="dojo-sec-num" style="margin-bottom:4px;">${esc(rnd.phase_label)}（第 ${rt.roundIdx + 1} / ${pc.rounds.length} 轮）</div>
            <p style="margin:0; font-size:0.92rem; line-height:1.7; color:var(--dojo-ink);">${esc(rnd.situation)}</p>
            <div class="dojo-signals-grid">${signalsHtml}</div>
            <div class="dojo-choices-grid">${choicesHtml}</div>
            ${feedbackHtml}
          </div>
        `;
      } else {
        // Compute dominant behavioral style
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
          .map(
            (h) => `
          <li>
            <strong>第 ${h.round} 轮：</strong>${esc(h.choice.label)} →
            <span style="font-family:var(--font-mono); color:${h.choice.return_pct >= 0 ? "var(--dojo-spruce)" : "var(--dojo-crimson)"};">${fmtPct(h.choice.return_pct, true)}</span>
            （期末 ${fmtMoney(h.capitalAfter)}）
          </li>`
          )
          .join("");

        bodyHtml = `
          <div class="dojo-reveal-card" id="dojoSimRevealCard">
            <div class="dojo-reveal-badge-row">
              <span class="dojo-pill dojo-pill-terracotta">历史真相揭晓</span>
              <span class="dojo-pill dojo-pill-slate">${esc(pc.reveal.period)}</span>
              <span class="dojo-pill dojo-pill-spruce">${esc(pc.reveal.asset_focus)}</span>
            </div>
            <h4 style="margin:0; font-family:var(--dojo-serif); font-size:1.18rem;">${esc(pc.reveal.historical_event)}</h4>
            <p style="margin:0; font-size:0.9rem; line-height:1.7; color:var(--dojo-ink-secondary);">${esc(pc.reveal.what_actually_happened)}</p>

            <div class="dojo-diagnosis-box">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                <span class="dojo-sec-num">行为偏差诊断 &amp; 风格称号</span>
                <span class="dojo-pill dojo-pill-terracotta">${esc(arch.title)}</span>
              </div>
              <p style="margin:0; font-size:0.88rem; line-height:1.65; color:var(--dojo-ink);">${esc(arch.diagnosis)}</p>
            </div>

            <ul class="dojo-bullet-list" style="margin-top:2px;">${roundLogHtml}</ul>

            <div style="display:flex; justify-content:flex-end;">
              <button type="button" class="dojo-btn" id="dojoSimResetBtn">重新推演本关</button>
            </div>
          </div>
        `;
      }

      mountEl.innerHTML = `
        <div class="dojo-sec-head">
          <div>
            <div class="dojo-sec-num">STEP 05 · 3 轮匿名历史关头实盘模拟器</div>
            <h3 class="dojo-sec-title">${esc(pc.title)}</h3>
          </div>
          <span class="dojo-pill dojo-pill-terracotta">防剧透盲测 · 100 万起步</span>
        </div>

        <div class="dojo-sim-hud">
          <div class="dojo-hud-cell">
            <div class="dojo-hud-label">当前模拟净值</div>
            <div class="dojo-hud-val ${retClass}" id="dojoSimCapital">${fmtMoney(rt.capital)}</div>
          </div>
          <div class="dojo-hud-cell">
            <div class="dojo-hud-label">累计收益率</div>
            <div class="dojo-hud-val ${retClass}" id="dojoSimReturn">${fmtPct(cumRetPct, true)}</div>
          </div>
          <div class="dojo-hud-cell">
            <div class="dojo-hud-label">最大回撤</div>
            <div class="dojo-hud-val" id="dojoSimDD">${fmtPct(rt.maxDrawdownPct, false)}</div>
          </div>
          <div class="dojo-hud-cell">
            <div class="dojo-hud-label">推演进度</div>
            <div class="dojo-hud-val">${rt.finished ? "已揭晓 3/3" : `第 ${rt.roundIdx + 1} / ${pc.rounds.length} 轮`}</div>
          </div>
        </div>

        <div class="dojo-equity-chart-wrap">${this.buildEquityChartSvg(chartPoints)}</div>
        ${bodyHtml}
      `;

      // Bind choice clicks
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
          this.renderPlayableCase(mountEl, data);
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
            this.refreshLessonBadge(lid);
            this.notify(`模拟器通关！称号：${arch.title}`);
          }
          this.renderPlayableCase(mountEl, data);
        });
      }

      const resetBtn = mountEl.querySelector("#dojoSimResetBtn");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          this._simRuntime.delete(lid);
          this.renderPlayableCase(mountEl, data);
        });
      }
    }

    renderQuiz(mountEl, data) {
      if (!mountEl) return;
      const lid = data.lesson_id;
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
              <div class="dojo-sec-num">STEP 06 · 实战情景快测</div>
              <h3 class="dojo-sec-title">检验实盘条件反射（非死记定义）</h3>
            </div>
            <span class="dojo-pill ${answeredCount === data.quiz.length ? "dojo-pill-spruce" : "dojo-pill-slate"}" id="dojoQuizScoreBadge">
              得分 ${score} / ${data.quiz.length}（已答 ${answeredCount}/${data.quiz.length}）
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
                      ? `<div class="dojo-quiz-explain"><strong>${picked === q.correct_index ? "回答正确" : "复盘纠偏"}：</strong>${esc(q.explanation)}</div>`
                      : ""
                  }
                </div>`;
              })
              .join("")}
          </div>
          ${
            answeredCount > 0
              ? `<div style="margin-top:14px; display:flex; justify-content:flex-end;"><button type="button" class="dojo-btn" id="dojoQuizResetBtn">重置本课快测</button></div>`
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
            this.refreshLessonBadge(lid);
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
            this.refreshLessonBadge(lid);
          });
        }
      };

      renderInner();
    }

    refreshLessonBadge(lid) {
      const badge = document.getElementById("dojoLessonStatusBadge");
      if (!badge) return;
      const cleared = this.isLessonCleared(lid);
      badge.textContent = cleared ? "本课实战已通关" : "哑铃实战样板课";
      badge.className = `dojo-pill ${cleared ? "dojo-pill-spruce" : "dojo-pill-terracotta"}`;
    }
  }

  global.A9Dojo = new A9DojoEngine();
})(window);
