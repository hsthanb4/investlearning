/**
 * Institutional overfitting & stress-testing engine for InvestLearning Quant MCP Server.
 * Walk-forward OOS retention, cost survival matrix, parameter cliff detection,
 * Mulberry32 Monte Carlo permutation p-value, and macro/volatility regime attribution.
 */

import {
  DISCLAIMER,
  DEFAULT_COST_GRID_BPS,
  round,
  assertFiniteNumber,
  validatePrices,
  validateSignals,
  median,
  mulberry32,
  computeSharpeFast,
  summarizeReturns,
  simulateCausalSeries,
  generateStrategySignals,
} from "./stress-core.mjs";

export { DISCLAIMER, DEFAULT_COST_GRID_BPS, simulateCausalSeries, summarizeReturns, generateStrategySignals };

const PERTURBATION_FACTORS = [0.8, 0.9, 1.0, 1.1, 1.2];

/** 1. Walk-Forward Out-of-Sample Retention Audit (expanding or rolling folds). */
export function walkForwardAudit(params = {}) {
  const {
    prices, signals, folds = 4, mode = "expanding",
    commission_bps = 5, slippage_bps = 5, periods_per_year = 252, _sim = null,
  } = params;

  if (!_sim) {
    validatePrices(prices, 3);
    validateSignals(signals, prices.length);
  }
  assertFiniteNumber(folds, "folds");
  if (!Number.isInteger(folds) || folds < 1 || folds > 20) {
    throw new Error("Parameter 'folds' must be an integer in [1, 20].");
  }
  if (mode !== "expanding" && mode !== "rolling") {
    throw new Error("Parameter 'mode' must be 'expanding' or 'rolling'.");
  }

  const sim = _sim || simulateCausalSeries(prices, signals, commission_bps + slippage_bps);
  const totalBars = sim.netReturns.length;
  const maxFeasibleFolds = Math.floor(totalBars / 2) - 1;
  if (maxFeasibleFolds < 1) {
    return {
      available: false, mode, folds_requested: folds, folds_evaluated: 0,
      reason: "Insufficient observations for walk-forward split (minimum 5 price bars / 4 return periods required).",
      folds: [], is_sharpe: null, oos_sharpe: null, oos_sharpe_mean: null,
      oos_sharpe_retention: null, overfitting_risk: "INSUFFICIENT_DATA",
    };
  }

  const effectiveFolds = Math.min(folds, maxFeasibleFolds);
  const blockSize = Math.floor(totalBars / (effectiveFolds + 1));
  const foldResults = [];
  const stitchedOosReturns = [];

  for (let k = 0; k < effectiveFolds; k++) {
    const isStart = mode === "rolling" ? k * blockSize : 0;
    const isEnd = (k + 1) * blockSize;
    const oosEnd = k === effectiveFolds - 1 ? totalBars : (k + 2) * blockSize;
    const isSlice = sim.netReturns.slice(isStart, isEnd);
    const oosSlice = sim.netReturns.slice(isEnd, oosEnd);
    const isStats = summarizeReturns(isSlice, periods_per_year);
    const oosStats = summarizeReturns(oosSlice, periods_per_year);
    for (let i = 0; i < oosSlice.length; i++) stitchedOosReturns.push(oosSlice[i]);

    foldResults.push({
      fold: k + 1, is_bars: isSlice.length, oos_bars: oosSlice.length,
      is_return: isStats.cumulative_return, oos_return: oosStats.cumulative_return,
      is_annualized_return: isStats.annualized_return_cagr, oos_annualized_return: oosStats.annualized_return_cagr,
      is_sharpe: isStats.sharpe_ratio, oos_sharpe: oosStats.sharpe_ratio,
      fold_degradation: round(oosStats.sharpe_ratio - isStats.sharpe_ratio, 4),
      fold_retention: isStats.sharpe_ratio > 1e-6 ? round(oosStats.sharpe_ratio / isStats.sharpe_ratio, 4) : null,
    });
  }

  // Deduplicated IS window [0, effectiveFolds * blockSize) avoids 4x overweighting fold 1 in expanding mode
  const fullIsSpan = sim.netReturns.slice(0, effectiveFolds * blockSize);
  const fullIsStats = summarizeReturns(fullIsSpan, periods_per_year);
  const isSharpeFoldMean = foldResults.reduce((s, f) => s + f.is_sharpe, 0) / foldResults.length;
  const oosSharpeMean = foldResults.reduce((s, f) => s + f.oos_sharpe, 0) / foldResults.length;
  const meanFoldDegradation = foldResults.reduce((s, f) => s + f.fold_degradation, 0) / foldResults.length;
  const stitchedOos = summarizeReturns(stitchedOosReturns, periods_per_year);
  const isSharpe = fullIsStats.sharpe_ratio;
  const oosSharpe = stitchedOos.sharpe_ratio;
  const retention = isSharpe > 1e-6 ? oosSharpe / isSharpe : oosSharpe <= 0 ? 0 : null;
  const overfittingRisk =
    oosSharpe <= 0 || (retention !== null && retention < 0.4) ? "HIGH"
      : retention === null || retention < 0.7 ? "MODERATE" : "LOW";

  return {
    available: true,
    methodology: "fixed_parameter_temporal_stability",
    methodology_note:
      "Evaluates fixed-signal/fixed-parameter temporal stability across sequential IS/OOS splits (not in-sample parameter re-optimization). Deduplicated IS span avoids overweighting early folds.",
    mode, folds_requested: folds, folds_evaluated: effectiveFolds,
    is_sharpe: round(isSharpe, 4),
    is_sharpe_fold_mean: round(isSharpeFoldMean, 4),
    oos_sharpe: round(oosSharpe, 4),
    oos_sharpe_mean: round(oosSharpeMean, 4),
    mean_fold_degradation: round(meanFoldDegradation, 4),
    oos_cumulative_return: stitchedOos.cumulative_return, oos_annualized_return: stitchedOos.annualized_return_cagr,
    oos_sharpe_retention: retention !== null ? round(retention, 4) : null,
    positive_oos_folds: foldResults.filter((f) => f.oos_sharpe > 0).length,
    overfitting_risk: overfittingRisk, folds: foldResults,
  };
}

