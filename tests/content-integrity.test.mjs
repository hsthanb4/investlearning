import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const WEB_DIR = path.join(REPO_ROOT, "web");
const ENRICH_DIR = path.join(WEB_DIR, "data", "enrich");

function loadCurriculum() {
  const raw = fs.readFileSync(path.join(WEB_DIR, "js", "data-curriculum.js"), "utf8");
  return JSON.parse(raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1));
}

function getAllLessons(mods) {
  return mods.flatMap((m) => m.lessons || []);
}

function walkStrings(obj, cb, prefix = "") {
  if (typeof obj === "string") {
    cb(obj, prefix);
  } else if (Array.isArray(obj)) {
    obj.forEach((v, i) => walkStrings(v, cb, `${prefix}[${i}]`));
  } else if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      walkStrings(v, cb, prefix ? `${prefix}.${k}` : k);
    }
  }
}

function stripTags(html) {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

// Explicit negative/refutation context markers that permit citing a forbidden phrase as a warning/counterexample
const CRITIQUE_CONTEXT_RE =
  /(绝非|并非|不是|警惕|严禁|禁止|切勿|不要轻信|不要因为|不等于|拒绝|揭穿|误区|伪命题|幻觉|陷阱|反面|骗局|宣称|号称|吹嘘|妄图|不存在|神话|错觉|无法|不能|而非|从来不是|并没有|哪有|幻想|迷信)/;

const FORBIDDEN_PHRASES = [
  /无风险套利/g,
  /胜率\s*100%/g,
  /准确率\s*100%/g,
  /成功率\s*100%/g,
  /稳赚/g,
  /完美保本/g,
  /立于不败之地/g,
  /物理上杜绝/g,
  /确定性套利/g,
  /年化稳超/g,
  /零违约风险/g,
  /必然盈利/g,
];

test("1. Forbidden promotional phrases gate across all 46 lessons and enrich JSONs", () => {
  const mods = loadCurriculum();
  const violations = [];

  const checkText = (id, field, rawText) => {
    const text = stripTags(rawText);
    for (const re of FORBIDDEN_PHRASES) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text)) !== null) {
        const winStart = Math.max(0, m.index - 28);
        const winEnd = Math.min(text.length, m.index + m[0].length + 20);
        const snippet = text.slice(winStart, winEnd);
        if (!CRITIQUE_CONTEXT_RE.test(snippet)) {
          violations.push(`${id}.${field}: matched "${m[0]}" in "...${snippet}..."`);
        }
      }
    }
  };

  for (const lesson of getAllLessons(mods)) {
    walkStrings(lesson, (str, field) => {
      checkText(lesson.id, field, str);
    });
  }

  for (const fname of fs.readdirSync(ENRICH_DIR).filter((f) => /^m\d+_l\d+\.json$/.test(f)).sort()) {
    const doc = JSON.parse(fs.readFileSync(path.join(ENRICH_DIR, fname), "utf8"));
    walkStrings(doc, (str, field) => {
      checkText(`enrich/${doc.lesson_id}`, field, str);
    });
  }

  assert.deepEqual(violations, [], `Found forbidden promotional phrases:\n${violations.join("\n")}`);
});

test("2. Control characters & corrupted LaTeX escapes gate across 46 lessons and enrich JSONs", () => {
  const mods = loadCurriculum();
  const violations = [];
  const brokenLatexCmdRe =
    /(\x07[a-z]+|\x08[a-z]+|\x0c[a-z]+|\t(?:ext|imes|au|heta|o|riangle|ilde|op)|(?<!\n)\r(?:ho|ight|m|angle))/;
  const mathSpanRe = /\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g;

  const inspectString = (id, field, str) => {
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (code < 32 && code !== 10 && code !== 13 && code !== 9) {
        violations.push(`${id}.${field}: control char 0x${code.toString(16)} near ${JSON.stringify(str.slice(Math.max(0, i - 10), i + 18))}`);
        break;
      }
    }
    if (field !== "code") {
      const bm = brokenLatexCmdRe.exec(str);
      if (bm) {
        violations.push(`${id}.${field}: broken LaTeX escape ${JSON.stringify(str.slice(Math.max(0, bm.index - 12), bm.index + 24))}`);
      }
      mathSpanRe.lastIndex = 0;
      let mm;
      while ((mm = mathSpanRe.exec(str)) !== null) {
        const frag = mm[0];
        if (/[\t\r\x07\x08\x0c]/.test(frag)) {
          violations.push(`${id}.${field}: control/tab char inside math ${JSON.stringify(frag.slice(0, 80))}`);
        }
        if (/\\\\[a-zA-Z]/.test(frag)) {
          violations.push(`${id}.${field}: double-escaped LaTeX cmd ${JSON.stringify(frag.slice(0, 80))}`);
        }
      }
    }
  };

  for (const lesson of getAllLessons(mods)) {
    walkStrings(lesson, (str, field) => inspectString(lesson.id, field, str));
  }
  for (const fname of fs.readdirSync(ENRICH_DIR).filter((f) => /^m\d+_l\d+\.json$/.test(f)).sort()) {
    const doc = JSON.parse(fs.readFileSync(path.join(ENRICH_DIR, fname), "utf8"));
    walkStrings(doc, (str, field) => inspectString(`enrich/${doc.lesson_id}`, field, str));
  }

  assert.deepEqual(violations, [], `Found corrupted escapes/control chars:\n${violations.join("\n")}`);
});

