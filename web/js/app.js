/**
 * InvestLearning Web Platform Application Controller
 * Handles Navigation, Deep-Link Hash Routing, Locale Mode, Sidebar Tree,
 * Real Pyodide WASM Python Execution, Classical Finance Library, and Visualizers.
 */

const PYODIDE_VERSION = "0.26.4";
const PYODIDE_CDN_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const PYODIDE_PACKAGE_MAP = {
  numpy: "numpy",
  pandas: "pandas",
  scipy: "scipy",
  sklearn: "scikit-learn",
};
const PYODIDE_OPTIONAL_PACKAGES = {
  statsmodels: "statsmodels",
};
const EN_DEEP_DIVE_IDS = new Set([
  "m01_l01", "m02_l01", "m03_l01", "m04_l01", "m05_l01",
  "m06_l01", "m07_l01", "m08_l01", "m09_l01", "m10_l01",
]);

class InvestLearningApp {
  constructor() {
    window.app = this;
    this.currentModuleIndex = 0;
    this.currentLessonIndex = 0;
    this.expandedModules = new Set([0]);
    this.currentTab = "theory"; // 'theory', 'guide', 'code', 'qa'
    this.activeVisualizer = "kline"; // 'kline', 'lob', 'markowitz', 'kelly', 'dcf'

    // Persistent state (start with empty progress for new visitors)
    this.theme = localStorage.getItem("investlearning_theme") || "light";
    this.locale = this.detectInitialLocale();
    this.completedLessons = this.loadCompletedLessons();
    this.bookmarkedLessons = this.loadBookmarkedLessons();
    this.curriculumIndex = [];
    this._moduleCache = new Map();
    this._modulePromises = new Map();
    this._legacyScriptPromise = null;
    this._lessonRenderSeq = 0;
    this._pyodide = null;
    this._pyodidePromise = null;
    this._pyodideRunning = false;
    this._loadedPyodidePackages = new Set();

    // Visualizer instances
    this.vKline = null;
    this.vLob = null;
    this.vMarkowitz = null;
    this.vKelly = null;
    this.vDcf = null;

    this.init();
  }