function equityAtRoundTripBps(grossReturns, turnovers, roundTripBps) {
  const oneWayRate = roundTripBps / 20000;
  let equity = 1;
  for (let i = 0; i < grossReturns.length; i++) {
    equity *= 1 + grossReturns[i] - turnovers[i] * oneWayRate;
    if (equity <= 0) return 0;
  }
  return equity;
}

/** 2. Transaction Cost & Slippage Survival Matrix with exact breakeven round-trip bps. */
export function costSensitivityMatrix(params = {}) {
  const { prices, signals, cost_grid_bps = DEFAULT_COST_GRID_BPS, periods_per_year = 252, _sim = null } = params;
  if (!_sim) {
    validatePrices(prices, 3);
    validateSignals(signals, prices.length);
  }
  if (!Array.isArray(cost_grid_bps) || cost_grid_bps.length === 0) {
    throw new Error("Parameter 'cost_grid_bps' must be a non-empty array of numbers >= 0.");
  }
  const grid = cost_grid_bps.map((b, i) => {
    assertFiniteNumber(b, `cost_grid_bps[${i}]`);
    if (b < 0) throw new Error(`cost_grid_bps[${i}] must be >= 0.`);
    return b;
  }).sort((a, b) => a - b);

  const { grossReturns, turnovers, totalTurnover } = _sim || simulateCausalSeries(prices, signals, 0);
  const n = grossReturns.length;
  const matrix = grid.map((rtBps) => {
    const oneWayRate = rtBps / 20000;
    const netRets = grossReturns.map((g, i) => g - turnovers[i] * oneWayRate);
    const stats = summarizeReturns(netRets, periods_per_year);
    return {
      round_trip_bps: rtBps, one_way_bps: round(rtBps / 2, 4),
      total_return_net: stats.cumulative_return, annualized_return_cagr: stats.annualized_return_cagr,
      sharpe_ratio: stats.sharpe_ratio, max_drawdown: stats.max_drawdown,
      cumulative_cost_drag: round(totalTurnover * oneWayRate),
      survives: stats.annualized_return_cagr > 0 && stats.sharpe_ratio > 0,
    };
  });

  let breakevenSharpeBps = null;
  let breakevenCagrBps = null;
  if (totalTurnover > 1e-12) {
    const sumGross = grossReturns.reduce((a, b) => a + b, 0);
    breakevenSharpeBps = sumGross > 0 ? (20000 * sumGross) / totalTurnover : 0;
    if (equityAtRoundTripBps(grossReturns, turnovers, 0) <= 1) {
      breakevenCagrBps = 0;
    } else {
      // By AM-GM, equity(breakevenSharpeBps) <= 1, so [0, breakevenSharpeBps] brackets equity = 1
      let lo = 0, hi = breakevenSharpeBps;
      for (let iter = 0; iter < 45; iter++) {
        const mid = 0.5 * (lo + hi);
        if (equityAtRoundTripBps(grossReturns, turnovers, mid) > 1) lo = mid;
        else hi = mid;
      }
      breakevenCagrBps = 0.5 * (lo + hi);
    }
  }

  return {
    cost_basis: "round_trip_bps (one-way rate = round_trip_bps / 2 per unit |delta_position|)",
    cost_grid_bps: grid,
    breakeven_cost_bps: breakevenCagrBps !== null ? round(breakevenCagrBps, 2) : null,
    breakeven_sharpe_bps: breakevenSharpeBps !== null ? round(breakevenSharpeBps, 2) : null,
    matrix,
  };
}

