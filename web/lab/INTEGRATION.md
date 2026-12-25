# Quant Research & Historical Crisis Lab — Integration Guide

This document lists the exact, minimal links to wire `web/lab/index.html` into the rest of the `investlearning` site once parallel branch changes are merged. (Those files were intentionally untouched by `inv-crisis-regime-lab` to preserve strict parallel file boundaries.)

## 1. `web/en/index.html`
Add a primary nav link inside `<nav class="ed-nav">`:
```html
<a href="../lab/index.html">Quant Lab</a>
```
And optionally add a CTA button inside `.ed-cta-row` in the hero:
```html
<a class="ed-btn" href="../lab/index.html">Open Quant &amp; Crisis Lab</a>
```

## 2. `web/index.html`
Add a link in the main topbar navigation (`<nav>` / header actions) pointing to the bilingual lab (Chinese default via `?lang=zh`):
```html
<a href="lab/index.html?lang=zh" class="nav-pill-link">量化实盘实验室</a>
```

## 3. `scripts/build_static_seo.py`
Ensure the static SEO generator preserves or emits the `/lab/` entry when regenerating `web/en/index.html`, `web/sitemap.xml`, and `web/llms.txt`:
- Add `("https://hsthanb4.github.io/investlearning/lab/", "0.9")` to the sitemap URL list.
- Add `- [Quant Research & Historical Crisis Lab (FRED Radar, Blind Replay & Pyodide Backtest)](https://hsthanb4.github.io/investlearning/lab/)` under `## Core Entry Points` in `llms.txt`.

## 4. `web/sitemap.xml`
Insert under `<urlset>`:
```xml
  <url>
    <loc>https://hsthanb4.github.io/investlearning/lab/</loc>
    <lastmod>2026-12-25</lastmod>
    <priority>0.9</priority>
  </url>
```

## 5. `web/llms.txt`
Add under `## Core Entry Points`:
```markdown
- [Quant Research & Historical Crisis Lab ($0/mo Client-Side FRED Radar, Blind Replay & Pyodide Backtest)](https://hsthanb4.github.io/investlearning/lab/)
- [Historical Macro Regime JSON (FRED 2007-2026 Weekly)](https://hsthanb4.github.io/investlearning/data/macro-history.json)
- [Anonymized Historical Crisis Episodes JSON (FRED)](https://hsthanb4.github.io/investlearning/data/crisis-episodes.json)
```

## 6. Automated Data Refresh (Optional GitHub Actions)
Add one line alongside `python3 scripts/fetch_live_data.py` in your scheduled workflow to keep `web/data/macro-history.json` and `web/data/crisis-episodes.json` updated weekly from public FRED CSV endpoints:
```sh
python3 scripts/build_historical_datasets.py
```