test("3. Debunked factual errors, stale snapshots, and fabricated stats gate", () => {
  const mods = loadCurriculum();
  const lessons = getAllLessons(mods);
  const byId = Object.fromEntries(lessons.map((l) => [l.id, l]));
  const violations = [];

  const checkDoc = (id, fullText) => {
    const clean = stripTags(fullText);
    // 511090 inception was 2023-05-19: must not claim 2021/2022 returns for 511090
    if (/511090[\s\S]{0,120}(2021\s*年|\+5\.6%|\+4\.2%|2021[–—-]2025)/.test(clean)) {
      violations.push(`${id}: references impossible 511090 pre-2023 return`);
    }
    // iVIX discontinued in 2018-02: must not be recommended as live actionable indicator
    if (/iVIX/.test(clean) && !/(2018|停更|停编|已停止|不再发布)/.test(clean)) {
      violations.push(`${id}: references discontinued iVIX without discontinuation note`);
    }
    // Kangmei did not delist (restructured, still listed)
    if (/康美[\s\S]{0,30}(随后退市|最终退市|强制退市|退市)/.test(clean) && !/(未退市|并未退市|没有退市)/.test(clean)) {
      violations.push(`${id}: falsely claims Kangmei delisted`);
    }
    // Northbound daily net inflow rule discontinued in 2024-05/08
    if (/北向资金[\s\S]{0,20}(单日净流入|单日流入|净流入超\s*(60|100)|盘中实时净流入)/.test(clean) && !/(停更|停止披露|不再披露|已取消|2024)/.test(clean)) {
      violations.push(`${id}: cites discontinued northbound daily net inflow threshold as live rule`);
    }
    // 511010 is 5-year treasury ETF, NOT 10-year or 30-year
    if (/(10\s*年期?国债|30\s*年期?国债)[^。；\n，\\或、/]{0,12}511010|511010[^。；\n，\\或、/]{0,12}(10\s*年期?国债|30\s*年期?国债)/.test(clean)) {
      violations.push(`${id}: mislabels 511010 (5Y Treasury ETF) as 10Y or 30Y`);
    }
    // Mainboard ST limit changed to ±10% effective 2026-07-06
    if (/(ST|退市风险警示)[^。；\n]{0,25}(±\s*5%|5%\s*涨跌停|涨跌幅限制为\s*5%)/.test(clean) && !/(2026-07-06|由旧规\s*±?5%\s*调整为\s*±?10%|调整为\s*±?10%)/.test(clean)) {
      violations.push(`${id}: cites outdated ±5% ST price limit (changed to ±10% on 2026-07-06)`);
    }
    // Stale hardcoded TGA 762.5 / RRP 148.3
    if (/762\.5|148\.3/.test(clean)) {
      violations.push(`${id}: contains stale hardcoded TGA 762.5 / RRP 148.3`);
    }
  };

  for (const l of lessons) {
    checkDoc(l.id, JSON.stringify(l));
  }
  for (const fname of fs.readdirSync(ENRICH_DIR).filter((f) => /^m\d+_l\d+\.json$/.test(f)).sort()) {
    const raw = fs.readFileSync(path.join(ENRICH_DIR, fname), "utf8");
    checkDoc(`enrich/${fname}`, raw);
  }
  const appJs = fs.readFileSync(path.join(WEB_DIR, "js", "app.js"), "utf8");
  if (/762\.5|148\.3/.test(appJs)) {
    violations.push("web/js/app.js: contains stale fallback TGA 762.5 / RRP 148.3");
  }

  // Specific fabricated performance figures must be purged
  const m01l05 = JSON.stringify(byId.m01_l05);
  assert.ok(!/9\.42%/.test(m01l05) && !/-6\.85%/.test(m01l05), "m01_l05 must remove fabricated +9.42%/-6.85% table");
  const m09l02 = JSON.stringify(byId.m09_l02);
  assert.ok(!/17\.85%/.test(m09l02) && !/-7\.90%/.test(m09l02), "m09_l02 must remove fabricated +17.85%/-7.90% claims");
  const m08l04 = JSON.stringify(byId.m08_l04);
  assert.ok(!/94\.5%/.test(m08l04) && !/\+28\.4%/.test(m08l04), "m08_l04 must remove unsourced 94.5%/+28.4% VIX claim");
  const m04l01 = JSON.stringify(byId.m04_l01);
  assert.ok(!/\+64\.2%/.test(m04l01), "m04_l01 must remove unsourced +64.2% BOS backtest claim");
  const m07l01 = JSON.stringify(byId.m07_l01);
  assert.ok(!/\+41\.2%/.test(m07l01), "m07_l01 must remove unsourced +41.2% claim");
  assert.ok(!/68\.5%/.test(m07l01), "m07_l01 must fix Odean(1998) PGR/PLR to 14.8%/9.8%");
  const m07l04 = JSON.stringify(byId.m07_l04);
  assert.ok(!/1,060\s*万|1060\s*万/.test(m07l04), "m07_l04 must remove misleading full-capital 10万->1060万 example");

  // Unsourced "实测" audit: "实测" must not appear in curriculum narrative without explicit empirical/script source
  const unsourcedShice = [];
  for (const l of lessons) {
    for (const field of ["theory", "practical_guide", "result_dashboard", "feynman_analogy", "chapter_bridge", "qa"]) {
      const txt = stripTags(typeof l[field] === "string" ? l[field] : JSON.stringify(l[field] || ""));
      let m;
      const re = /实测/g;
      while ((m = re.exec(txt)) !== null) {
        const snippet = txt.slice(Math.max(0, m.index - 25), Math.min(txt.length, m.index + 30));
        if (!/(Odean|FRED|脚本|历史实证|Beneish|公开数据|截至|反面|严禁|警惕|虚构|伪造|并非.*实测|非历史实测|包装成.*实测)/.test(snippet)) {
          unsourcedShice.push(`${l.id}.${field}: "...${snippet}..."`);
        }
      }
    }
  }
  assert.deepEqual(unsourcedShice, [], `Found unsourced "实测" claims:\n${unsourcedShice.join("\n")}`);
  assert.deepEqual(violations, [], `Found factual/stale violations:\n${violations.join("\n")}`);
});

