"""
Flagship Native English Quantitative Finance Deep-Dive Lessons (Modules 06-10).
"""

from __future__ import annotations

from typing import Any

EN_LESSONS_PART2: list[dict[str, Any]] = [
    {
        "id": "m06_l01",
        "module_num": "06",
        "module_title": "Portfolio Theory & Risk Sizing",
        "title": "Kelly Criterion, Volatility Drag, Risk Parity & CVaR Circuit Breakers",
        "subtitle": "Compounding geometry (g = mu - 0.5*sigma^2), fractional Kelly variance compression, Equal Risk Contribution, and tail-risk deleveraging.",
        "reading_time": "20 min read",
        "difficulty": "Institutional Risk Engineering",
        "summary": "Positive arithmetic expectancy still leads to ruin under excessive leverage because volatility continuously drags geometric compounding. Institutional sizing combines fractional Kelly bounds, Equal Risk Contribution (Risk Parity) diversification, and coherent CVaR drawdown circuit breakers.",
        "objectives": [
            "Derive the geometric growth parabola g(f) = r + f(mu - r) - 0.5*f^2*sigma^2 and prove half-Kelly keeps 75% growth with 75% less variance.",
            "Solve Equal Risk Contribution (Risk Parity) weights via Euler's theorem so no single asset class monopolizes portfolio risk.",
            "Compute coherent historical CVaR (Expected Shortfall) and wire high-water-mark drawdown deleveraging rules.",
        ],
        "sections": [
            {
                "heading": "1. Volatility Drag & Fractional Kelly Geometry",
                "body_html": (
                    "<p>Wealth compounds multiplicatively, not additively. For a continuous return stream with drift $\\mu$, risk-free rate $r$, and volatility $\\sigma$, leverage fraction $f$ yields expected logarithmic growth rate:</p>"
                    "<div class='ed-math-box'>$$g(f) = r + f(\\mu - r) - \\frac{1}{2} f^2 \\sigma^2 \\implies f^* = \\frac{\\mu - r}{\\sigma^2}, \\qquad f_{\\text{binary}}^* = \\frac{p b - (1 - p)}{b}$$</div>"
                    "<p>At $f = 2f^*$, geometric growth drops to zero; beyond $2f^*$, a positive-edge strategy compounds mathematically toward ruin. "
                    "Choosing <strong>Half-Kelly ($f = 0.5f^*$)</strong> sacrifices only 25% of theoretical log-growth ($g(0.5f^*) = 0.75\\,g(f^*)$) while cutting portfolio return variance by <strong>75%</strong>—providing an essential buffer against parameter estimation error.</p>"
                ),
            },
            {
                "heading": "2. Risk Parity (Equal Risk Contribution) Across Asset Classes",
                "body_html": (
                    "<p>A traditional 60% equity / 40% bond portfolio looks balanced in dollars, yet equities typically contribute ~88%–92% of total variance because equity volatility is 3&times;–4&times; bond volatility. "
                    "By Euler's homogeneous function theorem, portfolio volatility $\\sigma_p = \\sqrt{w^\\top \\Sigma w}$ decomposes cleanly into Total Risk Contributions ($\\text{TRC}_i$):</p>"
                    "<div class='ed-math-box'>$$\\text{TRC}_i = w_i \\frac{\\partial \\sigma_p}{\\partial w_i} = \\frac{w_i (\\Sigma w)_i}{\\sigma_p}, \\qquad \\sum_{i=1}^N \\text{TRC}_i = \\sigma_p$$</div>"
                    "<p>Risk Parity enforces $\\text{TRC}_1 = \\text{TRC}_2 = \\dots = \\text{TRC}_N = \\sigma_p / N$, removing dependence on notoriously noisy expected-return forecasts.</p>"
                ),
            },
            {
                "heading": "3. Coherent Tail Risk (CVaR) & High-Water-Mark Circuit Breakers",
                "body_html": (
                    "<p>Standard Value at Risk ($\\text{VaR}_{95\\%}$) reports only the quantile threshold and says nothing about how catastrophic losses become beyond that cutoff. "
                    "<strong>Conditional Value at Risk (CVaR / Expected Shortfall)</strong> averages all losses in the worst $(1 - \\alpha)$ tail, satisfying subadditivity and convexity. "
                    "Pairing CVaR monitoring with automated High-Water-Mark (HWM) circuit breakers (e.g., halving risk at -6% drawdown, flattening to cash at -12%) prevents tail events from becoming irreversible capital impairment.</p>"
                ),
            },
        ],
        "python_title": "Fractional Kelly, Risk Parity Solver & Historical CVaR Circuit Breaker",
        "python_code": """import numpy as np

# 1. Continuous Kelly & Half-Kelly Variance Compression
mu, rf, sigma = 0.14, 0.04, 0.20
f_star = (mu - rf) / (sigma ** 2)
g_full = rf + f_star * (mu - rf) - 0.5 * (f_star ** 2) * (sigma ** 2)
f_half = 0.5 * f_star
g_half = rf + f_half * (mu - rf) - 0.5 * (f_half ** 2) * (sigma ** 2)
excess_ratio = (g_half - rf) / (g_full - rf)
var_ratio = ((f_half * sigma) ** 2) / ((f_star * sigma) ** 2)

# 2. Equal Risk Contribution (Risk Parity) via iterative fixed-point update
vols = np.array([0.18, 0.06, 0.14])  # Equities, Treasuries, Gold
corr = np.array([[1.0, -0.20, 0.05], [-0.20, 1.0, 0.15], [0.05, 0.15, 1.0]])
cov = np.outer(vols, vols) * corr
w = np.ones(3) / 3.0
for _ in range(500):
    port_vol = float(np.sqrt(w @ cov @ w))
    mrc = (cov @ w) / port_vol
    trc = w * mrc
    w = w * (port_vol / 3.0) / trc
    w /= w.sum()
port_vol = float(np.sqrt(w @ cov @ w))
risk_shares = (w * (cov @ w) / port_vol) / port_vol

# 3. Historical 95% VaR vs CVaR & Drawdown Circuit Breaker
rng = np.random.default_rng(19)
rets = np.concatenate([rng.normal(0.0005, 0.01, 240), np.array([-0.045, -0.052, -0.038, -0.061, -0.031])])
var_95 = float(-np.quantile(rets, 0.05))
cvar_95 = float(-rets[rets <= -var_95].mean())
equity_curve = np.cumprod(1.0 + rets)
max_dd = float(np.max(1.0 - equity_curve / np.maximum.accumulate(equity_curve)))

print(f"Full Kelly: {f_star:.2f}x | Half Kelly: {f_half:.2f}x (Keeps {excess_ratio:.0%} excess log-growth, {var_ratio:.0%} variance)")
print(f"Risk Parity Weights: {np.round(w, 3)} | Risk Shares: {np.round(risk_shares, 4)} | Port Vol: {port_vol:.2%}")
print(f"95% VaR: {var_95:.2%} | 95% CVaR: {cvar_95:.2%} | Max Drawdown: {max_dd:.2%}")

assert abs(excess_ratio - 0.75) < 1e-12 and abs(var_ratio - 0.25) < 1e-12
assert np.allclose(risk_shares, np.full(3, 1.0 / 3.0), atol=1e-4), "Risk Parity must equalize TRC"
assert cvar_95 > var_95, "CVaR must strictly exceed VaR in a fat-tailed loss distribution"
print("All Kelly, Risk Parity, and CVaR assertions passed.")
""",
        "qa": [
            {
                "q": "Why does full Kelly sizing produce painful drawdowns even when the underlying edge is known with certainty?",
                "a": "Maximizing asymptotic log-wealth accepts extreme path volatility. Mathematically, a full-Kelly bettor has a 1/3 probability of halving their capital before doubling it, and a 1/5 probability of an 80% drawdown—far beyond institutional LP or human psychological tolerance.",
            },
            {
                "q": "When can a Risk Parity portfolio experience simultaneous losses across all sleeves?",
                "a": "Risk Parity assumes negative or low equity-bond correlation. During sudden inflation-shock rate hikes (such as 2022), stock-bond correlation flips sharply positive, causing both duration and equity sleeves to draw down simultaneously unless commodity/trend sleeves and volatility targeting are active.",
            },
            {
                "q": "Why is VaR not a coherent risk measure while CVaR is?",
                "a": "VaR can violate subadditivity—combining two concentrated credit or short-option positions can produce a higher portfolio VaR than the sum of individual VaRs—and ignores tail severity beyond the alpha quantile. CVaR averages the entire tail, satisfies subadditivity, and penalizes catastrophic left tails properly.",
            },
        ],
        "mcp_tool": "calc_kelly_position",
        "mcp_note": "Compute exact fractional Kelly sizing, geometric growth drag, and drawdown caps via Quant MCP.",
        "mcp_payload": {
            "jsonrpc": "2.0",
            "id": 6,
            "method": "tools/call",
            "params": {
                "name": "calc_kelly_position",
                "arguments": {
                    "mean_return": 0.14,
                    "volatility": 0.20,
                    "risk_free_rate": 0.04,
                    "fraction": 0.5,
                    "max_drawdown_limit": 0.20,
                },
            },
        },
    },
    {
        "id": "m07_l01",
        "module_num": "07",
        "module_title": "Behavioral Finance & Psychology",
        "title": "Behavioral Finance, Disposition Effect & Bayesian Trade Post-Mortems",
        "subtitle": "Quantifying Prospect Theory loss aversion, enforcing tilt cooldown state machines, and updating edge estimates via Beta-Binomial inference.",
        "reading_time": "16 min read",
        "difficulty": "Behavioral & Process Engineering",
        "summary": "Most discretionary and semi-systematic strategies fail not in the model formula, but in the human execution layer. Kahneman-Tversky Prospect Theory explains why traders cut winners early and hold losers too long; engineering pre-trade checklists, cooldown state machines, and Bayesian trade journals removes behavioral drift.",
        "objectives": [
            "Model Kahneman-Tversky's asymmetric S-shaped value function and quantify the Disposition Effect ratio (PGR / PLR).",
            "Encode a deterministic behavioral risk state machine (ACTIVE -> COOLDOWN -> HALTED) to block revenge trading after loss streaks.",
            "Apply Beta-Binomial Bayesian updating to live trade logs to separate genuine strategy decay from normal random variance.",
        ],
        "sections": [
            {
                "heading": "1. Prospect Theory & The Mathematics of the Disposition Effect",
                "body_html": (
                    "<p>Classical utility theory assumes investors evaluate final wealth rationally. Kahneman and Tversky's <strong>Prospect Theory</strong> demonstrated that humans instead evaluate <em>changes</em> from a reference point (typically entry price) using an asymmetric value function:</p>"
                    "<div class='ed-math-box'>$$v(x) = \\begin{cases} x^\\alpha & x \\ge 0 \\\\ -\\lambda (-x)^\\beta & x < 0 \\end{cases}, \\qquad \\alpha \\approx \\beta \\approx 0.88,\\; \\lambda \\approx 2.25$$</div>"
                    "<p>Because $v(x)$ is <strong>concave in gains</strong> (risk-averse) and <strong>convex in losses</strong> (risk-seeking), unguarded traders rush to lock in small +5% wins while refusing to realize -15% losses—creating a lethal negative-skew payoff profile. "
                    "Empirically, the Disposition Effect appears whenever the Proportion of Gains Realized (PGR) far exceeds the Proportion of Losses Realized (PLR).</p>"
                ),
            },
            {
                "heading": "2. Tilt Prevention via Deterministic Execution State Machines",
                "body_html": (
                    "<p>After two or three consecutive stop-outs, cognitive fatigue and emotional tilt cause position sizes to escalate right as judgment degrades. "
                    "Institutional desks solve this with hard mechanical gates rather than willpower: mandatory One-Cancels-Other (OCO) bracket orders at entry, a <strong>COOLDOWN</strong> lock after consecutive losses, and an automatic daily <strong>HALTED</strong> kill switch if intraday drawdown breaches threshold.</p>"
                ),
            },
            {
                "heading": "3. Bayesian Trade Post-Mortems: Skill vs. Variance",
                "body_html": (
                    "<p>Abandoning a sound strategy after five losing trades—or scaling up a broken strategy after five lucky wins—both stem from small-sample noise. "
                    "With a conjugate $\\text{Beta}(\\alpha_0, \\beta_0)$ prior on strategy win probability $p$, observing $W$ wins and $L$ losses updates posterior belief cleanly:</p>"
                    "<div class='ed-math-box'>$$p \\mid (W, L) \\sim \\text{Beta}(\\alpha_0 + W,\\; \\beta_0 + L), \\qquad \\mathbb{E}[p \\mid W, L] = \\frac{\\alpha_0 + W}{\\alpha_0 + \\beta_0 + W + L}$$</div>"
                    "<p>Evaluating the posterior probability that expected risk-unit return $E = p b - (1 - p) > 0$ gives an objective statistical rule for scaling or retiring a strategy.</p>"
                ),
            },
        ],
        "python_title": "Prospect Theory Value Curve, Tilt State Machine & Bayesian Edge Audit",
        "python_code": """import numpy as np

# 1. Kahneman-Tversky Prospect Theory Value Function
def prospect_value(x: np.ndarray, alpha: float = 0.88, beta: float = 0.88, lam: float = 2.25) -> np.ndarray:
    return np.where(x >= 0, np.power(np.maximum(x, 0.0), alpha), -lam * np.power(np.maximum(-x, 0.0), beta))

gain_u = float(prospect_value(np.array([1000.0]))[0])
loss_u = float(prospect_value(np.array([-1000.0]))[0])
loss_aversion_ratio = abs(loss_u) / gain_u

# 2. Deterministic Tilt Cooldown State Machine
def evaluate_session_state(trade_r_pnls: list[float], daily_stop_r: float = -3.0) -> list[str]:
    states, consec_losses, cum_r = [], 0, 0.0
    for r in trade_r_pnls:
        cum_r += r
        consec_losses = consec_losses + 1 if r < 0 else 0
        if cum_r <= daily_stop_r:
            states.append("HALTED")
        elif consec_losses >= 2:
            states.append("COOLDOWN")
        else:
            states.append("ACTIVE")
    return states

session = evaluate_session_state([1.2, -1.0, -1.0, -1.5, -1.0])

# 3. Beta-Binomial Bayesian Post-Mortem Update (Prior: 52% win rate, 20 pseudo-trades; Payoff b = 1.6)
a0, b0 = 10.4, 9.6
wins, losses = 26, 24  # 50 live trades
a_post, b_post = a0 + wins, b0 + losses
rng = np.random.default_rng(23)
p_samples = rng.beta(a_post, b_post, size=20_000)
payoff_b = 1.6
exp_samples = p_samples * payoff_b - (1.0 - p_samples)
post_mean_p = a_post / (a_post + b_post)
prob_pos_edge = float(np.mean(exp_samples > 0.0))

print(f"Prospect Utility (+$1k vs -$1k): {gain_u:+.1f} vs {loss_u:+.1f} (Loss/Gain Pain Ratio: {loss_aversion_ratio:.2f}x)")
print(f"Session FSM States: {session}")
print(f"Bayesian Posterior Win Rate: {post_mean_p:.2%} | P(Positive Expectancy | Data): {prob_pos_edge:.2%}")

assert abs(loss_aversion_ratio - 2.25) < 1e-6, "Loss aversion ratio must equal lambda=2.25"
assert session == ["ACTIVE", "ACTIVE", "COOLDOWN", "COOLDOWN", "HALTED"]
assert 0.50 < post_mean_p < 0.54 and prob_pos_edge > 0.95, "Expected >=95% Bayesian confidence in positive edge"
print("All Prospect Theory, Tilt FSM, and Bayesian Post-Mortem assertions passed.")
""",
        "qa": [
            {
                "q": "Why is a 'bad process + good outcome' trade more destructive than a 'good process + losing outcome' trade?",
                "a": "Following Michael Mauboussin's 2x2 framework, breaking risk rules (e.g., removing a stop-loss and doubling down) and accidentally recovering reinforces fatal habits via intermittent dopamine reward. Repeated over a career, a single unstopped tail event eventually wipes out years of compounded gains.",
            },
            {
                "q": "How does a Beta-Binomial Bayesian model improve on a naive rolling 10-trade win-rate rule?",
                "a": "A 10-trade sample has enormous binomial variance (a true 55% win-rate system still loses 6+ of 10 trades roughly 26% of the time). Incorporating a sensible prior and tracking the full posterior distribution prevents premature strategy abandonment while still flagging sustained structural decay.",
            },
            {
                "q": "What is the single highest-leverage structural cure for the Disposition Effect?",
                "a": "Pre-commitment before order entry: attach automated exchange-resident OCO stop-loss and trailing profit rules simultaneously with the entry fill, and prohibit manual widening of stops while a position is live.",
            },
        ],
        "mcp_tool": "calc_kelly_position",
        "mcp_note": "Translate your Bayesian posterior win rate and payoff ratio into a disciplined fractional Kelly size.",
        "mcp_payload": {
            "jsonrpc": "2.0",
            "id": 7,
            "method": "tools/call",
            "params": {
                "name": "calc_kelly_position",
                "arguments": {
                    "win_prob": 0.52,
                    "payoff_ratio": 1.6,
                    "fraction": 0.5,
                },
            },
        },
    },
    {
        "id": "m08_l01",
        "module_num": "08",
        "module_title": "Derivatives & Volatility Hedging",
        "title": "Black-Scholes Greeks, Volatility Surface & Dynamic Delta Hedging",
        "subtitle": "No-arbitrage BSM pricing, Put-Call Parity, Gamma-Theta P&L mechanics, and implied volatility skew.",
        "reading_time": "21 min read",
        "difficulty": "Derivatives Quant",
        "summary": "Options transform one-dimensional directional betting into multi-dimensional exposure across spot (Delta), convexity (Gamma), volatility (Vega), and time decay (Theta). Understanding exact BSM pricing, Put-Call Parity, and the Gamma-Theta trade-off unlocks disciplined tail hedging and volatility trading.",
        "objectives": [
            "Compute exact European Black-Scholes-Merton call/put values and verify Put-Call Parity no-arbitrage identities.",
            "Derive analytical Delta, Gamma, Vega, Theta, and Rho and explain the Gamma-Theta P&L equation under realized vs. implied volatility.",
            "Invert market option prices via safeguarded Newton-Raphson to map implied volatility skew and term structure.",
        ],
        "sections": [
            {
                "heading": "1. Black-Scholes-Merton Closed-Form Pricing & Put-Call Parity",
                "body_html": (
                    "<p>Under geometric Brownian motion and frictionless dynamic replication, a European call $C$ and put $P$ on spot $S$, strike $K$, maturity $T$, risk-free rate $r$, continuous dividend yield $q$, and volatility $\\sigma$ satisfy:</p>"
                    "<div class='ed-math-box'>$$C = S e^{-qT} N(d_1) - K e^{-rT} N(d_2), \\qquad d_{1,2} = \\frac{\\ln(S/K) + (r - q \\pm \\tfrac{1}{2}\\sigma^2)T}{\\sigma\\sqrt{T}}$$</div>"
                    "<p>Independently of any volatility model, no-arbitrage replication enforces exact <strong>Put-Call Parity</strong>:</p>"
                    "<div class='ed-math-box'>$$C - P = S e^{-qT} - K e^{-rT}$$</div>"
                ),
            },
            {
                "heading": "2. The Gamma-Theta P&L Identity of Dynamic Delta Hedging",
                "body_html": (
                    "<p>When an options desk maintains a delta-neutral portfolio ($\\Delta_{\\text{port}} = 0$), its short-horizon mark-to-market P&amp;L is governed by the second-order Taylor expansion in spot move $\\Delta S$ and elapsed time $\\Delta t$:</p>"
                    "<div class='ed-math-box'>$$\\text{P\\&L}_{\\Delta\\text{-hedged}} \\approx \\frac{1}{2} \\Gamma (\\Delta S)^2 + \\Theta \\,\\Delta t + \\mathcal{V}\\,\\Delta\\sigma_{\\text{IV}} \\approx \\frac{1}{2} \\Gamma S^2 \\big(\\sigma_{\\text{realized}}^2 - \\sigma_{\\text{implied}}^2\\big) \\Delta t$$</div>"
                    "<p>Long-gamma buyers pay daily Theta rent in exchange for convexity that profits whenever <em>realized</em> volatility exceeds <em>implied</em> volatility; short-gamma sellers harvest Theta only when markets move less than implied.</p>"
                ),
            },
            {
                "heading": "3. Volatility Skew, Crash Risk & Earnings IV Crush",
                "body_html": (
                    "<p>Real equity option surfaces violate BSM's constant-volatility assumption: out-of-the-money puts trade at markedly higher implied volatility than equidistant calls (<strong>negative crash skew</strong>) due to institutional hedging demand and leverage-induced left-tail jumps. "
                    "Meanwhile, ahead of scheduled earnings releases, short-dated implied volatility inflates sharply and collapses immediately post-announcement (<strong>IV Crush</strong>), frequently inflicting losses on directional buyers even when they guess the spot direction correctly.</p>"
                ),
            },
        ],
        "python_title": "Exact BSM Pricing, Analytical Greeks, Parity & Newton-Raphson IV Solver",
        "python_code": """import math

def norm_cdf(x: float) -> float:
    return 0.5 * (1.0 + math.erf(x / math.sqrt(2.0)))

def norm_pdf(x: float) -> float:
    return math.exp(-0.5 * x * x) / math.sqrt(2.0 * math.pi)

def bsm_greeks(opt_type: str, S: float, K: float, T: float, r: float, sigma: float, q: float = 0.0) -> dict:
    sqrt_t = math.sqrt(T)
    d1 = (math.log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / (sigma * sqrt_t)
    d2 = d1 - sigma * sqrt_t
    df_q, df_r = math.exp(-q * T), math.exp(-r * T)
    pdf_d1 = norm_pdf(d1)

    if opt_type == "call":
        price = S * df_q * norm_cdf(d1) - K * df_r * norm_cdf(d2)
        delta = df_q * norm_cdf(d1)
        theta = (-S * df_q * pdf_d1 * sigma / (2.0 * sqrt_t) - r * K * df_r * norm_cdf(d2) + q * S * df_q * norm_cdf(d1)) / 365.0
    else:
        price = K * df_r * norm_cdf(-d2) - S * df_q * norm_cdf(-d1)
        delta = df_q * (norm_cdf(d1) - 1.0)
        theta = (-S * df_q * pdf_d1 * sigma / (2.0 * sqrt_t) + r * K * df_r * norm_cdf(-d2) - q * S * df_q * norm_cdf(-d1)) / 365.0

    gamma = df_q * pdf_d1 / (S * sigma * sqrt_t)
    vega = S * df_q * pdf_d1 * sqrt_t / 100.0  # per 1% IV move
    return {"price": price, "delta": delta, "gamma": gamma, "vega": vega, "theta": theta}

def solve_iv(opt_type: str, market_px: float, S: float, K: float, T: float, r: float, q: float = 0.0) -> float:
    sigma = 0.25
    for _ in range(50):
        res = bsm_greeks(opt_type, S, K, T, r, sigma, q)
        diff = res["price"] - market_px
        if abs(diff) < 1e-8:
            return sigma
        vega_raw = res["vega"] * 100.0
        sigma = max(1e-4, min(5.0, sigma - diff / max(vega_raw, 1e-8)))
    return sigma

S, K, T, r, sigma = 100.0, 100.0, 0.5, 0.05, 0.20
call = bsm_greeks("call", S, K, T, r, sigma)
put = bsm_greeks("put", S, K, T, r, sigma)
parity_gap = (call["price"] - put["price"]) - (S - K * math.exp(-r * T))

# Finite-difference Delta verification & IV round-trip
eps = 1e-4
fd_delta = (bsm_greeks("call", S + eps, K, T, r, sigma)["price"] - bsm_greeks("call", S - eps, K, T, r, sigma)["price"]) / (2 * eps)
recovered_iv = solve_iv("call", call["price"], S, K, T, r)

print(f"ATM Call: ${call['price']:.4f} | Delta: {call['delta']:.4f} | Gamma: {call['gamma']:.4f} | Vega: {call['vega']:.4f} | Theta/day: {call['theta']:.4f}")
print(f"ATM Put : ${put['price']:.4f} | Put-Call Parity Residual: {parity_gap:.2e} | Recovered IV: {recovered_iv:.4%}")

assert abs(parity_gap) < 1e-10, "Put-Call Parity violated"
assert abs(call["delta"] - fd_delta) < 1e-6, "Analytical Delta mismatches finite difference"
assert abs(call["gamma"] - put["gamma"]) < 1e-10, "Call and put Gamma must be identical"
assert abs(recovered_iv - sigma) < 1e-6, "Newton-Raphson IV solver failed round-trip"
print("All Black-Scholes Greeks, Put-Call Parity, and IV solver assertions passed.")
""",
        "qa": [
            {
                "q": "Why do calls and puts with the same strike and expiration share the exact same Gamma and Vega?",
                "a": "Differentiating Put-Call Parity (C - P = S*exp(-qT) - K*exp(-rT)) twice with respect to spot S eliminates the linear forward term, yielding d^2C/dS^2 = d^2P/dS^2 (identical Gamma). Differentiating with respect to sigma eliminates the volatility-independent right-hand side, yielding identical Vega.",
            },
            {
                "q": "Why can frequent delta-rebalancing hurt a short-gamma desk during choppy range-bound spikes?",
                "a": "A short-gamma portfolio has negative convexity: as spot rises, Delta becomes more negative, forcing the hedger to buy high; as spot falls, Delta becomes more positive, forcing the hedger to sell low. High realized volatility with tight rebalancing locks in systematic buy-high/sell-low hedging losses.",
            },
            {
                "q": "Why does an OTM equity put typically quote a much higher implied volatility than an OTM call of equal distance?",
                "a": "Equity returns exhibit negative skewness and volatility clustering (leverage effect: falling prices raise debt/equity ratios and panic). Structural demand from institutions buying downside portfolio insurance pushes OTM put implied volatility well above ATM levels.",
            },
        ],
        "mcp_tool": "calc_option_greeks",
        "mcp_note": "Compute exact Black-Scholes Greeks or invert Implied Volatility deterministically via Quant MCP.",
        "mcp_payload": {
            "jsonrpc": "2.0",
            "id": 8,
            "method": "tools/call",
            "params": {
                "name": "calc_option_greeks",
                "arguments": {
                    "option_type": "call",
                    "spot": 100,
                    "strike": 100,
                    "time_to_expiry": 0.5,
                    "risk_free_rate": 0.05,
                    "volatility": 0.20,
                },
            },
        },
    },
    {
        "id": "m09_l01",
        "module_num": "09",
        "module_title": "Special Situations & Arbitrage",
        "title": "Merger Arbitrage, Event-Driven Spreads & Asymmetric Payoff Sizing",
        "subtitle": "Extracting market-implied deal-break probabilities, annualized cash-offer yields, and strict loss-asymmetry position caps.",
        "reading_time": "16 min read",
        "difficulty": "Event-Driven Quant",
        "summary": "Cash merger arbitrage delivers low-beta, catalyst-driven returns by capturing the discount between a target's trading price and the acquirer's definitive cash offer. Because payoffs are sharply left-skewed (small capped upside vs. large deal-break downside), probability calibration and strict position sizing determine long-run survival.",
        "objectives": [
            "Compute gross spread, annualized yield, and market-implied deal completion probability from cash tender-offer terms.",
            "Model expected value and asymmetric downside risk when regulatory (antitrust) or financing conditions threaten deal closure.",
            "Size merger-arbitrage positions using fractional Kelly and hard single-deal loss caps.",
        ],
        "sections": [
            {
                "heading": "1. Cash Offer Spreads & Market-Implied Break Probability",
                "body_html": (
                    "<p>Suppose an acquirer signs a definitive agreement to buy a target for cash offer $P_{\\text{offer}}$, while the target trades today at $P_{\\text{mkt}} < P_{\\text{offer}}$ with $T$ days until expected close and unaffected pre-deal fallback price $P_{\\text{break}}$. "
                    "Ignoring minor financing and dividend adjustments, the risk-neutral completion probability $p_{\\text{implied}}$ satisfies:</p>"
                    "<div class='ed-math-box'>$$p_{\\text{implied}} = \\frac{P_{\\text{mkt}} - P_{\\text{break}}}{P_{\\text{offer}} - P_{\\text{break}}}, \\qquad y_{\\text{ann}} = \\left(\\frac{P_{\\text{offer}} - P_{\\text{mkt}}}{P_{\\text{mkt}}}\\right) \\cdot \\frac{365}{T}$$</div>"
                    "<p>Positive expected value exists only when your fundamental legal/antitrust assessment of true completion probability $p_{\\text{true}}$ meaningfully exceeds $p_{\\text{implied}}$ after deducting financing cost $r_f$.</p>"
                ),
            },
            {
                "heading": "2. Asymmetric Payoff Risk & Why Deal-Break Correlation Spikes",
                "body_html": (
                    "<p>Merger arbitrage behaves like selling deep out-of-the-money puts: a typical friendly cash deal offers +3% to +5% upside over 120 days against -20% to -35% downside if blocked by regulators. "
                    "Even worse, during systemic credit crises (such as 2008 or March 2020), financing-contingent private-equity buyouts widen simultaneously—turning seemingly uncorrelated deals into correlated drawdowns.</p>"
                ),
            },
            {
                "heading": "3. Portfolio Construction & Deal-Level Risk Budgets",
                "body_html": (
                    "<p>Institutional event-driven books bound single-deal downside strictly: define <em>Deal-Break Risk</em> $= w_i \\times (P_{\\text{mkt}} - P_{\\text{break}}) / P_{\\text{mkt}}$ and cap single-deal worst-case portfolio impact at 1.0%–2.0% of NAV, diversifying across at least 12–20 independent regulatory jurisdictions and acquirer funding structures.</p>"
                ),
            },
        ],
        "python_title": "Cash Merger Arbitrage Implied Probability & Asymmetric Sizing Audit",
        "python_code": """import numpy as np

# Cash acquisition terms
offer_px = 68.00
mkt_px = 64.80
break_px = 50.00  # Pre-announcement unaffected price
days_to_close = 120
rf_annual = 0.045

upside = (offer_px - mkt_px) / mkt_px
downside = (mkt_px - break_px) / mkt_px
payoff_ratio = upside / downside
ann_spread = upside * (365.0 / days_to_close)
excess_ann_spread = ann_spread - rf_annual

# Market-implied completion probability vs analyst true probability
p_implied = (mkt_px - break_px) / (offer_px - break_px)
p_true = 0.88  # Fundamental antitrust & financing estimate

expected_ret = p_true * upside - (1.0 - p_true) * downside
# Binary Kelly for asymmetric loss L (downside) and win W (upside): f* = p/L - (1-p)/W
full_kelly = p_true / downside - (1.0 - p_true) / upside
quarter_kelly = max(0.0, 0.25 * full_kelly)
# Hard single-deal break-loss cap: max 1.5% NAV loss if deal collapses
cap_weight = 0.015 / downside
final_weight = min(quarter_kelly, cap_weight)

print(f"Gross Spread: {upside:.2%} ({ann_spread:.2%} ann.) | Downside to Break: -{downside:.2%}")
print(f"Implied Close Prob: {p_implied:.2%} vs Analyst Est: {p_true:.2%} | Expected Deal Return: {expected_ret:+.2%}")
print(f"Full Kelly: {full_kelly:.1%} | 0.25x Kelly: {quarter_kelly:.1%} | 1.5% Loss-Cap Weight: {cap_weight:.1%} -> Final: {final_weight:.1%}")

assert 0.0 < p_implied < p_true < 1.0, "Positive edge requires true probability > implied probability"
assert expected_ret > 0.0, "Expected return must be positive when p_true > p_implied"
assert final_weight * downside <= 0.015 + 1e-12, "Single-deal break loss must never breach 1.5% NAV cap"
print("All Merger Arbitrage probability and asymmetric sizing assertions passed.")
""",
        "qa": [
            {
                "q": "How do you estimate the unaffected break price P_break when the broader sector has moved 15% since announcement?",
                "a": "Do not use the raw pre-announcement closing price blindly. Adjust the pre-deal price by the peer-sector index return since the announcement date (beta-adjusted unaffected price) so downside reflects current market multiples.",
            },
            {
                "q": "How does a stock-for-stock merger arbitrage differ from a pure cash tender offer?",
                "a": "In a fixed-ratio stock deal (e.g., 0.50 acquirer shares per target share), the arbitrageur buys 1 share of the target and simultaneously shorts 0.50 shares of the acquirer to isolate the deal spread from market beta, introducing stock-borrow availability and short-rebate costs.",
            },
            {
                "q": "Why cap single-deal sizing by worst-case break loss instead of using full Kelly?",
                "a": "In asymmetric left-skew payoffs, even a 5% error in estimating true completion probability (e.g., 83% actual vs. 88% estimated) flips expected return negative. A hard 1%–2% NAV deal-break cap guarantees that no single unexpected antitrust block impairs portfolio solvency.",
            },
        ],
        "mcp_tool": "calc_kelly_position",
        "mcp_note": "Evaluate binary asymmetric Kelly sizing and drawdown caps for an event-driven spread.",
        "mcp_payload": {
            "jsonrpc": "2.0",
            "id": 9,
            "method": "tools/call",
            "params": {
                "name": "calc_kelly_position",
                "arguments": {
                    "win_prob": 0.88,
                    "payoff_ratio": 0.216,
                    "fraction": 0.25,
                    "max_drawdown_limit": 0.15,
                },
            },
        },
    },
    {
        "id": "m10_l01",
        "module_num": "10",
        "module_title": "System Architecture & Execution Engineering",
        "title": "Anti-Lookahead Backtesting, Transaction Cost Modeling & Live Execution Architecture",
        "subtitle": "Causal signal[t-1] execution, AST leakage audits, friction-adjusted Sharpe, and pre-trade kill-switch gateways.",
        "reading_time": "20 min read",
        "difficulty": "Production Quant Engineering",
        "summary": "Most backtests that look extraordinary on paper collapse in live markets because of three engineering failures: lookahead bias (using bar-t close to trade bar-t return), missing transaction costs/slippage, and absent live risk gateways. Strict causal alignment, automated AST audits, and pre-trade kill switches close the gap between research and production.",
        "objectives": [
            "Enforce strict causal alignment (strategy_return[t] = signal[t-1] * asset_return[t] - turnover_cost[t]) in every backtest.",
            "Build an automated Python AST static scanner to flag common lookahead bugs like shift(-1) or center=True rolling windows.",
            "Architect a pre-trade risk gateway enforcing fat-finger order caps, gross exposure limits, and an atomic Kill Switch.",
        ],
        "sections": [
            {
                "heading": "1. The Causal Backtest Equation & Lookahead Leakage",
                "body_html": (
                    "<p>If a trading signal $s_t$ uses the closing price $P_t$, you cannot earn the return $r_t = P_t / P_{t-1} - 1$ that already occurred before the close. "
                    "Every production backtest engine enforces a one-bar causal shift and deducts proportional commission plus slippage on every position change:</p>"
                    "<div class='ed-math-box'>$$r_t^{\\text{net}} = s_{t-1} \\cdot r_t - |s_t - s_{t-1}| \\cdot \\left(c_{\\text{comm}} + c_{\\text{slip}}\\right)$$</div>"
                    "<p>Even subtle errors—such as computing full-sample Z-scores before walk-forward splitting, calling <code>shift(-1)</code> on features, using <code>rolling(..., center=True)</code>, or testing only surviving index constituents—can fabricate a 2.5+ Sharpe out of pure noise.</p>"
                ),
            },
            {
                "heading": "2. Automated AST Leakage Auditing & Friction Stress Tests",
                "body_html": (
                    "<p>Code review alone misses subtle leakage in large research notebooks. Parsing strategy source code into Python's Abstract Syntax Tree (<code>ast</code>) allows automated CI checks to reject negative shifts, centered rolling windows, or global normalization before a strategy ever reaches paper trading. "
                    "Simultaneously, testing sensitivity across 5 bps, 15 bps, and 30 bps one-way friction immediately exposes turnover-fragile paper alpha.</p>"
                ),
            },
            {
                "heading": "3. Live Pre-Trade Risk Gateway & Kill Switch",
                "body_html": (
                    "<p>In live execution, strategy code must never talk directly to a broker API without passing through an isolated <strong>Pre-Trade Risk Gateway</strong>. "
                    "Every outbound order must clear four deterministic checks synchronously: (1) Kill Switch inactive, (2) single-order notional fat-finger cap, (3) post-trade symbol and gross portfolio exposure limits, and (4) order-rate throttle to prevent runaway loops.</p>"
                ),
            },
        ],
        "python_title": "Anti-Lookahead Backtest Engine, AST Leakage Scanner & Pre-Trade Risk Sentinel",
        "python_code": """import ast
import numpy as np

# 1. Static AST Scanner for Common Lookahead Bugs
def audit_code_for_lookahead(source: str) -> list[str]:
    tree = ast.parse(source)
    flags = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute):
            if node.func.attr == "shift" and node.args:
                arg = node.args[0]
                if isinstance(arg, ast.UnaryOp) and isinstance(arg.op, ast.USub):
                    flags.append("Negative shift(-k) leaks future bars")
            if node.func.attr == "rolling":
                for kw in node.keywords:
                    if kw.arg == "center" and isinstance(kw.value, ast.Constant) and kw.value.value is True:
                        flags.append("rolling(center=True) peeks at future bars")
    return flags

buggy_snippet = "sig = df['close'].shift(-1) > df['close'].rolling(10, center=True).mean()"
clean_snippet = "sig = df['close'].shift(1) > df['close'].rolling(10).mean()"
buggy_flags = audit_code_for_lookahead(buggy_snippet)
clean_flags = audit_code_for_lookahead(clean_snippet)

# 2. Causal Backtest vs Leaky Backtest under 10 bps One-Way Friction
rng = np.random.default_rng(101)
asset_rets = rng.normal(0.0002, 0.012, size=500)
# Naive lookahead signal peeks at today's return; causal shifts by 1 bar
raw_signal = np.where(asset_rets > 0, 1.0, -1.0)
leaky_ret = raw_signal * asset_rets
causal_sig = np.roll(raw_signal, 1)
causal_sig[0] = 0.0
turnover = np.abs(np.diff(causal_sig, prepend=0.0))
cost_rate = 10.0 / 10_000.0  # 10 bps one-way (5 comm + 5 slip)
causal_net_ret = causal_sig * asset_rets - turnover * cost_rate

sharpe = lambda r: float(np.mean(r) / (np.std(r, ddof=1) + 1e-12) * np.sqrt(252))

# 3. Pre-Trade Risk Gateway Sentinel
def pre_trade_check(notional: float, max_order: float, kill_switch: bool) -> tuple[bool, str]:
    if kill_switch:
        return False, "REJECT: KILL_SWITCH_ACTIVE"
    if notional > max_order:
        return False, "REJECT: FAT_FINGER_LIMIT"
    return True, "APPROVED"

ok_order = pre_trade_check(25_000, max_order=50_000, kill_switch=False)
fat_finger = pre_trade_check(250_000, max_order=50_000, kill_switch=False)
killed = pre_trade_check(10_000, max_order=50_000, kill_switch=True)

print(f"AST Audit -> Buggy flags: {len(buggy_flags)} | Clean flags: {len(clean_flags)}")
print(f"Leaky Sharpe (fake): {sharpe(leaky_ret):+.2f} vs Causal Net Sharpe (real): {sharpe(causal_net_ret):+.2f}")
print(f"Risk Gateway -> Normal: {ok_order[1]} | Oversized: {fat_finger[1]} | Killed: {killed[1]}")

assert len(buggy_flags) == 2 and len(clean_flags) == 0
assert sharpe(leaky_ret) > 10.0 and sharpe(causal_net_ret) < 1.0, "Lookahead bias contrast failed"
assert ok_order[0] is True and fat_finger[0] is False and killed[0] is False
print("All Anti-Lookahead, AST Audit, and Pre-Trade Risk Gateway assertions passed.")
""",
        "qa": [
            {
                "q": "Why does standardizing features using the entire dataset's mean and standard deviation invalidate a walk-forward backtest?",
                "a": "Global normalization leaks future regime means and volatilities (such as a future crash or bull market) backward into early training bars. Every scaler, PCA, or winsorizer must be fit strictly on the rolling past training window and applied forward to out-of-sample data.",
            },
            {
                "q": "What is Point-in-Time (PIT) financial data, and how does restated earnings data cause silent lookahead bias?",
                "a": "Companies frequently restate quarterly financials months or years later, and financial vendors overwrite historical records unless queried bi-temporally. A PIT database indexes every record by both fiscal period end date and actual public announcement timestamp, preventing strategies from trading on earnings weeks before they were published.",
            },
            {
                "q": "Why must a production Kill Switch live outside the alpha strategy process?",
                "a": "If a strategy process hangs, enters an infinite retry loop, or suffers memory exhaustion, an in-process risk check fails alongside it. Isolating the pre-trade risk gateway and Cancel-on-Disconnect (COD) controls in an independent process or broker layer guarantees atomic liquidation protection.",
            },
        ],
        "mcp_tool": "run_backtest_audit",
        "mcp_note": "Audit any price/signal series with strict anti-lookahead execution and cost modeling via Quant MCP.",
        "mcp_payload": {
            "jsonrpc": "2.0",
            "id": 10,
            "method": "tools/call",
            "params": {
                "name": "run_backtest_audit",
                "arguments": {
                    "prices": [100, 102, 101, 104, 106, 103, 107, 109],
                    "signals": [1, 1, 0, 1, 1, 0, 1, 1],
                    "commission_bps": 5,
                    "slippage_bps": 5,
                    "periods_per_year": 252,
                    "initial_capital": 100000,
                },
            },
        },
    },
]
