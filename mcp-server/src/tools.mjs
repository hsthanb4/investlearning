/**
 * Tool JSON Schemas and deterministic dispatcher for InvestLearning Quant MCP Server.
 */

import {
  getMacroLiquidity,
  calcKellyPosition,
  calcPortfolioRisk,
  calcOptionGreeks,
  runBacktestAudit,
} from "./math.mjs";

export const TOOL_DEFINITIONS = [
  {
    name: "get_macro_liquidity",
    description:
      "Read the latest InvestLearning Federal Reserve Net Liquidity snapshot (WALCL - TGA - RRP), US 10Y-2Y yield curve, VIX, and DXY with dates and source.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "calc_kelly_position",
    description:
      "Compute exact full/half/fractional Kelly position size, geometric growth drag g = mu - 0.5*sigma^2, and drawdown-aware sizing caps. Supports binary bet (win_prob + payoff_ratio) or continuous Gaussian (mean_return + volatility) modes.",
    inputSchema: {
      type: "object",
      properties: {
        win_prob: { type: "number", description: "Win probability p in (0, 1) for binary mode." },
        payoff_ratio: { type: "number", description: "Win/loss payoff ratio b > 0 for binary mode." },
        mean_return: { type: "number", description: "Expected return mu for continuous mode." },
        volatility: { type: "number", description: "Standard deviation sigma > 0 for continuous mode." },
        risk_free_rate: { type: "number", description: "Risk-free rate rf (default 0)." },
        fraction: { type: "number", description: "Kelly multiplier in (0, 2], default 0.5 (half-Kelly)." },
        max_drawdown_limit: { type: "number", description: "Optional max drawdown threshold in (0, 1), e.g. 0.20." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "calc_portfolio_risk",
    description:
      "Compute annualized return (CAGR & arithmetic), volatility, Sharpe, Sortino, Max Drawdown, and historical VaR/CVaR (95% & 99%) from a periodic returns series.",
    inputSchema: {
      type: "object",
      properties: {
        returns: {
          type: "array",
          items: { type: "number" },
          minItems: 2,
          description: "Periodic simple returns array (e.g. [0.01, -0.02, 0.015]).",
        },
        periods_per_year: { type: "number", description: "Annualization factor (default 252 for daily)." },
        risk_free_rate: { type: "number", description: "Annualized risk-free rate (default 0)." },
      },
      required: ["returns"],
      additionalProperties: false,
    },
  },
  {
    name: "calc_option_greeks",
    description:
      "Compute exact Black-Scholes-Merton European call/put price, Delta, Gamma, Vega, Theta, Rho, and optionally solve Implied Volatility via safeguarded Newton-Raphson.",
    inputSchema: {
      type: "object",
      properties: {
        option_type: { type: "string", enum: ["call", "put"] },
        spot: { type: "number", description: "Underlying spot price S > 0." },
        strike: { type: "number", description: "Strike price K > 0." },
        time_to_expiry: { type: "number", description: "Time to expiration T in years > 0." },
        risk_free_rate: { type: "number", description: "Continuously compounded risk-free rate r." },
        dividend_yield: { type: "number", description: "Continuous dividend yield q (default 0)." },
        volatility: { type: "number", description: "Annualized volatility sigma > 0 (required unless market_price is given)." },
        market_price: { type: "number", description: "Observed option price > 0 to solve implied volatility." },
      },
      required: ["option_type", "spot", "strike", "time_to_expiry", "risk_free_rate"],
      additionalProperties: false,
    },
  },
  {
    name: "run_backtest_audit",
    description:
      "Audit a price/signal series with strict anti-lookahead execution (signal[t-1] applied to return[t]), configurable commission and slippage bps, equity curve statistics, turnover, and lookahead bias checks.",
    inputSchema: {
      type: "object",
      properties: {
        prices: {
          type: "array",
          items: { type: "number" },
          minItems: 3,
          description: "Chronological asset price array (all > 0).",
        },
        signals: {
          type: "array",
          items: { type: "number" },
          minItems: 3,
          description: "Target position weight array matching prices length (e.g. 1, 0, -1).",
        },
        commission_bps: { type: "number", description: "One-way commission in basis points (default 5)." },
        slippage_bps: { type: "number", description: "One-way slippage in basis points (default 5)." },
        periods_per_year: { type: "number", description: "Annualization factor (default 252)." },
        initial_capital: { type: "number", description: "Starting portfolio capital (default 100000)." },
      },
      required: ["prices", "signals"],
      additionalProperties: false,
    },
  },
];

const HANDLERS = {
  get_macro_liquidity: () => getMacroLiquidity(),
  calc_kelly_position: (args) => calcKellyPosition(args),
  calc_portfolio_risk: (args) => calcPortfolioRisk(args),
  calc_option_greeks: (args) => calcOptionGreeks(args),
  run_backtest_audit: (args) => runBacktestAudit(args),
};

export function callTool(name, args = {}) {
  const fn = HANDLERS[name];
  if (!fn) {
    throw new Error(`Unknown tool: ${name}`);
  }
  return fn(args || {});
}
