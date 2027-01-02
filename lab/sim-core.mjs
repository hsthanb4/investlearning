/**
 * Deterministic Quantitative Engine for InvestLearning Research & Crisis Lab.
 * Pure ESM (zero DOM dependencies) — runs identically in browser and Node tests.
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const round = (v, d = 4) => {
  const f = 10 ** d;
  return Math.round(v * f) / f;
};

/**
 * Midpoint empirical percentile rank in [0, 100].
 * Ignores null/undefined/NaN entries; fails fast on empty series or non-finite target.
 */
export function computePercentile(series, value) {
  if (!Number.isFinite(value)) {
    throw new Error(`computePercentile: target value must be finite, got ${value}`);
  }
  const valid = series.filter((v) => typeof v === "number" && Number.isFinite(v));
  if (valid.length === 0) {
    throw new Error("computePercentile: series contains no finite numeric observations");
  }
  let less = 0;
  let equal = 0;
  for (const v of valid) {
    if (v < value) less += 1;
    else if (v === value) equal += 1;
  }
  return round(((less + 0.5 * equal) / valid.length) * 100, 1);
}

/**
 * Strictly causal trailing percentiles (5Y, 10Y, All-Time) at targetIndex.
 */
export function computeWindowPercentiles(history, targetIndex, metricKey) {
  if (!Array.isArray(history) || targetIndex < 0 || targetIndex >= history.length) {
    throw new Error(`computeWindowPercentiles: invalid targetIndex ${targetIndex}`);
  }
  const val = history[targetIndex]?.[metricKey];
  if (typeof val !== "number" || !Number.isFinite(val)) {
    return { value: null, p5y: null, p10y: null, pAll: null, n5y: 0, n10y: 0, nAll: 0 };
  }
  const sliceVals = (startIdx) =>
    history
      .slice(Math.max(0, startIdx), targetIndex + 1)
      .map((r) => r?.[metricKey])
      .filter((v) => typeof v === "number" && Number.isFinite(v));

  const w5 = sliceVals(targetIndex - 259);
  const w10 = sliceVals(targetIndex - 519);
  const wAll = sliceVals(0);
  return {
    value: val,
    p5y: w5.length >= 26 ? computePercentile(w5, val) : null,
    p10y: w10.length >= 260 ? computePercentile(w10, val) : null,
    pAll: wAll.length > 0 ? computePercentile(wAll, val) : null,
    n5y: w5.length,
    n10y: w10.length,
    nAll: wAll.length,
  };
}

/**
 * Compute underwater drawdown curve in [-1, 0] and peak/trough indices.
 */
export function computeDrawdownSeries(equityCurve) {
  if (!Array.isArray(equityCurve) || equityCurve.length === 0) {
    throw new Error("computeDrawdownSeries: equityCurve must be a non-empty array");
  }
  const series = new Array(equityCurve.length);
  let peak = equityCurve[0];
  let runningPeakIdx = 0;
  let maxDrawdown = 0;
  let peakIndex = 0;
  let troughIndex = 0;

  for (let i = 0; i < equityCurve.length; i += 1) {
    const eq = equityCurve[i];
    if (!Number.isFinite(eq) || eq <= 0) {
      throw new Error(`computeDrawdownSeries: equity must be positive finite at index ${i}`);
    }
    if (eq > peak) {
      peak = eq;
      runningPeakIdx = i;
    }
    const dd = (eq - peak) / peak;
    series[i] = dd;
    if (dd < maxDrawdown) {
      maxDrawdown = dd;
      peakIndex = runningPeakIdx;
      troughIndex = i;
    }
  }
  return { series, maxDrawdown, peakIndex, troughIndex };
}

/**
 * Detect annualization factor (periods per year) from chronologically ordered ISO date strings.
 */
