---
name: quant-risk-auditor
description: Mandatory 5-gate deterministic quantitative risk & overfitting audit workflow for coding and quant agents. Verifies live macro liquidity regime, enforces anti-lookahead backtests with walk-forward retention and cost matrices, runs institutional strategy stress tests (parameter cliff detection, seeded Monte Carlo permutation p-value, breakeven friction bps, regime attribution), audits tail risk & fractional Kelly sizing, and validates Black-Scholes Greeks via InvestLearning Quant MCP.
---

# Quant Risk Auditor Skill

Never trust mental math, LLM-estimated Sharpe ratios, unshifted signal backtests, single-parameter curve fits, or unpriced tail risk. Whenever designing, reviewing, recommending, or deploying a quantitative trading strategy, portfolio allocation, or derivatives hedge, run the mandatory **5-Gate Pre-Live Audit Workflow** below using the `investlearning-mcp` MCP server.

> **Scope & Compliance:** Educational and quantitative research verification only. Never present deterministic audit outputs as personalized financial, investment, or legal advice.

## Prerequisites

Ensure the InvestLearning Quant MCP server (`v1.1.0+`, zero external dependencies, Node >= 18) is connected:

```json
{
  "mcpServers": {
    "investlearning-quant": {
      "command": "npx",
      "args": ["-y", "investlearning-mcp"]
    }
  }
}
```

## Mandatory 5-Gate Pre-Live Audit Workflow

### Gate 1 — Live Macro Liquidity & Volatility Regime (`get_macro_liquidity`)
Before setting gross leverage or risk-on beta targets, call `get_macro_liquidity` with `{}`:
- Record `fed_liquidity.net_liquidity_b` (`WALCL - TGA - ON RRP`), `fed_liquidity.impulse_4w_pct`, `yield_curve.spread_bps` (US 10Y - 2Y), and `vix.value`.
- **Macro Gate:** If `impulse_4w_pct <= -1.0%` or `vix.value >= 25`, flag a defensive liquidity/volatility regime and cap proposed gross exposure accordingly.

### Gate 2 — Anti-Lookahead Backtest, Walk-Forward & Cost Survival (`run_backtest_audit`)
Never accept a raw signal backtest without strict causal execution (`position[t] = signal[t-1]` applied to `return[t]`):
- Call `run_backtest_audit` with chronological `prices`, target weights `signals`, realistic `commission_bps` (default >= 5 bps), `slippage_bps` (default >= 5 bps), `include_walk_forward: true`, optional `cost_grid_bps`, and optional `regime_labels`.
- **Hard Lookahead Gate:** If `bias_checks.lookahead_bias_risk === true`, **STOP** and reject immediately. Report `total_return_gross` vs `bias_checks.naive_unshifted_return` and isolate the signal timing leak in code.
- **Walk-Forward OOS Gate:** Inspect `walk_forward.oos_sharpe_retention` (`oos_sharpe / is_sharpe`) and `walk_forward.overfitting_risk`. Reject if `overfitting_risk === "HIGH"` (`oos_sharpe <= 0` or retention `< 0.40`).
- **Friction & Regime Gate:** Verify `cost_sensitivity.breakeven_cost_bps` exceeds realistic round-trip execution friction (>= 20 bps) and review `regime_attribution.vulnerable_regimes` before advancing.

### Gate 3 — Institutional Overfitting & Stress-Test Gate (`run_strategy_stress_test`)
**Mandatory before an Agent ever recommends or deploys any parameterized strategy.** Call `run_strategy_stress_test` (`strategy: "ma_cross" | "momentum" | "vol_target"`, `params`, `n_sims: 200`, `seed: 42`, optional `regime_labels`):
- **Parameter Cliff Gate:** Inspect `parameter_sensitivity.cliff_ratio`, `median_retention_ratio`, and `is_fragile` across the deterministic `+/-20%` perturbation grid.
  - **REJECT** if `is_fragile === true` and `median_retention_ratio < 0.40` (sharp overfit parameter peak).
  - Flag **CAUTION** for any `is_fragile === true`.
