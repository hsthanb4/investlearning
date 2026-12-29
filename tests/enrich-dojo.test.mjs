import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const WEB_DIR = path.join(REPO_ROOT, "web");
const ENRICH_DIR = path.join(WEB_DIR, "data", "enrich");
const MAX_WEBP_BYTES = 180 * 1024;
const VALID_ARCHETYPES = new Set([
  "reservoir_flow",
  "curve_bend",
  "quadrant_clock",
  "orderbook_tape",
  "barbell_stress",
]);

const manifestPath = path.join(ENRICH_DIR, "index.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const ENRICHED_IDS = Array.isArray(manifest.lessons) ? manifest.lessons : [];

test("enrich manifest index.json lists at least Module 01 lessons", () => {
  assert.ok(fs.existsSync(manifestPath), "web/data/enrich/index.json must exist");
  assert.ok(ENRICHED_IDS.length >= 5, "manifest must list >= 5 lessons");
  for (const lid of ["m01_l01", "m01_l02", "m01_l03", "m01_l04", "m01_l05"]) {
    assert.ok(ENRICHED_IDS.includes(lid), `manifest missing ${lid}`);
  }
});

test("all enriched lesson JSONs and WebP assets pass v1+v2 cognitive & bilingual EN schema", () => {
  const CJK_RE = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/;
  for (const lid of ENRICHED_IDS) {
    const filePath = path.join(ENRICH_DIR, `${lid}.json`);
    assert.ok(fs.existsSync(filePath), `${filePath} must exist`);
    const doc = JSON.parse(fs.readFileSync(filePath, "utf8"));

    assert.equal(doc.lesson_id, lid);
    assert.equal(doc.module_id, lid.split("_")[0]);
    assert.ok(typeof doc.title_zh === "string" && doc.title_zh.length > 0);

    // Bilingual EN pack parity & zero CJK leakage
    assert.ok(doc.en && typeof doc.en === "object", `${lid} missing bilingual en pack`);
    const enJson = JSON.stringify(doc.en);
    assert.ok(!CJK_RE.test(enJson), `${lid} doc.en contains CJK characters`);
    assert.ok(typeof doc.en.title === "string" && doc.en.title.length >= 4, `${lid} en.title`);
    assert.ok(doc.en.feynman?.hook_question?.length >= 8, `${lid} en.feynman.hook_question`);
    assert.ok(doc.en.feynman?.everyday_scene?.length >= 20, `${lid} en.feynman.everyday_scene`);
    assert.ok(Array.isArray(doc.en.feynman?.jargon_bridge) && doc.en.feynman.jargon_bridge.length >= 3, `${lid} en.jargon_bridge`);
    assert.ok(Array.isArray(doc.en.interactive_toy?.sliders) && doc.en.interactive_toy.sliders.length === doc.interactive_toy.sliders.length, `${lid} en.toy.sliders`);
    assert.ok(Array.isArray(doc.en.flashcards) && doc.en.flashcards.length === doc.flashcards.length, `${lid} en.flashcards`);
    assert.ok(Array.isArray(doc.en.comic_panel?.panels) && doc.en.comic_panel.panels.length === 3, `${lid} en.comic_panel`);
    assert.ok(Array.isArray(doc.en.playable_case?.rounds) && doc.en.playable_case.rounds.length === 3, `${lid} en.playable_case`);
    assert.ok(Array.isArray(doc.en.quiz) && doc.en.quiz.length === doc.quiz.length, `${lid} en.quiz`);

    // tldr_a9
    assert.ok(doc.tldr_a9.hook.length >= 8);
    assert.ok(doc.tldr_a9.plain_intuition.length >= 20);
    assert.ok(doc.tldr_a9.metaphor.length >= 10);

    // v2 cognitive layer (feynman + interactive_toy + comic_panel.panels + flashcards)
    if (doc.version >= 2) {
      assert.ok(doc.feynman.hook_question.length >= 8, `${lid} feynman.hook_question`);
      assert.ok(doc.feynman.everyday_scene.length >= 20, `${lid} feynman.everyday_scene`);
      assert.ok(Array.isArray(doc.feynman.jargon_bridge) && doc.feynman.jargon_bridge.length >= 3);
      assert.ok(doc.feynman.mnemonic.length >= 6, `${lid} feynman.mnemonic`);

      assert.ok(VALID_ARCHETYPES.has(doc.interactive_toy.archetype), `${lid} valid toy archetype`);
      assert.ok(Array.isArray(doc.interactive_toy.sliders) && doc.interactive_toy.sliders.length >= 2);
      assert.ok(Array.isArray(doc.interactive_toy.presets) && doc.interactive_toy.presets.length >= 2);

      assert.ok(Array.isArray(doc.flashcards) && doc.flashcards.length >= 3, `${lid} flashcards`);
      assert.ok(Array.isArray(doc.comic_panel.panels) && doc.comic_panel.panels.length === 3, `${lid} 3 comic panels`);
    }

    // barbell_playbook
    assert.ok(Array.isArray(doc.barbell_playbook.core_80.actions) && doc.barbell_playbook.core_80.actions.length >= 2);
    assert.ok(doc.barbell_playbook.core_80.metrics_threshold.length >= 4);
    assert.ok(Array.isArray(doc.barbell_playbook.spec_20.asymmetric_setups) && doc.barbell_playbook.spec_20.asymmetric_setups.length >= 2);
    assert.ok(doc.barbell_playbook.spec_20.risk_cap.length >= 8);
    assert.ok(doc.barbell_playbook.spec_20.invalidation.length >= 6);

    // war_story
    for (const k of ["title", "year", "signal_on_tape", "turning_point", "a9_takeaway"]) {
      assert.ok(typeof doc.war_story[k] === "string" && doc.war_story[k].trim().length > 0, `${lid} missing war_story.${k}`);
    }

    // a9_checklist & pitfalls
    assert.ok(Array.isArray(doc.a9_checklist) && doc.a9_checklist.length >= 4 && doc.a9_checklist.length <= 6);
    assert.equal(doc.pitfalls.length, 3);

    // playable_case compatible with a9-dojo.js
    const pc = doc.playable_case;
    assert.equal(pc.initial_capital, 1000000);
    assert.equal(pc.rounds.length, 3);
    for (const rnd of pc.rounds) {
      assert.ok(rnd.signals.length >= 3 && rnd.signals.length <= 4, `${lid} signals count`);
      assert.equal(rnd.choices.length, 3, `${lid} choices count`);
      const styles = new Set(rnd.choices.map((c) => c.style));
      assert.deepEqual(styles, new Set(["core", "barbell", "degen"]), `${lid} choice styles`);
      for (const ch of rnd.choices) {
        assert.ok(typeof ch.return_pct === "number" && ch.return_pct >= -80 && ch.return_pct <= 150);
        assert.ok(typeof ch.drawdown_pct === "number" && ch.drawdown_pct >= 0 && ch.drawdown_pct <= 100);
      }
    }
    assert.ok(pc.reveal.historical_event && pc.reveal.period && pc.reveal.what_actually_happened);
    for (const ak of ["core", "barbell", "degen", "mixed"]) {
      assert.ok(pc.reveal.archetypes[ak]?.title && pc.reveal.archetypes[ak]?.diagnosis, `${lid} archetype ${ak}`);
    }

    // quiz compatible with a9-dojo.js
    assert.equal(doc.quiz.length, 3);
    for (const q of doc.quiz) {
      assert.ok(q.scenario && q.scenario.length >= 6, `${lid} quiz scenario`);
      assert.ok(Array.isArray(q.options) && q.options.length >= 3);
      assert.ok(Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index < q.options.length);
      assert.ok(q.explanation.length >= 10);
    }

    // media WebP files exist and respect <= 180KB budget
    for (const key of ["cover", "comic"]) {
      const rel = doc.media[key];
      const abs = path.join(WEB_DIR, rel);
      assert.ok(fs.existsSync(abs), `Missing media.${key}: ${rel}`);
      const stat = fs.statSync(abs);
      assert.ok(stat.size > 4096 && stat.size <= MAX_WEBP_BYTES, `${rel} size ${stat.size} out of bounds`);
    }
    if (doc.media.video) {
      assert.ok(doc.media.video.url.startsWith("https://"), "video url must be public HTTPS release link");
      const posterAbs = path.join(WEB_DIR, doc.media.video.poster);
      assert.ok(fs.existsSync(posterAbs), `Missing video poster: ${doc.media.video.poster}`);
    }
  }
});

test("static enriched lesson pages wire up A9 Dojo v1+v2 assets", () => {
  for (const lid of ENRICHED_IDS) {
    const htmlPath = path.join(WEB_DIR, "lessons", `${lid}.html`);
    const html = fs.readFileSync(htmlPath, "utf8");
    assert.ok(html.includes("../css/a9-dojo.css"), `${lid}.html missing a9-dojo.css`);
    assert.ok(html.includes("../css/a9-dojo-v2.css"), `${lid}.html missing a9-dojo-v2.css`);
    assert.ok(html.includes("../js/a9-dojo.js"), `${lid}.html missing a9-dojo.js`);
    assert.ok(html.includes("../js/a9-dojo-v2.js"), `${lid}.html missing a9-dojo-v2.js`);
    assert.ok(html.includes("a9DojoModeSwitcher"), `${lid}.html missing mode switcher mount`);
  }
});

test("a9-dojo-v2.js pure SM-2 and interactive toy evaluators work in Node", () => {
  const v2Path = path.join(WEB_DIR, "js", "a9-dojo-v2.js");
  assert.ok(fs.existsSync(v2Path), "a9-dojo-v2.js must exist");
  const require = createRequire(import.meta.url);
  const v2 = require(v2Path);
  assert.equal(typeof v2.computeNextSrs, "function");
  assert.equal(typeof v2.evaluateToy, "function");
  const now = 1798280000000;
  const s1 = v2.computeNextSrs(null, "easy", now);
  const s1Due = s1 && (s1.dueMs || s1.nextDue || s1.dueAt);
  assert.ok(s1Due && s1Due > now, "easy rating schedules future review");
  const s2 = v2.computeNextSrs(s1, "forgot", now);
  assert.ok(s2 && s2.intervalDays <= s1.intervalDays, "forgot resets/shortens interval");
  const toy = {
    archetype: "reservoir_flow",
    sliders: [
      { id: "a", min: -100, max: 100, default: 50, weight: 1 },
      { id: "b", min: -100, max: 100, default: -20, weight: -1 },
    ],
  };
  const ev = v2.evaluateToy(toy, { a: 50, b: -20 });
  assert.ok(ev && typeof ev === "object", "evaluateToy returns evaluation object");
  const evEn = v2.evaluateToy(toy, { a: 50, b: -20 }, "en");
  assert.ok(evEn && !/[\u4e00-\u9fff]/.test(evEn.state), "evaluateToy en state has no CJK");
});

test("mistake reinforcement queue merges wrong quiz answers and forgotten SM-2 cards and auto-clears", () => {
  const require = createRequire(import.meta.url);
  const v2 = require(path.join(WEB_DIR, "js", "a9-dojo-v2.js"));
  const now = 1798280000000;

  // 1. Record wrong quiz answer twice, then verify count & sorting
  let mistakes = {};
  mistakes = v2.recordQuizMistake(
    mistakes,
    {
      id: "m01_l01_q1",
      lessonId: "m01_l01",
      lessonTitle: "Net Liquidity",
      scenario: "TGA rises sharply while WALCL is flat",
      options: ["Increase leverage", "Trim high-beta exposure", "Ignore"],
      correctIndex: 1,
      pickedIndex: 0,
      explanation: "TGA drains bank reserves.",
      locale: "en",
    },
    now
  );
  assert.equal(mistakes.m01_l01_q1.wrongCount, 1);

  // 2. Forgotten SM-2 card enters mistake queue, easy rating removes it
  const forgotCard = Object.assign({ front: "What drains net liquidity?" }, v2.computeNextSrs(null, "forgot", now));
  const easyCard = Object.assign({ front: "What is 80/20 barbell?" }, v2.computeNextSrs(null, "easy", now));
  const q1 = v2.buildMistakeQueue(mistakes, { fc_1: forgotCard, fc_2: easyCard });
  assert.equal(q1.quizMistakes.length, 1);
  assert.equal(q1.forgotCards.length, 1);
  assert.equal(q1.totalCount, 2);

  // 3. Resolving quiz mistake + rating forgot card easy clears the queue
  mistakes = v2.resolveQuizMistake(mistakes, "m01_l01_q1");
  const recoveredCard = Object.assign({ front: "What drains net liquidity?" }, v2.computeNextSrs(forgotCard, "easy", now + 86400000));
  const q2 = v2.buildMistakeQueue(mistakes, { fc_1: recoveredCard, fc_2: easyCard });
  assert.equal(q2.totalCount, 0);
});

test("10-module mastery, cross-lesson knowledge graph, and shortcut safety helpers work accurately", () => {
  const require = createRequire(import.meta.url);
  const v2 = require(path.join(WEB_DIR, "js", "a9-dojo-v2.js"));

  // Mastery across all 46 lessons
  const dojoState = {
    sims: { m01_l01: { returnPct: 14.2 }, m08_l01: { returnPct: 9.5 } },
    quizzes: { m01_l01: { answeredCount: 3, score: 3 }, m08_l01: { answeredCount: 2, score: 2 } },
    checklists: { m01_l02: { c1: true } },
  };
  const mastery = v2.computeModuleMastery(dojoState, ["m01_l02"]);
  assert.equal(mastery.totalLessons, 46);
  assert.equal(mastery.totalCleared, 2); // m01_l01 (sim+quiz) + m01_l02 (completed)
  assert.equal(mastery.byMod.m01.cleared, 2);
  assert.equal(mastery.byMod.m01.total, 5);
  assert.equal(mastery.byMod.m01.pct, 40);
  assert.equal(mastery.byMod.m08.cleared, 0);
  assert.equal(mastery.byMod.m08.touched, 1);

  // Knowledge graph boundaries + EN CJK isolation
  const gStart = v2.getLessonKnowledgeGraph("m01_l01", "zh");
  assert.equal(gStart.prereq, null);
  assert.equal(gStart.next.id, "m01_l02");
  assert.equal(gStart.lab.tab, "radar");

  const gMidEn = v2.getLessonKnowledgeGraph("m08_l01", "en");
  assert.equal(gMidEn.prereq.id, "m07_l04");
  assert.equal(gMidEn.next.id, "m08_l02");
  assert.ok(!/[\u4e00-\u9fff]/.test(JSON.stringify(gMidEn)), "EN knowledge graph must contain zero CJK");

  const gEnd = v2.getLessonKnowledgeGraph("m10_l04", "en");
  assert.equal(gEnd.next, null);
  assert.equal(gEnd.lab.tab, "replay");

  // Shortcut guard never hijacks form inputs or modifier keys
  assert.equal(v2.shouldIgnoreShortcut({ tagName: "INPUT" }, {}), true);
  assert.equal(v2.shouldIgnoreShortcut({ tagName: "TEXTAREA" }, {}), true);
  assert.equal(v2.shouldIgnoreShortcut({ tagName: "SELECT" }, {}), true);
  assert.equal(v2.shouldIgnoreShortcut({ tagName: "DIV", isContentEditable: true }, {}), true);
  assert.equal(v2.shouldIgnoreShortcut({ tagName: "BODY" }, { metaKey: true }), true);
  assert.equal(v2.shouldIgnoreShortcut({ tagName: "BODY" }, {}), false);
});

test("SEO/GEO metadata, JSON-LD, hreflang, and llms.txt contracts hold across all hubs", () => {
  const pages = [
    path.join(WEB_DIR, "index.html"),
    path.join(WEB_DIR, "en", "index.html"),
    path.join(WEB_DIR, "lab", "index.html"),
    path.join(WEB_DIR, "lessons", "m01_l01.html"),
    path.join(WEB_DIR, "lessons", "m08_l01.html"),
  ];
  for (const p of pages) {
    const html = fs.readFileSync(p, "utf8");
    assert.ok(html.includes('rel="canonical"'), `${path.basename(p)} missing canonical`);
    assert.ok(html.includes('hreflang="x-default"'), `${path.basename(p)} missing x-default hreflang`);
    assert.ok(html.includes('property="og:image"'), `${path.basename(p)} missing og:image`);
    assert.ok(html.includes('name="twitter:card"'), `${path.basename(p)} missing twitter:card`);
    assert.ok(html.includes('application/ld+json'), `${path.basename(p)} missing JSON-LD`);
    assert.ok(html.includes('FAQPage'), `${path.basename(p)} missing FAQPage JSON-LD`);
  }
  const llmsSize = fs.statSync(path.join(WEB_DIR, "llms.txt")).size;
  assert.ok(llmsSize > 1000 && llmsSize <= 15000, `llms.txt size ${llmsSize} out of bounds`);

  // Zero render-blocking Google Fonts & canonical invest.payai.win domain across all web HTML/SEO files
  const allHtmlFiles = [
    path.join(WEB_DIR, "index.html"),
    path.join(WEB_DIR, "404.html"),
    path.join(WEB_DIR, "en", "index.html"),
    path.join(WEB_DIR, "en", "pricing.html"),
    path.join(WEB_DIR, "lab", "index.html"),
    path.join(WEB_DIR, "widget", "macro-liquidity.html"),
    path.join(WEB_DIR, "legal", "disclaimer.html"),
    path.join(WEB_DIR, "legal", "terms.html"),
    path.join(WEB_DIR, "legal", "privacy.html"),
    ...fs.readdirSync(path.join(WEB_DIR, "lessons")).filter((f) => f.endsWith(".html")).map((f) => path.join(WEB_DIR, "lessons", f)),
    ...fs.readdirSync(path.join(WEB_DIR, "en", "lessons")).filter((f) => f.endsWith(".html")).map((f) => path.join(WEB_DIR, "en", "lessons", f)),
  ];
  for (const fp of allHtmlFiles) {
    const content = fs.readFileSync(fp, "utf8");
    assert.ok(!content.includes("fonts.googleapis.com"), `${path.relative(WEB_DIR, fp)} must not reference fonts.googleapis.com`);
    assert.ok(!content.includes("fonts.gstatic.com"), `${path.relative(WEB_DIR, fp)} must not reference fonts.gstatic.com`);
    assert.ok(!content.includes("hsthanb4.github.io"), `${path.relative(WEB_DIR, fp)} must not reference legacy hsthanb4.github.io`);
    if (path.basename(fp) !== "404.html") {
      assert.ok(content.includes('rel="canonical" href="https://invest.payai.win/'), `${path.relative(WEB_DIR, fp)} canonical must use https://invest.payai.win/`);
    }
  }
  for (const seoFile of ["robots.txt", "sitemap.xml", "llms.txt", ".well-known/agent-card.json"]) {
    const content = fs.readFileSync(path.join(WEB_DIR, seoFile), "utf8");
    assert.ok(content.includes("https://invest.payai.win/"), `${seoFile} must reference https://invest.payai.win/`);
    assert.ok(!content.includes("hsthanb4.github.io"), `${seoFile} must not reference legacy hsthanb4.github.io`);
  }
});

test("Round-2 physical toy evaluator, dynamic SVG labels, favicon links, and legal OG metadata hold", () => {
  const require = createRequire(import.meta.url);
  const v2 = require(path.join(WEB_DIR, "js", "a9-dojo-v2.js"));

  // 1. m08_l01 real physical unit readout (base 2.9%, presets 1.0% and 6.3%)
  const m08 = JSON.parse(fs.readFileSync(path.join(ENRICH_DIR, "m08_l01.json"), "utf8"));
  const evCheap = v2.evaluateToy(m08.interactive_toy, { s1: 5, s2: -60 }, "zh");
  const evCrash = v2.evaluateToy(m08.interactive_toy, { s1: -50, s2: 80 }, "zh");
  assert.equal(evCheap.hasPhysical, true);
  assert.equal(evCheap.displayValue, "1.0%");
  assert.equal(evCrash.displayValue, "6.3%");
  assert.equal(evCheap.tone, "ok");
  assert.equal(evCrash.tone, "warn");

  // 2. curve_bend on m08_l01 prefers custom axis_labels, falls back to slider labels when omitted, and leaks 0 CJK in EN mode
  const svgM08 = v2.toyVisual(m08.interactive_toy, evCrash, { s1: -50, s2: 80 }, m08.interactive_toy.sliders, "zh");
  assert.ok(!svgM08.includes("倒挂"), "m08_l01 curve_bend must not hardcode yield curve inversion");
  assert.ok(
    svgM08.includes("标的涨跌幅") && svgM08.includes("恐慌隐含波动率") && svgM08.includes("保费溢价过载"),
    "m08_l01 curve_bend must render custom ZH axis_labels"
  );

  const toyNoAxis = { ...m08.interactive_toy, axis_labels: undefined };
  const svgM08Fallback = v2.toyVisual(toyNoAxis, evCrash, { s1: -50, s2: 80 }, toyNoAxis.sliders, "zh");
  assert.ok(
    svgM08Fallback.includes("股价涨跌") && svgM08Fallback.includes("恐慌波动"),
    "curve_bend without axis_labels must fall back to dynamic slider labels"
  );

  const evCrashEn = v2.evaluateToy(m08.en.interactive_toy, { s1: -50, s2: 80 }, "en");
  const svgM08En = v2.toyVisual(m08.en.interactive_toy, evCrashEn, { s1: -50, s2: 80 }, m08.en.interactive_toy.sliders, "en");
  assert.ok(
    svgM08En.includes("Underlying Move") && svgM08En.includes("Implied Volatility"),
    "m08_l01 EN curve_bend must render EN axis_labels"
  );
  assert.ok(!/[\u4e00-\u9fff]/.test(svgM08En), "EN toyVisual must contain zero CJK characters");

  // Even when an EN toy accidentally carries ZH-only axis_labels, EN mode must ignore CJK axis_labels and fall back to EN sliders
  const toyZhAxInEn = { ...m08.en.interactive_toy, axis_labels: m08.interactive_toy.axis_labels };
  const svgM08EnSafe = v2.toyVisual(toyZhAxInEn, evCrashEn, { s1: -50, s2: 80 }, toyZhAxInEn.sliders, "en");
  assert.ok(!/[\u4e00-\u9fff]/.test(svgM08EnSafe), "EN toyVisual must never leak ZH-only axis_labels into EN mode");

  // 3. reservoir_flow (m01_l01) & quadrant_clock (m01_l03) support middle & top_left/bottom_right axis_labels with zero bad operators
  const m01 = JSON.parse(fs.readFileSync(path.join(ENRICH_DIR, "m01_l01.json"), "utf8"));
  const evM01 = v2.evaluateToy(m01.interactive_toy, { s1: 20, s2: -10 }, "zh");
  const svgM01 = v2.toyVisual(m01.interactive_toy, evM01, { s1: 20, s2: -10 }, m01.interactive_toy.sliders, "zh");
  assert.ok(!svgM01.includes(">−</text>") && !svgM01.includes(">=</text>"), "reservoir_flow must not show misleading minus/equals operators");
  assert.ok(svgM01.includes("TGA+RRP 蓄水抽离"), "reservoir_flow must support axis_labels.middle");

  const m01l03 = JSON.parse(fs.readFileSync(path.join(ENRICH_DIR, "m01_l03.json"), "utf8"));
  const evM01l03 = v2.evaluateToy(m01l03.interactive_toy, { s1: 20, s2: 20 }, "zh");
  const svgM01l03 = v2.toyVisual(m01l03.interactive_toy, evM01l03, { s1: 20, s2: 20 }, m01l03.interactive_toy.sliders, "zh");
  assert.ok(svgM01l03.includes("滞胀 · 商品/现金") && svgM01l03.includes("复苏 · 成长/股票"), "quadrant_clock must support top_left/bottom_right axis_labels");

  // 4. Relative favicon.ico & OG metadata across root, EN, Lab, static lessons, and legal pages
  const faviconPages = [
    [path.join(WEB_DIR, "index.html"), 'href="./favicon.ico"'],
    [path.join(WEB_DIR, "en", "index.html"), 'href="../favicon.ico"'],
    [path.join(WEB_DIR, "lab", "index.html"), 'href="../favicon.ico"'],
    [path.join(WEB_DIR, "lessons", "m01_l01.html"), 'href="../favicon.ico"'],
    [path.join(WEB_DIR, "en", "lessons", "m01_l01.html"), 'href="../../favicon.ico"'],
    [path.join(WEB_DIR, "legal", "disclaimer.html"), 'href="../favicon.ico"'],
    [path.join(WEB_DIR, "legal", "privacy.html"), 'href="../favicon.ico"'],
    [path.join(WEB_DIR, "legal", "terms.html"), 'href="../favicon.ico"'],
  ];
  for (const [fp, expected] of faviconPages) {
    const html = fs.readFileSync(fp, "utf8");
    assert.ok(html.includes(expected), `${path.relative(WEB_DIR, fp)} missing relative favicon link ${expected}`);
    assert.ok(html.includes('property="og:image"'), `${path.relative(WEB_DIR, fp)} missing og:image`);
  }
  assert.ok(fs.existsSync(path.join(WEB_DIR, "assets", "og", "lab.png")), "web/assets/og/lab.png must exist");
});
