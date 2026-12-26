/**
 * Pure deterministic quantitative finance calculations for InvestLearning MCP Server.
 * Zero external dependencies; boundary-validated inputs; educational & research use only.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_COST_GRID_BPS,
  simulateCausalSeries,
  walkForwardAudit,
  costSensitivityMatrix,
  regimeAttribution,
  runStrategyStressTest,
} from "./stress.mjs";

export { walkForwardAudit, costSensitivityMatrix, regimeAttribution, runStrategyStressTest };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VENDOR_LIVE_DATA_PATH = path.resolve(__dirname, "../vendor/live-market-data.json");
const REPO_LIVE_DATA_PATH = path.resolve(__dirname, "../../web/js/live-market-data.json");

function readUpdatedAtMs(filePath) {
  try {
    const snap = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    const parsed = snap.updated_at ? Date.parse(String(snap.updated_at).replace(" UTC", "Z").replace(" ", "T")) : NaN;
    if (Number.isFinite(parsed)) return parsed;
  } catch {
    // ignore parse errors and fall back to mtime
  }
  try {
    return fs.statSync(filePath).mtimeMs;
  } catch {
    return 0;
  }
}

export function resolveLiveDataPath() {
  if (process.env.INVESTLEARNING_LIVE_DATA_PATH && fs.existsSync(process.env.INVESTLEARNING_LIVE_DATA_PATH)) {
    return process.env.INVESTLEARNING_LIVE_DATA_PATH;
  }
  const hasRepo = fs.existsSync(REPO_LIVE_DATA_PATH);
  const hasVendor = fs.existsSync(VENDOR_LIVE_DATA_PATH);
  if (hasRepo && hasVendor) {
    // Prefer fresher snapshot; on tie, prefer repo-local web/js/live-market-data.json
    return readUpdatedAtMs(REPO_LIVE_DATA_PATH) >= readUpdatedAtMs(VENDOR_LIVE_DATA_PATH)
      ? REPO_LIVE_DATA_PATH
      : VENDOR_LIVE_DATA_PATH;
  }
  if (hasRepo) return REPO_LIVE_DATA_PATH;
  return VENDOR_LIVE_DATA_PATH;
}

export const DEFAULT_LIVE_DATA_PATH = resolveLiveDataPath();

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);
const DISCLAIMER = "Educational and research computation only. Not financial or investment advice.";

function assertFiniteNumber(val, name) {
  if (typeof val !== "number" || !Number.isFinite(val)) {
    throw new Error(`Invalid parameter '${name}': expected a finite number.`);
  }
}

function round(val, digits = 6) {
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

/** Standard normal PDF phi(x) */
export function normPdf(x) {
  return INV_SQRT_2PI * Math.exp(-0.5 * x * x);
}

/** Standard normal CDF Phi(x) via Abramowitz & Stegun 7.1.26 (|err| < 1.5e-7) */
export function normCdf(x) {
  const sign = x < 0 ? -1 : 1;
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const poly =
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t);
  const erf = 1 - poly * Math.exp(-z * z);
  return 0.5 * (1 + sign * erf);
}

