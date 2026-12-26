import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const WEB_DIR = path.join(REPO_ROOT, "web");
const ENRICH_DIR = path.join(WEB_DIR, "data", "enrich");

const M01_IDS = ["m01_l01", "m01_l02", "m01_l03", "m01_l04", "m01_l05"];
const MAX_WEBP_BYTES = 180 * 1024;

test("enrich manifest index.json lists all Module 01 lessons", () => {
  const manifestPath = path.join(ENRICH_DIR, "index.json");
  assert.ok(fs.existsSync(manifestPath), "web/data/enrich/index.json must exist");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.ok(Array.isArray(manifest.lessons), "manifest.lessons must be an array");
  for (const lid of M01_IDS) {
    assert.ok(manifest.lessons.includes(lid), `manifest missing ${lid}`);
  }
});

for (const lid of M01_IDS) {
  test(`enrich JSON schema and referenced WebP assets are valid for ${lid}`, () => {
    const filePath = path.join(ENRICH_DIR, `${lid}.json`);
    assert.ok(fs.existsSync(filePath), `${filePath} must exist`);
    const doc = JSON.parse(fs.readFileSync(filePath, "utf8"));

    assert.equal(doc.lesson_id, lid);
    assert.equal(doc.module_id, "m01");
    assert.ok(typeof doc.title_zh === "string" && doc.title_zh.length > 0);

    // tldr_a9
    assert.ok(doc.tldr_a9.hook.length >= 10);
    assert.ok(doc.tldr_a9.plain_intuition.length >= 30);
    assert.ok(doc.tldr_a9.metaphor.length >= 20);

    // barbell_playbook
    assert.ok(Array.isArray(doc.barbell_playbook.core_80.actions) && doc.barbell_playbook.core_80.actions.length >= 2);
    assert.ok(doc.barbell_playbook.core_80.metrics_threshold.length >= 6);
    assert.ok(Array.isArray(doc.barbell_playbook.spec_20.asymmetric_setups) && doc.barbell_playbook.spec_20.asymmetric_setups.length >= 2);
    assert.ok(doc.barbell_playbook.spec_20.risk_cap.length >= 10);
    assert.ok(doc.barbell_playbook.spec_20.invalidation.length >= 8);

    // war_story
    for (const k of ["title", "year", "signal_on_tape", "turning_point", "a9_takeaway"]) {
      assert.ok(typeof doc.war_story[k] === "string" && doc.war_story[k].trim().length > 0, `missing war_story.${k}`);
    }

    // a9_checklist
    assert.ok(Array.isArray(doc.a9_checklist) && doc.a9_checklist.length >= 4 && doc.a9_checklist.length <= 6);
    for (const item of doc.a9_checklist) {
      assert.ok(item.id && item.item && item.threshold);
    }

    // pitfalls
    assert.equal(doc.pitfalls.length, 3);
    for (const p of doc.pitfalls) {
      assert.ok(p.retail_trap.length >= 10 && p.a9_lens.length >= 10);
    }

    // playable_case
    const pc = doc.playable_case;
    assert.equal(pc.initial_capital, 1000000);
    assert.equal(pc.rounds.length, 3);
    // Ensure anonymous briefing & rounds do not spoil explicit 4-digit years
    const preRevealText = [
      pc.title,
      pc.briefing,
      ...pc.rounds.map((r) => `${r.phase_label} ${r.situation}`),
    ].join(" ");
    assert.equal(
      /(19\d\d|20[0-2]\d)年/.test(preRevealText),
      false,
      `playable_case pre-reveal text should remain anonymous without explicit year in ${lid}`
    );

    for (const rnd of pc.rounds) {
      assert.ok(rnd.signals.length >= 3 && rnd.signals.length <= 4);
      assert.equal(rnd.choices.length, 3);
      const styles = new Set(rnd.choices.map((c) => c.style));
      assert.deepEqual(styles, new Set(["core", "barbell", "degen"]));
      for (const ch of rnd.choices) {
        assert.ok(typeof ch.return_pct === "number" && ch.return_pct >= -80 && ch.return_pct <= 150);
        assert.ok(typeof ch.drawdown_pct === "number" && ch.drawdown_pct >= 0 && ch.drawdown_pct <= 100);
      }
    }
    assert.ok(pc.reveal.historical_event && pc.reveal.period && pc.reveal.what_actually_happened);
    for (const ak of ["core", "barbell", "degen", "mixed"]) {
      assert.ok(pc.reveal.archetypes[ak]?.title && pc.reveal.archetypes[ak]?.diagnosis);
    }

    // quiz
    assert.equal(doc.quiz.length, 3);
    for (const q of doc.quiz) {
      assert.ok(Array.isArray(q.options) && q.options.length >= 3);
      assert.ok(Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index < q.options.length);
      assert.ok(q.explanation.length >= 15);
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
  });
}

test("static Module 01 lesson pages wire up A9 Dojo dual-mode assets", () => {
  for (const lid of M01_IDS) {
    const htmlPath = path.join(WEB_DIR, "lessons", `${lid}.html`);
    const html = fs.readFileSync(htmlPath, "utf8");
    assert.ok(html.includes("../css/a9-dojo.css"), `${lid}.html missing a9-dojo.css`);
    assert.ok(html.includes("../js/a9-dojo.js"), `${lid}.html missing a9-dojo.js`);
    assert.ok(html.includes("a9DojoModeSwitcher"), `${lid}.html missing mode switcher mount`);
  }
  // Unenriched lessons remain untouched
  const m02Html = fs.readFileSync(path.join(WEB_DIR, "lessons", "m02_l01.html"), "utf8");
  assert.equal(m02Html.includes("a9DojoModeSwitcher"), false, "unenriched m02_l01.html should stay unchanged");
});
