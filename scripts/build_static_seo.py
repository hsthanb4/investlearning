#!/usr/bin/env python3
"""
Build static SEO pages, English landing page, sitemap.xml, robots.txt,
llms.txt (<= 15KB), and .well-known/agent-card.json from curriculum & live data.
"""

from __future__ import annotations

import html
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = REPO_ROOT / "web"
CURRICULUM_JS = WEB_DIR / "js" / "data-curriculum.js"
LIVE_DATA_JSON = WEB_DIR / "js" / "live-market-data.json"
BASE_URL = "https://hsthanb4.github.io/investlearning"
REPO_URL = "https://github.com/hsthanb4/investlearning"

SHARED_CSS = """
:root { --bg:#faf9f6; --surface:#ffffff; --subtle:#f3f0ea; --ink:#18191c; --muted:#5f5a52; --accent:#1e3a5f; --warm:#c85a32; --border:#e5dfd5; }
* { box-sizing:border-box; }
body { margin:0; font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; background:var(--bg); color:var(--ink); line-height:1.68; }
header { background:var(--surface); border-bottom:1px solid var(--border); padding:14px 24px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; }
header a { color:var(--accent); text-decoration:none; font-weight:600; font-size:0.9rem; }
nav { display:flex; gap:16px; flex-wrap:wrap; align-items:center; }
main { max-width:980px; margin:32px auto; padding:0 20px 56px; }
.card { background:var(--surface); border:1px solid var(--border); border-radius:10px; padding:26px 28px; margin-bottom:22px; }
h1,h2,h3 { font-family:Georgia,"Newsreader",serif; margin-top:0; }
h1 { font-size:2rem; line-height:1.25; margin-bottom:10px; }
h2 { font-size:1.35rem; color:var(--accent); margin-bottom:12px; }
.eyebrow { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:0.75rem; letter-spacing:0.08em; color:var(--warm); font-weight:700; text-transform:uppercase; margin-bottom:8px; }
.meta-row { display:flex; flex-wrap:wrap; gap:10px; font-size:0.84rem; color:var(--muted); margin-bottom:18px; }
.pill { background:var(--subtle); border:1px solid var(--border); border-radius:999px; padding:3px 11px; font-size:0.78rem; }
.cta-row { display:flex; flex-wrap:wrap; gap:12px; margin:20px 0 8px; }
.btn { display:inline-block; padding:10px 18px; border-radius:7px; text-decoration:none; font-weight:600; font-size:0.9rem; border:1px solid var(--border); color:var(--ink); background:var(--surface); }
.btn-primary { background:var(--warm); color:#fff; border-color:var(--warm); }
.btn-accent { background:var(--accent); color:#fff; border-color:var(--accent); }
.kpi-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:14px; margin:16px 0; }
.kpi { background:var(--subtle); border:1px solid var(--border); border-radius:8px; padding:14px 16px; }
.kpi-label { font-size:0.76rem; color:var(--muted); text-transform:uppercase; letter-spacing:0.04em; }
.kpi-val { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:1.3rem; font-weight:700; color:var(--ink); margin:4px 0; }
.kpi-sub { font-size:0.78rem; color:var(--muted); }
.mod-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(290px,1fr)); gap:16px; }
.mod-card { background:var(--subtle); border:1px solid var(--border); border-radius:8px; padding:16px 18px; }
.mod-card h3 { font-size:1.05rem; margin-bottom:6px; color:var(--accent); }
.lesson-links { list-style:none; padding:0; margin:10px 0 0; }
.lesson-links li { margin:6px 0; font-size:0.86rem; }
.lesson-links a { color:var(--ink); text-decoration:none; }
.lesson-links a:hover { color:var(--warm); text-decoration:underline; }
.disclaimer { background:#fff8f3; border-left:4px solid var(--warm); padding:14px 16px; border-radius:6px; font-size:0.84rem; color:#4b3b34; }
pre { background:#18191c; color:#f3f1ec; padding:16px; border-radius:8px; overflow-x:auto; font-size:0.82rem; line-height:1.5; }
code { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; }
.pager { display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px; margin-top:20px; }
footer { max-width:980px; margin:0 auto 36px; padding:18px 20px; border-top:1px solid var(--border); font-size:0.8rem; color:var(--muted); display:flex; justify-content:space-between; flex-wrap:wrap; gap:12px; }
footer a { color:var(--muted); text-decoration:none; }
footer a:hover { color:var(--accent); }
""".strip()