test("4. Key quantitative math self-consistency (Kelly, Risk Parity, Barbell, DCF)", () => {
  const mods = loadCurriculum();
  const byId = Object.fromEntries(getAllLessons(mods).map((l) => [l.id, l]));

  // 4a. m06_l03 Kelly exact math verification
  const p = 0.55;
  const q = 1 - p;
  const b = 1.5;
  const logGrowth = (f) => p * Math.log(1 + b * f) + q * Math.log(1 - f);
  const gHalf = (logGrowth(0.125) * 100).toFixed(2); // "3.44"
  const gFull = (logGrowth(0.25) * 100).toFixed(2);  // "4.57"
  const gOver = (logGrowth(0.5) * 100).toFixed(2);   // "-0.41"
  const m06l03Txt = stripTags(JSON.stringify(byId.m06_l03));
  assert.ok(m06l03Txt.includes(`+${gHalf}%`), `m06_l03 must show exact half-Kelly log growth +${gHalf}%`);
  assert.ok(m06l03Txt.includes(`+${gFull}%`), `m06_l03 must show exact full-Kelly log growth +${gFull}%`);
  assert.ok(m06l03Txt.includes(`${gOver}%`), `m06_l03 must show exact 2x-Kelly log growth ${gOver}%`);
  assert.ok(!m06l03Txt.includes("99.8%"), "m06_l03 must remove bogus 99.8% ruin-prevention claim");
  assert.ok(!m06l03Txt.includes("+1.26%") && !m06l03Txt.includes("-0.32%") && !m06l03Txt.includes("124.5"), "m06_l03 must remove wrong old Kelly growth table numbers");

  // 4b. m06_l02 Risk Parity inverse-vol weights for [20, 4.5, 13, 15] & 60/40 risk contribution
  const vols = [0.2, 0.045, 0.13, 0.15];
  const inv = vols.map((v) => 1 / v);
  const invSum = inv.reduce((a, x) => a + x, 0);
  const wPct = inv.map((x) => ((x / invSum) * 100).toFixed(1)); // ["12.0", "53.4", "18.5", "16.0"]
  const m06l02Txt = stripTags(JSON.stringify(byId.m06_l02));
  for (const expectedW of wPct) {
    assert.ok(m06l02Txt.includes(`${expectedW}%`), `m06_l02 must include exact inverse-vol weight ${expectedW}%`);
  }
  assert.ok(!m06l02Txt.includes("92.4%"), "m06_l02 must unify 60/40 stock risk share (remove conflicting 92.4%)");
  assert.ok(!m06l02Txt.includes("-5.9%"), "m06_l02 must remove contradictory -5.9% Risk Parity max drawdown");

  // 4c. m06_l05 Barbell exact scenario math & 511360 accurate description
  const m06l05Txt = stripTags(JSON.stringify(byId.m06_l05));
  const normalLoss = (0.9 * 2.4 - 10.0).toFixed(2); // "-7.84"
  const crisisGain = (0.9 * 0.8 + 0.1 * 1450).toFixed(2); // "145.72"
  assert.ok(
    m06l05Txt.includes(normalLoss) || m06l05Txt.includes("-7.8%"),
    `m06_l05 must state accurate option-expiry loss (~${normalLoss}%)`
  );
  assert.ok(
    m06l05Txt.includes(crisisGain) || m06l05Txt.includes("+145.7%"),
    `m06_l05 must state accurate +1450% option crisis scenario (~+${crisisGain}%)`
  );
  assert.ok(!m06l05Txt.includes("锁死 -1.5%") && !m06l05Txt.includes("+58.2%"), "m06_l05 must remove inconsistent -1.5% / +58.2% numbers");

  // 4d. m03_l04 DCF internal consistency (no conflicting ¥1,680 vs ¥1,312)
  const m03l04Txt = stripTags(JSON.stringify(byId.m03_l04));
  assert.ok(!m03l04Txt.includes("1,680") && !m03l04Txt.includes("1,176"), "m03_l04 must remove conflicting ¥1,680 / ¥1,176 dashboard values");
  assert.ok(m03l04Txt.includes("1,312") && m03l04Txt.includes("918"), "m03_l04 must unify dashboard and table to ¥1,312 / ¥918");
});

