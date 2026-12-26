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
import { runStrategyStressTest } from "./stress.mjs";

export const TOOL_DEFINITIONS = [
  {
    name: "get_macro_liquidity",
    description:
      "Read the latest InvestLearning Federal Reserve Net Liquidity snapshot (WALCL - TGA - RRP), US 10Y-2Y yield curve, VIX, and USD Broad Index (FRED DTWEXBGS) with dates and source.",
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
      "Audit a price/signal series with strict anti-lookahead execution (signal[t-1] applied to return[t]), configurable commission and slippage bps, equity curve statistics, walk-forward IS/OOS retention, round-trip transaction cost survival matrix, and macro/volatility regime attribution.",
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
        include_walk_forward: {
          type: "boolean",
          description: "Include expanding walk-forward IS/OOS Sharpe retention audit (default true).",
        },
        walk_forward_folds: {
          type: "integer",
          minimum: 1,
          maximum: 20,
          description: "Number of walk-forward IS/OOS folds (default 4).",
        },
        cost_grid_bps: {
          type: "array",
          items: { type: "number" },
          description: "Round-trip friction bps grid for cost sensitivity matrix (default [0, 5, 15, 30, 50]).",
        },
        regime_labels: {
          type: "array",
          items: { type: "string" },
          description:
            "Optional regime labels aligned with prices length (e.g. easing, tightening, high_vol, low_vol); auto-derives rolling volatility regimes when omitted.",
        },
      },
      required: ["prices", "signals"],
      additionalProperties: false,
    },
  },
  {
    name: "run_strategy_stress_test",
    description:
      "Run institutional overfitting & stress-testing diagnostics on a parameterized strategy (ma_cross, momentum, or vol_target): +/-20% parameter cliff detection, deterministic Mulberry32 Monte Carlo permutation p-value, walk-forward OOS retention, round-trip cost survival matrix, macro/volatility regime attribution, and PASS/CAUTION/REJECT deployment verdict.",
    inputSchema: {
      type: "object",
      properties: {
        prices: {
          type: "array",
          items: { type: "number" },
          minItems: 20,
          description: "Chronological asset price array (at least 20 positive prices).",
        },
        strategy: {
          type: "string",
          enum: ["ma_cross", "momentum", "vol_target"],
          description: "Built-in causal strategy template to stress-test.",
        },
        params: {
          type: "object",
          description:
            "Strategy parameters: ma_cross ({ fast, slow }), momentum ({ lookback, threshold }), or vol_target ({ lookback, target_vol, max_leverage }).",
        },
        allow_short: { type: "boolean", description: "Allow short (-1) signals for ma_cross/momentum (default false)." },
        commission_bps: { type: "number", description: "One-way commission in basis points (default 5)." },
        slippage_bps: { type: "number", description: "One-way slippage in basis points (default 5)." },
        periods_per_year: { type: "number", description: "Annualization factor (default 252)." },
        folds: { type: "integer", minimum: 1, maximum: 20, description: "Walk-forward IS/OOS fold count (default 4)." },
        cost_grid_bps: {
          type: "array",
          items: { type: "number" },
          description: "Round-trip friction bps grid (default [0, 5, 15, 30, 50]).",
        },
        n_sims: {
          type: "integer",
          minimum: 10,
          maximum: 2000,
          description: "Number of seeded Monte Carlo return permutations (default 200).",
        },
        seed: { type: "integer", description: "Deterministic Mulberry32 PRNG seed (default 42)." },
        regime_labels: {
          type: "array",
          items: { type: "string" },
          description: "Optional macro/volatility regime labels aligned with prices length.",
        },
      },
      required: ["prices", "strategy"],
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
  run_strategy_stress_test: (args) => runStrategyStressTest(args),
};

export function callTool(name, args = {}) {
  const fn = HANDLERS[name];
  if (!fn) {
    throw new Error(`Unknown tool: ${name}`);
  }
  return fn(args || {});
}
