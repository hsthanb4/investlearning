# Quant Risk Auditor (`skills/quant-risk-auditor`)

An open-source Agent Skill for Claude Code, Cursor, Codex, Windsurf, and Antigravity that enforces a deterministic quantitative risk audit pipeline backed by `investlearning-mcp`.

## What It Prevents

- **Lookahead Bias:** Rejects strategies where `signal[t]` leaks future `return[t]` (`run_backtest_audit`).
- **Over-Leveraged Sizing:** Replaces guesswork with exact fractional Kelly sizing and geometric growth drag (`calc_kelly_position`).
- **Tail-Risk Blindness:** Audits Sharpe, Sortino, Maximum Drawdown, and historical VaR/CVaR 95%/99% (`calc_portfolio_risk`).
- **Hallucinated Option Greeks:** Computes exact Black-Scholes-Merton prices, Greeks, and Newton-Raphson implied volatility (`calc_option_greeks`).
- **Stale Macro Assumptions:** Fetches live Federal Reserve Net Liquidity (`WALCL - TGA - ON RRP`), 10Y-2Y spread, and VIX (`get_macro_liquidity`).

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