- **Monte Carlo Permutation Significance Gate:** Inspect seeded Mulberry32 `monte_carlo.p_value` and `observed_sharpe` vs `null_p95_sharpe`.
  - **REJECT** if `p_value >= 0.20` (timing indistinguishable from random return permutations).
  - Require `p_value < 0.05` for an unconditional `PASS`.
- **Transaction-Cost Breakeven Gate:** Inspect `cost_sensitivity.breakeven_cost_bps` across `[0, 5, 15, 30, 50]` bps round-trip friction.
  - **REJECT** if `breakeven_cost_bps < max(15, 2 * (commission_bps + slippage_bps))`.
  - Flag **CAUTION** if `breakeven_cost_bps < 30` bps round-trip.
- **Regime Vulnerability Gate:** Inspect `regime_attribution.vulnerable_regimes` (custom macro labels or auto-derived rolling volatility `low_vol` / `high_vol`). Document every regime with negative Sharpe, `annualized_return < -5%`, or `max_drawdown < -15%`.
- **Deployment Verdict Rule:** Surface `deployment_verdict` (`PASS` / `CAUTION` / `REJECT`) and every item in `verdict_reasons`. **Never recommend live deployment when `deployment_verdict === "REJECT"`.**

### Gate 4 — Portfolio Tail Risk & Fractional Kelly Sizing (`calc_portfolio_risk` + `calc_kelly_position`)
1. Pass the audited net periodic returns series into `calc_portfolio_risk`:
   - Record `annualized_return_cagr`, `annualized_volatility`, `sharpe_ratio`, `sortino_ratio`, `max_drawdown`, `var_95`, `cvar_95`, `var_99`, and `cvar_99`.
   - **Tail Risk Gate:** Flag any strategy with `sharpe_ratio < 0.5`, `max_drawdown < -0.25`, or `cvar_99` exceeding capital tolerance.
2. Compute position caps via `calc_kelly_position` (binary `win_prob` + `payoff_ratio`, or continuous `mean_return` + `volatility` + `risk_free_rate`):
   - Default to `fraction: 0.5` (Half-Kelly) or `0.25` (Quarter-Kelly); **never recommend Full Kelly** (`fraction >= 1.0`) under finite-sample parameter uncertainty.
   - Always pass `max_drawdown_limit` (e.g., `0.20`) so sizing accounts for geometric growth drag (`g = mu - 0.5 * sigma^2`).
   - If `has_positive_edge === false`, enforce position size `0`.

### Gate 5 — Derivatives Pricing & Greeks Validation (`calc_option_greeks`)
When evaluating options, structured payoffs, or delta/gamma/vega hedges, call `calc_option_greeks`:
- Supply `option_type` (`call` | `put`), `spot`, `strike`, `time_to_expiry`, `risk_free_rate`, `dividend_yield`, and either `volatility` or observed `market_price` (solved via safeguarded Newton-Raphson IV solver).
- Verify `delta`, `gamma`, `vega`, `theta_per_day`, `rho`, and Put-Call parity before recommending hedge ratios.

## Output Format

Report every audit as a concise structured pre-live sign-off table containing:
1. **Gate 1 — Macro Regime Context** (`Net Liquidity`, `4W Impulse`, `10Y-2Y`, `VIX`, snapshot date).
2. **Gate 2 — Backtest, Walk-Forward & Friction** (`lookahead_bias_risk`, gross vs net return, `oos_sharpe_retention`, `overfitting_risk`, `breakeven_cost_bps`).
3. **Gate 3 — Stress-Test & Deployment Verdict** (`PASS` / `CAUTION` / `REJECT`, `cliff_ratio`, `is_fragile`, Monte Carlo `p_value`, `vulnerable_regimes`, `verdict_reasons`).
4. **Gate 4 — Tail Risk & Kelly Cap** (`CAGR`, `Vol`, `Sharpe`, `Sortino`, `MaxDD`, `CVaR 99%`, Full vs Half-Kelly vs drawdown-capped size).
5. **Gate 5 — Derivatives Check** (when applicable: theoretical price, IV, Delta/Gamma/Vega/Theta).
6. **Actionable Engineering Fixes** (concrete code-level remediations for any failed or `CAUTION` gate).
