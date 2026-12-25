---
name: quant-risk-auditor
description: Mandatory deterministic quantitative risk audit workflow for coding and quant agents. Verifies macro liquidity regime, enforces anti-lookahead backtests with transaction costs, audits portfolio tail risk (Sharpe/Sortino/MaxDD/CVaR), computes fractional Kelly sizing, and validates Black-Scholes option Greeks via InvestLearning Quant MCP.
---

# Quant Risk Auditor Skill

Never trust mental math, LLM-estimated Sharpe ratios, unshifted signal backtests, or unpriced tail risk. Whenever designing, reviewing, or modifying a quantitative trading strategy, portfolio allocation, or derivatives hedge, run the deterministic 5-step audit pipeline below using the `investlearning-mcp` MCP server.

> **Scope & Compliance:** Educational and quantitative research verification only. Never present deterministic audit outputs as personalized financial, investment, or legal advice.

## Prerequisites

Ensure the InvestLearning Quant MCP server is connected (zero external dependencies, Node >= 18):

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

## Mandatory 5-Step Audit Pipeline

### 1. Capture Live Macro Regime (`get_macro_liquidity`)
Before setting gross leverage or risk-on beta targets, call `get_macro_liquidity` with `{}`:
- Check `fed_liquidity.net_liquidity_b` (`WALCL - TGA - ON RRP`) and `fed_liquidity.impulse_4w_pct`.
- Check `yield_curve.spread_bps` (US 10Y - 2Y) and `vix.value`.
- **Gate:** If `impulse_4w_pct <= -1.0%` or `vix.value >= 25`, flag defensive regime and cap proposed gross exposure accordingly.

### 2. Enforce Anti-Lookahead & Friction Backtest (`run_backtest_audit`)
Never accept a raw signal backtest without causal execution shifting (`position[t] = signal[t-1]` applied to `return[t]`):
- Call `run_backtest_audit` with chronological `prices`, target weights `signals`, realistic `commission_bps` (default >= 5 bps), and `slippage_bps` (default >= 5 bps).
- **Hard Rejection Gate:** If `bias_checks.lookahead_bias_risk === true`, **STOP** and reject the strategy. Report `total_return_gross` vs `bias_checks.naive_unshifted_return` and identify the offending signal timing leak in code.
- **Cost Gate:** Compare `total_return_gross` vs `total_return_net` and inspect `cumulative_cost_drag` and `turnover`. Flag strategies whose alpha disappears under realistic transaction costs.

### 3. Audit Portfolio Tail Risk (`calc_portfolio_risk`)
Pass the audited net periodic returns series into `calc_portfolio_risk`:
- Record `cagr`, `annualized_volatility`, `sharpe_ratio`, `sortino_ratio`, `max_drawdown`, `var_95`, `cvar_95`, `var_99`, and `cvar_99`.
- **Risk Gate:** Flag any strategy with `sharpe_ratio < 0.5`, `max_drawdown < -0.25`, or `cvar_99` exceeding the user's stated capital tolerance. Never evaluate return without tail loss (`CVaR`).

### 4. Compute Deterministic Position Sizing (`calc_kelly_position`)
Size exposure using `calc_kelly_position` (binary `win_prob` + `payoff_ratio`, or continuous `mean_return` + `volatility` + `risk_free_rate`):
- Default to `fraction: 0.5` (Half-Kelly) or `0.25` (Quarter-Kelly); **never recommend Full Kelly** (`fraction >= 1.0`) when parameters are estimated from finite samples.
- Always pass `max_drawdown_limit` (e.g., `0.20`) so sizing reflects geometric growth drag (`g = mu - 0.5 * sigma^2`) and drawdown caps.
- If `has_positive_edge === false`, enforce position size `0`.

### 5. Validate Derivatives Pricing & Greeks (`calc_option_greeks`)
When evaluating options, structured payoffs, or delta/gamma/vega hedges, call `calc_option_greeks`:
- Supply `option_type` (`call` | `put`), `spot`, `strike`, `time_to_expiry`, `risk_free_rate`, `dividend_yield`, and either `volatility` or observed `market_price` (solved via safeguarded Newton-Raphson IV solver).
- Verify `delta`, `gamma`, `vega`, `theta_daily`, `rho`, and Put-Call parity before recommending hedge ratios.

## Output Format

Report every audit as a concise structured table containing:
1. **Macro Regime Context** (`Net Liquidity`, `4W Impulse`, `10Y-2Y`, `VIX`, snapshot date).
2. **Backtest & Bias Verdict** (`PASS` / `REJECT`, `lookahead_bias_risk`, gross vs net return, cost drag, turnover).
3. **Tail Risk Profile** (`CAGR`, `Vol`, `Sharpe`, `Sortino`, `MaxDD`, `VaR 95%`, `CVaR 99%`).
4. **Position Sizing Cap** (Full Kelly vs Half-Kelly vs drawdown-capped allocation).
5. **Derivatives Check** (when applicable: theoretical price, IV, Delta/Gamma/Vega/Theta).
6. **Actionable Engineering Fixes** (concrete code-level fixes for any failed gate).