/** Tool 1: Read live Federal Reserve Net Liquidity & market regime snapshot */
export function getMacroLiquidity(dataPath = resolveLiveDataPath()) {
  const raw = fs.readFileSync(dataPath, "utf-8");
  const snap = JSON.parse(raw);
  const m = snap.metrics || {};
  const fed = m.fed_liquidity || {};
  const yc = m.yield_curve || {};
  const vix = m.vix || {};
  const usd = m.usd_broad || m.dxy || {};

  const recomputedNet =
    typeof fed.walcl_b === "number" && typeof fed.tga_b === "number" && typeof fed.rrp_b === "number"
      ? round(fed.walcl_b - fed.tga_b - fed.rrp_b, 2)
      : null;

  const usdBlock = {
    date: usd.date || null,
    value: usd.value ?? null,
    series_id: usd.series_id || "DTWEXBGS",
    label: usd.label || "USD Broad (DTWEXBGS)",
  };

  return {
    updated_at: snap.updated_at || null,
    fetch_status: snap.fetch_status || null,
    source: snap.source || null,
    fed_liquidity: {
      date: fed.date || null,
      walcl_b: fed.walcl_b ?? null,
      tga_b: fed.tga_b ?? null,
      rrp_b: fed.rrp_b ?? null,
      net_liquidity_b: fed.net_liquidity_b ?? recomputedNet,
      recomputed_net_liquidity_b: recomputedNet,
      net_liq_4w_b: fed.net_liq_4w_b ?? null,
      impulse_4w_pct: fed.impulse_4w_pct ?? null,
      signal: fed.signal || null,
    },
    yield_curve: {
      date: yc.date || null,
      us10y: yc.us10y ?? null,
      us02y: yc.us02y ?? null,
      spread_bps: yc.spread_bps ?? null,
      regime: yc.regime || null,
    },
    vix: { date: vix.date || null, value: vix.value ?? null, regime: vix.regime || null },
    usd_broad: usdBlock,
    // Legacy alias retained for backward compatibility; true FRED series is DTWEXBGS.
    dxy: usdBlock,
    disclaimer: DISCLAIMER,
  };
}

/** Tool 2: Exact Kelly Criterion, geometric growth drag, and drawdown-aware sizing */
export function calcKellyPosition(params = {}) {
  const fraction = params.fraction ?? 0.5;
  assertFiniteNumber(fraction, "fraction");
  if (fraction <= 0 || fraction > 2) {
    throw new Error("Parameter 'fraction' must be in (0, 2].");
  }

  const maxDd = params.max_drawdown_limit;
  if (maxDd !== undefined) {
    assertFiniteNumber(maxDd, "max_drawdown_limit");
    if (maxDd <= 0 || maxDd >= 1) throw new Error("Parameter 'max_drawdown_limit' must be in (0, 1).");
  }

  const isBinary = params.win_prob !== undefined || params.payoff_ratio !== undefined;
  let mode, rawKelly, mean, vol, rf = 0, exactLogGrowthAtFrac = null, ruinRisk = false, ruinWarning = null;

  if (isBinary) {
    mode = "binary_bet";
    const p = params.win_prob;
    const b = params.payoff_ratio;
    assertFiniteNumber(p, "win_prob");
    assertFiniteNumber(b, "payoff_ratio");
    if (p <= 0 || p >= 1) throw new Error("Parameter 'win_prob' must be in (0, 1).");
    if (b <= 0) throw new Error("Parameter 'payoff_ratio' must be > 0.");

    const q = 1 - p;
    rawKelly = (p * b - q) / b;
    mean = p * b - q;
    const variance = p * q * (b + 1) ** 2;
    vol = Math.sqrt(variance);
    const fApplied = Math.max(0, rawKelly) * fraction;
    if (fApplied >= 1) {
      ruinRisk = true;
      ruinWarning =
        "Ruin zone: applied binary bet fraction >= 1.0 (100% of bankroll) implies -Infinity expected log growth and certainty of ruin on any losing trial.";
    } else {
      exactLogGrowthAtFrac = p * Math.log(1 + fApplied * b) + q * Math.log(1 - fApplied);
    }
  } else {
    mode = "continuous_gaussian";
    mean = params.mean_return;
    vol = params.volatility;
    rf = params.risk_free_rate ?? 0;
    assertFiniteNumber(mean, "mean_return");
    assertFiniteNumber(vol, "volatility");
    assertFiniteNumber(rf, "risk_free_rate");
    if (vol <= 0) throw new Error("Parameter 'volatility' must be > 0.");
    rawKelly = (mean - rf) / (vol * vol);
  }

  const fullKelly = Math.max(0, rawKelly);
  const halfKelly = 0.5 * fullKelly;
  const fractionalKelly = fraction * fullKelly;
  const variance = vol * vol;
  const volatilityDrag = 0.5 * variance;
  const unleveredGeometricGrowth = mean - volatilityDrag;
  const expectedGeometricGrowthAtFraction =
    rf + fractionalKelly * (mean - rf) - 0.5 * fractionalKelly * fractionalKelly * variance;

  // Continuous-time Kelly drawdown bound: P(drawdown >= D) ≈ (1 - D)^(2/c - 1) for fraction c = f/f*
  const ddTarget = maxDd ?? 0.2;
  const probHitDrawdown =
    ruinRisk ? 1 : fullKelly === 0 ? 0 : fraction >= 2 ? 1 : Math.pow(1 - ddTarget, 2 / fraction - 1);

  // Conservative drawdown-capped position: keep 2-sigma drawdown within max_drawdown_limit
  const ddCap = maxDd !== undefined && vol > 0 ? Math.min(fractionalKelly, maxDd / (2 * vol)) : fractionalKelly;

  return {
    mode,
    has_positive_edge: rawKelly > 0,
    ruin_risk: ruinRisk,
    ruin_warning: ruinWarning,
    raw_kelly: round(rawKelly),
    full_kelly: round(fullKelly),
    half_kelly: round(halfKelly),
    requested_multiplier: fraction,
    fractional_kelly: round(fractionalKelly),
    drawdown_capped_fraction: round(Math.max(0, ddCap)),
    arithmetic_mean: round(mean),
    volatility: round(vol),
    volatility_drag: round(volatilityDrag),
    unlevered_geometric_growth: round(unleveredGeometricGrowth),
    expected_geometric_growth_at_fraction: ruinRisk
      ? null
      : round(expectedGeometricGrowthAtFrac(exactLogGrowthAtFrac, expectedGeometricGrowthAtFraction)),
    drawdown_reference_level: ddTarget,
    approx_prob_drawdown_hit: round(probHitDrawdown),
    disclaimer: DISCLAIMER,
  };
}