function deriveVolatilityRegimes(assetReturns, volWindow = 20) {
  const n = assetReturns.length;
  const w = Math.min(volWindow, Math.max(3, Math.floor(n / 3)));
  const rollingVol = new Array(n);
  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - w + 1);
    const len = i - start + 1;
    if (len < 2) { rollingVol[i] = Math.abs(assetReturns[i]); continue; }
    let sum = 0;
    for (let j = start; j <= i; j++) sum += assetReturns[j];
    const mean = sum / len;
    let varSum = 0;
    for (let j = start; j <= i; j++) varSum += (assetReturns[j] - mean) ** 2;
    rollingVol[i] = Math.sqrt(varSum / (len - 1));
  }
  const medVol = median(rollingVol);
  return rollingVol.map((v) => (v > medVol ? "high_vol" : "low_vol"));
}

/** 3. Macro / Volatility Regime Attribution with vulnerable_regimes warnings. */
export function regimeAttribution(params = {}) {
  const {
    prices, signals, regime_labels, commission_bps = 5, slippage_bps = 5,
    periods_per_year = 252, vol_window = 20, _sim = null,
  } = params;
  if (!_sim) {
    validatePrices(prices, 3);
    validateSignals(signals, prices.length);
  }
  const sim = _sim || simulateCausalSeries(prices, signals, commission_bps + slippage_bps);
  const n = sim.netReturns.length;

  let periodLabels, regimeSource;
  if (regime_labels !== undefined && regime_labels !== null) {
    const expectedLen = prices ? prices.length : n + 1;
    if (!Array.isArray(regime_labels) || regime_labels.length !== expectedLen) {
      throw new Error("Parameter 'regime_labels' must be an array of strings with the same length as 'prices'.");
    }
    periodLabels = regime_labels.slice(1).map((lbl, idx) => {
      const s = String(lbl || "").trim();
      if (!s) throw new Error(`regime_labels[${idx + 1}] must be a non-empty string.`);
      return s;
    });
    regimeSource = "custom";
  } else {
    periodLabels = deriveVolatilityRegimes(sim.assetReturns, vol_window);
    regimeSource = "auto_rolling_volatility";
  }

  const buckets = new Map();
  const episodesByLabel = new Map();
  let curLabel = null;
  let curEpisode = null;

  for (let i = 0; i < n; i++) {
    const label = periodLabels[i];
    const r = sim.netReturns[i];
    if (!buckets.has(label)) {
      buckets.set(label, []);
      episodesByLabel.set(label, []);
    }
    buckets.get(label).push(r);
    if (label !== curLabel) {
      curLabel = label;
      curEpisode = [];
      episodesByLabel.get(label).push(curEpisode);
    }
    curEpisode.push(r);
  }

  const regimes = {}, vulnerableRegimes = [], warnings = [];
  for (const [label, rets] of buckets.entries()) {
    const obs = rets.length;
    const mean = rets.reduce((a, b) => a + b, 0) / obs;
    let std = 0;
    if (obs >= 2) {
      let varSum = 0;
      for (let i = 0; i < obs; i++) varSum += (rets[i] - mean) ** 2;
      std = Math.sqrt(varSum / (obs - 1));
    }
    const annMean = mean * periods_per_year;
    const annVol = std * Math.sqrt(periods_per_year);
    const sharpe = std > 1e-12 ? (mean / std) * Math.sqrt(periods_per_year) : 0;
    const hitRate = rets.filter((r) => r > 0).length / obs;
    const worstPeriod = Math.min(...rets);

    // Compute max drawdown strictly within contiguous episodes (never chaining non-contiguous dates)
    const episodes = episodesByLabel.get(label);
    let maxEpisodeDd = 0;
    for (const ep of episodes) {
      let eq = 1, peak = 1;
      for (let i = 0; i < ep.length; i++) {
        eq *= 1 + ep[i];
        if (eq > peak) peak = eq;
        const dd = peak > 0 ? eq / peak - 1 : -1;
        if (dd < maxEpisodeDd) maxEpisodeDd = dd;
      }
    }

    regimes[label] = {
      observations: obs,
      episodes_count: episodes.length,
      share_of_periods: round(obs / n, 4),
      annualized_mean_return: round(annMean),
      annualized_return: round(annMean),
      annualized_volatility: round(annVol),
      sharpe_ratio: round(sharpe),
      hit_rate: round(hitRate, 4),
      worst_period_return: round(worstPeriod),
      max_episode_drawdown: round(maxEpisodeDd),
      max_drawdown: round(maxEpisodeDd),
    };
    if (obs >= 2 && (sharpe < 0 || annMean < -0.05 || maxEpisodeDd < -0.15)) {
      const reason = `Regime '${label}' is vulnerable: Sharpe=${round(sharpe, 4)}, AnnMean=${(annMean * 100).toFixed(1)}%, MaxEpisodeDD=${(maxEpisodeDd * 100).toFixed(1)}%.`;
      vulnerableRegimes.push({
        regime: label, observations: obs, episodes_count: episodes.length,
        sharpe_ratio: round(sharpe), annualized_return: round(annMean),
        max_episode_drawdown: round(maxEpisodeDd), max_drawdown: round(maxEpisodeDd),
        hit_rate: round(hitRate, 4), reason,
      });
      warnings.push(reason);
    }
  }
  return {
    regime_source: regimeSource,
    drawdown_basis: "max_contiguous_episode_drawdown (non-contiguous periods are not chained into a synthetic equity curve)",
    regimes,
    vulnerable_regimes: vulnerableRegimes,
    warnings,
  };
}