export function detectPeriodsPerYear(dates) {
  if (!Array.isArray(dates) || dates.length < 3) return 52;
  const diffs = [];
  for (let i = 1; i < dates.length; i += 1) {
    const t0 = Date.parse(dates[i - 1]);
    const t1 = Date.parse(dates[i]);
    if (Number.isFinite(t0) && Number.isFinite(t1) && t1 > t0) {
      diffs.push((t1 - t0) / 86400000);
    }
  }
  if (diffs.length === 0) return 52;
  diffs.sort((a, b) => a - b);
  const mid = Math.floor(diffs.length / 2);
  const medDays = diffs.length % 2 === 0 ? 0.5 * (diffs[mid - 1] + diffs[mid]) : diffs[mid];
  if (medDays <= 2.5) return 252;
  if (medDays <= 10) return 52;
  if (medDays <= 45) return 12;
  if (medDays <= 120) return 4;
  return 1;
}

/**
 * Compute annualized return, volatility, Sharpe, Sortino, Calmar, Max Drawdown, Win Rate.
 * Uses sample variance (n - 1) for volatility/Sharpe consistency with institutional conventions.
 * Optionally accepts a per-period risk-free return series for exact excess-return Sharpe/Sortino.
 */
export function computePerformanceStats(
  equityCurve,
  periodsPerYear = 52,
  riskFreeRateAnnual = 0,
  rfPerPeriodSeries = null
) {
  if (!Array.isArray(equityCurve) || equityCurve.length < 2) {
    throw new Error("computePerformanceStats: equityCurve requires at least 2 points");
  }
  const n = equityCurve.length - 1;
  const rets = new Array(n);
  const excessRets = new Array(n);
  const useRfSeries = Array.isArray(rfPerPeriodSeries) && rfPerPeriodSeries.length === n;
  const rfPerPeriod = riskFreeRateAnnual / periodsPerYear;
  let wins = 0;
  for (let i = 0; i < n; i += 1) {
    const r = (equityCurve[i + 1] - equityCurve[i]) / equityCurve[i];
    const rfI = useRfSeries && Number.isFinite(rfPerPeriodSeries[i]) ? rfPerPeriodSeries[i] : rfPerPeriod;
    rets[i] = r;
    excessRets[i] = r - rfI;
    if (r > 0) wins += 1;
  }

  const totalReturn = equityCurve[n] / equityCurve[0] - 1;
  const years = n / periodsPerYear;
  const cagr = years > 0 ? (1 + totalReturn) ** (1 / years) - 1 : 0;

  const meanRet = rets.reduce((a, b) => a + b, 0) / n;
  const excessMean = excessRets.reduce((a, b) => a + b, 0) / n;
  const denom = n > 1 ? n - 1 : 1;
  const variance = rets.reduce((acc, r) => acc + (r - meanRet) ** 2, 0) / denom;
  const stdPeriod = Math.sqrt(variance);
  const annualizedVol = stdPeriod * Math.sqrt(periodsPerYear);

  const excessVar = excessRets.reduce((acc, r) => acc + (r - excessMean) ** 2, 0) / denom;
  const excessStd = Math.sqrt(excessVar);

  const downsideSq = excessRets.reduce((acc, ex) => {
    const d = Math.min(0, ex);
    return acc + d * d;
  }, 0);
  const downsideDev = Math.sqrt(downsideSq / n);

  const sharpe = excessStd > 1e-12 ? (excessMean / excessStd) * Math.sqrt(periodsPerYear) : 0;
  const sortino = downsideDev > 1e-12 ? (excessMean / downsideDev) * Math.sqrt(periodsPerYear) : 0;
  const { maxDrawdown } = computeDrawdownSeries(equityCurve);
  const calmar = Math.abs(maxDrawdown) > 1e-9 ? cagr / Math.abs(maxDrawdown) : 0;

  return {
    totalReturn: round(totalReturn, 6),
    cagr: round(cagr, 6),
    annualizedVol: round(annualizedVol, 6),
    sharpe: round(sharpe, 4),
    sortino: round(sortino, 4),
    maxDrawdown: round(maxDrawdown, 6),
    calmar: round(calmar, 4),
    winRate: round(wins / n, 4),
    periods: n,
  };
}