def load_curriculum() -> list[dict[str, Any]]:
    raw = CURRICULUM_JS.read_text(encoding="utf-8")
    return json.loads(raw[raw.index("[") : raw.rindex("]") + 1])


def load_live_data() -> dict[str, Any]:
    return json.loads(LIVE_DATA_JSON.read_text(encoding="utf-8"))


def strip_html(text: str) -> str:
    no_tags = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", html.unescape(no_tags)).strip()


def truncate(text: str, limit: int = 160) -> str:
    clean = strip_html(text)
    if len(clean) <= limit:
        return clean
    return clean[: limit - 1].rstrip(" ,.;:") + "…"


def esc(val: Any) -> str:
    return html.escape(str(val or ""), quote=True)


def flatten_lessons(modules: list[dict[str, Any]]) -> list[tuple[dict[str, Any], dict[str, Any]]]:
    return [(mod, lesson) for mod in modules for lesson in mod.get("lessons", [])]


def build_lesson_pages(modules: list[dict[str, Any]]) -> list[str]:
    out_dir = WEB_DIR / "lessons"
    out_dir.mkdir(parents=True, exist_ok=True)
    flat = flatten_lessons(modules)
    generated_ids: list[str] = []

    for idx, (mod, lesson) in enumerate(flat):
        lid = lesson["id"]
        generated_ids.append(lid)
        title = lesson["title"]
        mod_en = mod.get("title_en", mod["title"])
        canonical = f"{BASE_URL}/lessons/{lid}.html"
        objectives = [strip_html(o) for o in lesson.get("objectives", [])]
        bridge = strip_html(lesson.get("chapter_bridge", ""))
        analogy = strip_html(lesson.get("feynman_analogy", ""))
        summary_source = bridge or (objectives[0] if objectives else mod.get("desc", ""))
        meta_desc = truncate(f"{title} ({mod_en}): {summary_source}", 165)

        qa_items = [strip_html(item.get("q", "")) for item in lesson.get("qa", []) if item.get("q")]
        prev_link = (
            f'<a class="btn" href="{flat[idx - 1][1]["id"]}.html">← Previous: {esc(flat[idx - 1][1]["title"])}</a>'
            if idx > 0
            else "<span></span>"
        )
        next_link = (
            f'<a class="btn" href="{flat[idx + 1][1]["id"]}.html">Next: {esc(flat[idx + 1][1]["title"])} →</a>'
            if idx + 1 < len(flat)
            else "<span></span>"
        )

        json_ld = {
            "@context": "https://schema.org",
            "@type": "LearningResource",
            "name": f"{title} — Module {mod['num']} Lesson {lesson['num']}",
            "description": meta_desc,
            "url": canonical,
            "inLanguage": ["zh-CN", "en"],
            "educationalLevel": "Intermediate to Advanced Quantitative Finance",
            "learningResourceType": "Lesson",
            "license": "https://opensource.org/licenses/MIT",
            "isPartOf": {
                "@type": "Course",
                "name": f"InvestLearning: {mod_en}",
                "description": strip_html(mod.get("desc", "")),
                "url": f"{BASE_URL}/en/",
                "provider": {"@type": "Organization", "name": "InvestLearning Open-Source Project", "url": REPO_URL},
            },
            "teaches": objectives[:4],
        }

        obj_html = "".join(f"<li>{esc(o)}</li>" for o in objectives) or "<li>Quantitative mechanism and engineering implementation.</li>"
        qa_html = (
            "<h2>Core Review Questions</h2><ul>" + "".join(f"<li>{esc(q)}</li>" for q in qa_items) + "</ul>"
            if qa_items
            else ""
        )
        analogy_html = f"<h2>First-Principles Intuition</h2><p>{esc(analogy)}</p>" if analogy else ""
        bridge_html = f"<p><strong>Curriculum Context:</strong> {esc(bridge)}</p>" if bridge else ""

        page_html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(title)} | Module {esc(mod['num'])}: {esc(mod_en)} | InvestLearning</title>
  <meta name="description" content="{esc(meta_desc)}">
  <link rel="canonical" href="{canonical}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="InvestLearning">
  <meta property="og:title" content="{esc(title)} | InvestLearning">
  <meta property="og:description" content="{esc(meta_desc)}">
  <meta property="og:url" content="{canonical}">
  <meta name="twitter:card" content="summary">
  <script type="application/ld+json">{json.dumps(json_ld, ensure_ascii=False)}</script>
  <style>{SHARED_CSS}</style>
