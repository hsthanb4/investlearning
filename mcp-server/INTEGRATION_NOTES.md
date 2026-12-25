# Integration Notes for Parallel Web Merge

To respect the parallel worktree file boundary (`mcp-server/` and `skills/quant-risk-auditor/` only), `web/.well-known/agent-card.json` was intentionally left untouched on this branch while `mcp-server/vendor/agent-card.json` was updated to v1.1.0 with all 6 MCP tools.

## Exact Sync for `web/.well-known/agent-card.json`

After merging, sync `web/.well-known/agent-card.json` with `mcp-server/vendor/agent-card.json`:

1. Bump `"version"` to `"1.1.0"` and update top-level `"description"` to include institutional strategy stress testing.
2. Update the `"run_backtest_audit"` skill entry and append the `"run_strategy_stress_test"` skill entry inside `"skills"`:

```json
    {
      "id": "run_backtest_audit",
      "name": "Anti-Lookahead Backtest, Walk-Forward & Regime Audit",
      "description": "Enforces signal[t-1] * return[t] execution with commission/slippage bps, walk-forward IS/OOS Sharpe retention, round-trip cost survival matrix, and macro/volatility regime attribution.",
      "tags": [
        "backtest",
        "lookahead-bias",
        "walk-forward",
        "slippage",
        "regime-attribution",
        "audit"
      ]
    },
    {
      "id": "run_strategy_stress_test",
      "name": "Institutional Strategy Overfitting & Stress Test",
      "description": "Evaluates parameterized strategies (ma_cross, momentum, vol_target) via +/-20% parameter cliff detection, seeded Mulberry32 Monte Carlo permutation p-value, walk-forward retention, breakeven transaction cost bps, regime vulnerability warnings, and PASS/CAUTION/REJECT deployment verdict.",
      "tags": [
        "stress-test",
        "overfitting",
        "parameter-cliff",
        "monte-carlo",
        "walk-forward",
        "regime-attribution"
      ]
    }
```

Or simply copy directly during merge:

```bash
cp mcp-server/vendor/agent-card.json web/.well-known/agent-card.json
```