function computeForwardOutcomes(history, idx, hShort, hLong) {
  const p0 = history[idx].ndx;
  const pShort = history[idx + hShort].ndx;
  const pLong = history[idx + hLong].ndx;
  const window = history.slice(idx, idx + hLong + 1).map((r) => r.ndx);
  const { maxDrawdown } = computeDrawdownSeries(window);
  const stats = computePerformanceStats(window, 52, 0);
  return {
    fwd_3m_return_pct: round(((pShort / p0) - 1) * 100, 2),
    fwd_6m_return_pct: round(((pLong / p0) - 1) * 100, 2),
    fwd_6m_max_drawdown_pct: round(maxDrawdown * 100, 2),
    fwd_6m_ann_vol_pct: round(stats.annualizedVol * 100, 2),
  };
}

/**
 * Find Top-K strictly prior historically similar macro regimes using causal z-score RMS Euclidean distance.
 * Uses ONLY observations 0..targetIndex for feature mean/sample-std and searches ONLY i <= targetIndex - minGapWeeks
 * to completely eliminate lookahead bias.
 */
export function findSimilarRegimes(history, targetIndex, options = {}) {
  const {
    topK = 3,
    minGapWeeks = 52,
    horizonShort = 13,
    horizonLong = 26,
    features = ["nl4w", "yc", "vix", "cs"],
    requireForwardOutcome = true,
  } = options;

  if (!Array.isArray(history) || targetIndex < 0 || targetIndex >= history.length) {
    throw new Error(`findSimilarRegimes: invalid targetIndex ${targetIndex}`);
  }
  const causalSlice = history.slice(0, targetIndex + 1);
  const target = history[targetIndex];
  const featureStats = new Map();
  for (const feat of features) {
    const vals = causalSlice.map((r) => r?.[feat]).filter((v) => typeof v === "number" && Number.isFinite(v));
    if (vals.length < 2) {
      throw new Error(`findSimilarRegimes: insufficient finite data for feature '${feat}'`);
    }
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const variance = vals.reduce((a, v) => a + (v - mean) ** 2, 0) / (vals.length - 1);
    featureStats.set(feat, { mean, std: variance > 1e-24 ? Math.sqrt(variance) : 1 });
  }

  const maxCandidateIndex = targetIndex - minGapWeeks;
  const candidates = [];
  for (let i = 0; i <= maxCandidateIndex; i += 1) {
    if (requireForwardOutcome && i + horizonLong > targetIndex) continue;

    const row = history[i];
    let sqSum = 0;
    let valid = true;
    for (const feat of features) {
      const vt = target?.[feat];
      const vi = row?.[feat];
      if (typeof vt !== "number" || typeof vi !== "number" || !Number.isFinite(vt) || !Number.isFinite(vi)) {
        valid = false;
        break;
      }
      const { mean, std } = featureStats.get(feat);
      const diff = (vt - mean) / std - (vi - mean) / std;
      sqSum += diff * diff;
    }
    if (!valid) continue;

    const rmsDist = Math.sqrt(sqSum / features.length);
    candidates.push({ index: i, rmsDist, similarityPct: 100 / (1 + rmsDist) });
  }

  candidates.sort((a, b) => a.rmsDist - b.rmsDist);
  const chosen = [];
  for (const cand of candidates) {
    if (chosen.some((prev) => Math.abs(cand.index - prev.index) < minGapWeeks)) continue;
    const row = history[cand.index];
    const hasForward = cand.index + horizonLong <= targetIndex;
    chosen.push({
      index: cand.index,
      date: row.d,
      similarity_pct: round(cand.similarityPct, 1),
      rms_z_distance: round(cand.rmsDist, 3),
      snapshot: {
        nl: row.nl,
        nl4w: row.nl4w,
        yc: row.yc,
        vix: row.vix,
        cs: row.cs,
        ndx: row.ndx,
      },
      historical_outcomes: hasForward ? computeForwardOutcomes(history, cand.index, horizonShort, horizonLong) : null,
    });
    if (chosen.length >= topK) break;
  }
  return chosen;
}