</head>
<body>
  <header>
    <a href="../index.html">InvestLearning · Open-Source Quant Curriculum</a>
    <nav>
      <a href="../en/index.html">English Overview</a>
      <a href="../index.html#{esc(lid)}">Interactive Lesson</a>
      <a href="../llms.txt">llms.txt</a>
      <a href="../legal/disclaimer.html">Disclaimer</a>
    </nav>
  </header>
  <main>
    <article class="card">
      <div class="eyebrow">Module {esc(mod['num'])} · {esc(mod_en)} · Lesson {esc(lesson['num'])}</div>
      <h1>{esc(title)}</h1>
      <div class="meta-row">
        <span class="pill">ID: {esc(lid)}</span>
        <span class="pill">Module: {esc(mod['title'])}</span>
        <span class="pill">Est. Study Time: {esc(lesson.get('time', '35 min'))}</span>
        <span class="pill">MIT Open-Source</span>
      </div>
      {bridge_html}
      <div class="cta-row">
        <a class="btn btn-primary" href="../index.html#{esc(lid)}">Open Interactive Lesson, Charts &amp; Pyodide Sandbox →</a>
        <a class="btn" href="../en/index.html">All 10 Modules &amp; Quant MCP Docs</a>
      </div>
    </article>

    <section class="card">
      <h2>Learning Objectives</h2>
      <ul>{obj_html}</ul>
      {analogy_html}
      {qa_html}
    </section>

    <div class="disclaimer">
      <strong>Educational Purpose Only — Not Financial Advice:</strong> This lesson and its accompanying code/models are provided strictly for educational and quantitative engineering study. Hypothetical or backtested results are not indicative of future performance. See the full <a href="../legal/disclaimer.html">Financial &amp; Educational Disclaimer</a>.
    </div>

    <div class="pager">{prev_link}{next_link}</div>
  </main>
  <footer>
    <span>InvestLearning Open-Source Quantitative Finance Curriculum (MIT License)</span>
    <span><a href="../legal/disclaimer.html">Disclaimer</a> · <a href="../legal/terms.html">Terms</a> · <a href="../legal/privacy.html">Privacy</a> · <a href="../index.html">Home</a></span>
  </footer>
