# InvestLearning Quant Finance MCP Server

Zero-dependency, deterministic quantitative finance **Model Context Protocol (MCP)** server (Node.js >= 18, ESM) supporting both **stdio** and **Streamable HTTP JSON-RPC 2.0**.

> **Disclaimer:** Educational and quantitative research computations only. Not financial, investment, or trading advice.

## 6 Deterministic Tools

| Tool | Purpose |
|---|---|
| `get_macro_liquidity` | Reads `web/js/live-market-data.json` (or vendored snapshot) and returns structured Fed Net Liquidity (`WALCL - TGA - RRP`), 10Y-2Y yield curve, VIX, and USD Broad Index (`DTWEXBGS`) with dates & source. |
| `calc_kelly_position` | Exact full/half/fractional Kelly fraction (binary or continuous Gaussian), geometric growth drag `g = mu - 0.5*sigma^2`, and drawdown-capped sizing. |
| `calc_portfolio_risk` | Computes CAGR, arithmetic return, annualized volatility, Sharpe, Sortino, Max Drawdown, and historical VaR/CVaR (95% & 99%). |
| `calc_option_greeks` | Exact Black-Scholes-Merton call/put price, Delta, Gamma, Vega, Theta, Rho, and safeguarded Newton-Raphson implied volatility solver. |
| `run_backtest_audit` | Strict anti-lookahead (`position[t] = signal[t-1]` applied to `return[t]`), configurable commission & slippage bps, equity curve stats, walk-forward IS/OOS Sharpe retention, round-trip cost survival matrix (with exact breakeven bps), and macro/volatility regime attribution. |
| `run_strategy_stress_test` | Institutional overfitting & stress-testing suite for `ma_cross`, `momentum`, and `vol_target` strategies: `+/-20%` parameter cliff detection (`cliff_ratio`, `is_fragile`), deterministic Mulberry32 Monte Carlo permutation `p_value`, walk-forward retention, breakeven friction bps, regime vulnerability warnings, and `PASS` / `CAUTION` / `REJECT` deployment verdict. |

## Quick Start

### 1. Local stdio MCP (Claude Desktop / Cursor / Windsurf)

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

Or run directly from a local clone:

```bash
node mcp-server/src/cli.mjs
```

### 2. Streamable HTTP JSON-RPC 2.0

```bash
# Free local development mode (no API key required by default)
MCP_TRANSPORT=http PORT=8787 node mcp-server/src/cli.mjs

# Optional metered / paid HTTP mode (returns HTTP 402 Payment Required without valid X-API-Key)
REQUIRE_API_KEY=true MCP_API_KEYS="demo-key:100,pro-key" PORT=8787 node mcp-server/src/cli.mjs --http
```

Endpoints in HTTP mode:
- `POST /mcp` — JSON-RPC 2.0 (`initialize`, `ping`, `tools/list`, `tools/call`)
- `GET /health` — Health check
- `GET /openapi.json` — OpenAPI 3.1.0 spec
- `GET /.well-known/agent-card.json` — A2A Agent Discovery Card

## Running Tests & Standalone Pack Verification

```bash
cd mcp-server && npm test && npm run pack:verify
```