/**
 * Blind Historical Crisis Replay Portfolio Engine.
 * Strictly causal week-by-week accounting with transaction costs, optional cash yield,
 * optional trailing stop-loss, and behavioral post-mortem scorecard.
 */
export class BlindReplayEngine {
  constructor(episode, options = {}) {
    if (!episode || !Array.isArray(episode.steps) || episode.steps.length < 3) {
      throw new Error("BlindReplayEngine: episode must contain at least 3 steps");
    }
    this.episode = episode;
    this.initialCapital = options.initialCapital ?? 100000;
    this.txCostBps = options.txCostBps ?? 10;
    this.useRiskFreeCash = options.useRiskFreeCash ?? true;
    this.trailingStopPct = options.trailingStopPct ?? null;

    this.stepIndex = 0;
    this.equity = this.initialCapital;
    this.bhEquity = this.initialCapital;
    this.currentAlloc = 0;
    this.targetAlloc = clamp(options.initialAllocation ?? 0.6, 0, 1);
    this._pendingRebalance = true;

    this.equityCurve = [this.initialCapital];
    this.bhCurve = [this.initialCapital];
    this.allocHistory = [this.targetAlloc];
    this.tradeLog = [];
    this.stopEvents = [];

    this.totalTxCost = 0;
    this.totalTurnover = 0;
    this.rebalanceCount = 0;
    this.positionPeakEquity = this.initialCapital;

    // Behavioral tracking (cost basis & holding exposure in gain vs loss)
    this.avgEntryPrice = null;
    this.gainReductions = 0;
    this.lossReductions = 0;
    this.weeksInGain = 0;
    this.weeksInLoss = 0;
    this.sumWeightInGain = 0;
    this.sumWeightInLoss = 0;
    this._stepEqRets = [];
    this._stepRfRets = [];
  }

  setAllocation(alloc) {
    const clamped = clamp(Number(alloc), 0, 1);
    if (!Number.isFinite(clamped)) return;
    if (Math.abs(clamped - this.targetAlloc) > 1e-9 || Math.abs(clamped - this.currentAlloc) > 1e-9) {
      this.targetAlloc = clamped;
      this._pendingRebalance = true;
    }
  }

  setTrailingStop(stopPct) {
    if (stopPct === null || stopPct === undefined || stopPct <= 0) {
      this.trailingStopPct = null;
      return;
    }
    this.trailingStopPct = clamp(Number(stopPct), 0.02, 0.8);
  }

  setUseRiskFreeCash(enabled) {
    this.useRiskFreeCash = Boolean(enabled);
  }

  isFinished() {
    return this.stepIndex >= this.episode.steps.length - 1;
  }

  step(count = 1) {
    const stepsToRun = Math.max(1, Math.floor(count));
    for (let k = 0; k < stepsToRun; k += 1) {
      if (this.isFinished()) break;
      this._advanceOneWeek();
    }
    return this.getState();
  }