</body>
</html>
"""
        (out_dir / f"{lid}.html").write_text(page_html, encoding="utf-8")

    return generated_ids


def build_english_landing(modules: list[dict[str, Any]], live_data: dict[str, Any]) -> None:
    en_dir = WEB_DIR / "en"
    en_dir.mkdir(parents=True, exist_ok=True)
    m = live_data.get("metrics", {})
    fed = m.get("fed_liquidity", {})
    yc = m.get("yield_curve", {})
    vix = m.get("vix", {})
    dxy = m.get("dxy", {})
    updated_at = live_data.get("updated_at", "Daily snapshot")
    source = live_data.get("source", "FRED & Global Market Feeds")

    total_lessons = sum(len(mod.get("lessons", [])) for mod in modules)
    mod_cards = []
    for mod in modules:
        links = "".join(
            f'<li><code>L{esc(l["num"])}</code> <a href="../lessons/{esc(l["id"])}.html">{esc(l["title"])}</a> '
            f'(<a href="../index.html#{esc(l["id"])}" style="color:var(--warm);">interactive</a>)</li>'
            for l in mod.get("lessons", [])
        )
        mod_cards.append(
            f'<div class="mod-card">'
            f'<div class="eyebrow">Module {esc(mod["num"])} · {len(mod.get("lessons", []))} Lessons</div>'
            f'<h3>{esc(mod.get("title_en", mod["title"]))}</h3>'
            f'<div style="font-size:0.82rem;color:var(--muted);">{esc(mod["title"])}</div>'
            f'<ul class="lesson-links">{links}</ul>'
            f"</div>"
        )

    course_ld = {
        "@context": "https://schema.org",
        "@type": "Course",
        "name": "InvestLearning: Open-Source Quantitative Finance & Engineering Curriculum",
        "description": f"Open-source 10-module, {total_lessons}-lesson quantitative finance curriculum with Pyodide browser Python execution and deterministic Quant MCP server for humans and AI Agents.",
        "url": f"{BASE_URL}/en/",
        "inLanguage": ["en", "zh-CN"],
        "license": "https://opensource.org/licenses/MIT",
        "isAccessibleForFree": True,
        "provider": {"@type": "Organization", "name": "InvestLearning Open-Source Project", "url": REPO_URL},
    }

    page_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>InvestLearning | Open-Source Quantitative Finance Curriculum &amp; Quant MCP Server</title>
  <meta name="description" content="Global open-source quantitative finance curriculum (10 modules, {total_lessons} lessons), live Federal Reserve net liquidity snapshot, browser Pyodide Python sandbox, and deterministic Quant Finance MCP server for AI Agents.">
  <link rel="canonical" href="{BASE_URL}/en/">
  <link rel="alternate" hreflang="en" href="{BASE_URL}/en/">
  <link rel="alternate" hreflang="zh-CN" href="{BASE_URL}/">
  <meta property="og:type" content="website">
  <meta property="og:title" content="InvestLearning | Quantitative Finance Curriculum &amp; Quant MCP Server">
  <meta property="og:description" content="10 modules, {total_lessons} lessons, real browser Pyodide Python execution, live FRED macro snapshot, and 5 deterministic Quant MCP tools.">
  <meta property="og:url" content="{BASE_URL}/en/">
  <script type="application/ld+json">{json.dumps(course_ld, ensure_ascii=False)}</script>
  <style>{SHARED_CSS}</style>
</head>
<body>
  <header>
    <a href="index.html">InvestLearning · Global Quant &amp; Agent Hub</a>
    <nav>
      <a href="#macro">Live Macro</a>
      <a href="#curriculum">Curriculum ({total_lessons} Lessons)</a>
      <a href="#mcp">Quant MCP Server</a>
      <a href="#roadmap">Access &amp; Roadmap</a>
      <a href="../index.html?lang=en">Interactive App</a>
      <a href="../index.html?lang=zh">中文主站</a>
    </nav>
  </header>

  <main>
    <section class="card">
      <div class="eyebrow">Open-Source Quantitative Finance for Humans &amp; AI Agents</div>
      <h1>First-Principles Quantitative Finance Curriculum &amp; Deterministic Quant MCP Tools</h1>
      <p>InvestLearning is a transparent, MIT-licensed quantitative engineering project combining <strong>10 structured modules ({total_lessons} lessons)</strong>, interactive browser charts, real client-side <strong>Pyodide (WASM Python)</strong> execution, daily Federal Reserve liquidity snapshots, and a zero-hallucination <strong>Quant Finance MCP Server</strong>.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="../index.html?lang=en">Launch Interactive Platform →</a>
        <a class="btn btn-accent" href="#mcp">Connect Quant MCP Server</a>
        <a class="btn" href="../llms.txt">llms.txt</a>
        <a class="btn" href="../.well-known/agent-card.json">A2A Agent Card</a>
        <a class="btn" href="{REPO_URL}" target="_blank" rel="noopener">GitHub Repo</a>
      </div>
    </section>

    <section class="card" id="macro">
      <div class="eyebrow">Live Macro Liquidity Snapshot</div>
      <h2>Federal Reserve Net Liquidity &amp; Market Regime</h2>
      <p style="font-size:0.86rem;color:var(--muted);">Updated: <span id="enUpdatedAt">{esc(updated_at)}</span> · Source: <span id="enSource">{esc(source)}</span></p>
      <div class="kpi-grid">
        <div class="kpi">
          <div class="kpi-label">Fed Net Liquidity</div>
          <div class="kpi-val" id="enNetLiq">${esc(fed.get("net_liquidity_b", "-"))} B</div>
          <div class="kpi-sub" id="enNetLiqSub">WALCL ${esc(fed.get("walcl_b", "-"))}B − TGA ${esc(fed.get("tga_b", "-"))}B − RRP ${esc(fed.get("rrp_b", "-"))}B ({esc(fed.get("date", ""))})</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">4-Week Impulse</div>
          <div class="kpi-val" id="enImpulse">{esc(fed.get("impulse_4w_pct", "-"))}%</div>
          <div class="kpi-sub">Baseline 4W ago: ${esc(fed.get("net_liq_4w_b", "-"))} B</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">US 10Y − 2Y Spread</div>
          <div class="kpi-val" id="enSpread">{esc(yc.get("spread_bps", "-"))} bps</div>
          <div class="kpi-sub" id="enYcSub">10Y {esc(yc.get("us10y", "-"))}% / 2Y {esc(yc.get("us02y", "-"))}% ({esc(yc.get("date", ""))})</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">CBOE VIX / DXY</div>
          <div class="kpi-val" id="enVixDxy">{esc(vix.get("value", "-"))} / {esc(dxy.get("value", "-"))}</div>
          <div class="kpi-sub">VIX ({esc(vix.get("date", ""))}) · DXY ({esc(dxy.get("date", ""))})</div>
        </div>
      </div>
      <p style="font-size:0.82rem;color:var(--muted);margin-bottom:0;">JSON feed: <a href="../js/live-market-data.json"><code>../js/live-market-data.json</code></a> · Also accessible to AI Agents via the <code>get_macro_liquidity</code> MCP tool.</p>
    </section>

    <section class="card" id="curriculum">
      <div class="eyebrow">Complete Syllabus · 10 Modules · {total_lessons} Static &amp; Interactive Lessons</div>
      <h2>Curriculum Architecture</h2>
      <p>Every lesson has a crawlable static overview page (with Schema.org metadata) and deep-links straight into the interactive workbook (<code>../index.html#&lt;lesson_id&gt;</code>).</p>
      <div class="mod-grid">{''.join(mod_cards)}</div>
    </section>

    <section class="card" id="mcp">
      <div class="eyebrow">Deterministic Agent Infrastructure · Model Context Protocol (MCP)</div>
      <h2>Quant Finance MCP Server (Zero-Hallucination Math)</h2>
      <p>Connect Claude Desktop, Cursor, or custom AI Agents to <code>mcp-server/</code> over local <strong>stdio</strong> or <strong>HTTP Streamable JSON-RPC 2.0</strong> to execute deterministic quantitative finance calculations:</p>
      <ul>
        <li><code>get_macro_liquidity</code> — Structured Fed Net Liquidity (WALCL − TGA − RRP), 10Y-2Y yield curve, VIX, and DXY snapshot.</li>
        <li><code>calc_kelly_position</code> — Exact full/half Kelly sizing, geometric growth drag (<code>g = μ − ½σ²</code>), and drawdown-aware sizing caps.</li>
        <li><code>calc_portfolio_risk</code> — Annualized return, volatility, Sharpe, Sortino, Max Drawdown, and historical VaR/CVaR (95% &amp; 99%).</li>
        <li><code>calc_option_greeks</code> — Exact Black-Scholes-Merton price, Delta, Gamma, Vega, Theta, Rho, and Newton-Raphson implied volatility solver.</li>
        <li><code>run_backtest_audit</code> — Strict anti-lookahead (<code>signal[t-1] × return[t]</code>) backtest with commission/slippage bps and lookahead-bias audit flags.</li>
      </ul>
      <pre><code># Local stdio MCP server (free, Node &gt;= 18, zero external dependencies)
node mcp-server/src/server.mjs

# HTTP Streamable JSON-RPC endpoint (POST /mcp, optional X-API-Key / 402 billing hook)
MCP_TRANSPORT=http PORT=8787 node mcp-server/src/server.mjs</code></pre>
      <p style="font-size:0.85rem;color:var(--muted);margin-bottom:0;">See <a href="{REPO_URL}/tree/main/mcp-server" target="_blank" rel="noopener"><code>mcp-server/README.md</code></a>, <code>mcp-server/openapi.json</code>, and <a href="../.well-known/agent-card.json"><code>.well-known/agent-card.json</code></a>.</p>
    </section>

    <section class="card" id="roadmap">
      <div class="eyebrow">Transparent Access &amp; Roadmap</div>
      <h2>Pricing &amp; Open-Source Roadmap</h2>
      <div class="kpi-grid">
        <div class="kpi">
          <div class="kpi-label">Open Curriculum &amp; Local MCP</div>
          <div class="kpi-val">$0 (MIT)</div>
          <div class="kpi-sub">All {total_lessons} lessons, Notebooks, browser Pyodide sandbox, and local stdio/HTTP Quant MCP server remain free and open-source.</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Managed Quant MCP API (Planned)</div>
          <div class="kpi-sub" style="margin-top:6px;">Metered HTTP endpoint with <code>X-API-Key</code> authentication and HTTP <code>402 Payment Required</code> quota middleware already built into <code>mcp-server/</code>.</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Upcoming Milestones</div>
          <div class="kpi-sub" style="margin-top:6px;">Full English lesson prose translations, additional FRED/BIS macro feeds, and expanded derivatives surface diagnostics.</div>
        </div>
      </div>
    </section>

    <div class="disclaimer">
      <strong>Educational Purpose Only — Not Financial or Investment Advice:</strong> InvestLearning is an open-source educational project and is not registered with the SEC, FINRA, CFTC, FCA, CSRC, or any financial regulator. Hypothetical and backtested results have inherent limitations and do not guarantee future performance. Read our <a href="../legal/disclaimer.html">Disclaimer</a>, <a href="../legal/terms.html">Terms of Use</a>, and <a href="../legal/privacy.html">Privacy Policy</a>.
    </div>
  </main>

  <footer>
    <span>© InvestLearning Contributors · MIT License</span>
    <span><a href="../legal/disclaimer.html">Disclaimer</a> · <a href="../legal/terms.html">Terms</a> · <a href="../legal/privacy.html">Privacy</a> · <a href="../llms.txt">llms.txt</a> · <a href="../index.html">Chinese Edition</a></span>
  </footer>

  <script>
    fetch('../js/live-market-data.json?t=' + Date.now())
      .then(r => r.ok ? r.json() : null)
      .then(data => {{
        if (!data || !data.metrics) return;
        const f = data.metrics.fed_liquidity || {{}};
        const y = data.metrics.yield_curve || {{}};
        const v = data.metrics.vix || {{}};
        const d = data.metrics.dxy || {{}};
        const set = (id, val) => {{ const el = document.getElementById(id); if (el && val !== undefined) el.textContent = val; }};
        set('enUpdatedAt', data.updated_at);
        set('enSource', data.source);
        if (f.net_liquidity_b !== undefined) set('enNetLiq', '$' + f.net_liquidity_b + ' B');
        if (f.impulse_4w_pct !== undefined) set('enImpulse', (f.impulse_4w_pct >= 0 ? '+' : '') + f.impulse_4w_pct + '%');
        if (y.spread_bps !== undefined) set('enSpread', (y.spread_bps >= 0 ? '+' : '') + y.spread_bps + ' bps');
        if (v.value !== undefined && d.value !== undefined) set('enVixDxy', v.value + ' / ' + d.value);
      }})
      .catch(() => {{}});
  </script>
</body>
</html>
"""
    (en_dir / "index.html").write_text(page_html, encoding="utf-8")