function perturbInt(val, minVal) {
  const vals = new Set();
  for (const f of PERTURBATION_FACTORS) {
    let c = Math.max(minVal, Math.round(val * f));
    if (f < 1 && c === val && val > minVal) c = val - 1;
    if (f > 1 && c === val) c = val + 1;
    vals.add(c);
  }
  return [...vals].sort((a, b) => a - b);
}

function perturbFloat(val) {
  return [...new Set(PERTURBATION_FACTORS.map((f) => round(val * f, 6)))].sort((a, b) => a - b);
}

function buildNeighborParams(strategy, base, priceCount) {
  const candidates = [];
  const seen = new Set([JSON.stringify(base)]);
  const add = (p) => { const k = JSON.stringify(p); if (!seen.has(k)) { seen.add(k); candidates.push(p); } };

  if (strategy === "ma_cross") {
    for (const fast of perturbInt(base.fast, 1)) {
      for (const slow of perturbInt(base.slow, 2)) {
        if (fast < slow && slow < priceCount - 2) add({ fast, slow });
      }
    }
  } else if (strategy === "momentum") {
    const ths = base.threshold !== 0 ? perturbFloat(base.threshold) : [0];
    for (const lookback of perturbInt(base.lookback, 1)) {
      for (const threshold of ths) if (lookback < priceCount - 2) add({ lookback, threshold });
    }
  } else if (strategy === "vol_target") {
    for (const lookback of perturbInt(base.lookback, 2)) {
      for (const target_vol of perturbFloat(base.target_vol)) {
        if (lookback < priceCount - 2 && target_vol > 0) add({ lookback, target_vol, max_leverage: base.max_leverage });
      }
    }
  }
  return candidates;
}

