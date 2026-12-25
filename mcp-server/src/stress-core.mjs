/**
 * Pure simulation, summary statistics, and causal strategy signal generators
 * shared across InvestLearning's overfitting & stress-testing engine.
 */

export const DISCLAIMER = "Educational and research computation only. Not financial or investment advice.";
export const DEFAULT_COST_GRID_BPS = [0, 5, 15, 30, 50];

export function round(val, digits = 6) {
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

export function assertFiniteNumber(val, name) {
  if (typeof val !== "number" || !Number.isFinite(val)) {
    throw new Error(`Invalid parameter '${name}': expected a finite number.`);
  }
}

export function validatePrices(prices, minBars = 3) {
  if (!Array.isArray(prices) || prices.length < minBars) {
    throw new Error(`Parameter 'prices' must be an array of at least ${minBars} positive numbers.`);
  }
  for (let i = 0; i < prices.length; i++) {
    assertFiniteNumber(prices[i], `prices[${i}]`);
    if (prices[i] <= 0) throw new Error(`prices[${i}] must be > 0.`);
  }
}

export function validateSignals(signals, expectedLength) {
  if (!Array.isArray(signals) || signals.length !== expectedLength) {
    throw new Error("Parameter 'signals' must be an array with the same length as 'prices'.");
  }
  for (let i = 0; i < signals.length; i++) {
    assertFiniteNumber(signals[i], `signals[${i}]`);
  }
}

export function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? 0.5 * (sorted[mid - 1] + sorted[mid]) : sorted[mid];
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fast Sharpe computation for inner loops (parameter grid & Monte Carlo permutations). */
export function computeSharpeFast(returns, periodsPerYear) {
  const n = returns.length;
  if (n < 2) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += returns[i];
  const mean = sum / n;
  let varSum = 0;
  for (let i = 0; i < n; i++) {
    const d = returns[i] - mean;
    varSum += d * d;
  }
  const std = Math.sqrt(varSum / (n - 1));
  return std > 1e-12 ? (mean / std) * Math.sqrt(periodsPerYear) : 0;
}

/** Core return statistics aligned with calcPortfolioRisk (sample std, CAGR, MaxDD, hit rate). */
export function summarizeReturns(returns, periodsPerYear = 252) {
  const n = returns.length;
  if (n === 0) {
    return {
      observations: 0, cumulative_return: 0, annualized_return_cagr: 0,
      annualized_volatility: 0, sharpe_ratio: 0, max_drawdown: 0, hit_rate: 0,
    };
  }

  let sum = 0, wins = 0, equity = 1, peak = 1, maxDd = 0;
  for (let i = 0; i < n; i++) {
    const r = returns[i];
    sum += r;
    if (r > 0) wins++;
    equity *= 1 + r;
    if (equity > peak) peak = equity;
    const dd = peak > 0 ? equity / peak - 1 : -1;
    if (dd < maxDd) maxDd = dd;
  }

  const mean = sum / n;
  let std = 0;
  if (n >= 2) {
    let varSum = 0;
    for (let i = 0; i < n; i++) varSum += (returns[i] - mean) ** 2;
    std = Math.sqrt(varSum / (n - 1));
  }

  const cagr = equity > 0 ? Math.pow(equity, periodsPerYear / n) - 1 : -1;
  const sharpe = std > 1e-12 ? (mean / std) * Math.sqrt(periodsPerYear) : 0;
  return {
    observations: n,
    cumulative_return: round(equity - 1),
    annualized_return_cagr: round(cagr),
    annualized_volatility: round(std * Math.sqrt(periodsPerYear)),
    sharpe_ratio: round(sharpe),
    max_drawdown: round(maxDd),
    hit_rate: round(wins / n, 4),
  };
}

/** Strict causal execution: position[t] = signal[t - 1] applied to prices[t] / prices[t - 1] - 1. */
export function simulateCausalSeries(prices, signals, oneWayCostBps = 10) {
  const costRate = oneWayCostBps / 10000;
  const count = prices.length - 1;
  const assetReturns = new Array(count);
  const positions = new Array(count);
  const turnovers = new Array(count);
  const grossReturns = new Array(count);
  const netReturns = new Array(count);

  let prevPos = 0, totalTurnover = 0, totalCostDrag = 0, tradeCount = 0;
  for (let t = 1; t < prices.length; t++) {
    const idx = t - 1;
    const assetRet = prices[t] / prices[t - 1] - 1;
    const pos = signals[t - 1];
    const deltaPos = Math.abs(pos - prevPos);
    const cost = deltaPos * costRate;

    if (deltaPos > 1e-12) tradeCount++;
    totalTurnover += deltaPos;
    totalCostDrag += cost;

    assetReturns[idx] = assetRet;
    positions[idx] = pos;
    turnovers[idx] = deltaPos;
    grossReturns[idx] = pos * assetRet;
    netReturns[idx] = pos * assetRet - cost;
    prevPos = pos;
  }

  return { assetReturns, positions, turnovers, grossReturns, netReturns, totalTurnover, totalCostDrag, tradeCount };
}

function maCrossSignals(prices, rawParams, allowShort) {
  const fast = rawParams.fast ?? 10;
  const slow = rawParams.slow ?? 30;
  assertFiniteNumber(fast, "params.fast");
  assertFiniteNumber(slow, "params.slow");
  if (!Number.isInteger(fast) || !Number.isInteger(slow) || fast < 1 || slow <= fast) {
    throw new Error("Strategy 'ma_cross' requires integer params with 1 <= fast < slow.");
  }
  const n = prices.length;
  const signals = new Array(n).fill(0);
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + prices[i];
  for (let t = slow - 1; t < n; t++) {
    const fastMa = (prefix[t + 1] - prefix[t + 1 - fast]) / fast;
    const slowMa = (prefix[t + 1] - prefix[t + 1 - slow]) / slow;
    signals[t] = fastMa > slowMa ? 1 : allowShort ? -1 : 0;
  }
  return { signals, resolvedParams: { fast, slow } };
}

function momentumSignals(prices, rawParams, allowShort) {
  const lookback = rawParams.lookback ?? 20;
  const threshold = rawParams.threshold ?? 0;
  assertFiniteNumber(lookback, "params.lookback");
  assertFiniteNumber(threshold, "params.threshold");
  if (!Number.isInteger(lookback) || lookback < 1) {
    throw new Error("Strategy 'momentum' requires integer lookback >= 1.");
  }
  const signals = new Array(prices.length).fill(0);
  for (let t = lookback; t < prices.length; t++) {
    const mom = prices[t] / prices[t - lookback] - 1;
    if (mom > threshold) signals[t] = 1;
    else if (allowShort && mom < -threshold) signals[t] = -1;
  }
  return { signals, resolvedParams: { lookback, threshold } };
}

function volTargetSignals(prices, rawParams, periodsPerYear) {
  const lookback = rawParams.lookback ?? 20;
  const target_vol = rawParams.target_vol ?? 0.15;
  const max_leverage = rawParams.max_leverage ?? 2.0;
  assertFiniteNumber(lookback, "params.lookback");
  assertFiniteNumber(target_vol, "params.target_vol");
  assertFiniteNumber(max_leverage, "params.max_leverage");
  if (!Number.isInteger(lookback) || lookback < 2 || target_vol <= 0 || max_leverage <= 0) {
    throw new Error("Strategy 'vol_target' requires integer lookback >= 2, target_vol > 0, max_leverage > 0.");
  }
  const n = prices.length;
  const signals = new Array(n).fill(0);
  const assetRets = new Array(n).fill(0);
  for (let t = 1; t < n; t++) assetRets[t] = prices[t] / prices[t - 1] - 1;
  const sqrtPpy = Math.sqrt(periodsPerYear);

  for (let t = lookback; t < n; t++) {
    let sum = 0;
    for (let j = t - lookback + 1; j <= t; j++) sum += assetRets[j];
    const mean = sum / lookback;
    let varSum = 0;
    for (let j = t - lookback + 1; j <= t; j++) varSum += (assetRets[j] - mean) ** 2;
    const annVol = Math.sqrt(varSum / (lookback - 1)) * sqrtPpy;
    signals[t] = annVol > 1e-8 ? Math.min(max_leverage, target_vol / annVol) : 0;
  }
  return { signals, resolvedParams: { lookback, target_vol, max_leverage } };
}

/** Generate causal strategy signals for built-in parameterized strategies. */
export function generateStrategySignals(prices, strategy, rawParams = {}, allowShort = false, periodsPerYear = 252) {
  if (strategy === "ma_cross") return maCrossSignals(prices, rawParams, allowShort);
  if (strategy === "momentum") return momentumSignals(prices, rawParams, allowShort);
  if (strategy === "vol_target") return volTargetSignals(prices, rawParams, periodsPerYear);
  throw new Error(`Unsupported strategy '${strategy}'. Expected 'ma_cross', 'momentum', or 'vol_target'.`);
}
