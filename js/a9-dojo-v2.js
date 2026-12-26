/**
 * InvestLearning A9 Cognitive Dojo v2 Addon
 * Augments window.A9Dojo with:
 *  - Feynman 3-step zero-jargon breakdown + interactive jargon-bridge flip cards + mnemonic rhyme
 *  - 5 data-driven interactive mechanism toys (60fps non-destructive slider updates + history presets)
 *  - 3-panel expressive character comic with crisp HTML Chinese speech bubbles
 *  - SM-2 spaced repetition flashcards (in-lesson + homepage 2-minute daily review drawer)
 *  - Dynamic 10-module / 46-lesson overview catalog from data/enrich/index.json
 */
(function (global) {
  "use strict";

  var SRS_KEY = "investlearning_a9_srs_v1";
  var MODULE_META = [
    { id: "m01", num: "01", title: "宏观经济与流动性传导" },
    { id: "m02", num: "02", title: "市场微观结构与订单流" },
    { id: "m03", num: "03", title: "现代基本面财务建模" },
    { id: "m04", num: "04", title: "价格行为学与技术分析" },
    { id: "m05", num: "05", title: "量化多因子与统计套利" },
    { id: "m06", num: "06", title: "投资组合与仓位风控" },
    { id: "m07", num: "07", title: "交易心理学与执行纪律" },
    { id: "m08", num: "08", title: "衍生品定价与波动率对冲" },
    { id: "m09", num: "09", title: "特殊事件驱动与套利" },
    { id: "m10", num: "10", title: "量化系统架构与实盘工程" },
  ];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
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

  function evaluateToy(toy, values) {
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
    var lowerBetter = /回撤|风险|波动|亏损|虚增|滑点|成本|偏差|倒挂/.test(label);
    var state;
    if (lowerBetter) {
      state = index > 0.25 ? "风险升温" : index < -0.25 ? "安全区" : "观察区";
    } else {
      state = index > 0.25 ? "顺风区" : index < -0.25 ? "逆风警戒" : "中性拉锯";
    }
    return { index: index, percent: percent, state: state, lowerBetter: lowerBetter };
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

  function buildComicHtml(comic, media, assetBase) {
    if (!comic || !Array.isArray(comic.panels) || comic.panels.length !== 3) return "";
    var imgSrc = media && media.comic ? resolveAsset(media.comic, assetBase) : "";
    var imgHtml = imgSrc
      ? '<div class="a9v2-comic-art-wrap"><img class="a9v2-comic-art" alt="' +
        esc(comic.title || "一图秒懂三格漫画") +
        '" src="' +
        esc(imgSrc) +
        '"></div>'
      : "";
    var panelsHtml = comic.panels
      .map(function (p, i) {
        return (
          '<article class="a9v2-bubble">' +
          '<div class="a9v2-bubble-meta">' +
          '<span class="a9v2-tag a9v2-tag-step">第 ' + (i + 1) + " 格</span>" +
          '<span class="a9v2-tag a9v2-tag-role">' + esc(p.speaker || "") + "</span>" +
          (p.mood ? '<span class="a9v2-tag a9v2-tag-mood">' + esc(p.mood) + "</span>" : "") +
          "</div>" +
          '<p class="a9v2-bubble-text">“' + esc(p.bubble || "") + '”</p>' +
          "</article>"
        );
      })
      .join("");
    return (
      '<section class="a9v2 a9v2-card a9v2-comic-section">' +
      '<div class="a9v2-sec-head"><span class="a9v2-kicker">STORYBOARD · 三格人物反差漫画</span><h3>' +
      esc(comic.title || "一图秒懂") +
      "</h3></div>" +
      imgHtml +
      '<div class="a9v2-comic-grid">' +
      panelsHtml +
      "</div>" +
      (comic.caption ? '<p class="a9v2-comic-caption">' + esc(comic.caption) + "</p>" : "") +
      "</section>"
    );
  }

  function toyVisual(kind, r, values, sliders) {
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
        '<line x1="20" y1="108" x2="340" y2="108" stroke="#D5CBB8" stroke-width="1.5"/>' +
        '<line x1="20" y1="20" x2="20" y2="108" stroke="#D5CBB8" stroke-width="1.5"/>' +
        '<path d="M28 ' + y1 + " Q180 " + y2 + " 332 " + y3 + '" fill="none" stroke="' + (inverted ? "#B23A2E" : "#5F7355") + '" stroke-width="4.5" stroke-linecap="round"/>' +
        '<circle cx="28" cy="' + y1 + '" r="6" fill="#486A7D"/>' +
        '<circle cx="332" cy="' + y3 + '" r="6" fill="' + (inverted ? "#B23A2E" : "#CC5A36") + '"/>' +
        '<text x="26" y="124" font-size="11" fill="#6B6257">短端/左端</text>' +
        '<text x="282" y="124" font-size="11" fill="#6B6257">长端/右端</text>' +
        "</svg>"
      );
    }

    if (kind === "quadrant_clock") {
      var cx = Math.round(35 + s0 * 2.9);
      var cy = Math.round(115 - s1 * 0.95);
      return (
        '<svg class="a9v2-svg" viewBox="0 0 360 136" aria-hidden="true">' +
        '<rect x="180" y="8" width="168" height="58" rx="6" fill="rgba(95,115,85,0.14)"/>' +
        '<rect x="12" y="8" width="168" height="58" rx="6" fill="rgba(204,90,54,0.12)"/>' +
        '<rect x="180" y="66" width="168" height="58" rx="6" fill="rgba(72,106,125,0.13)"/>' +
        '<rect x="12" y="66" width="168" height="58" rx="6" fill="rgba(178,58,46,0.12)"/>' +
        '<line x1="180" y1="6" x2="180" y2="128" stroke="#486A7D" stroke-dasharray="4 3"/>' +
        '<line x1="10" y1="66" x2="350" y2="66" stroke="#486A7D" stroke-dasharray="4 3"/>' +
        '<line x1="180" y1="66" x2="' + cx + '" y2="' + cy + '" stroke="#CC5A36" stroke-width="2.5"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="9" fill="#CC5A36" stroke="#FBF8F3" stroke-width="2.5"/>' +
        '<text x="22" y="24" font-size="11" fill="#6B6257">高通胀/逆风</text>' +
        '<text x="278" y="24" font-size="11" fill="#5F7355">过热/顺周期</text>' +
        '<text x="22" y="116" font-size="11" fill="#B23A2E">衰退/防御</text>' +
        '<text x="282" y="116" font-size="11" fill="#486A7D">复苏/成长</text>' +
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
          (isBid ? "#5F7355" : "#CC5A36") + '" opacity="' + (0.55 + (i % 3) * 0.15) + '"/>';
      }
      return (
        '<svg class="a9v2-svg" viewBox="0 0 360 124" aria-hidden="true">' +
        bars +
        '<line x1="180" y1="8" x2="180" y2="112" stroke="#486A7D" stroke-dasharray="4 3"/>' +
        '<text x="42" y="120" font-size="11" fill="#5F7355">买盘承接深度</text>' +
        '<text x="222" y="120" font-size="11" fill="#CC5A36">卖盘冲击压力</text>' +
        "</svg>"
      );
    }

    if (kind === "barbell_stress") {
      var singleW = clamp(Math.round(100 - Math.abs(p - 50) * 1.45), 8, 96);
      var barbellW = clamp(Math.round(62 + p * 0.34), 38, 98);
      return (
        '<div class="a9v2-stress-bars">' +
        '<div class="a9v2-stress-row"><span>全仓单押波动承受</span><div class="a9v2-meter"><i style="width:' + singleW + '%;background:#B23A2E"></i></div><b>' + singleW + '分</b></div>' +
        '<div class="a9v2-stress-row"><span>80/20 哑铃净值韧性</span><div class="a9v2-meter"><i style="width:' + barbellW + '%;background:#5F7355"></i></div><b>' + barbellW + '分</b></div>' +
        "</div>"
      );
    }

    // default: reservoir_flow
    var h1 = Math.round(18 + s0 * 0.78);
    var h2 = Math.round(18 + s1 * 0.72);
    var hNet = Math.round(18 + p * 0.82);
    return (
      '<svg class="a9v2-svg" viewBox="0 0 360 132" aria-hidden="true">' +
      '<rect x="24" y="16" width="84" height="90" rx="8" fill="#F3EFE6" stroke="#D5CBB8"/>' +
      '<rect x="26" y="' + (104 - h1) + '" width="80" height="' + h1 + '" rx="6" fill="#486A7D"/>' +
      '<rect x="138" y="16" width="84" height="90" rx="8" fill="#F3EFE6" stroke="#D5CBB8"/>' +
      '<rect x="140" y="' + (104 - h2) + '" width="80" height="' + h2 + '" rx="6" fill="#CC5A36"/>' +
      '<rect x="252" y="16" width="84" height="90" rx="8" fill="#F3EFE6" stroke="#D5CBB8"/>' +
      '<rect x="254" y="' + (104 - hNet) + '" width="80" height="' + hNet + '" rx="6" fill="#5F7355"/>' +
      '<text x="36" y="124" font-size="11" fill="#486A7D">上游供给</text>' +
      '<text x="150" y="124" font-size="11" fill="#CC5A36">截留/抽水</text>' +
      '<text x="262" y="124" font-size="11" fill="#5F7355">市场活钱池</text>' +
      "</svg>"
    );
  }

  function renderInteractiveToy(toy) {
    if (typeof document === "undefined" || !toy) return null;
    var sliders = toy.sliders || [];
    var presets = (toy.presets || []).slice(0, 2);
    var values = {};
    sliders.forEach(function (s) {
      values[s.id] = Number(s.default || 0);
    });

    var root = document.createElement("section");
    root.className = "a9v2 a9v2-card a9v2-toy";

    root.innerHTML =
      '<div class="a9v2-sec-head"><span class="a9v2-kicker">INTERACTIVE SANDBOX · 动手推两下就彻底懂</span><h3>' +
      esc(toy.title || "互动机制玩具") +
      '</h3><p class="a9v2-sub">' +
      esc(toy.subtitle || "") +
      "</p></div>" +
      '<div class="a9v2-toy-stage" data-stage></div>' +
      '<div class="a9v2-toy-readout" data-readout></div>' +
      '<div class="a9v2-toy-sliders">' +
      sliders
        .map(function (s) {
          return (
            '<label class="a9v2-slider-row">' +
            '<span class="a9v2-slider-meta"><span>' + esc(s.label) + '</span><b data-val-for="' + esc(s.id) + '">' + esc(values[s.id]) + esc(s.unit || "") + "</b></span>" +
            '<input type="range" data-id="' + esc(s.id) + '" min="' + esc(s.min) + '" max="' + esc(s.max) + '" step="' + esc(s.step || 1) + '" value="' + esc(values[s.id]) + '">' +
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
      "</div>" +
      '<div class="a9v2-preset-note" data-note style="display:none"></div>';

    var stageEl = root.querySelector("[data-stage]");
    var readoutEl = root.querySelector("[data-readout]");
    var noteEl = root.querySelector("[data-note]");

    function updateVisual(noteText) {
      var r = evaluateToy(toy, values);
      stageEl.innerHTML = toyVisual(toy.archetype, r, values, sliders);
      var badgeCls = r.state.indexOf("警戒") >= 0 || r.state.indexOf("升温") >= 0 ? "a9v2-badge-warn" : r.state.indexOf("顺风") >= 0 || r.state.indexOf("安全") >= 0 ? "a9v2-badge-ok" : "a9v2-badge-mid";
      readoutEl.innerHTML =
        '<div class="a9v2-readout-line"><strong>' + esc(toy.output_label || "综合信号") + "：" + r.percent + " / 100</strong>" +
        '<span class="a9v2-tag ' + badgeCls + '">' + esc(r.state) + "</span></div>" +
        '<div class="a9v2-meter"><i style="width:' + r.percent + '%"></i></div>';
      sliders.forEach(function (s) {
        var b = root.querySelector('[data-val-for="' + s.id + '"]');
        if (b) b.textContent = String(values[s.id]) + (s.unit || "");
      });
      if (noteText) {
        noteEl.textContent = "历史回放解读：" + noteText;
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
        updateVisual(pr.note || "");
      });
    });

    updateVisual("");
    return root;
  }

  function renderFeynman(f, lessonId, titleZh) {
    if (typeof document === "undefined" || !f) return null;
    var root = document.createElement("section");
    root.className = "a9v2 a9v2-feynman";
    root.innerHTML =
      '<div class="a9v2-card a9v2-hook"><span class="a9v2-kicker">STEP 01 · 反常识钩子</span><p>' +
      esc(f.hook_question) +
      "</p></div>" +
      '<div class="a9v2-card a9v2-scene"><span class="a9v2-kicker">STEP 02 · 零术语生活画面（30 秒秒懂）</span><p>' +
      esc(f.everyday_scene) +
      "</p></div>" +
      '<div class="a9v2-card"><span class="a9v2-kicker">STEP 03 · 生活白话 → 金融黑话（点击翻转对照）</span><div class="a9v2-grid">' +
      (f.jargon_bridge || [])
        .map(function (j, idx) {
          return (
            '<button type="button" class="a9v2-flip" data-jidx="' + idx + '" data-flipped="0">' +
            '<span class="a9v2-flip-front"><strong>' + esc(j.plain) + "</strong><small>点击翻看专业词 ↻</small></span>" +
            '<span class="a9v2-flip-back" style="display:none"><strong>' + esc(j.term) + "</strong><small>" + esc(j.role) + "</small></span>" +
            "</button>"
          );
        })
        .join("") +
      "</div></div>" +
      '<div class="a9v2-mnemonic">' +
      '<span class="a9v2-mnemonic-kicker">核心顺口溜口诀</span>' +
      '<div class="a9v2-mnemonic-text">「' + esc(f.mnemonic) + "」</div>" +
      '<button type="button" class="a9v2-mnemonic-save" data-save-mnemonic>＋ 记入今日复习闪卡</button>' +
      "</div>";

    root.querySelectorAll(".a9v2-flip").forEach(function (card) {
      card.addEventListener("click", function () {
        var flipped = card.getAttribute("data-flipped") === "1";
        card.setAttribute("data-flipped", flipped ? "0" : "1");
        card.querySelector(".a9v2-flip-front").style.display = flipped ? "block" : "none";
        card.querySelector(".a9v2-flip-back").style.display = flipped ? "none" : "block";
      });
    });

    var saveBtn = root.querySelector("[data-save-mnemonic]");
    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        var store = loadSrs();
        var cid = (lessonId || "lesson") + "_mnemonic";
        store[cid] = {
          id: cid,
          front: "【口诀回忆】" + (titleZh || "") + "：" + (f.hook_question || ""),
          back_answer: f.everyday_scene || "",
          back_mnemonic: f.mnemonic || "",
          back_action: "复盘本课 80% 稳健底仓与 20% 投机止损红线",
          ease: 2.5,
          intervalDays: 0,
          reps: 0,
          lapses: 0,
          dueMs: Date.now(),
        };
        saveSrs(store);
        saveBtn.textContent = "已加入今日复习队列 ✓";
        saveBtn.disabled = true;
      });
    }
    return root;
  }

  function renderFlashcards(cards, lessonId, onRated) {
    if (typeof document === "undefined" || !cards || !cards.length) return null;
    var root = document.createElement("section");
    root.className = "a9v2 a9v2-card a9v2-srs-section";
    root.innerHTML =
      '<div class="a9v2-sec-head"><span class="a9v2-kicker">SPACED REPETITION · 艾宾浩斯记忆闪卡（SM-2）</span><h3>🧠 主动回忆巩固（点击翻面自测）</h3></div>' +
      '<div class="a9v2-fc-list">' +
      cards
        .map(function (c, i) {
          return (
            '<div class="a9v2-fc-card" data-i="' + i + '" data-open="0">' +
            '<button type="button" class="a9v2-fc-front" data-toggle="' + i + '"><strong>Q' + (i + 1) + " · " + esc(c.front) + "</strong><small>点击翻面查看直觉答案 ↻</small></button>" +
            '<div class="a9v2-fc-back" data-back="' + i + '" style="display:none">' +
            '<p class="a9v2-fc-ans">' + esc(c.back_answer) + "</p>" +
            '<p class="a9v2-fc-mn">口诀：<strong>' + esc(c.back_mnemonic) + "</strong></p>" +
            '<p class="a9v2-fc-act">实盘动作：' + esc(c.back_action) + "</p>" +
            '<div class="a9v2-fc-rate">' +
            '<button type="button" class="a9v2-btn a9v2-btn-forgot" data-r="forgot" data-i="' + i + '">忘了 · 1天后</button>' +
            '<button type="button" class="a9v2-btn a9v2-btn-hard" data-r="hard" data-i="' + i + '">模糊 · 2天后</button>' +
            '<button type="button" class="a9v2-btn a9v2-btn-easy" data-r="easy" data-i="' + i + '">秒懂 · 拉长间隔</button>' +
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
          st.textContent = "已按艾宾浩斯排期 ✓ 下次复习：" + next.intervalDays + " 天后（" + new Date(next.dueMs).toLocaleDateString() + "）";
        }
        if (typeof onRated === "function") onRated();
      });
    });
    return root;
  }

  function buildOverviewPanel(container) {
    if (typeof document === "undefined" || !container) return;
    var old = container.querySelector("[data-a9v2-overview]");
    if (old) old.remove();

    var wrap = document.createElement("div");
    wrap.setAttribute("data-a9v2-overview", "1");
    wrap.className = "a9v2";

    var store = loadSrs();
    var due = getDueCards(store, Date.now());
    var totalSaved = Object.keys(store).length;

    var srsBox = document.createElement("section");
    srsBox.className = "a9v2-card a9v2-srs-home";
    srsBox.innerHTML =
      '<div class="a9v2-srs-home-top">' +
      '<div><span class="a9v2-kicker">DAILY 2-MIN REVIEW · 艾宾浩斯间隔记忆</span>' +
      "<h3>🧠 今日 2 分钟记忆复习</h3>" +
      '<p class="a9v2-sub" data-srs-summary>到期闪卡 <strong>' + due.length + "</strong> 张 · 个人记忆库共 <strong>" + totalSaved + "</strong> 张（全站 46 课共 138 张实战闪卡）</p></div>" +
      '<div class="a9v2-srs-actions">' +
      '<button type="button" class="a9v2-btn a9v2-btn-primary" data-act="start">开始 2 分钟复习</button>' +
      '<button type="button" class="a9v2-btn" data-act="export">导出闪卡 JSON</button>' +
      '<label class="a9v2-btn">导入备份<input type="file" accept=".json" hidden></label>' +
      "</div></div>" +
      '<div data-srs-drawer></div>';

    var drawer = srsBox.querySelector("[data-srs-drawer]");
    var summary = srsBox.querySelector("[data-srs-summary]");

    function refreshSummary() {
      var st = loadSrs();
      var d = getDueCards(st, Date.now());
      summary.innerHTML = "到期闪卡 <strong>" + d.length + "</strong> 张 · 个人记忆库共 <strong>" + Object.keys(st).length + "</strong> 张（全站 46 课共 138 张实战闪卡）";
    }

    srsBox.querySelector('[data-act="start"]').addEventListener("click", function () {
      var list = getDueCards(loadSrs(), Date.now());
      if (list.length) {
        drawer.innerHTML = "";
        drawer.appendChild(renderFlashcards(list.slice(0, 8), "daily", refreshSummary));
        return;
      }
      drawer.innerHTML = '<p class="a9v2-sub">正在从全站实战库抽取 6 张热身闪卡…</p>';
      Promise.all(
        ["m01_l01", "m02_l01", "m06_l01"].map(function (lid) {
          return fetch("data/enrich/" + lid + ".json")
            .then(function (r) { return r.ok ? r.json() : null; })
            .catch(function () { return null; });
        })
      ).then(function (docs) {
        var starter = [];
        docs.forEach(function (d) {
          if (d && Array.isArray(d.flashcards)) {
            starter = starter.concat(d.flashcards.slice(0, 2));
          }
        });
        if (!starter.length) {
          drawer.innerHTML = '<p class="a9v2-sub">今天没有到期卡片，先进入任意课程学一课即可自动积累闪卡。</p>';
          return;
        }
        drawer.innerHTML = "";
        drawer.appendChild(renderFlashcards(starter, "starter", refreshSummary));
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
          drawer.innerHTML = '<p class="a9v2-sub">闪卡记忆库导入成功 ✓</p>';
        })
        .catch(function () {
          drawer.innerHTML = '<p class="a9v2-sub">导入失败：请选择有效的闪卡 JSON 备份文件。</p>';
        });
    });

    wrap.appendChild(srsBox);

    // Dynamic 10-module 46-lesson direct jump grid
    var modBox = document.createElement("section");
    modBox.className = "a9v2-card a9v2-mod-catalog";
    modBox.innerHTML =
      '<div class="a9v2-sec-head"><span class="a9v2-kicker">FULL CURRICULUM · 10 大模块全量认知升级</span><h3>全站 46 课 A9 实战道场直达</h3></div>' +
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
          var badge = list.length ? "已升级 " + list.length + " 课" : "基础版";
          return (
            '<a class="a9v2-mod-link" href="lessons/' + esc(firstLid) + '.html">' +
            '<span class="a9v2-mod-num">M' + esc(m.num) + "</span>" +
            '<strong class="a9v2-mod-title">' + esc(m.title) + "</strong>" +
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
      var wrappedOverview = function (container) {
        var res = origRenderOverview.apply(this, arguments);
        if (container) buildOverviewPanel(container);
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
        var data = o.enrichData || global.A9Dojo.currentEnrich || null;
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

          // Hide redundant v1 dense tldr & static comic cards to keep layout crisp
          view.querySelectorAll(".dojo-tldr-card, .dojo-comic-card, .dojo-comic").forEach(function (el) {
            el.style.display = "none";
          });

          var pack = document.createElement("div");
          pack.setAttribute("data-a9v2-lesson", "1");
          pack.className = "a9v2-lesson-pack";

          var feyn = renderFeynman(data.feynman, data.lesson_id, data.title_zh);
          if (feyn) pack.appendChild(feyn);

          var toy = renderInteractiveToy(data.interactive_toy);
          if (toy) pack.appendChild(toy);

          var comicWrap = document.createElement("div");
          comicWrap.innerHTML = buildComicHtml(data.comic_panel, data.media, assetBase);
          if (comicWrap.firstChild) pack.appendChild(comicWrap.firstChild);

          var fc = renderFlashcards(data.flashcards, data.lesson_id || "lesson");
          if (fc) pack.appendChild(fc);

          // Insert right after hero/video card if present, else at top
          var hero = view.querySelector(".dojo-hero-card");
          if (hero && hero.nextSibling) {
            view.insertBefore(pack, hero.nextSibling);
          } else {
            view.insertBefore(pack, view.firstChild);
          }
        }
        return res;
      };
    }

    // If overview was already mounted before v2 ran, enhance immediately
    var existingOverview = document.getElementById("a9DojoOverviewMount");
    if (existingOverview && existingOverview.children.length > 0 && !existingOverview.querySelector("[data-a9v2-overview]")) {
      buildOverviewPanel(existingOverview);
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