function expectedGeometricGrowthAtFrac(exactVal, approxVal) {
  return exactVal !== null ? exactVal : approxVal;
}

/** Tool 3: Portfolio risk metrics (CAGR, Volatility, Sharpe, Sortino, MaxDD, VaR/CVaR) */
export function calcPortfolioRisk(params = {}) {
  const { returns, periods_per_year = 252, risk_free_rate = 0 } = params;
  if (!Array.isArray(returns) || returns.length < 2) {
    throw new Error("Parameter 'returns' must be an array of at least 2 finite numbers.");
  }
  returns.forEach((r, i) => assertFiniteNumber(r, `returns[${i}]`));
  assertFiniteNumber(periods_per_year, "periods_per_year");
  assertFiniteNumber(risk_free_rate, "risk_free_rate");
  if (periods_per_year <= 0) throw new Error("Parameter 'periods_per_year' must be > 0.");

  const n = returns.length;
  const mean = returns.reduce((a, b) => a + b, 0) / n;
  const rfPerPeriod = risk_free_rate / periods_per_year;
  const sampleVar = returns.reduce((acc, r) => acc + (r - mean) ** 2, 0) / (n - 1);
  const std = Math.sqrt(sampleVar);
  const downsideSq = returns.reduce((acc, r) => {
    const diff = r - rfPerPeriod;
    return diff < 0 ? acc + diff * diff : acc;
  }, 0);
  const downsideDev = Math.sqrt(downsideSq / n);

  let equity = 1;
  let peak = 1;
  let peakIdx = 0;
  let maxDd = 0;
  let ddPeakIdx = 0;
  let ddTroughIdx = 0;

  for (let i = 0; i < n; i++) {
    equity *= 1 + returns[i];
    if (equity > peak) {
      peak = equity;
      peakIdx = i;
    }
    const dd = peak > 0 ? equity / peak - 1 : -1;
    if (dd < maxDd) {
      maxDd = dd;
      ddPeakIdx = peakIdx;
      ddTroughIdx = i;
    }
  }

  const cumulativeReturn = equity - 1;
  const cagr = equity > 0 ? Math.pow(equity, periods_per_year / n) - 1 : -1;
  const annVol = std * Math.sqrt(periods_per_year);
  const sharpe = std > 0 ? ((mean - rfPerPeriod) / std) * Math.sqrt(periods_per_year) : 0;
  const sortino = downsideDev > 0 ? ((mean - rfPerPeriod) / downsideDev) * Math.sqrt(periods_per_year) : null;

  const sorted = [...returns].sort((a, b) => a - b);
  const tailRisk = (conf) => {
    const alpha = Math.round((1 - conf) * 1e10) / 1e10;
    const idx = Math.max(0, Math.min(n - 1, Math.ceil(alpha * n) - 1));
    const cutoff = sorted[idx];
    const tail = sorted.slice(0, idx + 1);
    const cvarMean = tail.reduce((a, b) => a + b, 0) / tail.length;
    return { var: round(Math.max(0, -cutoff)), cvar: round(Math.max(0, -cvarMean)) };
  };

  const r95 = tailRisk(0.95);
  const r99 = tailRisk(0.99);

  return {
    observations: n,
    periods_per_year,
    cumulative_return: round(cumulativeReturn),
    annualized_return_cagr: round(cagr),
    annualized_return_arithmetic: round(mean * periods_per_year),
    annualized_volatility: round(annVol),
    sharpe_ratio: round(sharpe),
    sortino_ratio: sortino !== null ? round(sortino) : null,
    max_drawdown: round(maxDd),
    max_drawdown_peak_index: ddPeakIdx,
    max_drawdown_trough_index: ddTroughIdx,
    var_95: r95.var,
    cvar_95: r95.cvar,
    var_99: r99.var,
    cvar_99: r99.cvar,
    disclaimer: DISCLAIMER,
  };
}