  loadCompletedLessons() {
    try {
      const parsed = JSON.parse(localStorage.getItem("investlearning_completed") || "[]");
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  }

  loadBookmarkedLessons() {
    try {
      const parsed = JSON.parse(localStorage.getItem("investlearning_bookmarks_v1") || "[]");
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  }

  toggleLessonBookmark() {
    const lesson = this.getLoadedLesson();
    if (!lesson) return;
    if (this.bookmarkedLessons.has(lesson.id)) {
      this.bookmarkedLessons.delete(lesson.id);
      this.showToast(this.t("已取消收藏本课", "Removed lesson bookmark"), "info");
    } else {
      this.bookmarkedLessons.add(lesson.id);
      this.showToast(this.t("已收藏本课到本地书签", "Bookmarked lesson locally"), "success");
    }
    try {
      localStorage.setItem("investlearning_bookmarks_v1", JSON.stringify([...this.bookmarkedLessons]));
    } catch {}
    this.syncBookmarkButton(lesson.id);
  }

  syncBookmarkButton(lessonId) {
    const btn = document.getElementById("lessonBookmarkBtn");
    const lbl = document.getElementById("lessonBookmarkLabel");
    if (!btn || !lbl) return;
    const saved = Boolean(lessonId && this.bookmarkedLessons.has(lessonId));
    btn.classList.toggle("is-active", saved);
    btn.setAttribute("aria-pressed", saved ? "true" : "false");
    lbl.textContent = saved
      ? this.t("已收藏", "Bookmarked")
      : this.t("收藏本课", "Bookmark");
  }

  copyShareLink(includeLesson = false) {
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("lang", this.locale);
      if (includeLesson) {
        const lesson = this.getLoadedLesson();
        if (lesson && lesson.id) u.hash = "#" + lesson.id;
      } else if (this.currentView !== "curriculum") {
        u.hash = "";
      }
      const shareUrl = u.toString();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl).then(() => {
          this.showToast(this.t("已复制带语言参数的分享链接", "Copied share link with language parameter"), "success");
        }).catch(() => {
          this.showToast(shareUrl, "info");
        });
      } else {
        this.showToast(shareUrl, "info");
      }
    } catch {}
  }

  t(zh, en) {
    return this.locale === "en" ? en : zh;
  }

  detectInitialLocale() {
    const params = new URLSearchParams(window.location.search);
    const urlLang = (params.get("lang") || "").toLowerCase();
    if (urlLang === "en" || urlLang === "zh") return urlLang;
    const saved = localStorage.getItem("investlearning_locale");
    if (saved === "en" || saved === "zh") return saved;
    const browserLang = (navigator.language || "zh").toLowerCase();
    return browserLang.startsWith("zh") ? "zh" : "en";
  }

  applyLocale(locale) {
    this.locale = locale === "en" ? "en" : "zh";
    localStorage.setItem("investlearning_locale", this.locale);
    document.documentElement.setAttribute("data-locale", this.locale);
    document.documentElement.setAttribute("lang", this.locale === "en" ? "en" : "zh-CN");
    const btn = document.getElementById("localeToggleBtn");
    if (btn) btn.textContent = this.locale === "en" ? "EN / 中文" : "中文 / EN";

    // Translate all declarative bilingual UI nodes
    document.querySelectorAll("[data-i18n-zh][data-i18n-en]").forEach((el) => {
      const nextText = this.locale === "en" ? el.getAttribute("data-i18n-en") : el.getAttribute("data-i18n-zh");
      if (nextText !== null) el.textContent = nextText;
    });

    // Keep Quant Lab links synchronized with active locale
    const labHref = `lab/index.html?lang=${this.locale}`;
    ["navLabLink", "mobileNavLabLink", "heroLabCta", "ovTelemetryLabLink", "trackLabLink"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.setAttribute("href", labHref);
    });

    const searchInput = document.getElementById("sidebarSearchInput");
    if (searchInput) {
      searchInput.placeholder = this.t("检索 10 大模块与 46 门课...", "Search 10 modules & 46 lessons...");
    }
    const bookSearch = document.getElementById("bookSearchInput");
    if (bookSearch) {
      bookSearch.placeholder = this.t("按书名、作者或标签搜索...", "Search by title, author, or tag...");
    }
    const pyStatus = document.getElementById("pyodideStatusBadge");
    if (pyStatus && !this._pyodideRunning && !this._pyodide) {
      pyStatus.textContent = this.t("按需初始化", "Lazy-loaded");
    }
    if (this._initialized) {
      this.renderSidebar(searchInput ? searchInput.value.trim() : "");
      this.renderA9DojoOverview();
      this.renderCurrentLesson();
    }
  }

  toggleLocale() {
    this.applyLocale(this.locale === "en" ? "zh" : "en");
  }

  loadLegacyCurriculumFallback() {
    if (typeof CURRICULUM_DATA !== "undefined" && Array.isArray(CURRICULUM_DATA)) {
      this._hydrateFromLegacyGlobal(CURRICULUM_DATA);
      return Promise.resolve(this.curriculumIndex);
    }
    if (this._legacyScriptPromise) return this._legacyScriptPromise;
    this._legacyScriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "js/data-curriculum.js?v=20270101_v263";
      s.onload = () => {
        if (typeof CURRICULUM_DATA !== "undefined" && Array.isArray(CURRICULUM_DATA)) {
          this._hydrateFromLegacyGlobal(CURRICULUM_DATA);
          resolve(this.curriculumIndex);
        } else {
          reject(new Error("CURRICULUM_DATA missing after fallback script load."));
        }
      };
      s.onerror = () => reject(new Error("Failed to load fallback js/data-curriculum.js."));
      document.head.appendChild(s);
    });
    return this._legacyScriptPromise;
  }

  _hydrateFromLegacyGlobal(modules) {
    this.curriculumIndex = modules;
    modules.forEach((mod, idx) => this._moduleCache.set(idx, mod));
  }

  async loadCurriculumIndex() {
    if (this.curriculumIndex.length > 0) return this.curriculumIndex;
    if (typeof CURRICULUM_DATA !== "undefined" && Array.isArray(CURRICULUM_DATA)) {
      this._hydrateFromLegacyGlobal(CURRICULUM_DATA);
      return this.curriculumIndex;
    }
    try {
      const res = await fetch("data/curriculum-index.json?v=20270101_v263");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.curriculumIndex = await res.json();
      return this.curriculumIndex;
    } catch (err) {
      if (window.location.protocol === "file:") {
        return this.loadLegacyCurriculumFallback();
      }
      throw err;
    }
  }

  async loadModuleChunk(modIdx) {
    if (this._moduleCache.has(modIdx)) return this._moduleCache.get(modIdx);
    if (this._modulePromises.has(modIdx)) return this._modulePromises.get(modIdx);
    const meta = this.curriculumIndex[modIdx];
    if (!meta) return null;

    const p = (async () => {
      try {
        const chunkPath = meta.chunk || `data/${meta.id}.json`;
        const sep = chunkPath.includes("?") ? "&" : "?";
        const res = await fetch(`${chunkPath}${sep}v=20270101_v263`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const fullMod = await res.json();
        this._moduleCache.set(modIdx, fullMod);
        return fullMod;
      } catch (err) {
        if (window.location.protocol === "file:") {
          await this.loadLegacyCurriculumFallback();
          return this._moduleCache.get(modIdx) || null;
        }
        throw err;
      } finally {
        this._modulePromises.delete(modIdx);
      }
    })();

    this._modulePromises.set(modIdx, p);
    return p;
  }

  getLoadedLesson(modIdx = this.currentModuleIndex, lIdx = this.currentLessonIndex) {
    const mod = this._moduleCache.get(modIdx);
    return mod?.lessons?.[lIdx] || null;
  }

  findLessonById(lessonId) {
    if (!lessonId || !this.curriculumIndex.length) return null;
    for (let m = 0; m < this.curriculumIndex.length; m++) {
      const lessons = this.curriculumIndex[m].lessons || [];
      for (let l = 0; l < lessons.length; l++) {
        if (lessons[l].id === lessonId) return { modIdx: m, lIdx: l };
      }
    }
    return null;
  }

  async handleHashRoute() {
    const raw = (window.location.hash || "").replace(/^#/, "").trim();
    if (!raw) return false;
    if (raw === "library" || raw === "librarySection") {
      this.switchMainView("library");
      return true;
    }
    if (raw === "overview" || raw === "overviewSection") {
      this.switchMainView("overview");
      return true;
    }
    const found = this.findLessonById(raw);
    if (found) {
      await this.selectLesson(found.modIdx, found.lIdx, false);
      return true;
    }
    return false;
  }

  async init() {
    this.applyTheme(this.theme);
    this.applyLocale(this.locale);
    try {
      await this.loadCurriculumIndex();
    } catch (err) {
      console.error("Failed to load curriculum index:", err);
    }
    this.renderSidebar();
    this.initVisualizers();
    this.renderBooks();
    this.bindEvents();
    this.renderA9DojoOverview();
    this._initialized = true;
    const routed = await this.handleHashRoute();
    if (!routed) {
      this.switchMainView("overview");
      this.loadModuleChunk(0)
        .then(() => {
          if (this.currentModuleIndex === 0) this.renderCurrentLesson();
        })
        .catch(() => {});
    }
    this.syncLiveMarketData(false);
  }
  // ==========================================
  // KaTeX & Semantic Math Renderer (Bulletproof)
  // ==========================================
  sanitizeSvgHtml(html) {
    if (!html) return html;
    let cleaned = html.replace(/<svg[\s\S]*?<\/svg>/gi, (svgMatch) => {
      return svgMatch.replace(/<\/?p>/gi, '').replace(/&le;/gi, '≤');
    });
    // Normalize legacy terracotta CSS variables in static lesson payloads to unified accent tokens
    cleaned = cleaned
      .replace(/var\(--claude-terracotta-hover\)/g, 'var(--accent-hover)')
      .replace(/var\(--claude-terracotta-light\)/g, 'var(--accent-soft)')
      .replace(/var\(--claude-terracotta-border\)/g, 'var(--accent-border)')
      .replace(/var\(--claude-terracotta\)/g, 'var(--accent)');
    // Replace jarring emoji icons in simulator headers with crisp monochrome SVG
    const simIconSvg = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>';
    cleaned = cleaned
      .replace(/<div class="sim-title"><span>[⚡💡🔥🚨🎯📊🏛️⚙️]+<\/span>/g, `<div class="sim-title">${simIconSvg}`)
      .replace(/<span>⚡\s*/g, '<span>');
    return cleaned;
  }

  sanitizeMath(str) {
    if (!str) return str;
    return str
      .replace(/\t(ext|imes|au|heta|o)\b/g, '\\$1')
      .replace(/\f(rac)\b/g, '\\$1')
      .replace(/\u0007(pprox)\b/g, '\\$1')
      .replace(/\\night\b/g, '\\right');
  }

  formatSemanticMath(rawLatex) {
    let clean = this.sanitizeMath(rawLatex).trim()
      .replace(/\\text\{([^}]+)\}/g, '$1')
      .replace(/\\times/g, ' × ')
      .replace(/\\cdot/g, ' · ')
      .replace(/\\le/g, ' ≤ ')
      .replace(/\\ge/g, ' ≥ ')
      .replace(/\\approx/g, ' ≈ ')
      .replace(/\\equiv/g, ' ≡ ')
      .replace(/\\implies/g, ' ⟹ ')
      .replace(/\\forall/g, '∀')
      .replace(/\\in/g, ' ∈ ')
      .replace(/\\notin/g, ' ∉ ')
      .replace(/\\sum/g, '∑')
      .replace(/\\sqrt/g, '√')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\Sigma/g, 'Σ')
      .replace(/\\Phi/g, 'Φ')
      .replace(/\\mu/g, 'μ')
      .replace(/\\sigma/g, 'σ')
      .replace(/\\beta/g, 'β')
      .replace(/\\lambda/g, 'λ')
      .replace(/\\alpha/g, 'α')
      .replace(/\\theta/g, 'θ')
      .replace(/\\eta/g, 'η')
      .replace(/\\kappa/g, 'κ')
      .replace(/\\rho/g, 'ρ')
      .replace(/\\omega/g, 'ω')
      .replace(/\\pi/g, 'π')
      .replace(/\\quad/g, '  ')
      .replace(/\\qquad/g, '    ')
      .replace(/\\mathbb\{R\}/g, 'ℝ')
      .replace(/\\%/g, '%')
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1 / $2)');
    return clean;
  }

  renderMath(el) {
    if (!el) return;

    // Phase 1: Explicitly render all dedicated block formulas (.math-formula)
    const formulaBlocks = el.querySelectorAll('.math-formula');
    formulaBlocks.forEach(fEl => {
      let raw = fEl.getAttribute('data-raw') || fEl.textContent.trim();
      raw = this.sanitizeMath(raw);
      if (!fEl.getAttribute('data-raw')) fEl.setAttribute('data-raw', raw);
      if (raw.startsWith('$$') && raw.endsWith('$$')) raw = raw.slice(2, -2).trim();
      if (raw.startsWith('$') && raw.endsWith('$')) raw = raw.slice(1, -1).trim();

      let rendered = false;
      if (typeof katex !== 'undefined' && typeof katex.renderToString === 'function') {
        try {
          fEl.innerHTML = katex.renderToString(raw, { displayMode: true, output: "html", throwOnError: false });
          rendered = true;
        } catch (err) {
          console.warn("KaTeX direct block render warning:", err);
        }
      }
      if (!rendered) {
        fEl.innerHTML = `<span class="fallback-math">${this.formatSemanticMath(raw)}</span>`;
      }
    });

    // Phase 2: Render inline math ($...$) in paragraphs and list items
    if (typeof renderMathInElement === 'function') {
      try {
        renderMathInElement(el, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false },
            { left: "\\[", right: "\\]", display: true },
            { left: "\\(", right: "\\)", display: false }
          ],
          output: "html",
          throwOnError: false,
          ignoredClasses: ["math-formula", "diagram-card"],
          ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code", "svg", "annotation"]
        });
      } catch (e) {
        console.warn("KaTeX auto-render warning:", e);
      }
    }
  }

  // ==========================================
  // Section / View Switching Controller
  // ==========================================
  switchMainView(viewName) {
    const overviewSec = document.getElementById('overviewSection');
    const lessonView = document.getElementById('lessonViewContainer');
    const libSec = document.getElementById('librarySection');
    
    const sidebar = document.getElementById('courseSidebar');

    // Update nav buttons (desktop topbar + mobile sidebar drawer)
    const navBtns = document.querySelectorAll('.nav-center-menu a, .sidebar-mobile-nav a');
    navBtns.forEach(btn => {
      const targetView = btn.getAttribute('data-nav-view');
      const href = btn.getAttribute('href') || '';
      const isMatch = targetView
        ? targetView === viewName
        : ((viewName === 'overview' && href.includes('overviewSection')) ||
           (viewName === 'curriculum' && href.includes('curriculumSection')) ||
           (viewName === 'library' && href.includes('librarySection')));
      btn.classList.toggle('active', isMatch);
    });

    this.currentView = viewName;
    this.renderSidebar();
    if (viewName === 'overview') {
      if (overviewSec) overviewSec.style.display = 'block';
      if (lessonView) lessonView.style.display = 'none';
      if (libSec) libSec.style.display = 'none';
      if (sidebar) {
        sidebar.style.display = '';
        sidebar.classList.remove('collapsed');
      }
      if (overviewSec) {
        this.renderMath(overviewSec);
        this.bindDiagramZoom(overviewSec);
      }
      this.renderA9DojoOverview();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (viewName === 'curriculum') {
      if (overviewSec) overviewSec.style.display = 'none';
      if (lessonView) lessonView.style.display = 'block';
      if (libSec) libSec.style.display = 'none';
      if (sidebar) {
        sidebar.style.display = '';
        sidebar.classList.remove('collapsed');
      }
      this.switchTab(this.currentTab || 'theory');
      if (!this._moduleCache.has(this.currentModuleIndex)) {
        this.loadModuleChunk(this.currentModuleIndex)
          .then(() => {
            this.renderCurrentLesson();
            this.applyLiveDataToCurrentDashboard();
          })
          .catch(() => {});
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (viewName === 'library') {
      if (overviewSec) overviewSec.style.display = 'none';
      if (lessonView) lessonView.style.display = 'none';
      if (libSec) libSec.style.display = 'block';
      if (sidebar) {
        sidebar.style.display = '';
        sidebar.classList.remove('collapsed');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // ==========================================
  // Mermaid Flowchart Renderer
  // ==========================================
  // ==========================================
  // Scientific Diagram Lightbox & Zoom Engine
  // ==========================================
  // ==========================================
  // ==========================================
  // Universal Position Sizing & Real-Time Risk Engine
  // ==========================================
  static computeLongPositionSizing({ eq, rPct, pEntry, pStop, maxSinglePct = 15.0, feePct = 0.10 }) {
    if (!Number.isFinite(eq) || eq <= 0) {
      return { ok: false, error: "账户总资金必须大于 0。" };
    }
    if (!Number.isFinite(rPct) || rPct <= 0 || rPct > 10) {
      return { ok: false, error: "单笔风险比例须在 0%–10% 之间（全站总纲建议 ≤ 1.5%）。" };
    }
    if (!Number.isFinite(pEntry) || pEntry <= 0) {
      return { ok: false, error: "计划买入价必须大于 0。" };
    }
    if (!Number.isFinite(pStop) || pStop < 0) {
      return { ok: false, error: "技术止损价须为非负有效数字。" };
    }
    if (pStop >= pEntry) {
      return { ok: false, error: "做多模式下技术止损价必须严格低于计划买入价（当前止损价 ≥ 买入价，已拦截计算）。" };
    }
    if (!Number.isFinite(maxSinglePct) || maxSinglePct <= 0 || maxSinglePct > 100) {
      return { ok: false, error: "单票仓位上限须在 1%–100% 之间（全站总纲默认 ≤ 15%）。" };
    }
    if (!Number.isFinite(feePct) || feePct < 0 || feePct > 10) {
      return { ok: false, error: "双边费率须在 0%–10% 之间。" };
    }

    const riskAmt = eq * (rPct / 100.0);
    const maxSingleAmt = eq * (maxSinglePct / 100.0);
    const deltaP = pEntry - pStop;
    const pctLoss = (deltaP / pEntry) * 100.0;
    const feePerShare = pEntry * (feePct / 100.0);
    const effRiskPerShare = deltaP + feePerShare;

    const rawSharesByRisk = effRiskPerShare > 1e-9 ? Math.floor(riskAmt / effRiskPerShare) : 0;
    const maxSharesByCap = Math.floor(maxSingleAmt / pEntry);
    const cappedBySingleLimit = rawSharesByRisk > maxSharesByCap;
    const allowedRawShares = Math.min(rawSharesByRisk, maxSharesByCap);
    const lots = Math.floor(allowedRawShares / 100);
    const shares = lots * 100;
    const notional = shares * pEntry;
    const posRatio = (notional / eq) * 100.0;
    const estFee = notional * (feePct / 100.0);
    const actualRiskAmt = shares * deltaP + estFee;
    const actualRiskPct = (actualRiskAmt / eq) * 100.0;
    const gapLossAmt = shares * (deltaP + pEntry * 0.03) + estFee;
    const gapLossPct = (gapLossAmt / eq) * 100.0;

    return {
      ok: true,
      deltaP,
      pctLoss,
      rawSharesByRisk,
      maxSharesByCap,
      cappedBySingleLimit,
      allowedRawShares,
      lots,
      shares,
      notional,
      posRatio,
      estFee,
      actualRiskAmt,
      actualRiskPct,
      gapLossAmt,
      gapLossPct,
      r1: pEntry + deltaP,
      r2: pEntry + 2.0 * deltaP,
      r3: pEntry + 3.0 * deltaP,
    };
  }

  calcPositionSizing() {
    const readNum = (id, fallback) => {
      const el = document.getElementById(id);
      if (!el) return fallback;
      const rawVal = String(el.value ?? "").trim();
      return rawVal === "" ? Number.NaN : Number(rawVal);
    };
    const eq = readNum("calcAccountEquity", 100000);
    const rPct = readNum("calcRiskPct", 1.5);
    const pEntry = readNum("calcEntryPrice", 25.0);
    const pStop = readNum("calcStopPrice", 23.5);
    const maxSinglePct = readNum("calcMaxSinglePct", 15.0);
    const feePct = readNum("calcFeePct", 0.10);

    const res = InvestLearningApp.computeLongPositionSizing({ eq, rPct, pEntry, pStop, maxSinglePct, feePct });
    const riskBadge = document.getElementById("sizingRiskBadge");
    const elDeltaP = document.getElementById("sizingDeltaP");
    const elDeltaPSub = document.getElementById("sizingDeltaPSub");
    const elShares = document.getElementById("sizingShares");
    const elLotText = document.getElementById("sizingLotText");
    const elNotional = document.getElementById("sizingNotional");
    const elPosRatio = document.getElementById("sizingPosRatio");
    const elTargets = document.getElementById("sizingTargets");
    const elGapWarn = document.getElementById("sizingGapWarning");

    if (!res.ok) {
      if (riskBadge) riskBadge.textContent = "❌ 参数校验失败（已拦截）";
      if (elDeltaP) elDeltaP.textContent = "--";
      if (elDeltaPSub) elDeltaPSub.textContent = "止损价须严格低于买入价";
      if (elShares) elShares.textContent = "0 股 (0 手)";
      if (elLotText) elLotText.textContent = "已拒绝计算，请修正输入参数";
      if (elNotional) elNotional.textContent = "¥0";
      if (elPosRatio) elPosRatio.textContent = "--";
      if (elTargets) elTargets.textContent = "--";
      if (elGapWarn) {
        elGapWarn.textContent = `❌ 输入错误：${res.error}`;
        elGapWarn.style.color = "var(--status-crimson, #b91c1c)";
      }
      return res;
    }

    if (riskBadge) {
      riskBadge.textContent = `预估止损风险: ¥${Math.round(res.actualRiskAmt).toLocaleString("en-US")} (${res.actualRiskPct.toFixed(2)}%${res.cappedBySingleLimit ? ` · 已触单票${maxSinglePct}%封顶` : ""})`;
    }
    if (elDeltaP) elDeltaP.textContent = `¥${res.deltaP.toFixed(2)}`;
    if (elDeltaPSub) elDeltaPSub.textContent = `止损 -${res.pctLoss.toFixed(1)}% · 预估双边费 ¥${res.estFee.toFixed(1)}`;
    if (elShares) elShares.textContent = `${res.shares.toLocaleString()} 股 (${res.lots.toLocaleString()} 手)`;
    if (elLotText) {
      elLotText.textContent = res.cappedBySingleLimit
        ? `按单票上限 ≤${maxSinglePct}% 封顶并按 100 股向下取整`
        : `按 A 股 100 股(1手)向下取整（理论 ${res.allowedRawShares.toLocaleString()} 股）`;
    }
    if (elNotional) elNotional.textContent = `¥${res.notional.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
    if (elPosRatio) elPosRatio.textContent = `占净值 ${res.posRatio.toFixed(1)}%（上限 ${maxSinglePct}%）`;
    if (elTargets) elTargets.textContent = `¥${res.r1.toFixed(2)} / ¥${res.r2.toFixed(2)} / ¥${res.r3.toFixed(2)}`;
    if (elGapWarn) {
      elGapWarn.style.color = "var(--text-muted)";
      elGapWarn.textContent = `⚠️ 跳空穿透警示：若次日跳空低开额外跌穿止损 3%（A股 T+1/跌停无法保证按止损价成交），实际亏损将扩大至约 ¥${Math.round(res.gapLossAmt).toLocaleString("en-US")}（占净值 ${res.gapLossPct.toFixed(2)}%）。`;
    }
    return res;
  }

  injectUniversalSizingTool(containerEl) {
    if (!containerEl) return;
    const calcBox = containerEl.querySelector(".trader-calc-box");
    if (!calcBox || calcBox.querySelector(".interactive-sizing-tool")) return;

    const tool = document.createElement("div");
    tool.className = "interactive-sizing-tool";
    tool.innerHTML = `
      <div style="font-size:0.8rem; font-weight:700; color:var(--accent); margin-top:14px; margin-bottom:10px; padding-top:12px; border-top:1px solid var(--border-primary); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <span>以损定量仓位计算器（服从全站总纲：单笔风险 + 单票上限 + 费率 + A股按手取整）</span>
        <span class="live-status-pill" id="sizingRiskBadge">预估止损风险: ¥915</span>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(125px, 1fr)); gap:10px; margin-bottom:12px;">
        <div>
          <label for="calcAccountEquity" style="font-size:0.72rem; color:var(--text-muted); display:block; margin-bottom:4px;">账户总资金 (元)</label>
          <input type="number" class="calc-input" id="calcAccountEquity" value="100000" step="5000" oninput="app.calcPositionSizing()">
        </div>
        <div>
          <label for="calcRiskPct" style="font-size:0.72rem; color:var(--text-muted); display:block; margin-bottom:4px;">单笔最大风险 (%)</label>
          <input type="number" class="calc-input" id="calcRiskPct" value="1.5" step="0.1" min="0.2" max="3.0" oninput="app.calcPositionSizing()">
        </div>
        <div>
          <label for="calcMaxSinglePct" style="font-size:0.72rem; color:var(--text-muted); display:block; margin-bottom:4px;">单票仓位上限 (%)</label>
          <input type="number" class="calc-input" id="calcMaxSinglePct" value="15" step="1" min="5" max="50" oninput="app.calcPositionSizing()">
        </div>
        <div>
          <label for="calcEntryPrice" style="font-size:0.72rem; color:var(--text-muted); display:block; margin-bottom:4px;">计划买入价 (元)</label>
          <input type="number" class="calc-input" id="calcEntryPrice" value="25.00" step="0.1" oninput="app.calcPositionSizing()">
        </div>
        <div>
          <label for="calcStopPrice" style="font-size:0.72rem; color:var(--text-muted); display:block; margin-bottom:4px;">技术止损价 (元)</label>
          <input type="number" class="calc-input" id="calcStopPrice" value="23.50" step="0.1" oninput="app.calcPositionSizing()">
        </div>
        <div>
          <label for="calcFeePct" style="font-size:0.72rem; color:var(--text-muted); display:block; margin-bottom:4px;">双边费率估算 (%)</label>
          <input type="number" class="calc-input" id="calcFeePct" value="0.10" step="0.02" min="0" max="1.0" oninput="app.calcPositionSizing()">
        </div>
      </div>
      <div class="result-kpi-grid" style="margin-bottom:8px;" id="sizingOutputGrid">
        <div class="result-kpi-box">
          <div class="result-kpi-label">每股风险 ΔP &amp; 费率</div>
          <div class="result-kpi-val" id="sizingDeltaP">¥1.50</div>
          <div class="result-kpi-sub" id="sizingDeltaPSub">止损 -6.0% · 预估双边费 ¥15.0</div>
        </div>
        <div class="result-kpi-box">
          <div class="result-kpi-label">A股整手可买股数</div>
          <div class="result-kpi-val" id="sizingShares">600 股 (6 手)</div>
          <div class="result-kpi-sub" id="sizingLotText">按单票上限 ≤15% 封顶并按 100 股向下取整</div>
        </div>
        <div class="result-kpi-box">
          <div class="result-kpi-label">实际开仓金额 / 占比</div>
          <div class="result-kpi-val" id="sizingNotional">¥15,000</div>
          <div class="result-kpi-sub" id="sizingPosRatio">占净值 15.0%（上限 15%）</div>
        </div>
        <div class="result-kpi-box">
          <div class="result-kpi-label">参考止盈路径 (1R / 2R / 3R)</div>
          <div class="result-kpi-val" id="sizingTargets">¥26.50 / ¥28.00 / ¥29.50</div>
          <div class="result-kpi-sub">1R减压 | 2R分批 | 3R移动止盈</div>
        </div>
      </div>
      <div id="sizingGapWarning" style="font-size:0.76rem; color:var(--text-muted); line-height:1.5; padding:6px 10px; border-radius:4px; background:var(--bg-tertiary); border:1px solid var(--border-subtle);">
        ⚠️ 跳空穿透警示：隔夜跳空低开或跌停板可能导致实际成交价低于预设止损位。
      </div>
    `;
    calcBox.appendChild(tool);
    this.calcPositionSizing();
  }

    // Real-Time Cloud Data Sync & Live Calculator Engine
  // ==========================================
  async syncLiveMarketData(showToastMsg = false) {
    try {
      const resp = await fetch(`js/live-market-data.json?t=${Date.now()}`);
      if (resp && resp.ok) {
        this.liveMarketData = await resp.json();
        this.renderOverviewTelemetry();
        this.applyLiveDataToCurrentDashboard();
        if (showToastMsg) {
          this.showToast(
            this.t(
              `已同步最新实时数据（更新于 ${this.liveMarketData.updated_at}）`,
              `Synced live macro snapshot (${this.liveMarketData.updated_at})`
            ),
            "info"
          );
        }
      }
    } catch (e) {
      if (showToastMsg) {
        this.showToast(this.t("当前已加载最新基准快照数据", "Showing latest cached macro snapshot"), "info");
      }
    }
  }

  renderOverviewTelemetry() {
    const data = this.liveMarketData;
    if (!data || !data.metrics) return;
    const f = data.metrics.fed_liquidity || {};
    const y = data.metrics.yield_curve || {};
    const v = data.metrics.vix || {};
    const d = data.metrics.usd_broad || data.metrics.dxy || {};
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined && val !== null) el.textContent = val;
    };

    if (data.updated_at) set("ovTelemetryUpdated", data.updated_at);
    if (typeof f.net_liquidity_b === "number") {
      set("ovTelemetryNetLiq", `$${f.net_liquidity_b.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} B`);
    }
    if (typeof f.walcl_b === "number" && typeof f.tga_b === "number" && typeof f.rrp_b === "number") {
      set("ovTelemetryEq", `WALCL $${f.walcl_b.toFixed(1)}B − TGA $${f.tga_b.toFixed(1)}B − RRP $${f.rrp_b.toFixed(1)}B`);
    }
    if (typeof f.impulse_4w_pct === "number") {
      set("ovTelemetryImpulse", `${f.impulse_4w_pct >= 0 ? "+" : ""}${f.impulse_4w_pct.toFixed(2)}%`);
      const dot = document.getElementById("ovTelemetryDot");
      if (dot) {
        dot.className = "status-dot" + (f.impulse_4w_pct < -1 ? " status-dot-crimson" : (f.impulse_4w_pct < 1 ? " status-dot-amber" : ""));
      }
    }
    if (typeof f.net_liq_4w_b === "number") {
      set("ovTelemetryBase", `4W $${f.net_liq_4w_b.toFixed(1)}B`);
    }
    if (typeof y.spread_bps === "number") {
      set("ovTelemetrySpread", `${y.spread_bps >= 0 ? "+" : ""}${y.spread_bps} bps`);
    }
    if (typeof y.us10y === "number" && typeof y.us02y === "number") {
      set("ovTelemetryYc", `${y.us10y.toFixed(2)}% / ${y.us02y.toFixed(2)}%`);
    }
    if (typeof v.value === "number" && typeof d.value === "number") {
      set("ovTelemetryVixUsd", `${v.value.toFixed(2)} / ${d.value.toFixed(2)}`);
    }
  }

  enhanceDashboardCard(containerEl, lessonId) {
    if (!containerEl) return;
    const card = containerEl.querySelector('.result-data-card');
    if (!card) return;

    const header = card.querySelector('.result-data-header');
    if (header && !header.querySelector('.live-sync-btn')) {
      const syncWrap = document.createElement('div');
      syncWrap.style.cssText = 'display:flex; align-items:center; gap:8px; margin-left:auto;';
      const updatedTime = this.liveMarketData?.updated_at || '每日自动更新';
      syncWrap.innerHTML = `
        <span class="live-status-pill" id="liveStatusPill">
          <span class="live-dot"></span>
          <span id="liveTimestampText">实时同步: ${updatedTime}</span>
        </span>
        <button class="code-btn live-sync-btn" onclick="app.syncLiveMarketData(true)">刷新数据</button>
      `;
      const tag = header.querySelector('.result-data-tag');
      if (tag) {
        header.insertBefore(syncWrap, tag);
      } else {
        header.appendChild(syncWrap);
      }
    }

    // For m01_l01 (Fed Net Liquidity), inject interactive live calculator bar
    if (lessonId === 'm01_l01' && !card.querySelector('.live-calc-bar')) {
      const fl = this.liveMarketData?.metrics?.fed_liquidity || { walcl_b: 6749.7, tga_b: 849.7, rrp_b: 9.9, net_liquidity_b: 5890.1 };
      const calcBar = document.createElement('div');
      calcBar.className = 'live-calc-bar';
      calcBar.innerHTML = `
        <div style="font-size:0.78rem; font-weight:700; color:var(--text-primary); margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <span>交互式净流动性重算器（支持修改 FRED 最新读数即时验算）</span>
          <span id="liveNetLiqFormulaReadout" style="font-family:var(--font-mono); color:var(--accent);">$${fl.net_liquidity_b || 5890.1} B</span>
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; align-items:end;">
          <div>
            <label for="liveInputWalcl" style="font-size:0.72rem; color:var(--text-muted); display:block; margin-bottom:4px;">WALCL 总资产 ($B)</label>
            <input type="number" class="calc-input" step="0.1" id="liveInputWalcl" value="${fl.walcl_b}" oninput="app.recalcNetLiquidity()">
          </div>
          <div>
            <label for="liveInputTga" style="font-size:0.72rem; color:var(--text-muted); display:block; margin-bottom:4px;">WTREGEN 财政部 TGA ($B)</label>
            <input type="number" class="calc-input" step="0.1" id="liveInputTga" value="${fl.tga_b}" oninput="app.recalcNetLiquidity()">
          </div>
          <div>
            <label for="liveInputRrp" style="font-size:0.72rem; color:var(--text-muted); display:block; margin-bottom:4px;">RRPONTSYD 逆回购 ($B)</label>
            <input type="number" class="calc-input" step="0.1" id="liveInputRrp" value="${fl.rrp_b}" oninput="app.recalcNetLiquidity()">
          </div>
        </div>
      `;
      const kpiGrid = card.querySelector('.result-kpi-grid');
      if (kpiGrid) {
        kpiGrid.insertAdjacentElement('afterend', calcBar);
      } else {
        card.appendChild(calcBar);
      }
    }

    // For m01_l02 (Yield Curve), inject interactive 10Y-2Y calculator bar
    if (lessonId === 'm01_l02' && !card.querySelector('.live-calc-bar')) {
      const yc = this.liveMarketData?.metrics?.yield_curve || { us10y: 4.90, us02y: 4.71 };
      const calcBar = document.createElement('div');
      calcBar.className = 'live-calc-bar';
      calcBar.innerHTML = `
        <div style="font-size:0.78rem; font-weight:700; color:var(--text-primary); margin-bottom:8px;">
          <span>交互式美债利差与衰退结论重算器（修改收益率即时更新下方表格与结论）</span>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <div>
            <label for="liveInputUs10y" style="font-size:0.72rem; color:var(--text-muted); display:block; margin-bottom:4px;">US10Y 十年期美债收益率 (%)</label>
            <input type="number" class="calc-input" step="0.05" id="liveInputUs10y" value="${yc.us10y}" oninput="app.recalcYieldCurve()">
          </div>
          <div>
            <label for="liveInputUs02y" style="font-size:0.72rem; color:var(--text-muted); display:block; margin-bottom:4px;">US02Y 两年期美债收益率 (%)</label>
            <input type="number" class="calc-input" step="0.05" id="liveInputUs02y" value="${yc.us02y}" oninput="app.recalcYieldCurve()">
          </div>
        </div>
      `;
      const kpiGrid = card.querySelector('.result-kpi-grid');
      if (kpiGrid) kpiGrid.insertAdjacentElement('afterend', calcBar);
    }

    this.applyLiveDataToCurrentDashboard();
    this.injectUniversalSizingTool(containerEl);
  }

  recalcNetLiquidity() {
    const w = parseFloat(document.getElementById('liveInputWalcl')?.value || 0);
    const t = parseFloat(document.getElementById('liveInputTga')?.value || 0);
    const r = parseFloat(document.getElementById('liveInputRrp')?.value || 0);
    const netVal = w - t - r;
    const net = netVal.toFixed(1);

    // Reference 4-week-ago baseline from live data or snapshot default 5824.5
    const base4w = this.liveMarketData?.metrics?.fed_liquidity?.net_liq_4w_b || 5824.5;
    const impulseVal = ((netVal - base4w) / base4w) * 100.0;
    const impulseStr = (impulseVal >= 0 ? '+' : '') + impulseVal.toFixed(2) + '%';

    // Determine dynamic regime aligned with unified M01/M06 Risk Charter
    let kpiSubText = '';
    let tableSignal = '';
    let conclusionHtml = '';
    const ts = this.liveMarketData?.updated_at || '刚刚实时重算';

    if (impulseVal >= 1.0) {
      kpiSubText = `4周脉冲 ${impulseStr}（扩张顺风区）`;
      tableSignal = `🟢 扩张顺风区（权益上限 70%–85%）`;
      conclusionHtml = `<span class="status-dot"></span> <b>宏观体制读数（数据同步于 ${ts}）</b>：核算美联储净流动性为 <b>$${net} B</b>，4周脉冲为 <b>${impulseStr}</b>。按全站唯一宏观状态表（需同时核验 VIX &lt; 25），对应扩张顺风区（权益上限 70%–85%，结合个人风险承受度与单票 ≤ 15% 总纲执行，不构成投资建议）。`;
    } else if (impulseVal >= -1.0) {
      kpiSubText = `4周脉冲 ${impulseStr}（存量中性区）`;
      tableSignal = `🟡 存量中性区（权益 40%–60%）`;
      conclusionHtml = `<span class="status-dot status-dot-amber"></span> <b>宏观体制读数（数据同步于 ${ts}）</b>：核算美联储净流动性为 <b>$${net} B</b>，4周脉冲为 <b>${impulseStr}</b>。按全站唯一宏观状态表对应存量中性区（权益 40%–60%），保持多资产均衡配置（仅供教学参考）。`;
    } else {
      kpiSubText = `4周脉冲 ${impulseStr}（抽水防御区）`;
      tableSignal = `🔴 危机防御区（权益 20%–35%）`;
      conclusionHtml = `<span class="status-dot status-dot-crimson"></span> <b>宏观体制读数（数据同步于 ${ts}）</b>：核算美联储净流动性为 <b>$${net} B</b>，4周脉冲为 <b>${impulseStr}（≤ -1.0% 抽水警戒）</b>。若连续 2 周维持负脉冲，按全站唯一宏观状态表切换至危机防御区（权益 20%–35%，余量配置短债/货基）。`;
    }

    const readout = document.getElementById('liveNetLiqFormulaReadout');
    if (readout) {
      readout.textContent = `Net Liquidity = ${w.toFixed(1)} - ${t.toFixed(1)} - ${r.toFixed(1)} = $${net} B (${impulseStr})`;
    }

    const card = document.querySelector('#lessonGuideBody .result-data-card');
    if (!card) return;

    // 1. Update KPI Boxes
    const kpiBoxes = card.querySelectorAll('.result-kpi-box');
    if (kpiBoxes.length >= 4) {
      kpiBoxes[0].querySelector('.result-kpi-val').textContent = `$${w.toFixed(1)} B`;
      kpiBoxes[1].querySelector('.result-kpi-val').textContent = `$${t.toFixed(1)} B`;
      kpiBoxes[2].querySelector('.result-kpi-val').textContent = `$${r.toFixed(1)} B`;
      kpiBoxes[3].querySelector('.result-kpi-val').textContent = `$${net} B`;
      const sub3 = kpiBoxes[3].querySelector('.result-kpi-sub');
      if (sub3) sub3.textContent = kpiSubText;
    }

    // 2. Update the Latest Row in the Result Data Table
    const rows = card.querySelectorAll('.result-data-table tbody tr');
    if (rows.length > 0) {
      const lastRow = rows[rows.length - 1];
      const cells = lastRow.querySelectorAll('td');
      if (cells.length >= 7) {
        cells[1].textContent = w.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        cells[2].textContent = t.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        cells[3].textContent = r.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        cells[4].textContent = netVal.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        cells[5].textContent = impulseStr;
        cells[cells.length - 1].textContent = tableSignal;
      }
    }

    // 3. Update the Bottom Conclusion Box (.result-table-footnote)
    const footnote = card.querySelector('.result-table-footnote');
    if (footnote) {
      footnote.innerHTML = conclusionHtml;
    }
  }

  recalcYieldCurve() {
    const y10 = parseFloat(document.getElementById('liveInputUs10y')?.value || 4.21);
    const y2 = parseFloat(document.getElementById('liveInputUs02y')?.value || 3.98);
    const spreadBps = Math.round((y10 - y2) * 100);
    const spreadStr = (spreadBps >= 0 ? '+' : '') + spreadBps + ' bps';
    const ts = this.liveMarketData?.updated_at || '刚刚实时重算';

    let regimeTitle = '';
    let actionSignal = '';
    let conclusionHtml = '';

    if (spreadBps < -20) {
      regimeTitle = '深度倒挂预警期';
      actionSignal = '持股警惕（禁用高倍杠杆）';
      conclusionHtml = `<span class="status-dot status-dot-crimson"></span> <b>实时动态结论（同步于 ${ts}）</b>：当前 10Y-2Y 利差为 <b>${spreadStr}（深度倒挂）</b>。商业银行净息差承压，未来 12 个月经济衰退概率升高，<b>当前决策结论：处于衰退倒计时预警期，宜持有低负债核心资产、严禁融资杠杆，紧盯倒挂解除时刻。</b>`;
    } else if (spreadBps >= -20 && spreadBps <= 35) {
      regimeTitle = '倒挂解除（牛陡观察窗）';
      actionSignal = '股60% + 30年国债/黄金40%';
      conclusionHtml = `<span class="status-dot status-dot-amber"></span> <b>实时动态结论（同步于 ${ts}）</b>：当前 10Y-2Y 利差为 <b>${spreadStr}（倒挂解除转正临界窗口）</b>。利差由负转正阶段常对应降息周期与实体盈利考验，<b>当前决策结论：执行攻守兼备配置（股票 60% + 30 年国债 / 黄金 ETF 40%）。</b>`;
    } else {
      regimeTitle = '常态陡峭复苏期';
      actionSignal = '顺周期进攻（权益 80%）';
      conclusionHtml = `<span class="status-dot"></span> <b>实时动态结论（同步于 ${ts}）</b>：当前 10Y-2Y 利差为 <b>${spreadStr}（健康正斜率陡峭形态）</b>。商业银行信贷扩张意愿良好，<b>当前决策结论：维持顺周期进攻配置（权益仓位 80%），超配顺周期蓝筹与成长龙头。</b>`;
    }

    const card = document.querySelector('#lessonGuideBody .result-data-card');
    if (!card) return;

    const kpiBoxes = card.querySelectorAll('.result-kpi-box');
    if (kpiBoxes.length >= 4) {
      kpiBoxes[0].querySelector('.result-kpi-val').textContent = `${y10.toFixed(2)}%`;
      kpiBoxes[1].querySelector('.result-kpi-val').textContent = `${y2.toFixed(2)}%`;
      kpiBoxes[2].querySelector('.result-kpi-val').textContent = spreadStr;
      kpiBoxes[3].querySelector('.result-kpi-val').textContent = regimeTitle;
    }

    const rows = card.querySelectorAll('.result-data-table tbody tr');
    if (rows.length > 0) {
      const cells = rows[rows.length - 1].querySelectorAll('td');
      if (cells.length >= 7) {
        cells[1].textContent = `${y10.toFixed(2)}%`;
        cells[2].textContent = `${y2.toFixed(2)}%`;
        cells[3].textContent = spreadStr;
        cells[4].textContent = regimeTitle;
        cells[6].textContent = actionSignal;
      }
    }

    const footnote = card.querySelector('.result-table-footnote');
    if (footnote) {
      footnote.innerHTML = conclusionHtml;
    }
  }

  applyLiveDataToCurrentDashboard() {
    if (!this.liveMarketData) return;
    const tsEl = document.getElementById('liveTimestampText');
    if (tsEl && this.liveMarketData.updated_at) {
      tsEl.textContent = `实时同步: ${this.liveMarketData.updated_at}`;
    }

    const lesson = this.getLoadedLesson();
    if (!lesson) return;

    const m = this.liveMarketData.metrics || {};
    if (lesson.id === 'm01_l01' && m.fed_liquidity) {
      const fl = m.fed_liquidity;
      const wIn = document.getElementById('liveInputWalcl');
      const tIn = document.getElementById('liveInputTga');
      const rIn = document.getElementById('liveInputRrp');
      if (wIn) wIn.value = fl.walcl_b;
      if (tIn) tIn.value = fl.tga_b;
      if (rIn) rIn.value = fl.rrp_b;
      this.recalcNetLiquidity();
    } else if (lesson.id === 'm01_l02' && m.yield_curve) {
      const yc = m.yield_curve;
      const y10In = document.getElementById('liveInputUs10y');
      const y2In = document.getElementById('liveInputUs02y');
      if (y10In) y10In.value = yc.us10y;
      if (y2In) y2In.value = yc.us02y;
      this.recalcYieldCurve();
    } else if (lesson.id === 'm08_l04' && m.vix) {
      const vx = m.vix;
      const card = document.querySelector('#lessonGuideBody .result-data-card');
      if (card) {
        const kpiBoxes = card.querySelectorAll('.result-kpi-box');
        if (kpiBoxes.length >= 1) {
          kpiBoxes[0].querySelector('.result-kpi-val').textContent = `${vx.value} (${vx.regime})`;
        }
        const footnote = card.querySelector('.result-table-footnote');
        if (footnote) {
          const dotClass = vx.value > 30 ? 'status-dot status-dot-crimson' : (vx.value >= 25 || vx.value < 13 ? 'status-dot status-dot-amber' : 'status-dot');
          const advice = vx.value > 30
            ? 'VIX 突破 30 危机防御红线：按全站唯一宏观体制表须先压缩权益至 20%–35% 防范二次下探（如 2008 教训），待 VIX 连续 5 日回落 < 28 且期限结构恢复升水后再右侧分批恢复。'
            : (vx.value >= 25
              ? 'VIX 位于 25–30 警戒中性区：权益收敛至 40%–60%，严禁新增高 Beta 投机仓。'
              : (vx.value < 13 ? 'VIX 低于 13 低波自满区：期权保费处于相对低位，可按年度 ≤2% 预算评估虚值 Put，切忌加杠杆追高。' : 'VIX 处于 13–25 常态区间：按全站宏观状态表与基本面正常执行，月频复核。'));
          footnote.innerHTML = `<span class="${dotClass}"></span> <b>宏观波动率读数（同步于 ${this.liveMarketData.updated_at}）</b>：最新 CBOE VIX 为 <b>${vx.value}</b>（截至 ${vx.date}）。${advice}（仅供教学参考，不构成投资建议。）`;
        }
      }
    }
  }

  bindDiagramZoom(el) {
    if (!el) return;
    const cards = el.querySelectorAll('.diagram-card');
    cards.forEach((card) => {
      const svgEl = card.querySelector('svg');
      if (!svgEl) return;

      // Ensure SVG scales to full container width crisply
      svgEl.removeAttribute('height');
      svgEl.style.width = '100%';
      svgEl.style.height = 'auto';
      svgEl.style.display = 'block';

      const titleEl = card.querySelector('.diagram-title');
      const titleText = titleEl ? titleEl.textContent.trim() : '科学图解高清放大视图';

      // Add "全屏放大" button in header if not already added
      const header = card.querySelector('.diagram-header');
      if (header && !header.querySelector('.diagram-zoom-btn')) {
        const zoomBtn = document.createElement('button');
        zoomBtn.className = 'code-btn diagram-zoom-btn';
        zoomBtn.style.marginLeft = 'auto';
        zoomBtn.innerHTML = '全屏放大';
        zoomBtn.onclick = (e) => {
          e.stopPropagation();
          this.openDiagramLightbox(svgEl.outerHTML, titleText);
        };
        const tag = header.querySelector('.diagram-tag');
        if (tag) {
          header.insertBefore(zoomBtn, tag);
        } else {
          header.appendChild(zoomBtn);
        }
      }

      // Also allow clicking directly on the SVG container to open lightbox
      const svgContainer = card.querySelector('.diagram-svg-container');
      if (svgContainer && !svgContainer.getAttribute('data-zoom-bound')) {
        svgContainer.setAttribute('data-zoom-bound', '1');
        svgContainer.style.cursor = 'zoom-in';
        svgContainer.title = '点击全屏放大查看科学图解（支持滚轮无级缩放）';
        svgContainer.addEventListener('click', () => {
          this.openDiagramLightbox(svgEl.outerHTML, titleText);
        });
      }
    });
  }

  openDiagramLightbox(svgHtml, titleText = '科学图解全屏高清视图') {
    const modal = document.getElementById('diagramLightboxModal');
    const stage = document.getElementById('diagramLightboxStage');
    const titleEl = document.getElementById('diagramLightboxTitle');
    if (!modal || !stage) return;

    if (titleEl) titleEl.textContent = titleText;
    stage.innerHTML = svgHtml;
    this.currentDiagramZoom = 1.3;
    this.applyDiagramZoom();
    modal.classList.add('open');
    modal.style.display = 'flex';
  }

  closeDiagramLightbox() {
    const modal = document.getElementById('diagramLightboxModal');
    if (modal) {
      modal.classList.remove('open');
      modal.style.display = 'none';
    }
  }

  zoomDiagram(delta) {
    this.currentDiagramZoom = Math.min(3.5, Math.max(0.6, (this.currentDiagramZoom || 1.3) + delta));
    this.applyDiagramZoom();
  }

  setDiagramZoom(val) {
    this.currentDiagramZoom = val;
    this.applyDiagramZoom();
  }

  applyDiagramZoom() {
    const stage = document.getElementById('diagramLightboxStage');
    const badge = document.getElementById('diagramZoomBadge');
    const z = this.currentDiagramZoom || 1.3;
    if (badge) badge.textContent = Math.round(z * 100) + '%';
    if (stage) {
      const svg = stage.querySelector('svg');
      if (svg) {
        svg.style.width = Math.round(860 * z) + 'px';
        svg.style.maxWidth = 'none';
        svg.style.height = 'auto';
      }
    }
  }

  renderMermaid(el) {
    if (!el) return;
    const mermaidNodes = el.querySelectorAll('.mermaid');
    if (mermaidNodes.length === 0) return;

    if (typeof mermaid !== 'undefined') {
      try {
        const isDark = (document.documentElement && typeof document.documentElement.getAttribute === 'function') ? (document.documentElement.getAttribute('data-theme') === 'dark') : (this.theme === 'dark');
        mermaid.initialize({
          startOnLoad: false,
          theme: isDark ? 'dark' : 'neutral',
          themeVariables: {
            fontFamily: 'Inter, sans-serif',
            primaryColor: isDark ? '#1C2028' : '#FAF8F5',
            primaryTextColor: isDark ? '#F3F1EC' : '#1F1E1B',
            primaryBorderColor: '#1E3A5F',
            lineColor: isDark ? '#928C81' : '#7D786F',
            secondaryColor: isDark ? '#222732' : '#F5F2EB',
            tertiaryColor: isDark ? '#15181E' : '#FFFFFF'
          }
        });
        mermaid.run({ nodes: Array.from(mermaidNodes) });
      } catch (err) {
        console.warn("Mermaid execution warning:", err);
      }
    }
  }

  // ==========================================
  // Theme Management
  // ==========================================
  applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("investlearning_theme", theme);
    this.theme = theme;
    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
      btn.innerHTML = theme === "dark"
        ? `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="6.34" y2="17.66"/><line x1="17.66" y1="6.34" x2="19.07" y2="4.93"/></svg>`
        : `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
    }
  }

  toggleTheme() {
    this.applyTheme(this.theme === "dark" ? "light" : "dark");
    // Re-render Mermaid diagrams and active canvas simulators in the new theme
    const theoryBody = document.getElementById("lessonTheoryBody");
    if (theoryBody && this.currentView === 'curriculum') {
      const currentLesson = this.getLoadedLesson();
      if (currentLesson) {
        this.renderCurrentLesson();
      }
    }
    this.rerenderActiveVisualizers();
  }

  rerenderActiveVisualizers() {
    if (this.vKline && typeof this.vKline.render === "function") this.vKline.render();
    if (this.vLob && typeof this.vLob.render === "function") this.vLob.render();
    if (this.vMarkowitz && typeof this.vMarkowitz.render === "function") this.vMarkowitz.render();
    if (this.vKelly && typeof this.vKelly.render === "function") this.vKelly.render();
    if (this.vFriction && typeof this.vFriction.render === "function") this.vFriction.render();
    if (this.vDcf && typeof this.vDcf.render === "function") this.vDcf.render();
  }

  // ==========================================
  // Sidebar Rendering & Filtering
  // ==========================================
  renderSidebar(filterQuery = "", statusFilter = "all") {
    const container = document.getElementById("moduleTreeContainer");
    if (!container) return;

    let html = "";
    this.curriculumIndex.forEach((mod, modIdx) => {
      const modTitle = this.locale === "en" ? (mod.title_en || mod.title) : mod.title;
      const q = filterQuery.toLowerCase();
      let filteredLessons = mod.lessons.filter(l => {
        let matchQuery = !q ||
          l.title.toLowerCase().includes(q) ||
          (l.title_en || "").toLowerCase().includes(q) ||
          mod.title.toLowerCase().includes(q) ||
          (mod.title_en || "").toLowerCase().includes(q);
        let isDone = this.completedLessons.has(l.id);
        let matchStatus = statusFilter === "all" || 
                          (statusFilter === "completed" && isDone) ||
                          (statusFilter === "in_progress" && !isDone && l.status === "completed") ||
                          (statusFilter === "not_started" && !isDone && l.status !== "completed");
        return matchQuery && matchStatus;
      });

      if (filteredLessons.length === 0 && filterQuery) return;

      let isCurrentMod = modIdx === this.currentModuleIndex;
      if (!this.expandedModules) this.expandedModules = new Set([0]);
      let isExpanded = this.expandedModules.has(modIdx) || Boolean(filterQuery);
      let expandedClass = isExpanded ? "expanded" : "";

      html += `
        <div class="module-group ${expandedClass}" data-mod-idx="${modIdx}">
          <div class="module-header" onclick="app.toggleModuleExpand(${modIdx})">
            <div class="module-header-title">
              <span class="module-num-badge">${mod.num}</span>
              <span class="module-header-name" title="${modTitle}">${modTitle}</span>
            </div>
            <div class="module-header-right">
              <span class="module-tag">${mod.lessons_count}</span>
              <span class="module-chevron" aria-hidden="true">
                <svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </span>
            </div>
          </div>
          <div class="lesson-list">
      `;

      filteredLessons.forEach((lesson) => {
        const realIdx = mod.lessons.findIndex(item => item.id === lesson.id);
        const lIdx = realIdx >= 0 ? realIdx : 0;
        const lessonTitle = this.locale === "en" ? (lesson.title_en || lesson.title) : lesson.title;
        let isCurrent = (this.currentView === 'curriculum') && isCurrentMod && lIdx === this.currentLessonIndex;
        html += `
          <div class="lesson-item ${isCurrent ? 'active' : ''}" onclick="app.selectLesson(${modIdx}, ${lIdx})">
            <div class="lesson-left-meta">
              <span class="lesson-num-code">L${lesson.num}</span>
              <span class="lesson-title-truncate" title="${lessonTitle}">${lessonTitle}</span>
            </div>
          </div>
        `;
      });

      html += `</div></div>`;
    });

    container.innerHTML = html || `<div style="padding:20px; text-align:center; color:var(--text-muted); font-size:0.85rem;">${this.t("未找到匹配课程", "No matching lessons found")}</div>`;
  }

  toggleModuleExpand(modIdx) {
    if (!this.expandedModules) this.expandedModules = new Set([0]);
    const el = document.querySelector(`.module-group[data-mod-idx="${modIdx}"]`);
    if (this.expandedModules.has(modIdx)) {
      this.expandedModules.delete(modIdx);
      if (el) el.classList.remove("expanded");
    } else {
      this.expandedModules.add(modIdx);
      if (el) el.classList.add("expanded");
    }
  }

  async selectLesson(modIdx, lIdx, updateHash = true) {
    this.currentModuleIndex = modIdx;
    this.currentLessonIndex = lIdx;
    if (!this.expandedModules) this.expandedModules = new Set([0]);
    this.expandedModules.add(modIdx);
    const lessonMeta = this.curriculumIndex[modIdx]?.lessons?.[lIdx];
    if (updateHash && lessonMeta?.id && window.location.hash !== `#${lessonMeta.id}`) {
      history.replaceState(null, "", `#${lessonMeta.id}`);
    }
    this.switchMainView('curriculum');
    this.renderSidebar();
    this.closeMobileSidebar();
    window.scrollTo({ top: 0, behavior: "smooth" });

    const seq = ++this._lessonRenderSeq;
    if (!this._moduleCache.has(modIdx)) {
      const theoryBody = document.getElementById("lessonTheoryBody");
      if (theoryBody) {
        theoryBody.innerHTML = `<p style="color:var(--text-muted); font-family:var(--font-mono); font-size:0.85rem;">${this.t("正在按需加载模块讲义...", "Loading module chunk...")}</p>`;
      }
      try {
        await this.loadModuleChunk(modIdx);
      } catch (err) {
        if (theoryBody) {
          theoryBody.innerHTML = `<p style="color:var(--status-crimson);">Failed to load module chunk: ${err?.message || err}</p>`;
        }
        return;
      }
    }
    if (seq !== this._lessonRenderSeq) return;
    this.renderCurrentLesson();
    this.applyLiveDataToCurrentDashboard();
  }

  closeMobileSidebar() {
    const sb = document.getElementById("courseSidebar");
    const bd = document.getElementById("sidebarBackdrop");
    if (sb) sb.classList.remove("mobile-open");
    if (bd) bd.classList.remove("open");
  }

  // ==========================================
  // Lesson Content View Rendering
  // ==========================================
  renderCurrentLesson() {
    const mod = this._moduleCache.get(this.currentModuleIndex);
    if (!mod) return;
    const lesson = mod.lessons[this.currentLessonIndex] || mod.lessons[0];
    if (!lesson) return;

    const isCompleted = this.completedLessons.has(lesson.id);
    this.syncBookmarkButton(lesson.id);

    // 1. Breadcrumbs & Header (Null-safe & Module Blue Tone Sync)
    const modColor = mod.blue_color || "#1E3A5F";
    const modBg = mod.blue_bg || "rgba(30,58,95,0.05)";
    const modBorder = mod.blue_border || "rgba(30,58,95,0.18)";

    const modTitle = this.locale === "en" ? (mod.title_en || mod.title) : mod.title;
    const lessonTitle = this.locale === "en" ? (lesson.title_en || lesson.title) : lesson.title;

    const bMod = document.getElementById("lessonBreadcrumbMod");
    if (bMod) bMod.innerText = `${mod.num} ${modTitle}`;
    const bLes = document.getElementById("lessonBreadcrumbLesson");
    if (bLes) {
      bLes.innerText = this.locale === "en" ? `Lesson ${lesson.num}` : `第 ${lesson.num} 课`;
    }
    const mTitle = document.getElementById("lessonMainTitle");
    if (mTitle) mTitle.innerText = lessonTitle;

    const metaMod = document.getElementById("lessonMetaModule");
    if (metaMod) metaMod.innerText = modTitle;
    const metaTime = document.getElementById("lessonMetaTime");
    if (metaTime) {
      metaTime.innerText = this.locale === "en"
        ? (lesson.time || "35 min").replace("分钟", "min")
        : lesson.time;
    }
    const diffBadge = document.getElementById("lessonMetaDiff");
    if (diffBadge) diffBadge.style.display = "none";

    // 1.5 Module Systemic Role & Intra-Module Chapter Progression Context
    const ctxBox = document.getElementById("lessonSystemContextBox");
    if (ctxBox) {
      const SHORT_TITLES = {
        "m01_l01": "央行流动性", "m01_l02": "利率期限结构", "m01_l03": "经济与库存周期", "m01_l04": "汇率与资本流", "m01_l05": "全天候对冲",
        "m02_l01": "限价订单簿", "m02_l02": "交易制度与对冲", "m02_l03": "订单流 OFI", "m02_l04": "交易冲击成本", "m02_l05": "资金流与龙虎榜",
        "m03_l01": "三表与杜邦", "m03_l02": "盈利质量排雷", "m03_l03": "护城河与ROIC", "m03_l04": "现金流DCF估值", "m03_l05": "相对估值倍数",
        "m04_l01": "市场结构识别", "m04_l02": "供需区与流动性", "m04_l03": "形态量化拓扑", "m04_l04": "动量自适应滤波", "m04_l05": "成交量分布VWAP",
        "m05_l01": "单因子检验", "m05_l02": "FF5与Barra模型", "m05_l03": "统计套利配对", "m05_l04": "机器学习多因子", "m05_l05": "截面时序动量",
        "m06_l01": "马科维茨MVO", "m06_l02": "风险平价模型", "m06_l03": "凯利公式与杠杆", "m06_l04": "VaR/CVaR熔断", "m06_l05": "尾部风险反脆弱",
        "m07_l01": "前景理论偏误", "m07_l02": "执行清单状态机", "m07_l03": "交易日志与归因", "m07_l04": "概率思维决策树",
        "m08_l01": "BSM期权定价", "m08_l02": "希腊字母对冲", "m08_l03": "多腿组合策略", "m08_l04": "波动率曲面VIX",
        "m09_l01": "并购套利模型", "m09_l02": "可转债双低轮动", "m09_l03": "成分股调仓套利", "m09_l04": "困境反转深度价值",
        "m10_l01": "回测偏差审计", "m10_l02": "撮合仿真与滑点", "m10_l03": "量化数据管道", "m10_l04": "实盘架构熔断哨兵"
      };

      const SHORT_TITLES_EN = {
        "m01_l01": "Net Liquidity", "m01_l02": "Yield Curve", "m01_l03": "Inventory Cycle", "m01_l04": "FX & Capital", "m01_l05": "All-Weather",
        "m02_l01": "Order Book", "m02_l02": "Market Rules", "m02_l03": "Order Flow OFI", "m02_l04": "Market Impact", "m02_l05": "Smart Money",
        "m03_l01": "3-Statements", "m03_l02": "M-Score Audit", "m03_l03": "Moat & ROIC", "m03_l04": "DCF Valuation", "m03_l05": "Multiples",
        "m04_l01": "Market Structure", "m04_l02": "Supply/Demand", "m04_l03": "Chart Patterns", "m04_l04": "Adaptive Momentum", "m04_l05": "Volume Profile",
        "m05_l01": "Factor IC Test", "m05_l02": "FF5 & Barra", "m05_l03": "StatArb Pairs", "m05_l04": "ML Factors", "m05_l05": "Dual Momentum",
        "m06_l01": "Markowitz MVO", "m06_l02": "Risk Parity", "m06_l03": "Kelly Sizing", "m06_l04": "VaR / CVaR", "m06_l05": "Tail Barbell",
        "m07_l01": "Prospect Theory", "m07_l02": "Checklist FSM", "m07_l03": "Bayesian Log", "m07_l04": "Decision Trees",
        "m08_l01": "BSM Pricing", "m08_l02": "Greeks Hedging", "m08_l03": "Multi-Leg", "m08_l04": "Vol Surface VIX",
        "m09_l01": "Merger Arb", "m09_l02": "Convertibles", "m09_l03": "Index Rebal", "m09_l04": "Distressed Spin",
        "m10_l01": "Backtest Audit", "m10_l02": "Slippage Sim", "m10_l03": "PIT Data Pipe", "m10_l04": "Circuit Breaker"
      };

      const chainSteps = mod.lessons.map((item, idx) => {
        const shortName = this.locale === "en"
          ? (SHORT_TITLES_EN[item.id] || item.title_en || item.title)
          : (SHORT_TITLES[item.id] || (item.title.replace(/\s*\([^)]*\)/g, "").split(/[：与、\s]/)[0] || item.title));
        const hoverTitle = this.locale === "en" ? (item.title_en || item.title) : item.title;
        const isCurr = idx === this.currentLessonIndex;
        return `<a href="#" onclick="app.selectLesson(${this.currentModuleIndex}, ${idx}); return false;" class="step-node ${isCurr ? 'current' : ''}" title="${hoverTitle}"><span class="step-node-num">L${item.num}</span><span>${shortName}</span>${isCurr ? '<span class="step-node-curr-dot"></span>' : ''}</a>`;
      }).join('<span class="step-track-sep">›</span>');

      // Honest English locale banner above lesson body
      const localeBannerSlot = document.getElementById("lessonLocaleBannerSlot");
      if (localeBannerSlot) {
        if (this.locale === "en") {
          if (EN_DEEP_DIVE_IDS.has(lesson.id)) {
            localeBannerSlot.innerHTML = `
              <div class="bilingual-locale-banner">
                <span><strong>Full English Practical Dojo &amp; Native Deep-Dive Available:</strong> Explore Practical Mode below or open the publication-grade English deep dive.</span>
                <a class="code-btn is-primary" href="en/lessons/${lesson.id}.html">Read English Deep Dive &rarr;</a>
              </div>
            `;
          } else {
            localeBannerSlot.innerHTML = `
              <div class="bilingual-locale-banner">
                <span><strong>Full English Practical Dojo &amp; Python Lab active below;</strong> Academic Mode displays original Chinese derivations (10 English deep dives also available).</span>
                <a class="code-btn" href="en/index.html#deepdives">10 English Deep Dives &rarr;</a>
              </div>
            `;
          }
        } else {
          localeBannerSlot.innerHTML = "";
        }
      }

      const bridgeText = this.locale === "en" ? (lesson.summary_en || lesson.chapter_bridge || "") : (lesson.chapter_bridge || "");

      ctxBox.innerHTML = `
        <div class="callout-body" style="font-size:0.86rem; line-height:1.65;">
          <div style="margin-bottom:8px;"><strong style="color:var(--accent);">${this.t("本课脉络：", "Lesson Scope: ")}</strong>${bridgeText}</div>
          <div class="chapter-stepper-bar">
            <span class="chapter-stepper-label">${this.t("章节路径", "Module Path")}</span>
            <div class="chapter-stepper-track">${chainSteps}</div>
          </div>
        </div>
      `;
      this.renderMath(ctxBox);
    }

    // 2. Learning Objectives
    const objContainer = document.getElementById("lessonObjectivesList");
    const activeObjectives = (this.locale === "en" && Array.isArray(lesson.objectives_en) && lesson.objectives_en.length)
      ? lesson.objectives_en
      : lesson.objectives;
    if (objContainer && activeObjectives) {
      objContainer.innerHTML = activeObjectives.map(o => {
        let formatted = o
          .replace(/^(核心内容|实战方法)：/, '<strong style="color:var(--text-primary); font-weight:700;">$1：</strong>')
          .replace(/^(掌握标准)：/, '<strong style="color:var(--accent); font-weight:700;">$1：</strong>')
          .replace(/^(Core Concepts|Practical Method):/, '<strong style="color:var(--text-primary); font-weight:700;">$1:</strong>')
          .replace(/^(Mastery Standard):/, '<strong style="color:var(--accent); font-weight:700;">$1:</strong>');
        return `<li style="margin-bottom:6px; line-height:1.65;">${formatted}</li>`;
      }).join("");
      this.renderMath(objContainer);
    }

    // 3. Theory Body (Prepend Feynman Intuition Bridge + Terminology Table + Full Institutional Theory)
    const theoryBody = document.getElementById("lessonTheoryBody");
    if (theoryBody) {
      let feynmanHtml = "";
      if (lesson.feynman_analogy || (lesson.feynman_jargon && lesson.feynman_jargon.length) || lesson.feynman_calc) {
        const jargonList = Array.isArray(lesson.feynman_jargon) ? lesson.feynman_jargon : [];
        const jargonRows = jargonList.map(([term, plain]) => `
          <tr>
            <td class="feynman-jargon-term">${term}</td>
            <td class="feynman-jargon-plain">${plain}</td>
          </tr>
        `).join("");

        const jargonSectionHtml = jargonRows ? `
          <div class="feynman-section">
            <div class="feynman-sub-label">${this.t("核心术语对照表", "Institutional Terminology Glossary")}</div>
            <div class="feynman-jargon-wrap">
              <table class="feynman-jargon-table">
                <thead>
                  <tr>
                    <th>${this.t("专业术语", "Term")}</th>
                    <th>${this.t("机制与通俗释义", "Plain-English / Mechanism")}</th>
                  </tr>
                </thead>
                <tbody>${jargonRows}</tbody>
              </table>
            </div>
          </div>
        ` : "";

        const analogySectionHtml = lesson.feynman_analogy ? `
          <div class="feynman-section">
            <div class="feynman-sub-label">${this.t("直观类比", "First-Principles Analogy")}</div>
            <p class="feynman-analogy-text">${lesson.feynman_analogy}</p>
          </div>
        ` : "";

        const calcSectionHtml = lesson.feynman_calc ? `
          <div class="feynman-section" style="margin-bottom:0;">
            <div class="feynman-sub-label">${this.t("算例演示", "Worked Quantitative Example")}</div>
            <div class="feynman-calc-box">${lesson.feynman_calc}</div>
          </div>
        ` : "";

        feynmanHtml = `
          <div class="feynman-bridge-card">
            ${analogySectionHtml}
            ${jargonSectionHtml}
            ${calcSectionHtml}
          </div>
        `;
      }

      theoryBody.innerHTML = feynmanHtml + (this.sanitizeSvgHtml(lesson.theory) || `
        <h3>核心理论概述</h3>
        <p>本课围绕 <strong>${lesson.title}</strong> 展开深入数学推导与实战机理拆解。请阅读核心代码并完成课后思考题与自测判分。</p>
        <div class="callout callout-info">
          <div class="callout-body">本课详细讲义可在本地或仓库对应分支通过 Jupyter Notebook / Quarto 深入研读。</div>
        </div>
      `);
    }

    // 4. Code Block & Real Pyodide Sandbox Editor
    const defaultCode = lesson.code || `# ${lessonTitle}\nimport math\n\nprint("Lesson implementation initialized.")`;
    const codePre = document.getElementById("lessonCodeContent");
    if (codePre) codePre.innerText = defaultCode;
    const editor = document.getElementById("workbenchEditor");
    if (editor) editor.value = defaultCode;
    const consoleEl = document.getElementById("workbenchConsole");
    if (consoleEl) {
      consoleEl.textContent = this.t(
        "点击「运行 Python」在浏览器 Pyodide WebAssembly 中真实执行代码与断言。离线环境可本地运行 jupyter lab 或 python3 test_all_answers.py。",
        "Click 'Run Python' to execute real Python code and assertions in browser Pyodide WebAssembly. Offline users can run jupyter lab or python3 test_all_answers.py locally."
      );
    }
    const scoreBadge = document.getElementById("workbenchScoreBadge");
    if (scoreBadge) {
      scoreBadge.textContent = this.t("待运行", "READY");
      scoreBadge.className = "lesson-badge";
    }

    // 5. Q&A Section (Answer Branch Directly Displayed with Structured HTML & Math)
    const qaContainer = document.getElementById("lessonQAContainer");
    if (qaContainer) {
      if (lesson.qa && lesson.qa.length > 0) {
        qaContainer.innerHTML = lesson.qa.map((item, idx) => {
          let cleanQ = (item.q || "").replace(/^Q\d+[:：]\s*/i, "");
          let ansText = item.a || item.ans || item.answer || "";
          let hintHtml = item.hint ? `<div class="qa-hint-box"><strong>思考提示：</strong>${item.hint}</div>` : "";
          return `
          <div class="qa-card open" id="qaCard_${idx}">
            <div class="qa-header" onclick="app.toggleQA(${idx})">
              <div class="qa-title">
                <span class="qa-badge">Q${idx + 1}</span>
                <span>${cleanQ}</span>
              </div>
              <span class="qa-toggle-icon" aria-hidden="true">
                <svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
              </span>
            </div>
            <div class="qa-body">
              ${hintHtml}
              <div class="qa-answer-box">
                <div class="qa-answer-label">参考解析</div>
                <div class="qa-answer-content">${ansText}</div>
              </div>
            </div>
          </div>
        `;}).join("");
      } else {
        qaContainer.innerHTML = `
          <div class="qa-card open">
            <div class="qa-header"><div class="qa-title"><span class="qa-badge">Q1</span><span>核心机制思考题</span></div></div>
            <div class="qa-body" style="display:block;">
              <div class="qa-hint-box">本课 Q1~Q3 思考题已收录于对应模块的 answers/ 答案库中。</div>
            </div>
          </div>
        `;
      }
    }

    // 6. Trigger Math Formatting & Responsive Table Wrapping
    if (theoryBody) {
      this.renderMath(theoryBody);
      this.renderMermaid(theoryBody);
      this.bindDiagramZoom(theoryBody);
      this.wrapResponsiveTables(theoryBody);
    }
    this.initLessonSimulator();

    // Unified Single-Page Display: Theory + Practical Guide/Dashboard + Interactive Pyodide Python Sandbox (unlocked for ALL 46 lessons with code!) + Q&A
    const hasCode = Boolean((lesson.code || "").trim());

    const btnGuide = document.getElementById("tabBtn_guide");
    const btnCode = document.getElementById("tabBtn_code");
    const panelTheory = document.getElementById("tabPanel_theory");
    const panelGuide = document.getElementById("tabPanel_guide");
    const panelCode = document.getElementById("tabPanel_code");
    const panelQA = document.getElementById("tabPanel_qa");
    const guideBody = document.getElementById("lessonGuideBody");
    const quantDashEl = document.getElementById("quantResultDashboardContainer");
    const dashHtml = this.sanitizeSvgHtml(lesson.result_dashboard || "");

    if (panelTheory) panelTheory.style.display = "block";
    if (panelQA) panelQA.style.display = "block";

    // Always render Empirical Data & Practical Guide in PART 02
    if (btnGuide) btnGuide.style.display = "inline-flex";
    if (panelGuide) panelGuide.style.display = "block";
    if (quantDashEl) quantDashEl.innerHTML = "";
    if (guideBody) {
      guideBody.innerHTML = dashHtml + (this.sanitizeSvgHtml(lesson.practical_guide) || "<p>本课核心实战指南请参见理论推演与投决会问答。</p>");
      this.renderMath(guideBody);
      this.enhanceDashboardCard(guideBody, lesson.id);
      this.wrapResponsiveTables(guideBody);
    }

    // Unlock Pyodide Python Sandbox in PART 03 whenever lesson.code is non-empty (all 46 lessons)
    if (btnCode) {
      btnCode.classList.toggle("is-hidden", !hasCode);
      btnCode.style.display = hasCode ? "inline-flex" : "none";
    }
    if (panelCode) {
      panelCode.classList.toggle("is-hidden", !hasCode);
      panelCode.style.display = hasCode ? "block" : "none";
    }

    // Render Bottom Prev / Next Lesson Navigation
    const bottomNav = document.getElementById("lessonBottomNav");
    if (bottomNav) {
      let prevModIdx = this.currentModuleIndex;
      let prevLesIdx = this.currentLessonIndex - 1;
      if (prevLesIdx < 0) {
        prevModIdx = this.currentModuleIndex - 1;
        if (prevModIdx >= 0 && this.curriculumIndex[prevModIdx]) {
          prevLesIdx = this.curriculumIndex[prevModIdx].lessons.length - 1;
        }
      }

      let nextModIdx = this.currentModuleIndex;
      let nextLesIdx = this.currentLessonIndex + 1;
      if (nextLesIdx >= mod.lessons.length) {
        nextModIdx = this.currentModuleIndex + 1;
        nextLesIdx = 0;
      }

      const hasPrev = prevModIdx >= 0 && prevLesIdx >= 0 && Boolean(this.curriculumIndex[prevModIdx]);
      const hasNext = nextModIdx < this.curriculumIndex.length;

      const prevLessonObj = hasPrev ? this.curriculumIndex[prevModIdx].lessons[prevLesIdx] : null;
      const nextLessonObj = hasNext ? this.curriculumIndex[nextModIdx].lessons[nextLesIdx] : null;
      const prevTitle = prevLessonObj ? (this.locale === "en" ? (prevLessonObj.title_en || prevLessonObj.title) : prevLessonObj.title) : "";
      const nextTitle = nextLessonObj ? (this.locale === "en" ? (nextLessonObj.title_en || nextLessonObj.title) : nextLessonObj.title) : "";

      const prevBtn = hasPrev
        ? `<button class="btn-secondary-hairline" onclick="app.selectLesson(${prevModIdx}, ${prevLesIdx})">${this.t("上一课：", "Previous: ")}${prevTitle}</button>`
        : `<span></span>`;
      const nextBtn = hasNext
        ? `<button class="btn-primary-solid" onclick="app.selectLesson(${nextModIdx}, ${nextLesIdx})">${this.t("下一课：", "Next: ")}${nextTitle}</button>`
        : `<span></span>`;

      bottomNav.innerHTML = `<div class="lesson-bottom-nav-row">${prevBtn}${nextBtn}</div>`;
    }
    if (qaContainer) {
      this.renderMath(qaContainer);
      this.wrapResponsiveTables(qaContainer);
    }
    this.syncA9DojoForLesson(lesson.id);
  }

  renderA9DojoOverview() {
    const mount = document.getElementById("a9DojoOverviewMount");
    if (!mount || typeof window.A9Dojo === "undefined") return;
    window.A9Dojo.renderOverviewDashboard(mount, {
      locale: this.locale,
      onOpenLesson: (modIdx, lIdx) => {
        this.selectLesson(modIdx, lIdx);
      },
    });
  }

  async syncA9DojoForLesson(lessonId) {
    const switcherMount = document.getElementById("a9DojoModeSwitcher");
    const practicalMount = document.getElementById("a9DojoPracticalView");
    if (!switcherMount || !practicalMount || typeof window.A9Dojo === "undefined") return;

    const academicElements = [
      document.getElementById("lessonAcademicTabs"),
      document.getElementById("tabPanel_theory"),
      document.getElementById("tabPanel_guide"),
      document.getElementById("tabPanel_code"),
      document.getElementById("tabPanel_qa"),
    ];

    const seq = this._lessonRenderSeq;
    const enrichData = await window.A9Dojo.loadLessonEnrich(lessonId, "");
    if (seq !== this._lessonRenderSeq) return;

    window.A9Dojo.mountLessonDualMode({
      lessonId,
      enrichData,
      switcherMount,
      practicalMount,
      academicElements,
      assetPrefix: "",
      locale: this.locale,
    });
  }

  wrapResponsiveTables(container) {
    if (!container) return;
    container.querySelectorAll("table").forEach((tbl) => {
      if (tbl.classList.contains("feynman-jargon-table")) return;
      if (tbl.parentElement && tbl.parentElement.classList.contains("table-scroll-wrap")) return;
      const wrap = document.createElement("div");
      wrap.className = "table-scroll-wrap";
      tbl.parentNode.insertBefore(wrap, tbl);
      wrap.appendChild(tbl);
    });
  }

  toggleQA(idx) {
    const card = document.getElementById(`qaCard_${idx}`);
    if (card) {
      card.classList.toggle("open");
    }
  }

  // ==========================================
  // Section Quick-Jump Anchor Navigation (All Sections Stay Expanded on Same Page)
  // ==========================================
  switchTab(tabId) {
    this.currentTab = tabId;
    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tabId);
    });
    const targetPanel = document.getElementById(`tabPanel_${tabId}`);
    if (targetPanel && targetPanel.style.display !== "none" && typeof targetPanel.scrollIntoView === "function") {
      targetPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  // ==========================================
  // Progress & Daily Check-in Tracking
  // ==========================================
  

  

  

  showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.style.borderColor = type === "success" ? "var(--accent-green)" : (type === "warning" ? "var(--accent-gold)" : "var(--accent-blue)");
    toast.innerHTML = `
      <span>${type === 'success' ? '✔' : 'ℹ'}</span>
      <span>${message}</span>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(50px)";
      toast.style.transition = "all 0.3s ease";
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  // ==========================================
  // Visualizer Tabs Switching
  // ==========================================
  switchVisualizer(vKey) {
    this.activeVisualizer = vKey;
    document.querySelectorAll(".v-pill-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-v") === vKey);
    });
    document.querySelectorAll(".visualizer-panel").forEach(p => {
      p.style.display = p.getAttribute("data-v") === vKey ? "block" : "none";
    });

    // Resize/render appropriate visualizer
    if (vKey === "kline" && this.vKline) this.vKline.resizeCanvas();
    if (vKey === "lob" && this.vLob) this.vLob.render();
    if (vKey === "markowitz" && this.vMarkowitz) this.vMarkowitz.render();
    if (vKey === "kelly" && this.vKelly) this.vKelly.render();
    if (vKey === "dcf" && this.vDcf) this.vDcf.render();
  }

    initLessonSimulator() {
    // 1. KLine
    if (document.getElementById("klineCanvas") && typeof KLineVisualizer !== "undefined") {
      try {
        this.vKline = new KLineVisualizer("klineCanvas", "klineHud");
      } catch (e) { console.warn("kline:", e); }
    }

    // 2. LOB Engine (m02_l01)
    if (document.getElementById("lobLadderContainer") && typeof LimitOrderBookEngine !== "undefined") {
      try {
        this.vLob = new LimitOrderBookEngine("lobLadderContainer", "lobDepthCanvas");
        const submitBtn = document.getElementById("lobSubmitBtn");
        if (submitBtn) {
          submitBtn.onclick = () => {
            const side = document.querySelector('input[name="lobSide"]:checked')?.value || "BUY";
            const type = document.getElementById("lobOrderType")?.value || "LIMIT";
            const price = parseFloat(document.getElementById("lobPrice")?.value || 180.0);
            const qty = parseInt(document.getElementById("lobQuantity")?.value || 100);
            this.vLob.submitOrder(side, type, price, qty);
          };
        }
        const resetBtn = document.getElementById("lobResetBtn");
        if (resetBtn) {
          resetBtn.onclick = () => {
            this.vLob.initBook();
            this.vLob.render();
          };
        }
      } catch (e) { console.warn("lob:", e); }
    }

    // 3. DuPont Diagnostic Engine (m03_l01)
    if (document.getElementById("dupontSimCard") && typeof DupontDiagnosticEngine !== "undefined") {
      try {
        this.vDupont = new DupontDiagnosticEngine("dupontMargin", "dupontTurnover", "dupontLeverage");
        ["dupontMargin", "dupontTurnover", "dupontLeverage"].forEach(id => {
          document.getElementById(id)?.addEventListener("input", () => this.vDupont.render());
        });
      } catch (e) { console.warn("dupont:", e); }
    }

    // 4. DCF Valuation & Sensitivity Matrix Engine (m03_l04)
    if (document.getElementById("dcfMatrixContainer") && typeof DCFValuationEngine !== "undefined") {
      try {
        this.vDcf = new DCFValuationEngine("dcfMatrixContainer", "dcfMetricsContainer");
        ["dcfGrowth", "dcfWacc", "dcfTermG"].forEach(id => {
          document.getElementById(id)?.addEventListener("input", (e) => {
            let val = parseFloat(e.target.value);
            const valEl = document.getElementById(id + "Val");
            if (valEl) valEl.innerText = (val * 100).toFixed(1) + "%";
            let update = {};
            if (id === "dcfGrowth") update.growthRate = val;
            if (id === "dcfWacc") update.wacc = val;
            if (id === "dcfTermG") update.terminalG = val;
            this.vDcf.updateParams(update);
          });
        });
      } catch (e) { console.warn("dcf:", e); }
    }

    // 5. Markowitz Optimizer (m06_l01)
    if (document.getElementById("markowitzCanvas") && typeof MarkowitzOptimizer !== "undefined") {
      try {
        this.vMarkowitz = new MarkowitzOptimizer("markowitzCanvas");
        ["mvoRetA", "mvoVolA", "mvoRetB", "mvoVolB", "mvoRhoAB"].forEach(id => {
          document.getElementById(id)?.addEventListener("input", (e) => {
            let val = parseFloat(e.target.value);
            const labelEl = document.getElementById(id + "Val");
            if (labelEl) {
              labelEl.innerText = id.includes("Rho") ? val.toFixed(2) : (val * 100).toFixed(0) + "%";
            }
            let update = {};
            if (id === "mvoRetA") update.retA = val;
            if (id === "mvoVolA") update.volA = val;
            if (id === "mvoRetB") update.retB = val;
            if (id === "mvoVolB") update.volB = val;
            if (id === "mvoRhoAB") update.rhoAB = val;
            this.vMarkowitz.updateParams(update);
          });
        });
      } catch (e) { console.warn("markowitz:", e); }
    }

    // 6. Kelly Criterion Simulator (m06_l03)
    if (document.getElementById("kellyCanvas") && typeof KellySimulator !== "undefined") {
      try {
        this.vKelly = new KellySimulator("kellyCanvas", "kellyCurveCanvas");
        const winEl = document.getElementById("kellyWinRate");
        if (winEl) {
          winEl.addEventListener("input", (e) => {
            this.vKelly.winRate = parseFloat(e.target.value);
            document.getElementById("kellyWinRateVal").innerText = (this.vKelly.winRate * 100).toFixed(0) + "%";
            this.vKelly.runSimulation();
            this.vKelly.render();
            this.updateKellyStatsUI();
          });
        }
        const payEl = document.getElementById("kellyPayoff");
        if (payEl) {
          payEl.addEventListener("input", (e) => {
            this.vKelly.payoffRatio = parseFloat(e.target.value);
            document.getElementById("kellyPayoffVal").innerText = this.vKelly.payoffRatio.toFixed(1) + ":1";
            this.vKelly.runSimulation();
            this.vKelly.render();
            this.updateKellyStatsUI();
          });
        }
        document.querySelectorAll(".strategy-radio-card").forEach(card => {
          card.onclick = () => {
            document.querySelectorAll(".strategy-radio-card").forEach(c => c.classList.remove("active"));
            card.classList.add("active");
            this.vKelly.strategy = card.getAttribute("data-strat");
            this.vKelly.runSimulation();
            this.vKelly.render();
            this.updateKellyStatsUI();
          };
        });
        const rerunBtn = document.getElementById("kellyRerunBtn");
        if (rerunBtn) {
          rerunBtn.onclick = () => {
            this.vKelly.runSimulation();
            this.vKelly.render();
            this.updateKellyStatsUI();
          };
        }
        this.updateKellyStatsUI();
      } catch (e) { console.warn("kelly:", e); }
    }

    // 7. VIX Volatility Regime Simulator (m08_l04)
    if (document.getElementById("vixSimCard") && typeof VixRegimeSimulator !== "undefined") {
      try {
        this.vVix = new VixRegimeSimulator("vixLevel", "vixTermStructure");
        document.getElementById("vixLevel")?.addEventListener("input", () => this.vVix.render());
        document.querySelectorAll('input[name="vixTermStructure"]').forEach(radio => {
          radio.addEventListener("change", () => this.vVix.render());
        });
      } catch (e) { console.warn("vix:", e); }
    }

    // 8. Friction Decay Simulator (m10_l02)
    if (document.getElementById("frictionSimCard") && typeof FrictionSimulator !== "undefined") {
      try {
        this.vFriction = new FrictionSimulator("frictionDecayCanvas");
        document.getElementById("frictionCapital")?.addEventListener("input", (e) => {
          const cap = parseFloat(e.target.value || 100000);
          const capVal = document.getElementById("frictionCapitalVal");
          if (capVal) capVal.textContent = "¥" + cap.toLocaleString();
          this.vFriction.updateParams({ capital: cap });
        });
        document.getElementById("frictionOrderSize")?.addEventListener("input", (e) => {
          const sz = parseFloat(e.target.value || 10000);
          const szVal = document.getElementById("frictionOrderSizeVal");
          if (szVal) szVal.textContent = "¥" + sz.toLocaleString();
          this.vFriction.updateParams({ orderSize: sz });
        });
        document.querySelectorAll("#frictionTurnoverBtns .sim-btn").forEach(btn => {
          btn.onclick = () => {
            document.querySelectorAll("#frictionTurnoverBtns .sim-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            this.vFriction.updateParams({ turnoverMode: btn.getAttribute("data-mode") });
          };
        });
      } catch (e) { console.warn("friction:", e); }
    }
  }

  updateKellyStatsUI() {
    if (!this.vKelly || !this.vKelly.stats) return;
    const optEl = document.getElementById("kellyOptimalFVal");
    if (optEl) optEl.innerText = (this.vKelly.getOptimalKelly() * 100).toFixed(1) + "%";
    const ruinEl = document.getElementById("kellyRuinRateVal");
    if (ruinEl) ruinEl.innerText = this.vKelly.stats.ruinRate + "%";
    const medEl = document.getElementById("kellyMedianVal");
    if (medEl) medEl.innerText = "$" + (+this.vKelly.stats.medianWealth).toLocaleString();
  }

  initVisualizers() {
    try {
      if (document.getElementById("klineCanvas") && typeof KLineVisualizer !== "undefined") {
        this.vKline = new KLineVisualizer("klineCanvas", "klineHud");
      }
    } catch(e) { console.warn("kline:", e); }

    try {
      if (document.getElementById("lobLadderContainer") && typeof LimitOrderBookEngine !== "undefined") {
        this.vLob = new LimitOrderBookEngine("lobLadderContainer", "lobDepthCanvas");
      }
    } catch(e) { console.warn("lob:", e); }

    try {
      if (document.getElementById("markowitzCanvas") && typeof MarkowitzOptimizer !== "undefined") {
        this.vMarkowitz = new MarkowitzOptimizer("markowitzCanvas");
      }
    } catch(e) { console.warn("markowitz:", e); }

    try {
      if (document.getElementById("kellyCanvas") && typeof KellySimulator !== "undefined") {
        this.vKelly = new KellySimulator("kellyCanvas", "kellyCurveCanvas");
      }
    } catch(e) { console.warn("kelly:", e); }

    try {
      if (document.getElementById("dcfMatrixContainer") && typeof DCFValuationEngine !== "undefined") {
        this.vDcf = new DCFValuationEngine("dcfMatrixContainer", "dcfMetricsContainer");
      }
    } catch(e) { console.warn("dcf:", e); }
  }

  // ==========================================
  // Classical Quantitative Finance Reference Library
  // ==========================================
  renderBooks(query = "", category = "all") {
    const container = document.getElementById("booksGridContainer");
    if (!container) return;

    const filtered = CLASSICAL_BOOKS.filter(b => {
      const q = query.toLowerCase();
      const matchQ = !query || b.title_cn.toLowerCase().includes(q) || b.title_en.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || b.takeaway.toLowerCase().includes(q) || b.tags.some(t => t.toLowerCase().includes(q));
      const matchCat = category === "all" || b.module.includes(category);
      return matchQ && matchCat;
    });

    const countBadge = document.getElementById("booksCountBadge");
    if (countBadge) countBadge.innerText = `共收录 ${filtered.length} 本经典`;

    const stripEmoji = (s) => (s || "").replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, "").trim();

    container.innerHTML = filtered.map(b => `
      <div class="book-card">
        <div>
          <div class="book-card-top">
            <div class="book-cover-mark" aria-hidden="true">
              <svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
            </div>
            <div class="book-info">
              <div class="book-title-cn" title="${b.title_cn}">${b.title_cn}</div>
              <div class="book-title-en" title="${b.title_en}">${b.title_en} (${b.year})</div>
              <div class="book-author">${b.author}</div>
            </div>
          </div>
          <div class="book-takeaway">${b.takeaway}</div>
        </div>
        <div>
          <div class="book-tags">
            ${b.tags.map(t => `<span class="module-tag">${t}</span>`).join('')}
          </div>
          <div class="book-btn-group">
            ${b.has_open_reading && b.read_online_url ? `
              <a class="book-action-link is-primary" href="${b.read_online_url}" target="_blank" rel="noopener">
                ${stripEmoji(b.read_online_label) || "官方开放阅读"}
              </a>
            ` : `
              <a class="book-action-link is-primary" href="${b.openlibrary_url}" target="_blank" rel="noopener">Open Library</a>
            `}
            <a class="book-action-link" href="${b.amazon_url}" target="_blank" rel="noopener">Amazon</a>
            <button class="book-action-link" onclick="app.showBookDetail('${b.id}')">详情</button>
          </div>
        </div>
      </div>
    `).join("");
  }

  showBookDetail(bookId) {
    const book = CLASSICAL_BOOKS.find(b => b.id === bookId);
    if (!book) return;

    const modal = document.getElementById("bookModalOverlay");
    const content = document.getElementById("bookModalBody");
    if (!modal || !content) return;

    const stripEmoji = (s) => (s || "").replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, "").trim();
    const openBtn = book.has_open_reading && book.read_online_url
      ? `<a class="code-btn is-primary" href="${book.read_online_url}" target="_blank" rel="noopener">${stripEmoji(book.read_online_label) || "官方开放阅读"}</a>`
      : "";

    content.innerHTML = `
      <h3 style="font-size:1.25rem; margin-bottom:4px; color:var(--text-primary);">${book.title_cn}</h3>
      <div style="font-size:0.84rem; color:var(--text-muted); margin-bottom:12px;">${book.title_en} (${book.year})</div>
      <div style="font-size:0.86rem; color:var(--text-secondary); margin-bottom:16px;"><strong>作者：</strong>${book.author} · <strong>所属模块：</strong>${book.module_name}</div>
      
      <div style="background:var(--bg-tertiary); padding:16px; border-radius:var(--radius-control); margin-bottom:18px;">
        <h4 style="font-size:0.86rem; color:var(--text-primary); margin-bottom:8px;">核心研读精要</h4>
        <p style="font-size:0.87rem; line-height:1.68; color:var(--text-secondary);">${book.takeaway}</p>
      </div>

      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        ${openBtn}
        <a class="code-btn" href="${book.openlibrary_url}" target="_blank" rel="noopener">Open Library</a>
        <a class="code-btn" href="${book.amazon_url}" target="_blank" rel="noopener">Amazon</a>
        <a class="code-btn" href="${book.scholar_url}" target="_blank" rel="noopener">Google Scholar</a>
      </div>
    `;

    modal.classList.add("open");
  }

  closeModal() {
    const modal = document.getElementById("bookModalOverlay");
    if (modal) modal.classList.remove("open");
  }

  // ==========================================
  // Real Browser Python Execution via Lazy-Loaded Pyodide (WASM)
  // ==========================================
  resetLessonCode() {
    const lesson = this.getLoadedLesson();
    const editor = document.getElementById("workbenchEditor");
    if (editor && lesson) {
      editor.value = lesson.code || "";
      this.showToast(this.t("已恢复本课默认 Python 代码", "Reset to default lesson Python code"), "info");
    }
  }

  detectPyodidePackages(code) {
    const required = new Set();
    const optional = new Set();
    const importRe = /^\s*(?:from\s+([a-zA-Z0-9_]+)(?:\.[a-zA-Z0-9_]+)*\s+import|import\s+([a-zA-Z0-9_.,\s]+))/gm;
    let match;
    while ((match = importRe.exec(code)) !== null) {
      const candidates = match[1]
        ? [match[1]]
        : match[2].split(",").map((s) => s.trim().split(/\s+as\s+/i)[0].split(".")[0]);
      for (const root of candidates) {
        if (PYODIDE_PACKAGE_MAP[root]) required.add(PYODIDE_PACKAGE_MAP[root]);
        if (PYODIDE_OPTIONAL_PACKAGES[root]) optional.add(PYODIDE_OPTIONAL_PACKAGES[root]);
      }
    }
    return { required: [...required], optional: [...optional] };
  }

  withTimeout(promise, ms, timeoutMsg) {
    let timerId = null;
    const timeoutPromise = new Promise((_, reject) => {
      timerId = setTimeout(() => reject(new Error(timeoutMsg)), ms);
    });
    return Promise.race([promise, timeoutPromise]).finally(() => {
      if (timerId !== null) clearTimeout(timerId);
    });
  }

  loadPyodideScript() {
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
      script.onerror = () => {
        script.remove();
        reject(new Error(`Unable to fetch ${PYODIDE_CDN_BASE}pyodide.js (offline or CDN blocked).`));
      };
      document.head.appendChild(script);
    });
    return this.withTimeout(
      loadPromise,
      25000,
      `Timed out after 25s loading ${PYODIDE_CDN_BASE}pyodide.js (CDN slow or unreachable).`
    );
  }

  async ensurePyodide(onStatus) {
    if (this._pyodide) return this._pyodide;
    if (!this._pyodidePromise) {
      this._pyodidePromise = (async () => {
        onStatus(this.t("正在下载 Pyodide WASM 运行时...", "Downloading Pyodide WASM runtime..."));
        await this.loadPyodideScript();
        onStatus(this.t("正在初始化 Python WebAssembly 虚拟机...", "Initializing Python WebAssembly VM..."));
        const pyodide = await this.withTimeout(
          window.loadPyodide({ indexURL: PYODIDE_CDN_BASE }),
          45000,
          "Timed out after 45s initializing Pyodide WebAssembly runtime."
        );
        this._pyodide = pyodide;
        return pyodide;
      })().catch((err) => {
        this._pyodidePromise = null;
        throw err;
      });
    }
    return this._pyodidePromise;
  }

  async loadRequiredPyodidePackages(pyodide, code, onStatus) {
    const { required, optional } = this.detectPyodidePackages(code);
    const missingRequired = required.filter((pkg) => !this._loadedPyodidePackages.has(pkg));
    if (missingRequired.length > 0) {
      const pkgList = missingRequired.join(", ");
      onStatus(this.t(`正在加载科学计算包: ${pkgList}...`, `Loading Python packages: ${pkgList}...`));
      await this.withTimeout(
        pyodide.loadPackage(missingRequired),
        45000,
        `Timed out after 45s downloading Python packages (${pkgList}).`
      );
      missingRequired.forEach((pkg) => this._loadedPyodidePackages.add(pkg));
    }

    const missingOptional = optional.filter((pkg) => !this._loadedPyodidePackages.has(pkg));
    for (const pkg of missingOptional) {
      try {
        onStatus(this.t(`正在加载可选包: ${pkg}...`, `Loading optional package: ${pkg}...`));
        await this.withTimeout(
          pyodide.loadPackage(pkg),
          20000,
          `Timed out loading optional package ${pkg}`
        );
        this._loadedPyodidePackages.add(pkg);
      } catch (optErr) {
        console.warn(`Optional Pyodide package ${pkg} unavailable; relying on fallback if present:`, optErr);
      }
    }

    if (typeof pyodide.loadPackagesFromImports === "function") {
      try {
        await this.withTimeout(
          pyodide.loadPackagesFromImports(code),
          20000,
          "Timed out resolving extra imports"
        );
      } catch (impErr) {
        console.warn("Pyodide loadPackagesFromImports warning:", impErr);
      }
    }
  }

  async runCodeTest() {
    if (this._pyodideRunning) return;
    const editor = document.getElementById("workbenchEditor");
    const consoleEl = document.getElementById("workbenchConsole");
    const statusBadge = document.getElementById("pyodideStatusBadge");
    const scoreBadge = document.getElementById("workbenchScoreBadge");
    const runBtn = document.getElementById("runPyodideBtn");
    if (!consoleEl) return;

    const code = editor ? editor.value : (document.getElementById("lessonCodeContent")?.innerText || "");
    if (!code.trim()) {
      consoleEl.textContent = "Error: Code buffer is empty.";
      return;
    }

    const setStatus = (msg) => {
      if (statusBadge) statusBadge.textContent = msg;
    };

    this._pyodideRunning = true;
    if (runBtn) runBtn.disabled = true;
    if (scoreBadge) {
      scoreBadge.textContent = this.t("运行中...", "RUNNING...");
      scoreBadge.className = "lesson-badge";
    }
    consoleEl.textContent = `[${new Date().toLocaleTimeString()}] Preparing real Python (Pyodide WASM) execution...\n`;

    const t0 = performance.now();
    try {
      const pyodide = await this.ensurePyodide(setStatus);
      await this.loadRequiredPyodidePackages(pyodide, code, setStatus);

      setStatus(this.t("正在执行 Python 代码...", "Executing Python code..."));
      pyodide.globals.set("__USER_CODE__", code);
      const resultProxy = await pyodide.runPythonAsync(`
import io, sys, traceback
from contextlib import redirect_stdout, redirect_stderr

_out, _err = io.StringIO(), io.StringIO()
_ok = True
_tb = ""
with redirect_stdout(_out), redirect_stderr(_err):
    try:
        exec(compile(__USER_CODE__, "<investlearning_lesson.py>", "exec"), {"__name__": "__main__"})
    except BaseException:
        _ok = False
        _tb = traceback.format_exc()

{"ok": _ok, "stdout": _out.getvalue(), "stderr": _err.getvalue(), "traceback": _tb}
`);
      const res = resultProxy.toJs({ dict_converter: Object.fromEntries });
      resultProxy.destroy();
      const elapsedMs = (performance.now() - t0).toFixed(0);

      let output = `[Pyodide v${PYODIDE_VERSION} | ${elapsedMs}ms]\n`;
      if (res.stdout) output += res.stdout + (res.stdout.endsWith("\n") ? "" : "\n");
      if (res.stderr) output += `\n[stderr]\n${res.stderr}`;

      if (res.ok) {
        output += `\n✔ PASS — Python execution finished with exit code 0 (all assertions passed).`;
        setStatus(this.t(`Pyodide v${PYODIDE_VERSION} 就绪`, `Pyodide v${PYODIDE_VERSION} Ready`));
        if (scoreBadge) {
          scoreBadge.textContent = this.t("PASS (真实运行通过)", "PASS (Verified)");
          scoreBadge.className = "lesson-badge badge-easy";
        }
        const lesson = this.getLoadedLesson();
        if (lesson) {
          this.completedLessons.add(lesson.id);
          localStorage.setItem("investlearning_completed", JSON.stringify([...this.completedLessons]));
          this.renderSidebar();
        }
        window.investTrack?.("pyodide_run", { lesson_id: lesson?.id || "", ok: true, elapsed_ms: Number(elapsedMs) });
      } else {
        output += `\n✖ FAIL — Python raised an exception:\n${res.traceback}`;
        setStatus(this.t(`执行失败 (${elapsedMs}ms)`, `Failed (${elapsedMs}ms)`));
        if (scoreBadge) {
          scoreBadge.textContent = this.t("FAIL (运行报错)", "FAIL (Exception)");
          scoreBadge.className = "lesson-badge badge-hard";
        }
        const lesson = this.getLoadedLesson();
        window.investTrack?.("pyodide_run", { lesson_id: lesson?.id || "", ok: false, elapsed_ms: Number(elapsedMs) });
      }
      consoleEl.textContent = output;
    } catch (err) {
      setStatus(this.t("Pyodide 加载失败 (离线/网络受限)", "Pyodide unavailable (offline/network)"));
      if (scoreBadge) {
        scoreBadge.textContent = "RUNTIME UNAVAILABLE";
        scoreBadge.className = "lesson-badge badge-hard";
      }
      consoleEl.textContent =
        `✖ Pyodide Runtime Error: ${err?.message || String(err)}\n\n` +
        `Browser execution could not initialize (offline environment, CDN unreachable, or missing WASM package).\n` +
        `Run locally with full scientific Python dependencies:\n` +
        `  pip install -r requirements.txt\n` +
        `  jupyter lab\n` +
        `  python3 test_all_answers.py  # or pytest`;
    } finally {
      this._pyodideRunning = false;
      if (runBtn) runBtn.disabled = false;
      consoleEl.scrollTop = consoleEl.scrollHeight;
    }
  }

  // ==========================================
  // Event Bindings
  // ==========================================
  bindEvents() {
    // Theme toggle
    document.getElementById("themeToggleBtn")?.addEventListener("click", () => this.toggleTheme());

    // Daily check-in
    
    // Sidebar toggle (Desktop collapse / Mobile drawer)
    document.getElementById("sidebarToggleBtn")?.addEventListener("click", () => {
      const sb = document.getElementById("courseSidebar");
      const bd = document.getElementById("sidebarBackdrop");
      if (!sb) return;
      if (window.innerWidth <= 1024) {
        const opened = sb.classList.toggle("mobile-open");
        sb.classList.remove("collapsed");
        if (bd) bd.classList.toggle("open", opened);
      } else {
        sb.classList.toggle("collapsed");
      }
    });

    document.getElementById("sidebarBackdrop")?.addEventListener("click", () => {
      this.closeMobileSidebar();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        this.closeDiagramLightbox();
        this.closeModal();
        this.closeMobileSidebar();
      }
    });

    // Sidebar search & filter
    const searchInput = document.getElementById("sidebarSearchInput");
    searchInput?.addEventListener("input", (e) => {
      this.renderSidebar(e.target.value.trim());
    });

    document.querySelectorAll(".filter-pill").forEach(pill => {
      pill.addEventListener("click", (e) => {
        document.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        this.renderSidebar(searchInput ? searchInput.value.trim() : "", pill.getAttribute("data-filter"));
      });
    });

    // Books search & filter
    const bookSearch = document.getElementById("bookSearchInput");
    bookSearch?.addEventListener("input", (e) => {
      this.renderBooks(e.target.value.trim());
    });

    document.querySelectorAll(".book-cat-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        document.querySelectorAll(".book-cat-pill").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        this.renderBooks(bookSearch ? bookSearch.value.trim() : "", pill.getAttribute("data-cat"));
      });
    });

    // Close modal on click outside
    document.getElementById("bookModalOverlay")?.addEventListener("click", (e) => {
      if (e.target.id === "bookModalOverlay") this.closeModal();
    });

    // Deep-link hash navigation (#m01_l01, #library, #overview)
    window.addEventListener("hashchange", () => this.handleHashRoute());
  }
}

// Global initialization
let app;
window.addEventListener("DOMContentLoaded", () => {
  app = new InvestLearningApp();
});