function evaluateParameterSensitivity(prices, strategy, baseParams, baseSharpe, oneWayCostBps, allowShort, periodsPerYear) {
  const gridPoints = [];
  const neighborSharpes = [];
  for (const p of buildNeighborParams(strategy, baseParams, prices.length)) {
    const { signals } = generateStrategySignals(prices, strategy, p, allowShort, periodsPerYear);
    const sharpe = computeSharpeFast(simulateCausalSeries(prices, signals, oneWayCostBps).netReturns, periodsPerYear);
    neighborSharpes.push(sharpe);
    gridPoints.push({ params: p, sharpe_ratio: round(sharpe, 4) });
  }

  const hasNeighbors = neighborSharpes.length > 0;
  const medSharpe = hasNeighbors ? median(neighborSharpes) : baseSharpe;
  const minSharpe = hasNeighbors ? Math.min(...neighborSharpes) : baseSharpe;
  const maxSharpe = hasNeighbors ? Math.max(...neighborSharpes) : baseSharpe;
  const meanSharpe = hasNeighbors ? neighborSharpes.reduce((a, b) => a + b, 0) / neighborSharpes.length : baseSharpe;
  const medianRetention = baseSharpe > 1e-6 ? medSharpe / baseSharpe : null;
  const cliffRatio = baseSharpe > 1e-6 ? Math.max(0, (baseSharpe - minSharpe) / baseSharpe) : 0;
  const isFragile = baseSharpe > 0.05 && (
    (medianRetention !== null && medianRetention < 0.6) || (cliffRatio > 0.5 && minSharpe <= 0) || cliffRatio >= 0.75
  );

  return {
    perturbation_grid_pct: [-20, -10, 0, 10, 20],
    base_params: baseParams, base_sharpe: round(baseSharpe, 4),
    neighbors_evaluated: neighborSharpes.length,
    neighbor_median_sharpe: round(medSharpe, 4), neighbor_mean_sharpe: round(meanSharpe, 4),
    neighbor_min_sharpe: round(minSharpe, 4), neighbor_max_sharpe: round(maxSharpe, 4),
    positive_neighbor_ratio: hasNeighbors ? round(neighborSharpes.filter((s) => s > 0).length / neighborSharpes.length, 4) : 0,
    median_retention_ratio: medianRetention !== null ? round(medianRetention, 4) : null,
    cliff_ratio: round(cliffRatio, 4), is_fragile: isFragile, grid_samples: gridPoints,
  };
}