  _advanceOneWeek() {
    const curr = this.episode.steps[this.stepIndex];
    const next = this.episode.steps[this.stepIndex + 1];

    // 1. Execute rebalance at week start if user deployed/changed target or stop fired
    if (this._pendingRebalance) {
      const prevAlloc = this.currentAlloc;
      const tradeFrac = Math.abs(this.targetAlloc - prevAlloc);
      if (tradeFrac > 1e-9) {
        const cost = this.equity * tradeFrac * (this.txCostBps / 10000);
        this.equity -= cost;
        this.totalTxCost += cost;
        this.totalTurnover += tradeFrac;
        this.rebalanceCount += 1;

        this._recordBehavioralTrade(prevAlloc, this.targetAlloc, curr.p);
        this.currentAlloc = this.targetAlloc;
        if (prevAlloc === 0 && this.currentAlloc > 0) {
          this.positionPeakEquity = this.equity;
        }
      }
      this._pendingRebalance = false;
    }

    // 2. Track holding weight while in unrealized profit vs loss
    if (this.avgEntryPrice !== null && this.currentAlloc > 1e-6) {
      if (curr.p > this.avgEntryPrice * 1.001) {
        this.weeksInGain += 1;
        this.sumWeightInGain += this.currentAlloc;
      } else if (curr.p < this.avgEntryPrice * 0.999) {
        this.weeksInLoss += 1;
        this.sumWeightInLoss += this.currentAlloc;
      }
    }

    // 3. Apply strictly causal weekly returns (week t -> t+1)
    const rEq = (next.p - curr.p) / curr.p;
    const rCash = this.useRiskFreeCash ? Math.max(0, curr.y2 ?? 0) / 100 / 52 : 0;
    this._stepEqRets.push(rEq);
    this._stepRfRets.push(rCash);

    const eqSlice = this.currentAlloc * (1 + rEq);
    const cashSlice = (1 - this.currentAlloc) * (1 + rCash);
    const grossMult = eqSlice + cashSlice;
    this.equity *= grossMult;
    this.bhEquity *= 1 + rEq;

    // Weight drifts naturally until user changes allocation
    this.currentAlloc = grossMult > 1e-12 ? eqSlice / grossMult : 0;
    this.stepIndex += 1;

    this.equityCurve.push(this.equity);
    this.bhCurve.push(this.bhEquity);
    this.allocHistory.push(this.currentAlloc);

    // 4. Check trailing stop-loss on active equity exposure (triggers exit for NEXT week)
    if (this.currentAlloc > 1e-6) {
      if (this.equity > this.positionPeakEquity) {
        this.positionPeakEquity = this.equity;
      }
      if (this.trailingStopPct !== null) {
        const ddFromPeak = (this.positionPeakEquity - this.equity) / this.positionPeakEquity;
        if (ddFromPeak >= this.trailingStopPct) {
          this.stopEvents.push({
            stepIndex: this.stepIndex,
            drawdownPct: round(ddFromPeak * 100, 2),
            price: next.p,
          });
          this.targetAlloc = 0;
          this._pendingRebalance = true;
        }
      }
    }
  }

  _recordBehavioralTrade(prevAlloc, newAlloc, price) {
    const unrealizedPct =
      this.avgEntryPrice !== null ? ((price - this.avgEntryPrice) / this.avgEntryPrice) * 100 : 0;

    if (newAlloc < prevAlloc - 1e-6 && this.avgEntryPrice !== null) {
      if (price > this.avgEntryPrice * 1.001) this.gainReductions += 1;
      else if (price < this.avgEntryPrice * 0.999) this.lossReductions += 1;
    }

    if (newAlloc <= 1e-6) {
      this.avgEntryPrice = null;
    } else if (prevAlloc <= 1e-6 || this.avgEntryPrice === null) {
      this.avgEntryPrice = price;
    } else if (newAlloc > prevAlloc + 1e-6) {
      const added = newAlloc - prevAlloc;
      this.avgEntryPrice = (prevAlloc * this.avgEntryPrice + added * price) / newAlloc;
    }

    this.tradeLog.push({
      stepIndex: this.stepIndex,
      prevAlloc: round(prevAlloc, 3),
      newAlloc: round(newAlloc, 3),
      price,
      unrealizedPct: round(unrealizedPct, 2),
    });
  }

