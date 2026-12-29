"""
Render web/en/pricing.html aligned with web/css/editorial.css and the shared
Cloudflare Workers Billing API contract (window.INVEST_BILLING_API_BASE &
window.INVEST_CHECKOUT_URLS).
"""

from __future__ import annotations

import json
from pathlib import Path


def build_english_pricing_page(
    *,
    web_dir: Path,
    base_url: str,
    repo_url: str,
    css_version: str,
    fonts_head: str,
    theme_boot_script: str,
    brand_mark_svg: str,
    theme_toggle_script: str,
    total_lessons: int,
) -> None:
    en_dir = web_dir / "en"
    en_dir.mkdir(parents=True, exist_ok=True)
    canonical = f"{base_url}/en/pricing.html"
    og_image = f"{base_url}/assets/og/pricing-en.png"

    offer_ld = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": "InvestLearning Pricing — Open Core, Quant Pro & Quant Agent API",
        "url": canonical,
        "description": "Transparent pricing for InvestLearning: permanent MIT Open Core ($0), Quant Pro notebook pack & cloud sync ($19/mo or $149/yr), and metered HTTP 402 Quant Agent API.",
    }

    page_html = f"""<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Pricing | Open Core, Quant Pro &amp; Quant Agent API | InvestLearning</title>
  <meta name="description" content="Transparent global pricing for InvestLearning: MIT Open Core ($0 including all 46 lessons &amp; notebooks), Quant Pro hosted sync &amp; audit packs ($19/mo or $149/yr), and Pay-As-You-Go HTTP 402 Quant Agent API.">
  <link rel="canonical" href="{canonical}">
  <link rel="icon" href="../favicon.ico" sizes="any">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="InvestLearning">
  <meta property="og:title" content="Pricing | Open Core, Quant Pro &amp; Quant Agent API | InvestLearning">
  <meta property="og:description" content="Permanent MIT Open Core ($0), Quant Pro hosted workflow ($19/mo or $149/yr), and metered 6-tool Quant Agent API with HTTP 402 / x402 support.">
  <meta property="og:url" content="{canonical}">
  <meta property="og:image" content="{og_image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="{og_image}">
  {f"{fonts_head}\n  " if fonts_head else ""}{theme_boot_script}
  <link rel="stylesheet" href="../css/editorial.css?v={css_version}">
  <script defer src="../js/funnel-telemetry.js?v={css_version}"></script>
  <script type="application/ld+json">{json.dumps(offer_ld, ensure_ascii=False)}</script>
</head>
<body>
  <header class="ed-header">
    <div class="ed-header-inner">
      <a href="index.html" class="ed-brand">
        <span class="ed-brand-mark" aria-hidden="true">{brand_mark_svg}</span>
        <span>InvestLearning</span>
      </a>
      <nav class="ed-nav" aria-label="Primary navigation">
        <a href="index.html#curriculum">Curriculum</a>
        <a href="../lab/index.html">Quant Lab</a>
        <a href="index.html#deepdives">Deep Dives</a>
        <a href="index.html#mcp">Quant MCP</a>
        <a href="pricing.html" class="active">Pricing</a>
      </nav>
      <div class="ed-header-actions">
        <a href="../index.html?lang=zh" class="ed-pill-link">中文 / EN</a>
        <button class="ed-icon-btn" id="edThemeToggle" aria-label="Toggle color theme" title="Toggle color theme"></button>
        <a href="{repo_url}" target="_blank" rel="noopener" class="ed-icon-btn" aria-label="GitHub Repository" title="GitHub Repository">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>
        </a>
        <button type="button" class="ed-icon-btn ed-mobile-menu-btn" id="edMobileMenuBtn" aria-label="Toggle navigation menu" aria-expanded="false" aria-controls="edMobileDrawer">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
        </button>
      </div>
    </div>
    <nav class="ed-mobile-drawer" id="edMobileDrawer" aria-label="Mobile navigation">
      <div class="ed-mobile-drawer-inner">
        <a href="index.html">English Hub</a>
        <a href="index.html#curriculum">Curriculum</a>
        <a href="../lab/index.html">Quant Lab</a>
        <a href="index.html#deepdives">Deep Dives</a>
        <a href="index.html#mcp">Quant MCP</a>
        <a href="pricing.html" class="active">Pricing</a>
        <a href="../index.html?lang=zh">中文主站 (Interactive App)</a>
      </div>
    </nav>
  </header>

  <main class="ed-main">
    <section class="ed-pricing-hero">
      <div>
        <div class="ed-eyebrow">TRANSPARENT OPEN-CORE MODEL</div>
        <h1>Open Core Forever. Pay Only for Hosted Sync, Audit Packs &amp; Remote Compute.</h1>
        <p>All {total_lessons} lessons, 92 open-source Jupyter notebooks, the browser Pyodide runner, live FRED macro feed, and the 6-tool local Quant MCP server remain permanently free under the MIT License.</p>
      </div>
      <div class="ed-cadence-wrap">
        <div class="ed-seg-group" role="group" aria-label="Billing cadence">
          <button class="ed-seg-btn" type="button" data-cadence="monthly">Monthly</button>
          <button class="ed-seg-btn active" type="button" data-cadence="annual">Annual</button>
        </div>
        <span class="ed-save-badge">Save 35%</span>
      </div>
    </section>

    <div class="ed-ppp-banner" id="pppBanner">
      <span><strong>Purchasing Power Parity (PPP) Regional Pricing:</strong> Eligible regions automatically receive localized PPP pricing adjustments when hosted billing opens.</span>
      <span class="tabular" id="pppStatus">USD Global Baseline</span>
    </div>

    <div class="ed-checkout-notice" id="checkoutNotice" role="status" aria-live="polite"></div>

    <section class="ed-pricing-grid" aria-label="Pricing tiers">
      <!-- Tier 1: Open Core -->
      <article class="ed-tier-card">
        <div>
          <div class="ed-tier-kicker">OPEN CORE · MIT LICENSE</div>
          <h2>Open Core</h2>
          <p class="ed-tier-desc">Complete self-paced quantitative finance curriculum, open-source notebooks, and local agent tooling with zero paywall.</p>
          <div class="ed-tier-price-row">
            <span class="ed-tier-price">$0</span>
            <span class="ed-tier-unit">/ forever</span>
          </div>
          <div class="ed-tier-note">No account required · Full MIT repository access</div>
          <ul class="ed-tier-features">
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>All {total_lessons} bilingual lessons, 10 native English deep dives &amp; 92 open-source Jupyter notebooks on GitHub</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>In-browser Pyodide WebAssembly Python runner across all {total_lessons} lessons (NumPy, Pandas, SciPy)</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Quant &amp; Crisis Lab (FRED Regime Radar, Blind Crisis Replay &amp; Client-Side Backtest)</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Live Federal Reserve Net Liquidity JSON feed &amp; embeddable widget</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Full 6-tool local Quant MCP server (<code>npx -y investlearning-mcp</code>) &amp; <code>quant-risk-auditor</code> skill</span></li>
          </ul>
        </div>
        <div class="ed-cta-row">
          <a class="ed-btn ed-tier-action" href="../index.html?lang=en" data-checkout-tier="open_core">Launch Open Platform</a>
        </div>
      </article>

      <!-- Tier 2: Quant Pro -->
      <article class="ed-tier-card featured">
        <div>
          <div class="ed-tier-kicker">HOSTED WORKFLOW · EARLY ACCESS</div>
          <h2>Quant Pro</h2>
          <p class="ed-tier-desc">Managed cloud convenience, curated institutional audit packs, hosted MCP quota, and priority maintainer support.</p>
          <div class="ed-tier-price-row">
            <span class="ed-tier-price" id="proPriceVal">$149</span>
            <span class="ed-tier-unit" id="proPriceUnit">/ year</span>
          </div>
          <div class="ed-tier-note" id="proPriceSub">Billed annually ($12.42/mo equiv.) · or $19/month</div>
          <ul class="ed-tier-features">
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Cross-device hosted progress sync, study bookmarks &amp; verified completion exports</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Curated institutional backtest audit packs &amp; quarterly macro-liquidity regime review briefs</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>5,000 monthly hosted Remote Quant MCP API calls included (zero local setup)</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Priority issue triage &amp; methodology Q&amp;A support from project maintainers</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>14-day no-questions-asked refund guarantee once billing opens</span></li>
          </ul>
        </div>
        <div class="ed-cta-row">
          <button class="ed-btn ed-btn-primary ed-tier-action" type="button" id="proCheckoutBtn" data-checkout-tier="quant_pro">Join Quant Pro Early Access</button>
        </div>
      </article>

      <!-- Tier 3: Quant Agent API -->
      <article class="ed-tier-card">
        <div>
          <div class="ed-tier-kicker">METERED · ALL 6 QUANT MCP TOOLS</div>
          <h2>Quant Agent API</h2>
          <p class="ed-tier-desc">Managed remote quantitative computation for autonomous AI agents, trading research bots, and multi-agent pipelines.</p>
          <div class="ed-tier-price-row">
            <span class="ed-tier-price" id="apiPriceVal">Pay-As-You-Go</span>
            <span class="ed-tier-unit"></span>
          </div>
          <div class="ed-tier-note" id="apiPriceSub">Prepaid credit packs from $10 · HTTP 402 &amp; x402 compatible</div>
          <ul class="ed-tier-features">
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Hosted Streamable HTTP JSON-RPC 2.0 endpoint (<code>POST /mcp</code>)</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>All 6 deterministic tools: <code>get_macro_liquidity</code>, <code>calc_kelly_position</code>, <code>calc_portfolio_risk</code>, <code>calc_option_greeks</code>, <code>run_backtest_audit</code>, and <code>run_strategy_stress_test</code></span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Prepaid Credits via <code>X-API-Key</code> + machine-to-machine HTTP 402 / x402 micropayments</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>OpenAPI 3.1 schema &amp; A2A Agent Discovery Card built in</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Or self-host identically for free under MIT from <code>mcp-server/</code></span></li>
          </ul>
        </div>
        <div class="ed-cta-row">
          <button class="ed-btn ed-tier-action" type="button" id="apiCheckoutBtn" data-checkout-tier="agent_api">Request API Early Access</button>
        </div>
      </article>
    </section>

    <section class="ed-section">
      <div class="ed-section-head">
        <h2>Open-Core Commitment &amp; Policies</h2>
        <p>Clear consumer protection terms, zero open-source bait-and-switch, and strict educational boundaries across every tier.</p>
      </div>
      <div class="ed-policy-grid">
        <div class="ed-policy-card">
          <h3>14-Day Refund Policy</h3>
          <p>All Quant Pro subscriptions and unused prepaid API credit packs include a 14-day full refund guarantee from purchase date. Cancel anytime with zero lock-in; your MIT notebooks, curriculum access, and local MCP server never expire.</p>
        </div>
        <div class="ed-policy-card">
          <h3>Self-Host Anytime Under MIT</h3>
          <p>We never paywall the open-source curriculum or notebooks. Teams requiring private or on-premise execution can self-host <code>mcp-server/</code> directly under the MIT License with optional API-key metering, or join the early-access waitlist for managed hosting.</p>
        </div>
      </div>
    </section>

    <div class="ed-disclaimer">
      <strong>Financial Risk &amp; Educational-Only Disclaimer:</strong> InvestLearning, Quant Pro materials, Jupyter notebooks, live macro telemetry, and Quant Agent API outputs are strictly for quantitative finance education, research, and software verification. Nothing sold or published here constitutes investment, financial, legal, or tax advice, nor establishes an advisory or fiduciary relationship. Trading and investing involve substantial risk of capital loss; hypothetical or backtested performance does not guarantee future results. Review our <a href="../legal/disclaimer.html">Full Disclaimer</a>, <a href="../legal/terms.html">Terms of Use</a>, and <a href="../legal/privacy.html">Privacy Policy</a>.
    </div>
  </main>

  <footer class="ed-footer">
    <div class="ed-footer-inner">
      <span>InvestLearning Contributors · MIT License</span>
      <div class="ed-footer-links">
        <a href="index.html">English Hub</a>
        <a href="pricing.html">Pricing</a>
        <a href="../widget/macro-liquidity.html">Macro Widget</a>
        <a href="../legal/disclaimer.html">Disclaimer</a>
        <a href="../legal/terms.html">Terms</a>
        <a href="../legal/privacy.html">Privacy</a>
        <a href="../llms.txt">llms.txt</a>
      </div>
    </div>
  </footer>
{theme_toggle_script}
  <script>
    (function () {{
      var state = {{
        cadence: "annual",
        currency: "USD",
        symbol: "$",
        monthly: 19,
        annual: 149,
        discountPct: 0,
        country: null
      }};

      var priceValEl = document.getElementById("proPriceVal");
      var priceUnitEl = document.getElementById("proPriceUnit");
      var priceSubEl = document.getElementById("proPriceSub");
      var pppStatusEl = document.getElementById("pppStatus");
      var noticeEl = document.getElementById("checkoutNotice");

      function formatMoney(amount) {{
        return state.symbol + (Number.isInteger(amount) ? amount : amount.toFixed(2));
      }}

      function renderPrice() {{
        if (!priceValEl || !priceUnitEl || !priceSubEl) return;
        if (state.cadence === "monthly") {{
          priceValEl.textContent = formatMoney(state.monthly);
          priceUnitEl.textContent = "/ month";
          priceSubEl.textContent = "Cancel anytime · Switch to annual (" + formatMoney(state.annual) + "/yr) to save 35%";
        }} else {{
          priceValEl.textContent = formatMoney(state.annual);
          priceUnitEl.textContent = "/ year";
          var eq = (state.annual / 12).toFixed(2);
          priceSubEl.textContent = "Billed annually (" + state.symbol + eq + "/mo equiv.) · or " + formatMoney(state.monthly) + "/month";
        }}
      }}

      document.querySelectorAll("[data-cadence]").forEach(function (btn) {{
        btn.addEventListener("click", function () {{
          state.cadence = btn.getAttribute("data-cadence") === "monthly" ? "monthly" : "annual";
          document.querySelectorAll("[data-cadence]").forEach(function (b) {{
            b.classList.toggle("active", b === btn);
          }});
          renderPrice();
        }});
      }});

      function showNotice(htmlMsg) {{
        if (!noticeEl) return;
        noticeEl.innerHTML = htmlMsg;
        noticeEl.classList.add("visible");
        noticeEl.scrollIntoView({{ behavior: "smooth", block: "nearest" }});
      }}

      function resolveCheckoutUrl(tier) {{
        var urls = window.INVEST_CHECKOUT_URLS || {{}};
        if (tier === "quant_pro") {{
          return state.cadence === "monthly" ? (urls.pro_monthly || urls.quant_pro_monthly) : (urls.pro_annual || urls.quant_pro_annual);
        }}
        if (tier === "agent_api") {{
          return urls.api_credits || urls.agent_api;
        }}
        return null;
      }}

      function handleCheckoutClick(tier) {{
        if (typeof window.investTrack === "function") {{
          window.investTrack("checkout_clicked", {{ tier: tier, cadence: state.cadence, currency: state.currency }});
        }}
        var directUrl = resolveCheckoutUrl(tier);
        if (directUrl) {{
          window.location.href = directUrl;
          return;
        }}
        var apiBase = typeof window.INVEST_BILLING_API_BASE === "string" ? window.INVEST_BILLING_API_BASE.trim() : "";
        if (apiBase) {{
          fetch(apiBase.replace(/\\/+$/, "") + "/v1/checkout/session", {{
            method: "POST",
            headers: {{ "Content-Type": "application/json" }},
            body: JSON.stringify({{ tier: tier, cadence: state.cadence }})
          }})
            .then(function (r) {{ return r.ok ? r.json() : null; }})
            .then(function (data) {{
              if (data && data.url) {{
                window.location.href = data.url;
              }} else {{
                showNotice('<strong>Early Access Waitlist:</strong> Hosted checkout is onboarding in batches. Star or follow updates on <a href="{repo_url}/issues" target="_blank" rel="noopener">GitHub</a>, or use the complete MIT Open Core and local <code>npx -y investlearning-mcp</code> today at $0.');
              }}
            }})
            .catch(function () {{
              showNotice('<strong>Hosted Billing Temporarily Unavailable:</strong> All {total_lessons} lessons, 92 notebooks, and local 6-tool Quant MCP remain immediately accessible via Open Core ($0).');
            }});
          return;
        }}
        var label = tier === "agent_api" ? "Quant Agent API" : "Quant Pro";
        showNotice('<strong>' + label + ' Early Access:</strong> Hosted cloud sync and managed API billing are opening soon. Request early access or track launch availability via <a href="{repo_url}/issues" target="_blank" rel="noopener">GitHub Discussions / Issues</a> — meanwhile, all {total_lessons} lessons, notebooks, and local <code>npx -y investlearning-mcp</code> are live today at $0 under MIT.');
      }}

      var proBtn = document.getElementById("proCheckoutBtn");
      var apiBtn = document.getElementById("apiCheckoutBtn");
      if (proBtn) proBtn.addEventListener("click", function () {{ handleCheckoutClick("quant_pro"); }});
      if (apiBtn) apiBtn.addEventListener("click", function () {{ handleCheckoutClick("agent_api"); }});

      // Optional PPP localization when Cloudflare Workers Billing API is configured
      var billingBase = typeof window.INVEST_BILLING_API_BASE === "string" ? window.INVEST_BILLING_API_BASE.trim() : "";
      if (billingBase) {{
        fetch(billingBase.replace(/\\/+$/, "") + "/v1/pricing/localized")
          .then(function (r) {{ return r.ok ? r.json() : null; }})
          .then(function (data) {{
            if (!data) return;
            if (typeof data.pro_monthly === "number") state.monthly = data.pro_monthly;
            if (typeof data.pro_annual === "number") state.annual = data.pro_annual;
            if (typeof data.currency === "string") state.currency = data.currency;
            if (typeof data.symbol === "string") state.symbol = data.symbol;
            if (typeof data.discount_pct === "number") state.discountPct = data.discount_pct;
            if (typeof data.country === "string") state.country = data.country;
            if (pppStatusEl && state.discountPct > 0) {{
              pppStatusEl.textContent = (state.country ? state.country + " · " : "") + "PPP -" + state.discountPct + "% applied";
            }}
            renderPrice();
          }})
          .catch(function () {{}});
      }}

      renderPrice();
      window.addEventListener("DOMContentLoaded", function () {{
        if (typeof window.investTrack === "function") {{
          window.investTrack("pricing_viewed", {{ cadence: state.cadence }});
        }}
      }});
    }})();
  </script>
</body>
</html>
"""
    (en_dir / "pricing.html").write_text(page_html, encoding="utf-8")