test("5. LimitOrderBookEngine.submitOrder strictly enforces limit prices and rests unfilled remainder", () => {
  const src = fs.readFileSync(path.join(WEB_DIR, "js", "charts.js"), "utf8");
  const sandbox = {
    window: {},
    document: { getElementById: () => null, documentElement: { getAttribute: () => "light" } },
    Math,
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(`${src}\nthis.__LOB = LimitOrderBookEngine;`, sandbox);
  const LOB = sandbox.__LOB;
  assert.equal(typeof LOB, "function", "LimitOrderBookEngine must be loadable");

  // Construct headless LOB with deterministic orderbook levels
  const lob = new LOB(null, null, { headless: true });
  lob.bids = [
    { price: 100.0, qty: 100, cumQty: 100 },
    { price: 99.9, qty: 200, cumQty: 300 },
    { price: 99.8, qty: 300, cumQty: 600 },
  ];
  lob.asks = [
    { price: 100.1, qty: 100, cumQty: 100 },
    { price: 100.2, qty: 200, cumQty: 300 },
    { price: 100.3, qty: 300, cumQty: 600 },
  ];
  lob.recomputeCumulatives();

  // Crossing LIMIT BUY at 100.15 for 250 shares:
  // MUST fill only 100 @ 100.10, NEVER touch 100.20 or 100.30, and rest 150 on bids @ 100.15!
  lob.submitOrder("BUY", "LIMIT", 100.15, 250);
  assert.equal(lob.asks[0].price, 100.2, "Limit BUY at 100.15 must NOT fill asks priced at 100.20");
  assert.equal(lob.asks[0].qty, 200, "Ask qty at 100.20 must remain untouched");
  assert.equal(lob.bids[0].price, 100.15, "Unfilled limit BUY remainder must rest on bids at 100.15");
  assert.equal(lob.bids[0].qty, 150, "Unfilled limit BUY remainder qty must be exactly 150");

  // Crossing LIMIT SELL at 100.00 for 220 shares:
  // MUST fill 150 @ 100.15 and 70 @ 100.00 (total 220), leaving 30 @ 100.00 on bids, and never touching 99.90
  lob.submitOrder("SELL", "LIMIT", 100.0, 220);
  assert.equal(lob.bids[0].price, 100.0, "Best bid should now be 100.00");
  assert.equal(lob.bids[0].qty, 30, "Remaining bid qty at 100.00 must be 30");
  assert.equal(lob.bids[1].price, 99.9, "Lower bid at 99.90 must remain untouched");

  // Crossing LIMIT SELL at 100.00 for 100 shares (only 30 available >= 100.00):
  // MUST fill 30 @ 100.00, NOT touch 99.90, and rest 70 on asks @ 100.00
  lob.submitOrder("SELL", "LIMIT", 100.0, 100);
  assert.equal(lob.bids[0].price, 99.9, "Limit SELL at 100.00 must NOT fill bids at 99.90");
  assert.equal(lob.bids[0].qty, 200, "Bid qty at 99.90 must remain untouched");
  assert.equal(lob.asks[0].price, 100.0, "Unfilled limit SELL remainder must rest on asks at 100.00");
  assert.equal(lob.asks[0].qty, 70, "Unfilled limit SELL remainder qty must be exactly 70");
});

test("6. Dojo anti-cheating: shuffled option presentation & balanced option lengths prevent B-only / longest-only gaming", () => {
  const dojoSrc = fs.readFileSync(path.join(WEB_DIR, "js", "a9-dojo.js"), "utf8");
  const sandbox = {
    window: {},
    localStorage: { getItem: () => null, setItem: () => {} },
    document: { documentElement: { getAttribute: () => "zh" }, getElementById: () => null },
    Math,
    console,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(dojoSrc, sandbox);
  const dojo = sandbox.A9Dojo;
  assert.equal(typeof dojo.getShuffledQuizOptions, "function", "A9Dojo must expose getShuffledQuizOptions");
  assert.equal(typeof dojo.getShuffledCaseChoices, "function", "A9Dojo must expose getShuffledCaseChoices");

  const files = fs.readdirSync(ENRICH_DIR).filter((f) => /^m\d+_l\d+\.json$/.test(f)).sort();
  let totalQ = 0;
  let alwaysBCorrect = 0;
  let alwaysLongestCorrect = 0;
  let alwaysShortestCorrect = 0;
  let enLongestCorrect = 0;
  let enShortestCorrect = 0;
  const caseOrderSet = new Set();
  let barbellNegCount = 0;

  for (const fname of files) {
    const doc = JSON.parse(fs.readFileSync(path.join(ENRICH_DIR, fname), "utf8"));
    doc.quiz.forEach((q, qIdx) => {
      totalQ += 1;
      const presented = dojo.getShuffledQuizOptions(doc.lesson_id, qIdx, q.options);
      assert.equal(presented.length, q.options.length);
      // Verify deterministic bijection (convert VM array to host array)
      const origIdxs = Array.from(presented, (p) => p.origIdx).sort((a, b) => a - b);
      assert.deepEqual(origIdxs, q.options.map((_, i) => i));

      // Fixed-slot B (display index 1) check
      if (presented[1] && presented[1].origIdx === q.correct_index) {
        alwaysBCorrect += 1;
      }
      // Longest / shortest option checks (ZH)
      const lens = q.options.map((o) => o.length);
      if (lens[q.correct_index] === Math.max(...lens)) alwaysLongestCorrect += 1;
      if (lens[q.correct_index] === Math.min(...lens)) alwaysShortestCorrect += 1;
    });

    doc.en.quiz.forEach((q) => {
      const lens = q.options.map((o) => o.length);
      if (lens[q.correct_index] === Math.max(...lens)) enLongestCorrect += 1;
      if (lens[q.correct_index] === Math.min(...lens)) enShortestCorrect += 1;
    });

    doc.playable_case.rounds.forEach((rnd, rIdx) => {
      const presentedChoices = dojo.getShuffledCaseChoices(doc.lesson_id, rIdx, rnd.choices);
      caseOrderSet.add(Array.from(presentedChoices, (c) => c.style).join(","));
      for (const ch of rnd.choices) {
        if (ch.style === "barbell" && ch.return_pct < 0) barbellNegCount += 1;
      }
    });
  }

  const bRate = alwaysBCorrect / totalQ;
  const longestRate = alwaysLongestCorrect / totalQ;
  const shortestRate = alwaysShortestCorrect / totalQ;
  const enLongestRate = enLongestCorrect / totalQ;
  const enShortestRate = enShortestCorrect / totalQ;
  assert.ok(
    bRate >= 0.15 && bRate <= 0.45,
    `Always picking display slot B must score near random (15%-45%), got ${(bRate * 100).toFixed(1)}% (${alwaysBCorrect}/${totalQ})`
  );
  assert.ok(
    longestRate <= 0.5 && shortestRate <= 0.5,
    `ZH quiz length must not leak answer (longest=${(longestRate * 100).toFixed(1)}%, shortest=${(shortestRate * 100).toFixed(1)}%)`
  );
  assert.ok(
    enLongestRate <= 0.5 && enShortestRate <= 0.5,
    `EN quiz length must not leak answer (longest=${(enLongestRate * 100).toFixed(1)}%, shortest=${(enShortestRate * 100).toFixed(1)}%)`
  );
  assert.ok(caseOrderSet.size >= 4, `Playable case choices must be shuffled across rounds, found only ${caseOrderSet.size} unique orders`);
  assert.ok(barbellNegCount >= 12, `Playable cases must reflect risk reality (good barbell decisions can lose money short-term); got ${barbellNegCount} negative barbell rounds`);
});

test("7. SEO Pretty URLs canonical contract, sitemap hygiene, and EN/ZH hreflang accuracy", () => {
  const sitemap = fs.readFileSync(path.join(WEB_DIR, "sitemap.xml"), "utf8");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 55, "sitemap.xml must list site routes");
  for (const loc of locs) {
    assert.ok(!loc.endsWith(".html"), `sitemap.xml <loc> must use Pretty URL without .html: ${loc}`);
    assert.ok(!loc.endsWith("/llms.txt"), "sitemap.xml must not include llms.txt as a webpage <loc>");
  }

  const llms = fs.readFileSync(path.join(WEB_DIR, "llms.txt"), "utf8");
  assert.ok(!/https:\/\/invest\.payai\.win\/[^\s)]+\.html/.test(llms), "llms.txt must use Pretty URLs without .html");

  const zhM01 = fs.readFileSync(path.join(WEB_DIR, "lessons", "m01_l01.html"), "utf8");
  assert.ok(zhM01.includes('rel="canonical" href="https://invest.payai.win/lessons/m01_l01"'), "lessons/m01_l01 canonical must be extensionless");
  assert.ok(zhM01.includes('hreflang="en" href="https://invest.payai.win/en/lessons/m01_l01"'), "lessons/m01_l01 en hreflang must be extensionless");

  const enM01 = fs.readFileSync(path.join(WEB_DIR, "en", "lessons", "m01_l01.html"), "utf8");
  assert.ok(enM01.includes('rel="canonical" href="https://invest.payai.win/en/lessons/m01_l01"'), "en/lessons/m01_l01 canonical must be extensionless");

  // EN m06_l01 (Kelly/Risk Parity/CVaR) must NOT falsely hreflang-pair with ZH m06_l01 (Markowitz MVO)
  const enM06 = fs.readFileSync(path.join(WEB_DIR, "en", "lessons", "m06_l01.html"), "utf8");
  assert.ok(
    !enM06.includes('hreflang="zh-CN" href="https://invest.payai.win/lessons/m06_l01"'),
    "en/lessons/m06_l01 (Kelly/RP/CVaR) must not declare zh-CN hreflang to Markowitz MVO lessons/m06_l01"
  );
  const zhM06 = fs.readFileSync(path.join(WEB_DIR, "lessons", "m06_l01.html"), "utf8");
  assert.ok(
    !zhM06.includes('hreflang="en" href="https://invest.payai.win/en/lessons/m06_l01"'),
    "zh lessons/m06_l01 (Markowitz MVO) must not declare en hreflang to Kelly/RP/CVaR en/lessons/m06_l01"
  );
});