  getState() {
    const curr = this.episode.steps[this.stepIndex];
    const { maxDrawdown } = computeDrawdownSeries(this.equityCurve);
    return {
      stepIndex: this.stepIndex,
      totalSteps: this.episode.steps.length - 1,
      finished: this.isFinished(),
      currentStep: curr,
      equity: round(this.equity, 2),
      bhEquity: round(this.bhEquity, 2),
      totalReturnPct: round(((this.equity / this.initialCapital) - 1) * 100, 2),
      bhReturnPct: round(((this.bhEquity / this.initialCapital) - 1) * 100, 2),
      maxDrawdownPct: round(maxDrawdown * 100, 2),
      currentAlloc: round(this.currentAlloc, 4),
      targetAlloc: round(this.targetAlloc, 4),
      totalTxCost: round(this.totalTxCost, 2),
      totalTurnover: round(this.totalTurnover, 3),
      rebalanceCount: this.rebalanceCount,
      stopEvents: this.stopEvents,
      equityCurve: this.equityCurve,
      bhCurve: this.bhCurve,
      allocHistory: this.allocHistory,
    };
  }

  getScorecard() {
    if (this.equityCurve.length < 2) {
      throw new Error("getScorecard: advance at least one step before generating scorecard");
    }
    const avgRfAnnual =
      this._stepRfRets.length > 0
        ? (this._stepRfRets.reduce((a, b) => a + b, 0) / this._stepRfRets.length) * 52
        : 0;
    const userStats = computePerformanceStats(this.equityCurve, 52, avgRfAnnual, this._stepRfRets);
    const benchmarkStats = computePerformanceStats(this.bhCurve, 52, avgRfAnnual, this._stepRfRets);

    // Disposition Effect Index in [-1, +1]
    const totalReductions = this.gainReductions + this.lossReductions;
    const tradeBias =
      totalReductions > 0 ? (this.gainReductions - this.lossReductions) / totalReductions : 0;
    const avgWeightInGain = this.weeksInGain > 0 ? this.sumWeightInGain / this.weeksInGain : 0;
    const avgWeightInLoss = this.weeksInLoss > 0 ? this.sumWeightInLoss / this.weeksInLoss : 0;
    const hasHoldComparison = this.weeksInGain > 0 && this.weeksInLoss > 0;
    const holdBias = hasHoldComparison ? clamp((avgWeightInLoss - avgWeightInGain) / 0.5, -1, 1) : 0;

    let dispositionIndex = 0;
    if (totalReductions > 0 && hasHoldComparison) {
      dispositionIndex = 0.6 * tradeBias + 0.4 * holdBias;
    } else if (totalReductions > 0) {
      dispositionIndex = tradeBias;
    } else if (hasHoldComparison) {
      dispositionIndex = holdBias;
    }
    dispositionIndex = round(dispositionIndex, 3);

    const dispositionLabel =
      dispositionIndex > 0.2
        ? "disposition_prone"
        : dispositionIndex < -0.2
          ? "loss_cutting_disciplined"
          : "neutral_balanced";

    // Ex-post realized Kelly & Half-Kelly benchmark (informational post-mortem reference ONLY;
    // never deducted from discipline score because future episode mean/variance are unknown ex-ante).
    const n = this._stepEqRets.length;
    const excessRets = this._stepEqRets.map((r, i) => r - this._stepRfRets[i]);
    const meanEx = excessRets.reduce((a, b) => a + b, 0) / n;
    const varEx = excessRets.reduce((a, r) => a + (r - meanEx) ** 2, 0) / (n > 1 ? n - 1 : 1);
    const fullKelly = varEx > 1e-12 ? clamp(meanEx / varEx, 0, 1) : 0;
    const halfKelly = round(0.5 * fullKelly, 4);
    const avgAllocation = round(
      this.allocHistory.reduce((a, b) => a + b, 0) / this.allocHistory.length,
      4
    );
    const kellyDeviation = round(avgAllocation - halfKelly, 4);

    // Composite Risk Discipline Score (0..100) based strictly on ex-ante observable discipline:
    // drawdown control, risk-adjusted Sharpe vs benchmark, disposition bias, turnover control,
    // severe absolute drawdown (>25%) penalty, and minimum market-participation guard.
    const ddSaved = Math.abs(benchmarkStats.maxDrawdown) - Math.abs(userStats.maxDrawdown);
    const ddScore = clamp(25 + ddSaved * 100, 0, 35);
    const sharpeDelta = userStats.sharpe - benchmarkStats.sharpe;
    const sharpeScore = clamp(20 + sharpeDelta * 15, 0, 30);
    const severeDdPenalty = Math.min(15, Math.max(0, Math.abs(userStats.maxDrawdown) - 0.25) * 60);
    const dispPenalty = Math.max(0, dispositionIndex) * 15;
    const turnoverPenalty = Math.min(10, Math.max(0, this.totalTurnover - 4) * 1.2);
    const participationGap = Math.max(0, 0.25 - avgAllocation) / 0.25;
    const participationPenalty = participationGap * 30;
    const excessTotalReturn = userStats.totalReturn - benchmarkStats.totalReturn;
    const oppCostPenalty =
      benchmarkStats.totalReturn > 0 && excessTotalReturn < 0
        ? Math.min(15, Math.abs(excessTotalReturn) * 25)
        : 0;

    let rawScore = clamp(
      35 + ddScore + sharpeScore - severeDdPenalty - dispPenalty - turnoverPenalty - participationPenalty - oppCostPenalty,
      0,
      100
    );
    const lowParticipationCapped = avgAllocation < 0.15;
    if (lowParticipationCapped) {
      rawScore = Math.min(rawScore, 55);
    }
    const disciplineScore = Math.round(rawScore);
    const disciplineGrade =
      disciplineScore >= 80 ? "A" : disciplineScore >= 65 ? "B" : disciplineScore >= 50 ? "C" : "D";

    return {
      userStats,
      benchmarkStats,
      excessReturn: round(excessTotalReturn, 6),
      drawdownSaved: round(ddSaved, 6),
      totalTxCost: round(this.totalTxCost, 2),
      totalTurnover: round(this.totalTurnover, 3),
      rebalanceCount: this.rebalanceCount,
      stopTriggers: this.stopEvents.length,
      dispositionIndex,
      dispositionLabel,
      dispositionBreakdown: {
        gainReductions: this.gainReductions,
        lossReductions: this.lossReductions,
        avgWeightInGain: round(avgWeightInGain, 3),
        avgWeightInLoss: round(avgWeightInLoss, 3),
      },
      kellyOptimalFull: round(fullKelly, 4),
      kellyOptimalHalf: halfKelly,
      kellyIsExPostReference: true,
      kellyPenalty: 0,
      avgAllocation,
      kellyDeviation,
      severeDdPenalty: round(severeDdPenalty, 2),
      participationPenalty: round(participationPenalty, 2),
      lowParticipationCapped,
      disciplineScore,
      disciplineGrade,
    };
  }
}

