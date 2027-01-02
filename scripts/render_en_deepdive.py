"""
Render the 10 Flagship Native English Quantitative Finance Deep-Dive HTML pages
into web/en/lessons/<id>.html aligned with web/css/editorial.css.
"""

from __future__ import annotations

import html
import json
from pathlib import Path
from typing import Any

from en_lessons_data import EN_FLAGSHIP_LESSONS


def _esc(val: Any) -> str:
    return html.escape(str(val or ""), quote=True)


def _safe_desc(text: str, limit: int = 160) -> str:
    clean = " ".join(str(text or "").split())
    if len(clean) <= limit:
        return clean
    cut = clean[: limit - 1]
    if " " in cut and clean[limit - 1 : limit].isalnum():
        cut = cut.rsplit(" ", 1)[0]
    return cut.rstrip(" ,.;:-—–") + "…"


PYODIDE_PLAYGROUND_SCRIPT = """
  <script>
    (function() {
      var PY_VER = '0.26.4';
      var PY_CDN = 'https://cdn.jsdelivr.net/pyodide/v' + PY_VER + '/full/';
      var PKG_MAP = { numpy: 'numpy', pandas: 'pandas', scipy: 'scipy', sklearn: 'scikit-learn' };
      var pyodideInstance = null;
      var pyodidePromise = null;
      var loadedPkgs = new Set();
      var running = false;

      var editor = document.getElementById('pyEditor');
      var consoleEl = document.getElementById('pyConsole');
      var statusEl = document.getElementById('pyStatus');
      var badgeEl = document.getElementById('pyBadge');
      var runBtn = document.getElementById('pyRunBtn');
      var resetBtn = document.getElementById('pyResetBtn');
      var copyBtn = document.getElementById('pyCopyBtn');
      var defaultCode = editor ? editor.value : '';

      function setStatus(msg) { if (statusEl) statusEl.textContent = msg; }

      function detectPackages(code) {
        var pkgs = new Set();
        var re = /^\\s*(?:from\\s+([a-zA-Z0-9_]+)(?:\\.[a-zA-Z0-9_]+)*\\s+import|import\\s+([a-zA-Z0-9_.,\\s]+))/gm;
        var m;
        while ((m = re.exec(code)) !== null) {
          var names = m[1] ? [m[1]] : m[2].split(',').map(function(s) { return s.trim().split(/\\s+as\\s+/i)[0].split('.')[0]; });
          names.forEach(function(n) { if (PKG_MAP[n]) pkgs.add(PKG_MAP[n]); });
        }
        return Array.from(pkgs);
      }

      function withTimeout(promise, ms, msg) {
        var timer = null;
        var timeout = new Promise(function(_, reject) {
          timer = setTimeout(function() { reject(new Error(msg)); }, ms);
        });
        return Promise.race([promise, timeout]).finally(function() {
          if (timer !== null) clearTimeout(timer);
        });
      }

      function loadScript() {
        if (typeof window.loadPyodide === 'function') return Promise.resolve();
        var p = new Promise(function(resolve, reject) {
          var s = document.createElement('script');
          s.src = PY_CDN + 'pyodide.js';
          s.async = true;
          s.onload = resolve;
          s.onerror = function() { s.remove(); reject(new Error('Failed to load Pyodide CDN script (offline or blocked).')); };
          document.head.appendChild(s);
        });
        return withTimeout(p, 25000, 'Timed out after 25s loading Pyodide CDN script.');
      }

      async function ensurePyodide() {
        if (pyodideInstance) return pyodideInstance;
        if (!pyodidePromise) {
          pyodidePromise = (async function() {
            setStatus('Downloading Pyodide WASM...');
            await loadScript();
            setStatus('Initializing Python runtime...');
            pyodideInstance = await withTimeout(
              window.loadPyodide({ indexURL: PY_CDN }),
              45000,
              'Timed out after 45s initializing Pyodide WASM runtime.'
            );
            return pyodideInstance;
          })().catch(function(err) { pyodidePromise = null; throw err; });
        }
        return pyodidePromise;
      }

      async function runPython() {
        if (running || !editor || !consoleEl) return;
        var code = editor.value;
        if (!code.trim()) return;
        running = true;
        if (runBtn) runBtn.disabled = true;
        if (badgeEl) badgeEl.textContent = 'RUNNING';
        consoleEl.textContent = 'Preparing Pyodide v' + PY_VER + ' execution...\\n';
        var t0 = performance.now();
        try {
          var py = await ensurePyodide();
          var needed = detectPackages(code).filter(function(p) { return !loadedPkgs.has(p); });
          if (needed.length > 0) {
            setStatus('Loading packages: ' + needed.join(', ') + '...');
            await py.loadPackage(needed);
            needed.forEach(function(p) { loadedPkgs.add(p); });
          }
          setStatus('Executing Python...');
          py.globals.set('__EN_CODE__', code);
          var proxy = await py.runPythonAsync(
            'import io, traceback\\n' +
            'from contextlib import redirect_stdout, redirect_stderr\\n' +
            '_out, _err, _ok, _tb = io.StringIO(), io.StringIO(), True, ""\\n' +
            'with redirect_stdout(_out), redirect_stderr(_err):\\n' +
            '    try:\\n' +
            '        exec(compile(__EN_CODE__, "<deepdive.py>", "exec"), {"__name__": "__main__"})\\n' +
            '    except BaseException:\\n' +
            '        _ok = False\\n' +
            '        _tb = traceback.format_exc()\\n' +
            '{"ok": _ok, "stdout": _out.getvalue(), "stderr": _err.getvalue(), "tb": _tb}'
          );
          var res = proxy.toJs({ dict_converter: Object.fromEntries });
          proxy.destroy();
          var ms = (performance.now() - t0).toFixed(0);
          var out = '[Pyodide v' + PY_VER + ' | ' + ms + 'ms]\\n' + (res.stdout || '');
          if (res.stderr) out += '\\n[stderr]\\n' + res.stderr;
          if (res.ok) {
            out += (out.endsWith('\\n') ? '' : '\\n') + 'PASS - Exit code 0 (all assertions verified).';
            setStatus('Ready (' + ms + 'ms)');
            if (badgeEl) badgeEl.textContent = 'PASS';
          } else {
            out += '\\nFAIL - Exception raised:\\n' + res.tb;
            setStatus('Failed (' + ms + 'ms)');
            if (badgeEl) badgeEl.textContent = 'FAIL';
          }
          if (typeof window.investTrack === 'function') {
            window.investTrack('pyodide_run', { page: location.pathname, ok: Boolean(res.ok), elapsed_ms: Number(ms) });
          }
          consoleEl.textContent = out;
        } catch (err) {
          setStatus('Runtime unavailable');
          if (badgeEl) badgeEl.textContent = 'OFFLINE';
          consoleEl.textContent = 'Pyodide error: ' + (err && err.message ? err.message : String(err)) +
            '\\nRun this snippet locally with: python3 (numpy installed).';
        } finally {
          running = false;
          if (runBtn) runBtn.disabled = false;
        }
      }

      if (runBtn) runBtn.addEventListener('click', runPython);
      if (resetBtn) resetBtn.addEventListener('click', function() { if (editor) editor.value = defaultCode; });
      if (copyBtn) copyBtn.addEventListener('click', function() {
        navigator.clipboard.writeText(editor ? editor.value : '').then(function() {
          copyBtn.textContent = 'Copied';
          setTimeout(function() { copyBtn.textContent = 'Copy'; }, 1600);
        }).catch(function() {});
      });

      var mcpCopyBtn = document.getElementById('mcpCopyBtn');
      var mcpCodeEl = document.getElementById('mcpPayloadCode');
      if (mcpCopyBtn && mcpCodeEl) {
        mcpCopyBtn.addEventListener('click', function() {
          navigator.clipboard.writeText(mcpCodeEl.textContent || '').then(function() {
            mcpCopyBtn.textContent = 'Copied';
            if (typeof window.investTrack === 'function') {
              window.investTrack('mcp_snippet_copied', { page: location.pathname });
            }
            setTimeout(function() { mcpCopyBtn.textContent = 'Copy'; }, 1600);
          }).catch(function() {});
        });
      }

      function renderDeepDiveMath() {
        if (typeof renderMathInElement === 'function') {
          renderMathInElement(document.body, {
            delimiters: [
              { left: '$$', right: '$$', display: true },
              { left: '$', right: '$', display: false }
            ],
            throwOnError: false,
            ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
          });
        }
      }
      if (typeof renderMathInElement === 'function') {
        renderDeepDiveMath();
      } else {
        document.addEventListener('DOMContentLoaded', renderDeepDiveMath);
      }
    })();
  </script>
""".rstrip()