def build_sitemap(lesson_ids: list[str]) -> None:
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    urls = [
        (f"{BASE_URL}/", "1.0"),
        (f"{BASE_URL}/en/", "0.9"),
        (f"{BASE_URL}/llms.txt", "0.8"),
        (f"{BASE_URL}/legal/disclaimer.html", "0.4"),
        (f"{BASE_URL}/legal/terms.html", "0.4"),
        (f"{BASE_URL}/legal/privacy.html", "0.4"),
    ] + [(f"{BASE_URL}/lessons/{lid}.html", "0.8") for lid in lesson_ids]

    entries = "\n".join(
        f"  <url>\n    <loc>{loc}</loc>\n    <lastmod>{today}</lastmod>\n    <priority>{prio}</priority>\n  </url>"
        for loc, prio in urls
    )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{entries}\n"
        "</urlset>\n"
    )
    (WEB_DIR / "sitemap.xml").write_text(xml, encoding="utf-8")


def build_robots() -> None:
    robots = "\n".join(
        [
            "User-agent: *",
            "Allow: /",
            "",
            "User-agent: Googlebot",
            "Allow: /",
            "",
            "User-agent: Bingbot",
            "Allow: /",
            "",
            "User-agent: GPTBot",
            "Allow: /",
            "",
            "User-agent: OAI-SearchBot",
            "Allow: /",
            "",
            "User-agent: ClaudeBot",
            "Allow: /",
            "",
            "User-agent: PerplexityBot",
            "Allow: /",
            "",
            f"Sitemap: {BASE_URL}/sitemap.xml",
            "",
        ]
    )
    (WEB_DIR / "robots.txt").write_text(robots, encoding="utf-8")


