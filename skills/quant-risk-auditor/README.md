# Quant Risk Auditor (`skills/quant-risk-auditor`)

An open-source Agent Skill for Claude Code, Cursor, Codex, Windsurf, and Antigravity that enforces a **5-gate institutional pre-live risk & overfitting audit workflow** backed by `investlearning-mcp`.

## What It Prevents

- **Lookahead Bias & Walk-Forward Collapse:** Enforces strict `signal[t-1] * return[t]` execution, detects lookahead return inflation, and computes expanding/rolling walk-forward IS/OOS Sharpe retention (`run_backtest_audit`).
- **Parameter Cliffs & Data-Mined Peaks:** Runs `+/-20%` neighborhood perturbation grids (`cliff_ratio`, `is_fragile`) and deterministic seeded Mulberry32 Monte Carlo permutation p-value tests before any strategy is recommended or deployed (`run_strategy_stress_test`).
- **Hidden Slippage & Regime Fragility:** Computes exact breakeven round-trip transaction cost bps across `[0, 5, 15, 30, 50]` bps friction and attributes returns/Sharpe/MaxDD across custom macro regimes or auto-derived volatility regimes (`run_backtest_audit`, `run_strategy_stress_test`).
- **Over-Leveraged Sizing & Tail-Risk Blindness:** Replaces guesswork with exact fractional Kelly sizing (`calc_kelly_position`) and Sharpe, Sortino, Max Drawdown, and historical VaR/CVaR 95%/99% (`calc_portfolio_risk`).
- **Hallucinated Option Greeks & Stale Macro Assumptions:** Computes exact Black-Scholes-Merton Greeks/IV (`calc_option_greeks`) and live Federal Reserve Net Liquidity (`WALCL - TGA - ON RRP`), 10Y-2Y spread, and VIX (`get_macro_liquidity`).

## 5-Gate Pre-Live Workflow

1. **Gate 1 (`get_macro_liquidity`):** Check Fed Net Liquidity impulse, 10Y-2Y curve, and VIX before sizing gross exposure.
2. **Gate 2 (`run_backtest_audit`):** Verify zero lookahead bias, walk-forward OOS retention, breakeven friction bps, and regime attribution.
3. **Gate 3 (`run_strategy_stress_test`):** Require non-fragile parameter plateau, Monte Carlo permutation `p_value < 0.05` (hard reject `>= 0.20`), breakeven cost survival, and explicit `PASS` / `CAUTION` / `REJECT` verdict.
4. **Gate 4 (`calc_portfolio_risk` + `calc_kelly_position`):** Audit MaxDD & CVaR 99%, then cap allocation with Half/Quarter-Kelly and `max_drawdown_limit`.
5. **Gate 5 (`calc_option_greeks`):** Validate exact BSM price, IV, and Greeks for any derivatives overlay.

## Quick Setup

### 1. Connect the MCP Server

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

Or run directly from a local clone of this repository:

```bash
node mcp-server/src/cli.mjs
```

### 2. Install the Skill

Copy `skills/quant-risk-auditor/` into your agent's skills directory (e.g., `~/.claude/skills/quant-risk-auditor/` or `~/.agents/skills/quant-risk-auditor/`), or install as a Claude plugin using `.claude-plugin/plugin.json`.

## License & Disclaimer

MIT License. Educational and quantitative engineering research only — not financial, investment, or trading advice.
