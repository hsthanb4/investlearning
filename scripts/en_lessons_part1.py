"""
Flagship Native English Quantitative Finance Deep-Dive Lessons (Modules 01-05).
"""

from __future__ import annotations

from typing import Any

EN_LESSONS_PART1: list[dict[str, Any]] = [
    {
        "id": "m01_l01",
        "module_num": "01",
        "module_title": "Macroeconomics & Liquidity Cycles",
        "title": "Federal Reserve Balance Sheet & Net Liquidity Transmission",
        "subtitle": "Decomposing WALCL - TGA - ON RRP, bank reserve impulses, and discount-rate transmission into risk assets.",
        "reading_time": "18 min read",
        "difficulty": "Foundational Macro Quant",
        "summary": "Headline Federal Reserve total assets (WALCL) routinely mislead equity allocators. True dollar funding liquidity reaching commercial banks and risk markets equals Total Assets minus the Treasury General Account (TGA) and the Overnight Reverse Repo Facility (ON RRP).",
        "objectives": [
            "Derive the Federal Reserve H.4.1 balance-sheet identity linking total assets (WALCL) to commercial bank reserves via TGA and ON RRP.",
            "Measure the 4-week Net Liquidity Impulse and distinguish QT-induced reserve drainage from ON RRP buffer absorption.",
            "Map Net Liquidity regimes to systematic risk-asset exposure bands and cross-verify live macro telemetry via Quant MCP.",
        ],
        "sections": [
            {
                "heading": "1. The H.4.1 Accounting Identity: Why Headline QE/QT Misleads",
                "body_html": (
                    "<p>Every dollar on the asset side of the Federal Reserve's System Open Market Account (SOMA)—primarily Treasury securities and agency MBS—must be matched by a liability. "
                    "For equity and credit markets, however, not all central bank liabilities provide market-clearing funding. Two major non-bank liability accounts sterilize base money before it reaches dealer balance sheets: "
                    "the <strong>U.S. Treasury General Account (TGA, FRED: WTREGEN)</strong> and the <strong>Overnight Reverse Repo Facility (ON RRP, FRED: RRPONTSYD)</strong>.</p>"
                    "<div class='ed-math-box'>$$\\text{Net Liquidity}_t = \\text{WALCL}_t - \\text{TGA}_t - \\text{ON RRP}_t \\approx \\text{Bank Reserves}_t + \\text{Currency in Circulation}_t$$</div>"
                    "<p>When the U.S. Treasury issues bills and builds up cash inside the TGA without immediately spending it, private-sector cash moves out of commercial bank deposits and into the Fed's government checking account—mechanically draining bank reserves one-for-one. "
                    "Conversely, when money-market funds pull cash out of the ON RRP facility to absorb new Treasury bill supply, that drain is buffered by idle ON RRP balances rather than bank reserves.</p>"
                ),
            },
            {
                "heading": "2. Liquidity Impulse & Valuation Multiple Transmission",
                "body_html": (
                    "<p>Risk assets respond less to the static level of Net Liquidity than to its <strong>rate of change (impulse)</strong> over 4-week and 13-week windows. "
                    "Dealer balance-sheet capacity, repo haircuts, and equity risk premia adjust directly to reserve availability:</p>"
                    "<div class='ed-math-box'>$$I_{4w}(t) = \\frac{\\text{NL}_t - \\text{NL}_{t-4}}{\\text{NL}_{t-4}} \\times 100\\%, \\qquad \\Delta \\text{Reserves}_t \\approx \\Delta \\text{WALCL}_t - \\Delta \\text{TGA}_t - \\Delta \\text{RRP}_t$$</div>"
                    "<table class='ed-table'>"
                    "<thead><tr><th>Net Liquidity Regime</th><th>4-Week Impulse</th><th>Reserve Mechanics</th><th>Risk Posture Guideline</th></tr></thead>"
                    "<tbody>"
                    "<tr><td><strong>Expansion</strong></td><td class='tabular'>&gt; +1.0%</td><td>TGA drawdown or ON RRP release outpaces QT</td><td>Constructive equity beta (75%–90%)</td></tr>"
                    "<tr><td><strong>Neutral / Churn</strong></td><td class='tabular'>-1.0% to +1.0%</td><td>QT offset by gradual facility drainage</td><td>Balanced core allocation (50%–60%)</td></tr>"
                    "<tr><td><strong>Drainage / Stress</strong></td><td class='tabular'>&lt; -1.0%</td><td>TGA rebuild + QT after ON RRP approaches zero</td><td>Defensive posture (&le; 35% + T-bills)</td></tr>"
                    "</tbody></table>"
                ),
            },
            {
                "heading": "3. Regime Failure Modes & Reserve Scarcity Thresholds",
                "body_html": (
                    "<p>Liquidity models fail when treated as mechanical crystal balls rather than conditional risk filters. Two structural constraints matter most in practice: "
                    "first, once ON RRP approaches depletion (near zero), every subsequent dollar of Treasury TGA rebuild or QT hits commercial bank reserves directly—creating nonlinear funding stress around corporate tax dates and quarter-end GSIB surcharges. "
                    "Second, Net Liquidity operates primarily on the <em>valuation denominator</em> (real rates and risk premia); sharp earnings recessions can compress equities even while reserves stabilize.</p>"
                ),
            },
        ],
        "python_title": "Net Liquidity Impulse & Regime Allocation Model",
        "python_code": """import numpy as np

# Weekly H.4.1 balance-sheet snapshots ($ billions): WALCL, TGA, ON_RRP
weeks = ["W-4", "W-3", "W-2", "W-1", "W0"]
walcl = np.array([6860.0, 6835.0, 6805.0, 6772.0, 6743.1])  # Steady QT runoff
tga   = np.array([ 820.0,  840.0,  855.0,  860.0,  867.5])  # Treasury cash rebuild
rrp   = np.array([ 195.8,  132.0,   74.0,   28.0,    2.6])  # ON RRP buffer draining

net_liq = walcl - tga - rrp
impulse_4w = (net_liq[-1] - net_liq[0]) / net_liq[0] * 100.0

def classify_regime(imp_pct: float) -> tuple[str, float]:
    if imp_pct >= 1.0:
        return "EXPANSION", 0.85
    if imp_pct <= -1.0:
        return "DRAINAGE", 0.30
    return "NEUTRAL", 0.55

regime, target_beta = classify_regime(float(impulse_4w))
print(f"Latest Net Liquidity : ${net_liq[-1]:,.1f}B (4W ago: ${net_liq[0]:,.1f}B)")
print(f"QT Asset Runoff (4W) : ${walcl[-1] - walcl[0]:+.1f}B")
print(f"ON RRP Offset (4W)   : ${-(rrp[-1] - rrp[0]):+.1f}B")
print(f"4W Liquidity Impulse : {impulse_4w:+.2f}% -> Regime: {regime} (Target Equity Beta: {target_beta:.0%})")

# Verify accounting identity and RRP offset dynamics
assert np.allclose(net_liq, walcl - tga - rrp), "Net liquidity identity violated"
assert abs(net_liq[-1] - 5873.0) < 1e-6, f"Unexpected latest net liquidity: {net_liq[-1]}"
assert net_liq[-1] > net_liq[0], "RRP drain should have offset QT and TGA rebuild here"
assert regime == "NEUTRAL" and 0.50 <= target_beta <= 0.60
print("All Federal Reserve Net Liquidity assertions passed.")
""",
        "qa": [
            {
                "q": "Why did U.S. equities rally strongly in 2023 despite roughly $1 trillion of Federal Reserve Quantitative Tightening (QT)?",
                "a": "Although headline WALCL shrank under QT, money-market funds rotated over $1.5 trillion out of the ON RRP facility into higher-yielding Treasury bills. Because ON RRP carries a minus sign in Net Liquidity = WALCL - TGA - ON RRP, the rapid decline in ON RRP injected reserves back into the banking system faster than QT drained them, keeping Net Liquidity flat-to-rising.",
            },
            {
                "q": "Why does a TGA rebuild become far more dangerous once ON RRP approaches zero?",
                "a": "When ON RRP is large, Treasury bill issuance attracts money-market funds out of ON RRP, leaving bank reserves untouched. Once ON RRP is nearly exhausted, primary dealers and non-bank buyers must fund Treasury settlements by drawing down commercial bank deposits, causing a direct 1:1 drain in bank reserves and pushing SOFR spreads above IORB.",
            },
            {
                "q": "How should a quantitative portfolio combine Net Liquidity with credit spreads or the yield curve?",
                "a": "Net Liquidity measures the supply of high-powered dollar reserves (funding conditions), whereas high-yield credit spreads and the 10Y-2Y curve measure default stress and real-economy growth expectations. Combining a positive 4-week liquidity impulse with contained credit spreads filters out false rallies during credit crunches.",
            },
        ],
        "mcp_tool": "get_macro_liquidity",
        "mcp_note": "Query the live Federal Reserve H.4.1 snapshot directly from the InvestLearning Quant MCP Server.",
        "mcp_payload": {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "tools/call",
            "params": {"name": "get_macro_liquidity", "arguments": {}},
        },
    },
    {
        "id": "m02_l01",
        "module_num": "02",
        "module_title": "Market Microstructure & Order Flow",
        "title": "Limit Order Book Microstructure, Market Impact & Kyle's Lambda",
        "subtitle": "Price-time priority matching, volume-weighted Micro-Price, Kyle's Lambda, and square-root market impact.",
        "reading_time": "17 min read",
        "difficulty": "Microstructure Quant",
        "summary": "Every market price emerges from a continuous double auction inside a Limit Order Book (LOB). Understanding queue priority, Micro-Price imbalance, Kyle's Lambda, and the square-root market impact law separates viable live alpha from backtests destroyed by slippage.",
        "objectives": [
            "Compute mid-price, bid-ask spread, and volume-weighted Micro-Price from multi-level LOB snapshots.",
            "Estimate Kyle's Lambda from signed order flow and quantify permanent versus temporary execution impact.",
            "Apply the Square-Root Market Impact Law to bound trade size relative to average daily volume (ADV).",
        ],
        "sections": [
            {
                "heading": "1. Continuous Double Auction & Volume-Weighted Micro-Price",
                "body_html": (
                    "<p>Standard OHLC bars compress thousands of quote revisions into four numbers, hiding liquidity asymmetry at the top of the book. "
                    "When best-bid depth $V_b$ heavily outweighs best-ask depth $V_a$, the simple mid-price $P_{\\text{mid}} = \\frac{1}{2}(P_b + P_a)$ understates the true short-horizon clearing price. "
                    "The volume-weighted <strong>Micro-Price</strong> shifts toward the thinner side of the book where aggressive fills will clear first:</p>"
                    "<div class='ed-math-box'>$$P_{\\text{micro}} = \\frac{V_b P_a + V_a P_b}{V_b + V_a} = P_{\\text{mid}} + \\frac{P_a - P_b}{2} \\cdot \\frac{V_b - V_a}{V_b + V_a}$$</div>"
                    "<p>Notice the counter-intuitive weighting: the ask price $P_a$ is weighted by <em>bid</em> volume $V_b$. Thick bid queues push expected next-tick transaction prices closer to the ask.</p>"
                ),
            },
            {
                "heading": "2. Kyle's Lambda & The Square-Root Law of Market Impact",
                "body_html": (
                    "<p>In Albert Kyle's (1985) continuous-auction equilibrium, market makers widen prices linearly with unexpected net signed order flow $\\Delta Q$ to protect against informed traders:</p>"
                    "<div class='ed-math-box'>$$\\Delta P = \\lambda \\cdot \\Delta Q + \\varepsilon, \\qquad \\text{Impact}(Q) \\approx Y \\cdot \\sigma_d \\cdot \\sqrt{\\frac{Q}{\\text{ADV}}}$$</div>"
                    "<p>Here $\\lambda$ (Kyle's Lambda) measures illiquidity in dollars per share of order imbalance, while empirical institutional meta-order execution obeys the concave <strong>Square-Root Law</strong>: "
                    "execution cost scales with daily volatility $\\sigma_d$, a dimensionless microstructure constant $Y \\in [0.5, 1.0]$, and the square root of participation rate $Q / \\text{ADV}$. "
                    "Doubling a parent order's size increases slippage per share by $\\sqrt{2} \\approx 1.41\\times$ and total dollar impact cost by $2\\sqrt{2} \\approx 2.83\\times$.</p>"
                ),
            },
            {
                "heading": "3. Spoofing, Adverse Selection & Execution Discipline",
                "body_html": (
                    "<p>Passive limit orders earn the bid-ask spread only at the cost of <strong>adverse selection</strong>: your resting bid fills immediately when informed sellers sweep the book ahead of negative news, but sits unfilled when prices rally. "
                    "Similarly, oversized resting bids placed two ticks below the touch and canceled before execution (spoofing) artificially skew static depth ratios. "
                    "Production execution engines therefore measure <em>realized</em> Order Flow Imbalance (OFI) across quote updates and cap per-bar participation at 5%–10% of volume using TWAP/VWAP schedules.</p>"
                ),
            },
        ],
        "python_title": "LOB Matching, Micro-Price, Kyle's Lambda & Square-Root Impact",
        "python_code": """import numpy as np

# 1. Top-of-book Micro-Price vs Mid-Price
best_bid, bid_vol = 100.00, 4200
best_ask, ask_vol = 100.04,  800
mid_price = 0.5 * (best_bid + best_ask)
micro_price = (bid_vol * best_ask + ask_vol * best_bid) / (bid_vol + ask_vol)
imbalance = (bid_vol - ask_vol) / (bid_vol + ask_vol)

# 2. Estimate Kyle's Lambda via OLS on signed order flow (shares -> price change)
rng = np.random.default_rng(7)
signed_flow = rng.normal(0.0, 5000.0, size=400)
true_lambda = 1.8e-5  # $0.018 per 1,000 net shares
delta_p = true_lambda * signed_flow + rng.normal(0.0, 0.015, size=400)
est_lambda = float(np.dot(signed_flow, delta_p) / np.dot(signed_flow, signed_flow))

# 3. Square-Root Law execution impact across participation rates
sigma_daily = 0.022   # 2.2% daily vol
adv_shares = 2_000_000
Y = 0.70
order_sizes = np.array([20_000, 100_000, 400_000])
impact_bps = Y * sigma_daily * np.sqrt(order_sizes / adv_shares) * 10_000

print(f"Mid-Price: ${mid_price:.4f} | Micro-Price: ${micro_price:.4f} (Imbalance: {imbalance:+.2f})")
print(f"Estimated Kyle's Lambda: {est_lambda:.2e} $/share (True: {true_lambda:.2e})")
for q, bps in zip(order_sizes, impact_bps):
    print(f"  Order {q:>7,} sh ({q/adv_shares:>5.1%} ADV) -> Est. Impact: {bps:5.1f} bps")

assert best_bid < mid_price < micro_price < best_ask, "Thick bid must push Micro-Price above mid"
assert abs(est_lambda - true_lambda) / true_lambda < 0.15, "Kyle's Lambda OLS estimate drifted"
assert np.all(np.diff(impact_bps) > 0) and impact_bps[1] / impact_bps[0] < 5.0, "Impact must be concave"
print("All LOB microstructure and market impact assertions passed.")
""",
        "qa": [
            {
                "q": "Why does Micro-Price weight the ask price by bid volume rather than ask volume?",
                "a": "A heavy bid queue relative to a thin ask queue means resting buy demand is much harder to exhaust than resting sell supply. The ask level is therefore far more likely to be lifted next, pulling the fair clearing price toward the ask.",
            },
            {
                "q": "How do permanent and temporary market impact differ during a multi-hour institutional TWAP execution?",
                "a": "Temporary impact reflects localized order-book depletion around the immediate fill and reverts after execution pauses. Permanent impact reflects information revealed by your order flow; it shifts the equilibrium mid-price persistently and cannot be recovered by slowing down indefinitely.",
            },
            {
                "q": "Why do high-Sharpe backtests in small-cap equities frequently collapse in live trading?",
                "a": "Small-cap stocks exhibit both high daily volatility (sigma) and thin ADV, making Kyle's Lambda and Square-Root impact enormous. Once realistic 15–40 bps round-trip slippage and 5%–10% bar-volume participation caps are enforced, high-turnover alpha vanishes.",
            },
        ],
        "mcp_tool": "run_backtest_audit",
        "mcp_note": "Stress-test how realistic slippage and commission bps erode a strategy's equity curve.",
        "mcp_payload": {
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/call",
            "params": {
                "name": "run_backtest_audit",
                "arguments": {
                    "prices": [100, 101.2, 100.8, 102.5, 103.1, 102.0, 104.4],
                    "signals": [1, 1, 0, 1, 1, 0, 1],
                    "commission_bps": 5,
                    "slippage_bps": 12,
                },
            },
        },
    },
    {
        "id": "m03_l01",
        "module_num": "03",
        "module_title": "Fundamental Analysis & Valuation",
        "title": "ROIC, DuPont Decomposition & DCF Valuation Safety Margin",
        "subtitle": "Separating operating moats from financial leverage and inverting market prices via two-stage FCFF DCF.",
        "reading_time": "20 min read",
        "difficulty": "Fundamental Quant",
        "summary": "High headline ROE can disguise fragile debt leverage, and rapid revenue growth destroys shareholder value whenever Return on Invested Capital (ROIC) sits below WACC. Pairing five-factor DuPont diagnostics with two-stage FCFF DCF and a 25%–30% margin of safety anchors intrinsic value rigorously.",
        "objectives": [
            "Decompose ROE using the five-factor DuPont identity to isolate tax burden, interest burden, EBIT margin, asset turnover, and leverage.",
            "Quantify economic moats through the ROIC - WACC Economic Value Added (EVA) spread and reinvestment rate.",
            "Build a two-stage FCFF Discounted Cash Flow model with WACC/terminal-growth sensitivity and margin-of-safety bounds.",
        ],
        "sections": [
            {
                "heading": "1. Five-Factor DuPont Identity: Quality vs. Leverage Illusion",
                "body_html": (
                    "<p>Two firms reporting an identical 20% Return on Equity can possess completely opposite risk profiles. "
                    "Five-factor DuPont decomposition breaks ROE into operating efficiency, capital intensity, financing burden, and tax effects:</p>"
                    "<div class='ed-math-box'>$$\\text{ROE} = \\underbrace{\\frac{\\text{NI}}{\\text{EBT}}}_{\\text{Tax Burden}} \\times \\underbrace{\\frac{\\text{EBT}}{\\text{EBIT}}}_{\\text{Interest Burden}} \\times \\underbrace{\\frac{\\text{EBIT}}{\\text{Revenue}}}_{\\text{Operating Margin}} \\times \\underbrace{\\frac{\\text{Revenue}}{\\text{Assets}}}_{\\text{Asset Turnover}} \\times \\underbrace{\\frac{\\text{Assets}}{\\text{Equity}}}_{\\text{Equity Multiplier}}$$</div>"
                    "<p>When ROE expansion is driven primarily by a rising equity multiplier while operating margins and cash conversion deteriorate, equity holders face nonlinear downside during credit tightening.</p>"
                ),
            },
            {
                "heading": "2. ROIC, WACC & Intrinsic Value Creation",
                "body_html": (
                    "<p>Because ROE is sensitive to capital structure, institutional analysts evaluate operating moat strength using unlevered <strong>Return on Invested Capital (ROIC)</strong> compared against <strong>WACC</strong>:</p>"
                    "<div class='ed-math-box'>$$\\text{ROIC} = \\frac{\\text{NOPAT}}{\\text{Invested Capital}} = \\frac{\\text{EBIT}(1 - \\tau)}{\\text{Total Debt} + \\text{Equity} - \\text{Excess Cash}}, \\qquad \\text{EVA} = (\\text{ROIC} - \\text{WACC}) \\times \\text{IC}$$</div>"
                    "<p>Growth creates intrinsic value <em>if and only if</em> incremental $\\text{ROIC} > \\text{WACC}$. In a two-stage Free Cash Flow to the Firm (FCFF) valuation, enterprise value discounts explicit cash flows plus a Gordon Growth terminal value ($g < \\text{WACC}$):</p>"
                    "<div class='ed-math-box'>$$\\text{EV} = \\sum_{t=1}^{N} \\frac{\\text{FCFF}_t}{(1 + \\text{WACC})^t} + \\frac{\\text{FCFF}_N (1 + g)}{(\\text{WACC} - g)(1 + \\text{WACC})^N}$$</div>"
                ),
            },
            {
                "heading": "3. Reverse DCF & Margin of Safety Discipline",
                "body_html": (
                    "<p>Point-estimate DCF targets are hypersensitive to small changes in WACC and terminal growth $g$: a 100 bps rise in WACC can cut fair value by 15%–25% for long-duration compounders. "
                    "Rather than treating a single spreadsheet cell as truth, compute a <strong>WACC &times; terminal-growth sensitivity matrix</strong> and invert the current market price (Reverse DCF) to check whether market-implied growth is physically achievable. "
                    "Require a 25%–30% Margin of Safety below conservative intrinsic value before allocating core capital.</p>"
                ),
            },
        ],
        "python_title": "Five-Factor DuPont, ROIC-WACC Spread & Two-Stage FCFF DCF",
        "python_code": """import numpy as np

# 1. Five-Factor DuPont Verification ($M)
revenue, ebit, ebt, net_income = 1200.0, 264.0, 240.0, 187.2
assets, equity, debt, excess_cash = 960.0, 480.0, 260.0, 140.0
tax_rate = 1.0 - net_income / ebt

dupont_roe = (
    (net_income / ebt)
    * (ebt / ebit)
    * (ebit / revenue)
    * (revenue / assets)
    * (assets / equity)
)
direct_roe = net_income / equity

# 2. ROIC vs WACC (EVA Spread)
nopat = ebit * (1.0 - tax_rate)
invested_capital = debt + equity - excess_cash
roic = nopat / invested_capital
wacc = 0.085
eva = (roic - wacc) * invested_capital

# 3. Two-Stage FCFF DCF + Sensitivity Matrix
def dcf_equity_per_share(fcff0: float, g_stage1: float, wacc_r: float, g_term: float,
                         net_debt: float, shares: float, years: int = 5) -> float:
    assert wacc_r > g_term, "WACC must strictly exceed terminal growth"
    fcffs = np.array([fcff0 * ((1.0 + g_stage1) ** t) for t in range(1, years + 1)])
    disc = np.array([(1.0 + wacc_r) ** t for t in range(1, years + 1)])
    tv = fcffs[-1] * (1.0 + g_term) / (wacc_r - g_term)
    ev = float(np.sum(fcffs / disc) + tv / disc[-1])
    return (ev - net_debt) / shares

fair_val = dcf_equity_per_share(160.0, 0.12, wacc, 0.03, debt - excess_cash, shares=100.0)
market_price = 32.50
margin_of_safety = (fair_val - market_price) / fair_val

print(f"DuPont ROE: {dupont_roe:.2%} (Direct: {direct_roe:.2%}) | ROIC: {roic:.2%} vs WACC: {wacc:.2%} -> EVA: ${eva:.1f}M")
print(f"Base DCF Value/Share: ${fair_val:.2f} | Market: ${market_price:.2f} | Margin of Safety: {margin_of_safety:.1%}")
for w_test in [0.075, 0.085, 0.095]:
    vals = [dcf_equity_per_share(160.0, 0.12, w_test, gt, debt - excess_cash, 100.0) for gt in [0.02, 0.03, 0.04]]
    print(f"  WACC {w_test:.1%}: g=2% ${vals[0]:5.2f} | g=3% ${vals[1]:5.2f} | g=4% ${vals[2]:5.2f}")

assert abs(dupont_roe - direct_roe) < 1e-12, "Five-factor DuPont identity failed"
assert roic > wacc and eva > 0, "Expected positive economic moat spread"
assert dcf_equity_per_share(160.0, 0.12, 0.095, 0.03, 120.0, 100.0) < fair_val, "Higher WACC must lower DCF value"
assert margin_of_safety > 0.15, "Expected meaningful valuation buffer"
print("All DuPont, ROIC-WACC, and DCF sensitivity assertions passed.")
""",
        "qa": [
            {
                "q": "Why can a fast-growing company with 25% annual revenue growth still destroy shareholder value?",
                "a": "If expanding revenue requires heavy working capital and CapEx such that incremental ROIC is 6% while WACC is 9%, every new dollar reinvested carries a negative net present value (EVA < 0). Growth amplifies value only when ROIC exceeds WACC.",
            },
            {
                "q": "Why should excess cash be subtracted from Total Debt + Equity when computing Invested Capital?",
                "a": "Excess cash sits outside core operating assets and earns a low money-market yield. Leaving idle cash inside the Invested Capital denominator artificially depresses measured ROIC of cash-rich moat businesses and conflates capital allocation with operating efficiency.",
            },
            {
                "q": "Why is terminal value typically 60%–80% of total DCF enterprise value, and how do analysts guard against abuse?",
                "a": "Because a going concern generates cash flows far beyond year 5. Analysts bound abuse by capping terminal growth g at or below long-run nominal GDP (2%–3.5%), cross-checking the implied terminal EV/EBITDA exit multiple against historical sector medians, and running a WACC x g sensitivity grid.",
            },
        ],
        "mcp_tool": "calc_portfolio_risk",
        "mcp_note": "Evaluate drawdown and risk-adjusted returns of a concentrated fundamental value portfolio.",
        "mcp_payload": {
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {
                "name": "calc_portfolio_risk",
                "arguments": {
                    "returns": [0.014, -0.008, 0.019, 0.005, -0.016, 0.022, 0.009, -0.004],
                    "periods_per_year": 12,
                    "risk_free_rate": 0.04,
                },
            },
        },
    },
    {
        "id": "m04_l01",
        "module_num": "04",
        "module_title": "Price Action & Quantitative Technicals",
        "title": "Market Structure, Stan Weinstein Stage Analysis & Breakout-Pullback Execution",
        "subtitle": "Formalizing swing topology (BOS/CHoCH), four-stage trend transitions, and asymmetric risk-unit execution.",
        "reading_time": "16 min read",
        "difficulty": "Systematic Technical",
        "summary": "Discretionary chart reading fails when rules shift after the fact. Encoding Stan Weinstein's 4-stage market cycle alongside explicit swing-high/swing-low Break of Structure (BOS) and Change of Character (CHoCH) rules turns price action into a testable, causal state machine.",
        "objectives": [
            "Classify market regimes deterministically into Stage 1 (Basing), Stage 2 (Advancing), Stage 3 (Topping), and Stage 4 (Declining).",
            "Distinguish causal Break of Structure (BOS) trend continuation from Change of Character (CHoCH) trend invalidation.",
            "Execute Stage 2 breakout-pullback entries with ATR-normalized stops and strict 1R/2R/3R risk-unit sizing.",
        ],
        "sections": [
            {
                "heading": "1. Stan Weinstein's Four-Stage Cycle & Causal Slope Filter",
                "body_html": (
                    "<p>Before looking for an intraday or daily trigger, institutional trend systems classify the primary regime using price relative to a long-horizon moving average (typically the 30-week or 150-day SMA, $M_t$) and the <strong>slope</strong> of that moving average ($s_t = (M_t - M_{t-k}) / M_{t-k}$):</p>"
                    "<table class='ed-table'>"
                    "<thead><tr><th>Stage</th><th>Price vs. 150D MA</th><th>MA Slope</th><th>Tactical Mandate</th></tr></thead>"
                    "<tbody>"
                    "<tr><td><strong>Stage 1 · Basing</strong></td><td>Oscillating around flat MA</td><td>Flat (&approx; 0)</td><td>Watchlist only; wait for volume breakout</td></tr>"
                    "<tr><td><strong>Stage 2 · Advancing</strong></td><td>Strictly above rising MA</td><td>Positive (&gt; 0)</td><td>Long-only breakouts &amp; higher-low pullbacks</td></tr>"
                    "<tr><td><strong>Stage 3 · Topping</strong></td><td>Churning across flattening MA</td><td>Rolling over</td><td>Tighten trailing stops; prohibit new longs</td></tr>"
                    "<tr><td><strong>Stage 4 · Declining</strong></td><td>Below falling MA</td><td>Negative (&lt; 0)</td><td>Cash or short bias; zero knife-catching</td></tr>"
                    "</tbody></table>"
                ),
            },
            {
                "heading": "2. Swing Topology: BOS vs. CHoCH Without Lookahead",
                "body_html": (
                    "<p>A confirmed swing pivot using window $w$ can only be recognized at bar $t + w$ (never at bar $t$) to avoid lookahead bias. "
                    "In a Stage 2 uptrend, a closing candle above the prior confirmed swing high $H_{\\text{prev}}$ prints a <strong>Break of Structure (BOS)</strong>, validating continuation. "
                    "Conversely, a closing breakdown below the most recent protected higher low $L_{\\text{prot}}$ prints a <strong>Change of Character (CHoCH)</strong>, invalidating the trend thesis immediately.</p>"
                    "<div class='ed-math-box'>$$\\text{Position Size (Shares)} = \\left\\lfloor \\frac{\\text{Equity} \\times r_{\\max}}{P_{\\text{entry}} - P_{\\text{stop}}} \\right\\rfloor, \\qquad P_{\\text{stop}} = \\min\\left(L_{\\text{prot}},\\; P_{\\text{entry}} - 1.5 \\cdot \\text{ATR}_{14}\\right)$$</div>"
                ),
            },
            {
                "heading": "3. Breakout-Pullback Geometry & Liquidity Traps",
                "body_html": (
                    "<p>Chasing extended breakouts far above the 20-day mean exposes traders to mean-reversion whipsaws and oversized stop distances. "
                    "Higher expectancy comes from entering either on the initial high-volume Stage 1 &rarr; Stage 2 breakout (relative volume $\\ge 1.5\\times$) or on the subsequent <strong>low-volume pullback</strong> that retests the broken resistance level (polarity flip) while holding above the rising moving average.</p>"
                ),
            },
        ],
        "python_title": "Weinstein Stage Classifier & Breakout-Pullback Risk-Unit Engine",
        "python_code": """import numpy as np

# Synthetic 220-day series: Stage 1 base -> Stage 2 breakout & pullback -> Stage 3/4 rollover
rng = np.random.default_rng(11)
base = 50.0 + rng.normal(0.0, 0.8, 90)
trend = np.linspace(52.0, 82.0, 80) + np.sin(np.linspace(0, 5 * np.pi, 80)) * 2.2
top_decline = np.linspace(81.0, 58.0, 50) + rng.normal(0.0, 0.9, 50)
close = np.concatenate([base, trend, top_decline])

ma_win = 40
ma = np.convolve(close, np.ones(ma_win) / ma_win, mode="valid")
# Align indices: ma[i] corresponds to close[i + ma_win - 1]
stages = []
for i in range(10, len(ma)):
    px = close[i + ma_win - 1]
    slope = (ma[i] - ma[i - 10]) / ma[i - 10]
    if px > ma[i] and slope > 0.008:
        stages.append(2)
    elif px < ma[i] and slope < -0.008:
        stages.append(4)
    elif slope >= 0:
        stages.append(1)
    else:
        stages.append(3)

stages = np.array(stages)

# Position sizing for a Stage 2 breakout-pullback entry
equity, risk_pct = 100_000.0, 0.015
entry_px, stop_px = 54.50, 51.20
risk_per_share = entry_px - stop_px
shares = int((equity * risk_pct) // risk_per_share)
target_2r = entry_px + 2.0 * risk_per_share

print(f"Stage counts -> S1: {(stages==1).sum()} | S2: {(stages==2).sum()} | S3: {(stages==3).sum()} | S4: {(stages==4).sum()}")
print(f"Breakout-Pullback Sizing -> Risk: ${equity*risk_pct:,.0f} | Shares: {shares} | Stop: ${stop_px:.2f} | 2R Target: ${target_2r:.2f}")

assert (stages == 2).sum() > 40, "Must detect sustained Stage 2 advancing regime"
assert (stages == 4).sum() > 15, "Must detect Stage 4 declining regime"
assert shares * risk_per_share <= equity * risk_pct, "Dollar risk must never exceed max risk budget"
assert abs(target_2r - 61.10) < 1e-6
print("All Stage Analysis and Breakout-Pullback assertions passed.")
""",
        "qa": [
            {
                "q": "Why does identifying swing pivots with a symmetric 5-bar window introduce lookahead bias if stamped on bar t?",
                "a": "To know that bar t is higher than the next 5 bars (t+1..t+5), you must wait until bar t+5 closes. Any backtest that places an entry or stop at bar t using a pivot confirmed at t+5 leaks future prices and dramatically inflates simulated Sharpe.",
            },
            {
                "q": "What distinguishes a healthy Stage 2 pullback from a genuine Stage 3 distribution breakdown?",
                "a": "A constructive Stage 2 pullback occurs on contracting volume, holds above the prior breakout structure and rising long-term moving average, and preserves higher lows. Stage 3 distribution exhibits heavy-volume churning, repeated failed breakouts, a flattening moving average, and a closing CHoCH below the protected higher low.",
            },
            {
                "q": "Why size trades by stop distance (fixed R) instead of allocating a fixed dollar amount to every breakout?",
                "a": "Volatile names require wider stops to survive normal noise. Fixed dollar allocation makes volatile positions dominate portfolio losses; fixed-R sizing equalizes dollar downside across trades regardless of volatility.",
            },
        ],
        "mcp_tool": "run_backtest_audit",
        "mcp_note": "Verify a Stage 2 breakout signal with strict t-1 execution lag and friction costs.",
        "mcp_payload": {
            "jsonrpc": "2.0",
            "id": 4,
            "method": "tools/call",
            "params": {
                "name": "run_backtest_audit",
                "arguments": {
                    "prices": [50, 50.5, 52.0, 53.5, 52.8, 55.2, 57.0, 56.1, 59.0],
                    "signals": [0, 0, 1, 1, 1, 1, 1, 1, 1],
                    "commission_bps": 5,
                    "slippage_bps": 5,
                },
            },
        },
    },
    {
        "id": "m05_l01",
        "module_num": "05",
        "module_title": "Quantitative Multi-Factor & StatArb",
        "title": "Cross-Sectional Multi-Factor Alpha, Rank IC/IR & Factor Neutralization",
        "subtitle": "MAD winsorization, industry/size OLS neutralization, Spearman Rank IC/ICIR, and the Fundamental Law of Active Management.",
        "reading_time": "20 min read",
        "difficulty": "Institutional Alpha Research",
        "summary": "Raw financial ratios are polluted by extreme outliers, sector tilts, and market-cap bias. Institutional cross-sectional factor pipelines winsorize, standardize, and OLS-neutralize signals before measuring out-of-sample Spearman Rank IC, ICIR, and monotonic quantile spreads.",
        "objectives": [
            "Implement robust cross-sectional preprocessing: MAD outlier clipping, Z-score standardization, and size/industry OLS orthogonalization.",
            "Evaluate factor predictive power via Spearman Rank IC, Information Ratio (ICIR), and Newey-West / t-statistic significance.",
            "Apply Grinold's Fundamental Law of Active Management (IR = IC * sqrt(BR)) to scale cross-sectional breadth.",
        ],
        "sections": [
            {
                "heading": "1. Cross-Sectional Factor Cleaning & Neutralization",
                "body_html": (
                    "<p>A raw valuation or momentum score cannot be tested directly across an equity universe. "
                    "Extreme accounting ratios distort linear regressions, and unneutralized signals simply rediscover sector beta or small-cap exposure. "
                    "Production pipelines apply three sequential cross-sectional transforms on each rebalance date $t$:</p>"
                    "<ol><li><strong>MAD Winsorization:</strong> Clip observations outside $\\text{median}(x) \\pm 3 \\times 1.4826 \\cdot \\text{MAD}(x)$.</li>"
                    "<li><strong>OLS Neutralization:</strong> Regress clipped factor $f_t$ on log market cap and industry dummies $X_t$, retaining only the orthogonal residual $\\tilde{f}_t = f_t - X_t \\hat{\\beta}$ so $\\tilde{f}_t^\\top X_t = 0$.</li>"
                    "<li><strong>Z-Score Standardization:</strong> Rescale $\\tilde{f}_t$ to zero mean and unit cross-sectional variance.</li></ol>"
                ),
            },
            {
                "heading": "2. Rank IC, ICIR & The Fundamental Law of Active Management",
                "body_html": (
                    "<p>Rather than Pearson correlation (which is fragile to fat-tailed forward stock returns), quant desks evaluate the cross-sectional <strong>Spearman Rank Information Coefficient (Rank IC)</strong> between period-$t$ factor ranks and forward $(t+1)$ return ranks:</p>"
                    "<div class='ed-math-box'>$$\\text{Rank IC}_t = \\text{Corr}\\big(\\text{rank}(\\tilde{f}_t),\\; \\text{rank}(r_{t+1})\\big), \\qquad \\text{ICIR} = \\frac{\\overline{\\text{Rank IC}}}{\\text{std}(\\text{Rank IC})}, \\qquad \\text{IR} \\approx \\text{IC} \\cdot \\sqrt{\\text{BR}}$$</div>"
                    "<p>Grinold's Fundamental Law highlights why modest cross-sectional skill ($\\overline{\\text{IC}} \\approx 0.04$) across hundreds of independent securities ($\\text{BR}$) compounds into high risk-adjusted Information Ratios—provided turnover costs and factor crowding do not erode the edge.</p>"
                ),
            },
            {
                "heading": "3. Production Acceptance Gates & Decay Diagnostics",
                "body_html": (
                    "<p>Before promoting a factor into a multi-factor alpha model, verify four non-negotiable gates: "
                    "(1) mean $|\\text{Rank IC}| > 0.03$ with $t$-stat $> 2.0$, (2) annualized $\\text{ICIR} > 0.50$, "
                    "(3) monotonic quintile/decile returns from Q1 to Q5 (not driven solely by an unshortable bottom decile), and "
                    "(4) acceptable IC half-life relative to rebalance turnover.</p>"
                ),
            },
        ],
        "python_title": "Cross-Sectional MAD Cleaning, OLS Neutralization & Rank ICIR Audit",
        "python_code": """import numpy as np

def rank_array(x: np.ndarray) -> np.ndarray:
    order = np.argsort(x)
    ranks = np.empty_like(order, dtype=float)
    ranks[order] = np.arange(1, len(x) + 1, dtype=float)
    return ranks

def spearman_ic(x: np.ndarray, y: np.ndarray) -> float:
    rx, ry = rank_array(x), rank_array(y)
    return float(np.corrcoef(rx, ry)[0, 1])

def clean_and_neutralize(raw_f: np.ndarray, log_mcap: np.ndarray, sectors: np.ndarray) -> np.ndarray:
    # 1. MAD Winsorization (3 * 1.4826 * MAD)
    med = np.median(raw_f)
    mad = np.median(np.abs(raw_f - med)) + 1e-12
    bound = 3.0 * 1.4826 * mad
    clipped = np.clip(raw_f, med - bound, med + bound)

    # 2. Industry + Size OLS neutralization
    n_sec = int(sectors.max()) + 1
    dummies = np.eye(n_sec)[sectors]
    X = np.column_stack([log_mcap, dummies])
    beta, *_ = np.linalg.lstsq(X, clipped, rcond=None)
    resid = clipped - X @ beta

    # 3. Cross-sectional Z-score
    return (resid - resid.mean()) / (resid.std() + 1e-12)

rng = np.random.default_rng(42)
n_stocks, n_periods = 300, 36
sectors = rng.integers(0, 5, size=n_stocks)
log_mcap = rng.normal(10.0, 1.2, size=n_stocks)
ics, q_spreads = [], []

for _ in range(n_periods):
    true_alpha = rng.normal(0.0, 1.0, size=n_stocks)
    # Raw factor contaminated by size tilt, sector effect, and outliers
    raw_factor = 0.8 * true_alpha + 0.6 * log_mcap + 0.5 * sectors + rng.normal(0, 0.5, n_stocks)
    raw_factor[:3] = 40.0  # Extreme accounting outliers
    clean_f = clean_and_neutralize(raw_factor, log_mcap, sectors)
    fwd_ret = 0.008 * true_alpha + 0.004 * sectors + rng.normal(0.0, 0.04, n_stocks)

    ics.append(spearman_ic(clean_f, fwd_ret))
    q_hi = fwd_ret[clean_f >= np.quantile(clean_f, 0.8)].mean()
    q_lo = fwd_ret[clean_f <= np.quantile(clean_f, 0.2)].mean()
    q_spreads.append(q_hi - q_lo)

ics = np.array(ics)
mean_ic = float(ics.mean())
icir = float(mean_ic / ics.std(ddof=1))
t_stat = float(icir * np.sqrt(n_periods))
size_corr = float(np.corrcoef(clean_f, log_mcap)[0, 1])

print(f"Mean Rank IC: {mean_ic:.4f} | ICIR: {icir:.2f} | t-stat: {t_stat:.2f}")
print(f"Mean Q5-Q1 Spread: {np.mean(q_spreads):.2%}/period | Residual Size Corr: {size_corr:.2e}")

assert abs(size_corr) < 1e-10, "Neutralized factor must be orthogonal to log market cap"
assert mean_ic > 0.05 and icir > 0.8 and t_stat > 4.0, "Alpha factor failed significance gate"
assert np.mean(q_spreads) > 0.005, "Top-minus-bottom quintile spread must be strictly positive"
print("All cross-sectional multi-factor IC/IR and neutralization assertions passed.")
""",
        "qa": [
            {
                "q": "Why use MAD winsorization instead of standard deviation clipping on raw fundamental ratios?",
                "a": "Sample mean and standard deviation are themselves pulled wildly by a single extreme outlier (for instance, a near-zero earnings denominator creating a P/E of 10,000). Median Absolute Deviation (MAD) has a 50% breakdown point, cleanly isolating genuine outliers without distorting the bulk distribution.",
            },
            {
                "q": "Why must a value or momentum factor be neutralized against size and sector before measuring IC?",
                "a": "Without neutralization, a factor may appear predictive simply because it is permanently long small-cap stocks or short utilities during a specific decade. OLS orthogonalization ensures measured Rank IC reflects pure intra-sector stock-selection alpha rather than accidental factor beta.",
            },
            {
                "q": "What happens when an apparently strong Q5-Q1 long-short spread comes 90% from the short leg (Q1)?",
                "a": "In real markets, Q1 often concentrates in illiquid, high-borrow-fee, or hard-to-short names. If Q2–Q5 are flat and performance comes almost entirely from shorting Q1, the factor is largely uninvestable after borrow costs and short-squeeze risk.",
            },
        ],
        "mcp_tool": "calc_portfolio_risk",
        "mcp_note": "Compute annualized Sharpe, Sortino, Max Drawdown, and CVaR on a long-short factor return stream.",
        "mcp_payload": {
            "jsonrpc": "2.0",
            "id": 5,
            "method": "tools/call",
            "params": {
                "name": "calc_portfolio_risk",
                "arguments": {
                    "returns": [0.012, 0.008, -0.006, 0.015, 0.009, -0.011, 0.013, 0.007, 0.010, -0.004],
                    "periods_per_year": 12,
                    "risk_free_rate": 0.03,
                },
            },
        },
    },
]