def build_llms_txt(modules: list[dict[str, Any]], live_data: dict[str, Any]) -> int:
    fed = live_data.get("metrics", {}).get("fed_liquidity", {})
    yc = live_data.get("metrics", {}).get("yield_curve", {})
    lines = [
        "# InvestLearning",
        "",
        "> Open-source quantitative finance curriculum (10 modules, 46 lessons), browser Pyodide Python sandbox, live Federal Reserve macro liquidity feed, and a deterministic Quant Finance MCP server. Educational purpose only; not investment advice.",
        "",
        "## Core Entry Points",
        f"- [English Overview & Quant MCP Guide]({BASE_URL}/en/)",
        f"- [Interactive Platform (ZH/EN)]({BASE_URL}/)",
        f"- [Live Macro Liquidity JSON]({BASE_URL}/js/live-market-data.json) — Updated {live_data.get('updated_at', '')}; Net Liquidity ${fed.get('net_liquidity_b', '')}B, 10Y-2Y {yc.get('spread_bps', '')} bps",
        f"- [A2A Agent Discovery Card]({BASE_URL}/.well-known/agent-card.json)",
        f"- [GitHub Repository & MCP Server]({REPO_URL})",
        "",
        "## Deterministic Quant Finance MCP Tools (`mcp-server/`)",
        "- `get_macro_liquidity`: Read live Fed Net Liquidity (WALCL - TGA - RRP), 10Y-2Y yield curve, VIX, and DXY snapshot.",
        "- `calc_kelly_position`: Compute exact full/half Kelly sizing, geometric growth drag (g = mu - 0.5*sigma^2), and drawdown cap.",
        "- `calc_portfolio_risk`: Compute annualized return, volatility, Sharpe, Sortino, Max Drawdown, and historical VaR/CVaR (95%/99%).",
        "- `calc_option_greeks`: Exact Black-Scholes-Merton price, Delta, Gamma, Vega, Theta, Rho, and Newton-Raphson implied volatility.",
        "- `run_backtest_audit`: Strict anti-lookahead (signal[t-1] * return[t]) backtest with commission/slippage bps and bias flags.",
        "",
        "## Curriculum Index (10 Modules / 46 Lessons)",
    ]
    for mod in modules:
        lines.append(f"### Module {mod['num']}: {mod.get('title_en', mod['title'])} ({mod['title']})")
        for lesson in mod.get("lessons", []):
            lid = lesson["id"]
            lines.append(f"- [{lid}: {lesson['title']}]({BASE_URL}/lessons/{lid}.html)")
    lines.extend(
        [
            "",
            "## Legal & Compliance",
            f"- [Financial & Educational Disclaimer]({BASE_URL}/legal/disclaimer.html)",
            f"- [Terms of Use (MIT License)]({BASE_URL}/legal/terms.html)",
            f"- [Privacy Policy]({BASE_URL}/legal/privacy.html)",
            "",
        ]
    )
    content = "\n".join(lines)
    size = len(content.encode("utf-8"))
    if size > 15360:
        raise ValueError(f"web/llms.txt exceeds 15KB limit ({size} bytes)")
    (WEB_DIR / "llms.txt").write_text(content, encoding="utf-8")
    return size