function runMonteCarloPermutation(sim, oneWayCostBps, periodsPerYear, nSims, seed) {
  const rng = mulberry32(seed);
  const { assetReturns, positions, turnovers, netReturns } = sim;
  const n = assetReturns.length;
  const costRate = oneWayCostBps / 10000;
  const observedSharpe = computeSharpeFast(netReturns, periodsPerYear);

  // Detect constant-exposure strategies where return-shuffling is mathematically degenerate
  const posMean = positions.reduce((a, b) => a + b, 0) / n;
  const posVar = n > 1 ? positions.reduce((acc, p) => acc + (p - posMean) ** 2, 0) / (n - 1) : 0;
  const posStd = Math.sqrt(posVar);
  const isConstantExposure = posStd < 1e-9;
  const isLowDispersionAlwaysLong =
    !isConstantExposure && positions.every((p) => p >= 0) && Math.abs(posMean) > 1e-9 && posStd / Math.abs(posMean) < 0.25;

  const permNet = new Array(n);
  const nullSharpes = new Array(nSims);
  let exceedCount = 0;

  if (isConstantExposure) {
    // Rademacher sign-flip null tests mean-return significance when timing variance is zero
    for (let s = 0; s < nSims; s++) {
      for (let i = 0; i < n; i++) {
        const sign = rng() < 0.5 ? 1 : -1;
        permNet[i] = sign * netReturns[i];
      }
      const permSharpe = computeSharpeFast(permNet, periodsPerYear);
      nullSharpes[s] = permSharpe;
      if (permSharpe >= observedSharpe - 1e-12) exceedCount++;
    }
  } else {
    const shuffled = assetReturns.slice();
    for (let s = 0; s < nSims; s++) {
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp;
      }
      for (let i = 0; i < n; i++) permNet[i] = positions[i] * shuffled[i] - turnovers[i] * costRate;
      const permSharpe = computeSharpeFast(permNet, periodsPerYear);
      nullSharpes[s] = permSharpe;
      if (permSharpe >= observedSharpe - 1e-12) exceedCount++;
    }
  }

  nullSharpes.sort((a, b) => a - b);
  const pValue = (exceedCount + 1) / (nSims + 1);
  return {
    prng: "mulberry32", seed, n_sims: nSims,
    test_type: isConstantExposure ? "sign_flip_constant_exposure" : "return_shuffle_timing",
    position_variance: round(posVar, 6),
    warning: isConstantExposure
      ? "Position series has zero variance (constant exposure); return-shuffling is degenerate so a deterministic Rademacher sign-flip null test was used."
      : isLowDispersionAlwaysLong
        ? "Always-long low-dispersion sizing (e.g., vol_target): return-shuffling tests dynamic weight timing relative to constant exposure, not passive market drift."
        : null,
    observed_sharpe: round(observedSharpe, 4),
    null_mean_sharpe: round(nullSharpes.reduce((a, b) => a + b, 0) / nSims, 4),
    null_p95_sharpe: round(nullSharpes[Math.min(nSims - 1, Math.floor(0.95 * nSims))], 4),
    exceed_count: exceedCount, p_value: round(pValue, 4), statistically_significant: pValue < 0.05,
  };
}

function buildDeploymentVerdict({ baseStats, walkForward, paramSensitivity, costMatrix, monteCarlo, regimes, roundTripBps }) {
  const reject = [], caution = [];
  if (baseStats.sharpe_ratio <= 0 || baseStats.annualized_return_cagr <= 0) {
    reject.push("Negative or zero net risk-adjusted return after transaction costs.");
  }
  if (walkForward.available && walkForward.overfitting_risk === "HIGH") {
    reject.push(`Walk-forward OOS collapse (retention=${walkForward.oos_sharpe_retention}, oos_sharpe=${walkForward.oos_sharpe}).`);
  }
  if (paramSensitivity.is_fragile && paramSensitivity.median_retention_ratio !== null && paramSensitivity.median_retention_ratio < 0.4) {
    reject.push(`Severe parameter cliff (cliff_ratio=${paramSensitivity.cliff_ratio}, median_retention=${paramSensitivity.median_retention_ratio}).`);
  }
  const minRequiredBps = Math.max(15, roundTripBps);
  if (costMatrix.breakeven_cost_bps !== null && costMatrix.breakeven_cost_bps < minRequiredBps) {
    reject.push(`Alpha eroded by realistic friction (breakeven=${costMatrix.breakeven_cost_bps} bps < ${minRequiredBps} bps round-trip).`);
  }
  if (monteCarlo.p_value >= 0.2) {
    reject.push(`Monte Carlo permutation p-value=${monteCarlo.p_value} >= 0.20 (timing indistinguishable from random chance).`);
  }
  if (reject.length > 0) return { deployment_verdict: "REJECT", verdict_reasons: reject };

  if (walkForward.available && walkForward.overfitting_risk === "MODERATE") {
    caution.push(`Moderate walk-forward OOS decay (retention=${walkForward.oos_sharpe_retention}).`);
  }
  if (paramSensitivity.is_fragile) caution.push(`Parameter neighborhood fragility detected (cliff_ratio=${paramSensitivity.cliff_ratio}).`);
  if (monteCarlo.p_value >= 0.05) caution.push(`Borderline Monte Carlo significance (p_value=${monteCarlo.p_value} in [0.05, 0.20)).`);
  if (costMatrix.breakeven_cost_bps !== null && costMatrix.breakeven_cost_bps < 30) {
    caution.push(`Thin transaction cost buffer (breakeven=${costMatrix.breakeven_cost_bps} bps < 30 bps round-trip).`);
  }
  if (regimes.vulnerable_regimes.length > 0) {
    caution.push(`Vulnerable in ${regimes.vulnerable_regimes.length} regime(s): ${regimes.vulnerable_regimes.map((v) => v.regime).join(", ")}.`);
  }
  if (caution.length > 0) return { deployment_verdict: "CAUTION", verdict_reasons: caution };

  return {
    deployment_verdict: "PASS",
    verdict_reasons: ["Passed walk-forward OOS retention, parameter plateau stability, Monte Carlo significance (p < 0.05), cost survival (>= 30 bps), and regime resilience checks."],
  };
}

