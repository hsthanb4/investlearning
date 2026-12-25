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
  <meta name="description" content="Transparent global pricing for InvestLearning: MIT Open Core ($0), Quant Pro institutional Jupyter notebook pack ($19/mo or $149/yr), and Pay-As-You-Go HTTP 402 Quant Agent API with PPP regional discounts.">
  <link rel="canonical" href="{canonical}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="InvestLearning">
  <meta property="og:title" content="Pricing | Open Core, Quant Pro &amp; Quant Agent API | InvestLearning">
  <meta property="og:description" content="Permanent MIT Open Core ($0), Quant Pro ($19/mo or $149/yr), and metered Quant Agent API with HTTP 402 / x402 support and PPP regional pricing.">
  <meta property="og:url" content="{canonical}">
  <meta property="og:image" content="{og_image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="{og_image}">
  {fonts_head}
  {theme_boot_script}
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
        <a href="index.html">English Hub</a>
        <a href="index.html#deepdives">Deep Dives</a>
        <a href="index.html#mcp">Quant MCP</a>
        <a href="pricing.html" class="active">Pricing</a>
      </nav>
      <div class="ed-header-actions">
        <a href="../index.html?lang=en" class="ed-pill-link">Launch App</a>
        <button class="ed-icon-btn" id="edThemeToggle" aria-label="Toggle color theme" title="Toggle color theme"></button>
      </div>
    </div>
  </header>

  <main class="ed-main">
    <section class="ed-pricing-hero">
      <div>
        <div class="ed-eyebrow">TRANSPARENT GLOBAL MONETIZATION</div>
        <h1>Open Core Forever. Pay Only for Workflow Velocity &amp; Hosted Compute.</h1>
        <p>The entire {total_lessons}-lesson curriculum, browser Pyodide runner, live macro feed, embed widget, and local Quant MCP server remain free under the MIT License.</p>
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
      <span><strong>Purchasing Power Parity (PPP) Regional Pricing:</strong> Eligible countries automatically receive localized discounts via <code>GET /v1/pricing/localized</code> when checkout is active.</span>
      <span class="tabular" id="pppStatus">USD Global Baseline</span>
    </div>

    <div class="ed-checkout-notice" id="checkoutNotice" role="status" aria-live="polite"></div>

    <section class="ed-pricing-grid" aria-label="Pricing tiers">
      <!-- Tier 1: Open Core -->
      <article class="ed-tier-card">
        <div>
          <div class="ed-tier-kicker">OPEN CORE · MIT LICENSE</div>
          <h2>Open Core</h2>
          <p class="ed-tier-desc">Complete self-paced quantitative finance education and local agent tooling with zero registration wall.</p>
          <div class="ed-tier-price-row">
            <span class="ed-tier-price">$0</span>
            <span class="ed-tier-unit">/ forever</span>
          </div>
          <div class="ed-tier-note">No credit card required · Open-source repository</div>
          <ul class="ed-tier-features">
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>All {total_lessons} bilingual interactive lessons &amp; 10 native English deep dives</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>In-browser Pyodide WebAssembly Python runner (NumPy, Pandas, SciPy)</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Live Federal Reserve Net Liquidity JSON feed &amp; embeddable widget</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Local stdio Quant MCP server (<code>npx -y investlearning-mcp</code>)</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Open-source <code>quant-risk-auditor</code> Agent Skill</span></li>
          </ul>
        </div>
        <div class="ed-cta-row">
          <a class="ed-btn ed-tier-action" href="../index.html?lang=en" data-checkout-tier="open_core">Launch Open Platform</a>
        </div>
      </article>

      <!-- Tier 2: Quant Pro -->
      <article class="ed-tier-card featured">
        <div>
          <div class="ed-tier-kicker">INDIVIDUAL QUANT &amp; RESEARCHERS</div>
          <h2>Quant Pro</h2>
          <p class="ed-tier-desc">Offline institutional notebook distribution, curated audit templates, cloud sync, and hosted MCP quota.</p>
          <div class="ed-tier-price-row">
            <span class="ed-tier-price" id="proPriceVal">$149</span>
            <span class="ed-tier-unit" id="proPriceUnit">/ year</span>
          </div>
          <div class="ed-tier-note" id="proPriceSub">Billed annually ($12.42/mo equiv.) · or $19/month</div>
          <ul class="ed-tier-features">
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Downloadable institutional Jupyter notebook pack (92 notebooks: 46 problems + 46 verified solutions)</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Curated anti-lookahead backtest &amp; tail-risk audit templates</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Cross-device cloud progress sync &amp; completion export</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>5,000 monthly Remote Quant MCP API calls included</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>14-day no-questions-asked refund guarantee</span></li>
          </ul>
        </div>
        <div class="ed-cta-row">
          <button class="ed-btn ed-btn-primary ed-tier-action" type="button" id="proCheckoutBtn" data-checkout-tier="quant_pro">Get Quant Pro</button>
        </div>
      </article>

      <!-- Tier 3: Quant Agent API -->
      <article class="ed-tier-card">
        <div>
          <div class="ed-tier-kicker">METERED · HTTP 402 / x402</div>
          <h2>Quant Agent API</h2>
          <p class="ed-tier-desc">Deterministic remote quantitative computation for autonomous AI agents, bots, and multi-agent pipelines.</p>
          <div class="ed-tier-price-row">
            <span class="ed-tier-price" id="apiPriceVal">Pay-As-You-Go</span>
            <span class="ed-tier-unit"></span>
          </div>
          <div class="ed-tier-note" id="apiPriceSub">Prepaid credit packs from $10 · HTTP 402 &amp; x402 compatible</div>
          <ul class="ed-tier-features">
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Hosted Streamable HTTP JSON-RPC 2.0 endpoint (<code>POST /mcp</code>)</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Metered <code>run_backtest_audit</code>, <code>calc_portfolio_risk</code>, <code>calc_option_greeks</code>, and <code>get_macro_liquidity</code></span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>Prepaid Credits via <code>X-API-Key</code> + machine-to-machine HTTP 402 / x402 micropayments</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>OpenAPI 3.1 spec &amp; A2A Agent Discovery Card built in</span></li>
            <li><span class="ed-check-mark" aria-hidden="true"></span><span>PPP regional credit adjustment via <code>GET /v1/pricing/localized</code></span></li>
          </ul>
        </div>
        <div class="ed-cta-row">
          <button class="ed-btn ed-tier-action" type="button" id="apiCheckoutBtn" data-checkout-tier="agent_api">Purchase API Credits</button>
        </div>
      </article>
    </section>

    <section class="ed-section">
      <div class="ed-section-head">
        <h2>Billing Policies &amp; Compliance</h2>
        <p>Clear consumer protection terms and strict educational-only boundaries across every tier.</p>
      </div>
      <div class="ed-policy-grid">
        <div class="ed-policy-card">
          <h3>14-Day Refund Policy</h3>
          <p>All Quant Pro subscriptions and unused prepaid API credit packs include a 14-day full refund guarantee from purchase date. Cancel anytime with zero lock-in; your local MIT notebooks and Open Core access never expire.</p>
        </div>
        <div class="ed-policy-card">
          <h3>Billing API &amp; Self-Hosted Compatibility</h3>
          <p>Pricing and checkout buttons integrate directly with Cloudflare Workers Billing API endpoints (<code>window.INVEST_BILLING_API_BASE</code> &amp; <code>window.INVEST_CHECKOUT_URLS</code>). Teams requiring on-premise compliance can self-host <code>mcp-server/</code> under MIT with <code>REQUIRE_API_KEY=true</code>.</p>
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

      function showNotice(msg) {{
        if (!noticeEl) return;
        noticeEl.textContent = msg;
        noticeEl.classList.add("visible");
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
          fetch(apiBase.replace(/\/+$/, "") + "/v1/checkout/session", {{
            method: "POST",
            headers: {{ "Content-Type": "application/json" }},
            body: JSON.stringify({{ tier: tier, cadence: state.cadence }})
          }})
            .then(function (r) {{ return r.ok ? r.json() : null; }})
            .then(function (data) {{
              if (data && data.url) {{
                window.location.href = data.url;
              }} else {{
                showNotice("Hosted checkout is currently initializing. Meanwhile, clone the MIT repository or run npx -y investlearning-mcp locally at $0.");
              }}
            }})
            .catch(function () {{
              showNotice("Checkout service unreachable right now. All 46 lessons and local Quant MCP remain immediately accessible via Open Core ($0).");
            }});
          return;
        }}
        showNotice("Hosted checkout opens as soon as your deployment configures window.INVEST_CHECKOUT_URLS or window.INVEST_BILLING_API_BASE. Open Core ($0 MIT) and local npx -y investlearning-mcp are live today.");
      }}

      var proBtn = document.getElementById("proCheckoutBtn");
      var apiBtn = document.getElementById("apiCheckoutBtn");
      if (proBtn) proBtn.addEventListener("click", function () {{ handleCheckoutClick("quant_pro"); }});
      if (apiBtn) apiBtn.addEventListener("click", function () {{ handleCheckoutClick("agent_api"); }});

      // Optional PPP localization when Cloudflare Workers Billing API is configured
      var billingBase = typeof window.INVEST_BILLING_API_BASE === "string" ? window.INVEST_BILLING_API_BASE.trim() : "";
      if (billingBase) {{
        fetch(billingBase.replace(/\/+$/, "") + "/v1/pricing/localized")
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