function bsmPriceAndGreeks(type, S, K, T, r, q, sigma) {
  const sqrtT = Math.sqrt(T);
  const discR = Math.exp(-r * T);
  const discQ = Math.exp(-q * T);
  const d1 = (Math.log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const pdfD1 = normPdf(d1);
  const cdfD1 = normCdf(d1);
  const cdfD2 = normCdf(d2);

  const isCall = type === "call";
  const price = isCall
    ? S * discQ * cdfD1 - K * discR * cdfD2
    : K * discR * normCdf(-d2) - S * discQ * normCdf(-d1);
  const delta = isCall ? discQ * cdfD1 : discQ * (cdfD1 - 1);
  const gamma = (discQ * pdfD1) / (S * sigma * sqrtT);
  const vega = S * discQ * pdfD1 * sqrtT;
  const theta = isCall
    ? -(S * discQ * pdfD1 * sigma) / (2 * sqrtT) - r * K * discR * cdfD2 + q * S * discQ * cdfD1
    : -(S * discQ * pdfD1 * sigma) / (2 * sqrtT) + r * K * discR * normCdf(-d2) - q * S * discQ * normCdf(-d1);
  const rho = isCall ? K * T * discR * cdfD2 : -K * T * discR * normCdf(-d2);

  return { price, delta, gamma, vega, theta, rho, d1, d2 };
}

function solveImpliedVol(type, S, K, T, r, q, marketPrice) {
  const discR = Math.exp(-r * T);
  const discQ = Math.exp(-q * T);
  const intrinsic = type === "call" ? Math.max(0, S * discQ - K * discR) : Math.max(0, K * discR - S * discQ);
  const upper = type === "call" ? S * discQ : K * discR;
  if (marketPrice < intrinsic - 1e-9 || marketPrice >= upper) {
    throw new Error(`market_price (${marketPrice}) violates no-arbitrage bounds [${round(intrinsic)}, ${round(upper)}).`);
  }

  let lo = 1e-6;
  let hi = 5.0;
  let sigma = Math.min(Math.max(Math.sqrt((2 * Math.PI) / T) * (marketPrice / S), 0.05), 2.0);

  for (let iter = 1; iter <= 100; iter++) {
    const { price, vega } = bsmPriceAndGreeks(type, S, K, T, r, q, sigma);
    const diff = price - marketPrice;
    if (Math.abs(diff) < 1e-8) return { iv: sigma, iterations: iter, converged: true };

    if (diff > 0) hi = sigma;
    else lo = sigma;

    const newton = vega > 1e-8 ? sigma - diff / vega : NaN;
    sigma = Number.isFinite(newton) && newton > lo && newton < hi ? newton : 0.5 * (lo + hi);
  }
  return { iv: sigma, iterations: 100, converged: false };
}

/** Tool 4: Exact Black-Scholes-Merton Greeks & Newton-Raphson Implied Volatility */
export function calcOptionGreeks(params = {}) {
  const type = String(params.option_type || "").toLowerCase();
  if (type !== "call" && type !== "put") {
    throw new Error("Parameter 'option_type' must be 'call' or 'put'.");
  }
  const { spot, strike, time_to_expiry, risk_free_rate, dividend_yield = 0, volatility, market_price } = params;
  assertFiniteNumber(spot, "spot");
  assertFiniteNumber(strike, "strike");
  assertFiniteNumber(time_to_expiry, "time_to_expiry");
  assertFiniteNumber(risk_free_rate, "risk_free_rate");
  assertFiniteNumber(dividend_yield, "dividend_yield");
  if (spot <= 0 || strike <= 0 || time_to_expiry <= 0) {
    throw new Error("Parameters 'spot', 'strike', and 'time_to_expiry' must be > 0.");
  }

  let sigma = volatility;
  let ivSolve = null;

  if (market_price !== undefined) {
    assertFiniteNumber(market_price, "market_price");
    if (market_price <= 0) throw new Error("Parameter 'market_price' must be > 0.");
    ivSolve = solveImpliedVol(type, spot, strike, time_to_expiry, risk_free_rate, dividend_yield, market_price);
    sigma = ivSolve.iv;
  } else {
    assertFiniteNumber(sigma, "volatility");
    if (sigma <= 0) throw new Error("Parameter 'volatility' must be > 0.");
  }

  const g = bsmPriceAndGreeks(type, spot, strike, time_to_expiry, risk_free_rate, dividend_yield, sigma);
  return {
    option_type: type,
    inputs: { spot, strike, time_to_expiry, risk_free_rate, dividend_yield, volatility: round(sigma) },
    price: round(g.price),
    delta: round(g.delta),
    gamma: round(g.gamma),
    vega: round(g.vega),
    vega_per_1pct: round(g.vega / 100),
    theta_annual: round(g.theta),
    theta_per_day: round(g.theta / 365),
    rho: round(g.rho),
    rho_per_1pct: round(g.rho / 100),
    d1: round(g.d1),
    d2: round(g.d2),
    implied_volatility: ivSolve ? round(ivSolve.iv) : null,
    iv_solver: ivSolve,
    disclaimer: DISCLAIMER,
  };
}

/** Tool 5: Strict anti-lookahead backtest audit with walk-forward, cost survival, and regime attribution */
export function runBacktestAudit(params = {}) {
  const {
    prices,
    signals,
    commission_bps = 5,
    slippage_bps = 5,
    periods_per_year = 252,
    initial_capital = 100000,
    include_walk_forward = true,
    walk_forward_folds = 4,
    cost_grid_bps = DEFAULT_COST_GRID_BPS,
    regime_labels,
  } = params;

  if (!Array.isArray(prices) || prices.length < 3) {
    throw new Error("Parameter 'prices' must be an array of at least 3 positive numbers.");
  }
  if (!Array.isArray(signals) || signals.length !== prices.length) {
    throw new Error("Parameter 'signals' must be an array with the same length as 'prices'.");
  }
  prices.forEach((p, i) => {
    assertFiniteNumber(p, `prices[${i}]`);
    if (p <= 0) throw new Error(`prices[${i}] must be > 0.`);
  });
  signals.forEach((s, i) => assertFiniteNumber(s, `signals[${i}]`));
  assertFiniteNumber(commission_bps, "commission_bps");
  assertFiniteNumber(slippage_bps, "slippage_bps");
  assertFiniteNumber(periods_per_year, "periods_per_year");
  assertFiniteNumber(initial_capital, "initial_capital");
  if (commission_bps < 0 || slippage_bps < 0) throw new Error("Cost bps parameters must be >= 0.");
  if (typeof include_walk_forward !== "boolean") {
    throw new Error("Parameter 'include_walk_forward' must be a boolean.");
  }

  const oneWayCostBps = commission_bps + slippage_bps;
  const sim = simulateCausalSeries(prices, signals, oneWayCostBps);
  const { assetReturns, grossReturns, netReturns, totalTurnover, totalCostDrag, tradeCount } = sim;

  const naiveLookaheadReturns = new Array(netReturns.length);
  const equityCurve = [initial_capital];
  let equity = initial_capital;

  for (let i = 0; i < netReturns.length; i++) {
    naiveLookaheadReturns[i] = signals[i + 1] * assetReturns[i];
    equity *= 1 + netReturns[i];
    equityCurve.push(round(equity, 2));
  }

  const netStats = calcPortfolioRisk({ returns: netReturns, periods_per_year });
  const grossCum = grossReturns.reduce((eq, r) => eq * (1 + r), 1) - 1;
  const naiveCum = naiveLookaheadReturns.reduce((eq, r) => eq * (1 + r), 1) - 1;
  const lookaheadGap = naiveCum - grossCum;
  const annualizedTurnover = (totalTurnover / netReturns.length) * periods_per_year;

  const walkForward = include_walk_forward
    ? walkForwardAudit({
        prices,
        signals,
        folds: walk_forward_folds,
        commission_bps,
        slippage_bps,
        periods_per_year,
        _sim: sim,
      })
    : null;
  const costSensitivity = costSensitivityMatrix({
    prices,
    signals,
    cost_grid_bps,
    periods_per_year,
    _sim: sim,
  });
  const regimes = regimeAttribution({
    prices,
    signals,
    regime_labels,
    commission_bps,
    slippage_bps,
    periods_per_year,
    _sim: sim,
  });

  return {
    execution_rule: "position[t] = signal[t - 1] applied to return[t] = prices[t]/prices[t - 1] - 1",
    bars: prices.length,
    return_periods: netReturns.length,
    initial_capital,
    final_equity: round(equity, 2),
    total_return_net: netStats.cumulative_return,
    total_return_gross: round(grossCum),
    annualized_return_cagr: netStats.annualized_return_cagr,
    annualized_volatility: netStats.annualized_volatility,
    sharpe_ratio: netStats.sharpe_ratio,
    sortino_ratio: netStats.sortino_ratio,
    max_drawdown: netStats.max_drawdown,
    trade_count: tradeCount,
    total_turnover: round(totalTurnover),
    annualized_turnover: round(annualizedTurnover),
    total_cost_bps_per_side: oneWayCostBps,
    cumulative_cost_drag: round(totalCostDrag),
    equity_curve: equityCurve,
    bias_checks: {
      anti_lookahead_enforced: true,
      naive_unshifted_return: round(naiveCum),
      lookahead_return_inflation: round(lookaheadGap),
      lookahead_bias_risk: lookaheadGap > 0.005,
      high_turnover_warning: annualizedTurnover > 50,
      cost_erosion_warning: grossCum > 0 && totalCostDrag > 0.3 * grossCum,
    },
    walk_forward: walkForward,
    cost_sensitivity: costSensitivity,
    regime_attribution: regimes,
    disclaimer: DISCLAIMER,
  };
}