def build_agent_card() -> None:
    well_known = WEB_DIR / ".well-known"
    well_known.mkdir(parents=True, exist_ok=True)
    card = {
        "name": "InvestLearning Quant Finance Agent",
        "description": "Deterministic quantitative finance calculation tools (macro liquidity, Kelly sizing, portfolio risk/VaR/CVaR, Black-Scholes Greeks/IV, anti-lookahead backtest audit) and 46-lesson open-source curriculum index. Educational and research purpose only; not investment advice.",
        "url": f"{BASE_URL}/en/",
        "version": "1.0.0",
        "provider": {"organization": "InvestLearning Open-Source Project", "url": REPO_URL},
        "documentationUrl": f"{BASE_URL}/llms.txt",
        "capabilities": {
            "streaming": False,
            "pushNotifications": False,
            "stateTransitionHistory": False,
            "mcp": {
                "protocolVersion": "2025-03-26",
                "transports": ["stdio", "streamable-http"],
                "localCommand": "node mcp-server/src/server.mjs",
                "httpEndpointPath": "/mcp",
                "openapiSpec": f"{REPO_URL}/blob/main/mcp-server/openapi.json",
            },
        },
        "defaultInputModes": ["application/json", "text/plain"],
        "defaultOutputModes": ["application/json", "text/plain"],
        "authentication": {
            "schemes": ["none", "apiKey"],
            "apiKeyHeader": "X-API-Key",
            "notes": "Free and unauthenticated by default for local stdio/dev; hosted HTTP deployments may enable REQUIRE_API_KEY=true returning HTTP 402 Payment Required when missing/exhausted.",
        },
        "skills": [
            {
                "id": "get_macro_liquidity",
                "name": "Federal Reserve Net Liquidity & Macro Snapshot",
                "description": "Returns structured WALCL, TGA, ON RRP, Net Liquidity, 10Y-2Y yield curve, VIX, and DXY with dates and source.",
                "tags": ["macro", "liquidity", "fred", "yield-curve", "vix"],
            },
            {
                "id": "calc_kelly_position",
                "name": "Kelly Position Sizing & Geometric Growth Drag",
                "description": "Computes exact full/half Kelly fraction, geometric growth drag g = mu - 0.5*sigma^2, and drawdown-constrained sizing.",
                "tags": ["kelly", "position-sizing", "risk"],
            },
            {
                "id": "calc_portfolio_risk",
                "name": "Portfolio Risk, Sharpe/Sortino & VaR/CVaR",
                "description": "Computes annualized return, volatility, Sharpe, Sortino, Max Drawdown, and historical VaR/CVaR (95%/99%).",
                "tags": ["portfolio", "sharpe", "sortino", "var", "cvar"],
            },
            {
                "id": "calc_option_greeks",
                "name": "Black-Scholes-Merton Greeks & Implied Volatility",
                "description": "Exact BSM European option price, Delta, Gamma, Vega, Theta, Rho, and Newton-Raphson implied volatility solver.",
                "tags": ["options", "black-scholes", "greeks", "implied-volatility"],
            },
            {
                "id": "run_backtest_audit",
                "name": "Anti-Lookahead Backtest & Cost Audit",
                "description": "Enforces signal[t-1] * return[t] execution with commission/slippage bps and reports lookahead bias flags.",
                "tags": ["backtest", "lookahead-bias", "slippage", "audit"],
            },
        ],
        "legal": {
            "disclaimer": f"{BASE_URL}/legal/disclaimer.html",
            "terms": f"{BASE_URL}/legal/terms.html",
            "privacy": f"{BASE_URL}/legal/privacy.html",
            "license": "MIT",
        },
    }
    (well_known / "agent-card.json").write_text(json.dumps(card, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    modules = load_curriculum()
    live_data = load_live_data()
    lesson_ids = build_lesson_pages(modules)
    build_english_landing(modules, live_data)
    build_sitemap(lesson_ids)
    build_robots()
    llms_bytes = build_llms_txt(modules, live_data)
    build_agent_card()
    print(
        f"Generated {len(lesson_ids)} lesson pages, web/en/index.html, web/sitemap.xml, "
        f"web/robots.txt, web/llms.txt ({llms_bytes} bytes), web/.well-known/agent-card.json"
    )


if __name__ == "__main__":
    main()