/**
 * Strip Python `#` comments while preserving string literals so comments cannot spoof static checks.
 */
export function stripPythonComments(code) {
  const src = String(code || "");
  let out = "";
  let inSingle = false;
  let inDouble = false;
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\\" && (inSingle || inDouble)) {
      out += ch + (src[i + 1] || "");
      i += 2;
      continue;
    }
    if (!inDouble && ch === "'") {
      inSingle = !inSingle;
      out += ch;
      i += 1;
      continue;
    }
    if (!inSingle && ch === '"') {
      inDouble = !inDouble;
      out += ch;
      i += 1;
      continue;
    }
    if (!inSingle && !inDouble && ch === "#") {
      while (i < src.length && src[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "\n") {
      inSingle = false;
      inDouble = false;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/**
 * Automated Audit Traffic Lights for Tab 3 (Pyodide Real-Data Backtest Lab).
 */
export function auditBacktestCode(code, metrics = {}) {
  const stripped = stripPythonComments(code);
  const hasFutureShift = /\.shift\(\s*-/.test(stripped) || /\biloc\[\s*[^]]*\+\s*1/.test(stripped);
  const hasLagShift = /\.shift\(\s*[1-9]\d*\s*\)/.test(stripped);
  const usesAutoLagSignal = /\bsignal\s*=/.test(stripped) && !/\bposition\s*=/.test(stripped);
  const enforcedLagAtRuntime = Boolean(metrics.enforcedLag);

  const lookahead = hasFutureShift
    ? { id: "lookahead", status: "fail", reason: "Detected negative shift or forward indexing (.shift(-k)) in executable code." }
    : hasLagShift || usesAutoLagSignal
      ? { id: "lookahead", status: "pass", reason: "Causal execution lag verified (.shift(1) or engine-lagged signal)." }
      : enforcedLagAtRuntime
        ? { id: "lookahead", status: "warn", reason: "No explicit .shift(1) in strategy code — engine enforced a 1-bar execution lag automatically." }
        : { id: "lookahead", status: "warn", reason: "No explicit .shift(1) detected in executable code; verify causal execution." };

  const periodsPerYear = Math.max(1, Number(metrics.periodsPerYear ?? 52));
  const annTurnover = Number(metrics.annualizedTurnover ?? 0);
  const costDragPct = Number(metrics.costDragPct ?? 0);
  const years = Math.max(1, Number(metrics.periods ?? periodsPerYear) / periodsPerYear);
  const annCostDragPct = costDragPct / years;
  const turnover =
    annTurnover > 12 || annCostDragPct > 1.5
      ? { id: "turnover", status: "fail", reason: `High turnover (${annTurnover.toFixed(1)}x/yr, ~${annCostDragPct.toFixed(2)}%/yr cost drag).` }
      : annTurnover > 5 || annCostDragPct > 0.5
        ? { id: "turnover", status: "warn", reason: `Moderate turnover (${annTurnover.toFixed(1)}x/yr, ~${annCostDragPct.toFixed(2)}%/yr cost drag); monitor slippage.` }
        : { id: "turnover", status: "pass", reason: `Controlled turnover (${annTurnover.toFixed(1)}x/yr, total cost drag ${costDragPct.toFixed(2)}%).` };

  const absDd = Math.abs(Number(metrics.maxDrawdown ?? 0)) * 100;
  const drawdown =
    absDd > 35
      ? { id: "drawdown", status: "fail", reason: `Severe peak-to-trough drawdown (${absDd.toFixed(1)}%).` }
      : absDd > 20
        ? { id: "drawdown", status: "warn", reason: `Elevated drawdown (${absDd.toFixed(1)}%); consider volatility targeting.` }
        : { id: "drawdown", status: "pass", reason: `Controlled max drawdown (${absDd.toFixed(1)}%).` };

  const sharpe = Number(metrics.sharpe ?? 0);
  const periods = Number(metrics.periods ?? 0);
  const minCycleBars = Math.round(periodsPerYear);
  const realism =
    periods < minCycleBars
      ? { id: "realism", status: "warn", reason: `Short sample (${periods} bars @ ${periodsPerYear}/yr); insufficient for full-cycle validation.` }
      : sharpe > 3.0
        ? { id: "realism", status: "fail", reason: `Suspiciously high Sharpe (${sharpe.toFixed(2)}); inspect for lookahead or overfitting.` }
        : { id: "realism", status: "pass", reason: `Full-cycle sample (${periods} bars @ ${periodsPerYear}/yr) with realistic Sharpe (${sharpe.toFixed(2)}).` };

  return [lookahead, turnover, drawdown, realism];
}