/** Tool 6: Institutional strategy overfitting & stress-testing suite. */
export function runStrategyStressTest(params = {}) {
  const {
    prices, strategy, params: strategyParams = {}, allow_short = false,
    commission_bps = 5, slippage_bps = 5, periods_per_year = 252, folds = 4,
    cost_grid_bps = DEFAULT_COST_GRID_BPS, n_sims = 200, seed = 42, regime_labels,
  } = params;

  validatePrices(prices, 20);
  assertFiniteNumber(commission_bps, "commission_bps");
  assertFiniteNumber(slippage_bps, "slippage_bps");
  assertFiniteNumber(periods_per_year, "periods_per_year");
  assertFiniteNumber(n_sims, "n_sims");
  assertFiniteNumber(seed, "seed");
  if (commission_bps < 0 || slippage_bps < 0) throw new Error("Cost bps parameters must be >= 0.");
  if (periods_per_year <= 0) throw new Error("Parameter 'periods_per_year' must be > 0.");
  if (!Number.isInteger(n_sims) || n_sims < 10 || n_sims > 2000) {
    throw new Error("Parameter 'n_sims' must be an integer in [10, 2000].");
  }

  const oneWayCostBps = commission_bps + slippage_bps;
  const { signals, resolvedParams } = generateStrategySignals(prices, strategy, strategyParams, allow_short, periods_per_year);
  const sim = simulateCausalSeries(prices, signals, oneWayCostBps);
  const baseStats = summarizeReturns(sim.netReturns, periods_per_year);

  const walkForward = walkForwardAudit({ prices, signals, folds, commission_bps, slippage_bps, periods_per_year, _sim: sim });
  const costMatrix = costSensitivityMatrix({ prices, signals, cost_grid_bps, periods_per_year, _sim: sim });
  const paramSensitivity = evaluateParameterSensitivity(prices, strategy, resolvedParams, baseStats.sharpe_ratio, oneWayCostBps, allow_short, periods_per_year);
  const monteCarlo = runMonteCarloPermutation(sim, oneWayCostBps, periods_per_year, n_sims, seed);
  const regimes = regimeAttribution({ prices, signals, regime_labels, commission_bps, slippage_bps, periods_per_year, _sim: sim });
  const verdict = buildDeploymentVerdict({ baseStats, walkForward, paramSensitivity, costMatrix, monteCarlo, regimes, roundTripBps: oneWayCostBps * 2 });

  return {
    strategy, params: resolvedParams, allow_short, bars: prices.length,
    execution_rule: "position[t] = signal[t - 1] applied to return[t] = prices[t]/prices[t - 1] - 1",
    base_backtest: {
      ...baseStats, trade_count: sim.tradeCount, total_turnover: round(sim.totalTurnover),
      annualized_turnover: round((sim.totalTurnover / sim.netReturns.length) * periods_per_year),
      cumulative_cost_drag: round(sim.totalCostDrag),
    },
    walk_forward: walkForward, parameter_sensitivity: paramSensitivity, monte_carlo: monteCarlo,
    cost_sensitivity: costMatrix, regime_attribution: regimes,
    deployment_verdict: verdict.deployment_verdict, verdict_reasons: verdict.verdict_reasons,
    disclaimer: DISCLAIMER,
  };
}