# Exact 1:1 EN/ZH lesson matches for bidirectional hreflang.
# Module-level EN syntheses (m03_l01 -> ROIC+DuPont+DCF; m06_l01 -> Kelly+Risk Parity+CVaR)
# intentionally omit zh-CN hreflang to non-matching single Chinese lessons.
EXACT_EN_ZH_HREFLANG_IDS = {
    "m01_l01",
    "m02_l01",
    "m04_l01",
    "m05_l01",
    "m07_l01",
    "m08_l01",
    "m09_l01",
    "m10_l01",
}

ZH_COMPANION_HASH = {
    "m03_l01": "m03_l04",  # DCF & ROIC synthesis companion
    "m06_l01": "m06_l03",  # Kelly / Risk Parity / CVaR synthesis companion
}


def build_english_deep_dive_pages(
    *,
    web_dir: Path,
    base_url: str,
    repo_url: str,
    css_version: str,
    fonts_head: str,
    theme_boot_script: str,
    brand_mark_svg: str,
    theme_toggle_script: str,
) -> list[str]:
    out_dir = web_dir / "en" / "lessons"
    out_dir.mkdir(parents=True, exist_ok=True)
    generated: list[str] = []

    for idx, lesson in enumerate(EN_FLAGSHIP_LESSONS):
        lid = lesson["id"]
        generated.append(lid)
        canonical = f"{base_url}/en/lessons/{lid}"
        zh_alt = f"{base_url}/lessons/{lid}"
        zh_spa_hash = ZH_COMPANION_HASH.get(lid, lid)
        hreflang_block = (
            f'  <link rel="alternate" hreflang="en" href="{canonical}">\n'
            f'  <link rel="alternate" hreflang="zh-CN" href="{zh_alt}">\n'
            f'  <link rel="alternate" hreflang="x-default" href="{canonical}">'
            if lid in EXACT_EN_ZH_HREFLANG_IDS
            else f'  <link rel="alternate" hreflang="en" href="{canonical}">\n'
            f'  <link rel="alternate" hreflang="x-default" href="{canonical}">'
        )

        prev_link = (
            f'<a class="ed-btn ed-btn-sm" href="{EN_FLAGSHIP_LESSONS[idx - 1]["id"]}.html">'
            f'Previous: Module {EN_FLAGSHIP_LESSONS[idx - 1]["module_num"]}</a>'
            if idx > 0
            else "<span></span>"
        )
        next_link = (
            f'<a class="ed-btn ed-btn-sm" href="{EN_FLAGSHIP_LESSONS[idx + 1]["id"]}.html">'
            f'Next: Module {EN_FLAGSHIP_LESSONS[idx + 1]["module_num"]}</a>'
            if idx + 1 < len(EN_FLAGSHIP_LESSONS)
            else "<span></span>"
        )

        json_ld = {
            "@context": "https://schema.org",
            "@type": "LearningResource",
            "name": f"{lesson['title']} — Module {lesson['module_num']} Deep Dive",
            "description": lesson["summary"],
            "url": canonical,
            "inLanguage": "en",
            "educationalLevel": lesson["difficulty"],
            "learningResourceType": "Lesson",
            "license": "https://opensource.org/licenses/MIT",
            "isPartOf": {
                "@type": "Course",
                "name": f"InvestLearning Module {lesson['module_num']}: {lesson['module_title']}",
                "url": f"{base_url}/en/",
                "provider": {"@type": "Organization", "name": "InvestLearning Open-Source Project", "url": repo_url},
            },
            "teaches": lesson["objectives"],
        }

        objectives_html = "".join(f"<li>{_esc(obj)}</li>" for obj in lesson["objectives"])
        sections_html = "".join(
            f"<h2>{_esc(sec['heading'])}</h2>\n{sec['body_html']}\n"
            for sec in lesson["sections"]
        )
        qa_html = "".join(
            f'<details class="ed-qa-item"{" open" if qi == 0 else ""}>'
            f'<summary><span><span class="ed-qa-q-tag">Q{qi + 1}</span>{_esc(item["q"])}</span></summary>'
            f'<div class="ed-qa-answer">{_esc(item["a"])}</div>'
            f"</details>"
            for qi, item in enumerate(lesson["qa"])
        )
        mcp_json = json.dumps(lesson["mcp_payload"], indent=2)

        page_html = f"""<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{_esc(lesson['title'])} | Module {_esc(lesson['module_num'])} | InvestLearning</title>
  <meta name="description" content="{_esc(_safe_desc(lesson['summary'], 160))}">
  <link rel="canonical" href="{canonical}">
{hreflang_block}
  <link rel="icon" href="../../favicon.ico" sizes="any">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="InvestLearning">
  <meta property="og:title" content="{_esc(lesson['title'])} | InvestLearning">
  <meta property="og:description" content="{_esc(_safe_desc(lesson['summary'], 160))}">
  <meta property="og:url" content="{canonical}">
  <meta property="og:image" content="{base_url}/assets/og/{_esc(lid)}.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="{base_url}/assets/og/{_esc(lid)}.png">
  {f"{fonts_head}\n  " if fonts_head else ""}{theme_boot_script}
  <link rel="stylesheet" href="../../css/editorial.css?v={css_version}">
  <script defer src="../../js/funnel-telemetry.js?v={css_version}"></script>
  <link rel="stylesheet" href="../../vendor/katex/katex.min.css" onerror="this.onerror=null;this.href='https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css';">
  <script defer src="../../vendor/katex/katex.min.js" onerror="this.onerror=null;this.src='https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js';"></script>
  <script defer src="../../vendor/katex/auto-render.min.js" onerror="this.onerror=null;this.src='https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/contrib/auto-render.min.js';"></script>
  <script type="application/ld+json">{json.dumps(json_ld, ensure_ascii=False)}</script>
</head>
<body>
  <header class="ed-header">
    <div class="ed-header-inner">
      <a href="../index.html" class="ed-brand">
        <span class="ed-brand-mark" aria-hidden="true">{brand_mark_svg}</span>
        <span>InvestLearning</span>
      </a>
      <nav class="ed-nav" aria-label="Primary navigation">
        <a href="../index.html#curriculum">Curriculum</a>
        <a href="../../lab/index.html">Quant Lab</a>
        <a href="../index.html#deepdives" class="active">Deep Dives</a>
        <a href="#mcp-snippet">Quant MCP</a>
        <a href="../pricing.html">Pricing</a>
      </nav>
      <div class="ed-header-actions">
        <a href="../../index.html?lang=zh#{_esc(zh_spa_hash)}" class="ed-pill-link">中文 / EN</a>
        <button class="ed-icon-btn" id="edThemeToggle" aria-label="Toggle color theme" title="Toggle color theme"></button>
        <button type="button" class="ed-icon-btn ed-mobile-menu-btn" id="edMobileMenuBtn" aria-label="Toggle navigation menu" aria-expanded="false" aria-controls="edMobileDrawer">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
        </button>
      </div>
    </div>
    <nav class="ed-mobile-drawer" id="edMobileDrawer" aria-label="Mobile navigation">
      <div class="ed-mobile-drawer-inner">
        <a href="../index.html">English Hub</a>
        <a href="../index.html#curriculum">Curriculum</a>
        <a href="../../lab/index.html">Quant Lab</a>
        <a href="../index.html#deepdives" class="active">Deep Dives</a>
        <a href="#playground">Python Playground</a>
        <a href="#mcp-snippet">Quant MCP</a>
        <a href="../pricing.html">Pricing</a>
        <a href="../../index.html?lang=zh#{_esc(zh_spa_hash)}">中文主站 (Interactive Lesson)</a>
      </div>
    </nav>
  </header>

  <main class="ed-main-narrow">
    <article class="ed-article-card">
      <div class="ed-eyebrow">Module {_esc(lesson['module_num'])} · {_esc(lesson['module_title'])} · English Deep Dive</div>
      <h1>{_esc(lesson['title'])}</h1>
      <p class="ed-subtitle">{_esc(lesson['subtitle'])}</p>
      <div class="ed-meta-row">
        <span class="ed-pill">ID: {_esc(lid)}</span>
        <span class="ed-pill">{_esc(lesson['reading_time'])}</span>
        <span class="ed-pill">{_esc(lesson['difficulty'])}</span>
        <span class="ed-pill">MIT Open-Source</span>
      </div>
      <p class="ed-lead">{_esc(lesson['summary'])}</p>
      <h2>Learning Objectives</h2>
      <ul>{objectives_html}</ul>
      <div class="ed-cta-row">
        <a class="ed-btn ed-btn-primary" href="#playground">Run Python Playground</a>
        <a class="ed-btn" href="../../index.html?lang=en#{_esc(lid)}">Open Interactive Workbench</a>
        <a class="ed-btn" href="../index.html#deepdives">All 10 English Deep Dives</a>
      </div>
    </article>

    <article class="ed-article-card">
      {sections_html}
    </article>

    <section class="ed-article-card" id="playground">
      <div class="ed-eyebrow">INTERACTIVE BROWSER PYTHON · PYODIDE WEBASSEMBLY</div>
      <h2>{_esc(lesson['python_title'])}</h2>
      <p>Edit parameters below and run real Python assertions directly in browser WebAssembly. Packages (<code>numpy</code>, <code>pandas</code>, <code>scipy</code>, <code>scikit-learn</code>) load automatically on demand.</p>
      <div class="terminal-frame">
        <div class="terminal-bar">
          <div class="terminal-dots" aria-hidden="true">
            <span class="terminal-dot"></span>
            <span class="terminal-dot"></span>
            <span class="terminal-dot"></span>
          </div>
          <span class="ed-py-status" id="pyStatus">Lazy-loaded Pyodide v0.26.4</span>
          <div style="display:flex; gap:6px;">
            <button class="terminal-copy-btn" id="pyRunBtn" type="button">Run Python</button>
            <button class="terminal-copy-btn" id="pyResetBtn" type="button">Reset</button>
            <button class="terminal-copy-btn" id="pyCopyBtn" type="button">Copy</button>
          </div>
        </div>
        <textarea id="pyEditor" class="ed-py-editor" spellcheck="false" aria-label="Interactive Python code editor">{_esc(lesson['python_code'].strip())}</textarea>
        <div class="ed-py-console-head">
          <span>stdout / stderr</span>
          <span id="pyBadge">READY</span>
        </div>
        <pre id="pyConsole" class="ed-py-console">Click "Run Python" to execute this quantitative model and verify all assertions in Pyodide WebAssembly.</pre>
      </div>
    </section>

    <section class="ed-article-card" id="qa">
      <div class="ed-eyebrow">INSTITUTIONAL REVIEW</div>
      <h2>Quantitative Q&amp;A Checkpoints</h2>
      <div class="ed-qa-list">{qa_html}</div>
    </section>

    <section class="ed-article-card" id="mcp-snippet">
      <div class="ed-eyebrow">DETERMINISTIC AGENT TOOLING</div>
      <h2>Quant MCP Server Tool: <code>{_esc(lesson['mcp_tool'])}</code></h2>
      <p>{_esc(lesson['mcp_note'])}</p>
      <div class="terminal-frame">
        <div class="terminal-bar">
          <div class="terminal-dots" aria-hidden="true">
            <span class="terminal-dot"></span>
            <span class="terminal-dot"></span>
            <span class="terminal-dot"></span>
          </div>
          <span class="ed-py-status">POST /mcp · JSON-RPC 2.0 (stdio / HTTP)</span>
          <button class="terminal-copy-btn" id="mcpCopyBtn" type="button">Copy</button>
        </div>
        <pre class="terminal-body"><code id="mcpPayloadCode">{_esc(mcp_json)}</code></pre>
        <div class="terminal-meta">
          <span>Local stdio: <code>node mcp-server/src/server.mjs</code></span>
          <a href="{repo_url}/tree/main/mcp-server" target="_blank" rel="noopener">mcp-server/README.md</a>
          <a href="../../.well-known/agent-card.json">A2A Agent Card</a>
        </div>
      </div>
    </section>

    <div class="ed-disclaimer">
      <strong>Educational Purpose Only — Not Financial Advice:</strong> This lesson, mathematical framework, and accompanying Python/MCP tooling are provided strictly for quantitative finance education and software engineering study. Hypothetical and simulated results have inherent limitations and do not guarantee future performance. Read our <a href="../../legal/disclaimer.html">Financial &amp; Educational Disclaimer</a>.
    </div>

    <div class="ed-pager">{prev_link}{next_link}</div>
  </main>

  <footer class="ed-footer">
    <div class="ed-footer-inner narrow">
      <span>InvestLearning Open-Source Quantitative Finance Curriculum (MIT License)</span>
      <div class="ed-footer-links">
        <a href="../index.html">English Hub</a>
        <a href="../pricing.html">Pricing</a>
        <a href="../../legal/disclaimer.html">Disclaimer</a>
        <a href="../../legal/terms.html">Terms</a>
        <a href="../../legal/privacy.html">Privacy</a>
        <a href="../../llms.txt">llms.txt</a>
      </div>
    </div>
  </footer>
{theme_toggle_script}
{PYODIDE_PLAYGROUND_SCRIPT}
</body>
</html>
"""
        (out_dir / f"{lid}.html").write_text(page_html, encoding="utf-8")

    return generated
