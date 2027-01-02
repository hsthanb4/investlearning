import test from "node:test";
import assert from "node:assert/strict";
import {
  computePercentile,
  computeWindowPercentiles,
  computeDrawdownSeries,
  computePerformanceStats,
  detectPeriodsPerYear,
  findSimilarRegimes,
  BlindReplayEngine,
  stripPythonComments,
  auditBacktestCode,
} from "../sim-core.mjs";

test("computePercentile computes accurate midpoint empirical rank and handles ties/nulls", () => {
  assert.equal(computePercentile([10, 20, 30, 40], 25), 50);
  assert.equal(computePercentile([10, 20, 30, 40], 20), 37.5);
  assert.equal(computePercentile([10, null, 20, undefined, 20, 30], 20), 50);
  assert.equal(computePercentile([1, 2, 3, 4, 5], 100), 100);
  assert.equal(computePercentile([1, 2, 3, 4, 5], -10), 0);

  assert.throws(() => computePercentile([], 10));
  assert.throws(() => computePercentile([1, 2], Number.NaN));
});

test("computeWindowPercentiles is strictly causal (uses only <= targetIndex)", () => {
  const history = Array.from({ length: 300 }, (_, i) => ({ d: `2020-01-${i}`, vix: 10 + i * 0.1 }));
  const res = computeWindowPercentiles(history, 100, "vix");
  assert.equal(res.value, 20);
  assert.equal(res.nAll, 101);
  assert.equal(res.pAll, 99.5);
  assert.equal(res.p5y, 99.5);
  assert.equal(res.p10y, null); // fewer than 260 obs
});

test("findSimilarRegimes enforces non-overlapping minGapWeeks and returns accurate closest matches", () => {
  // Build deterministic 300-week synthetic series with two exact clones of target week 270 at weeks 40 and 140
  const history = Array.from({ length: 300 }, (_, i) => ({
    d: `W${String(i).padStart(3, "0")}`,
    nl: 5000 + i * 2,
    nl4w: Math.sin(i / 7) * 2,
    yc: Math.cos(i / 11) * 100,
    vix: 18 + Math.sin(i / 5) * 6,
    cs: 2.0 + Math.cos(i / 9) * 0.5,
    ndx: 1000 * (1 + 0.002 * i),
  }));

  // Plant exact macro match cluster around week 40..44 and week 140..144
  const targetIdx = 270;
  const target = { nl4w: -2.4, yc: -45, vix: 34.5, cs: 3.8 };
  Object.assign(history[targetIdx], target);
  for (const offset of [0, 1, 2, 3]) {
    Object.assign(history[40 + offset], target);
    Object.assign(history[140 + offset], target);
  }

  const matches = findSimilarRegimes(history, targetIdx, {
    topK: 3,
    minGapWeeks: 52,
    horizonShort: 13,
    horizonLong: 26,
  });

  assert.equal(matches.length, 3);
  // First two matches must pick one from the 40s cluster and one from the 140s cluster, never adjacent weeks
  const indices = matches.map((m) => m.index);
  for (let i = 0; i < indices.length; i += 1) {
    assert.ok(Math.abs(indices[i] - targetIdx) >= 52, "Must respect gap from target");
    for (let j = i + 1; j < indices.length; j += 1) {
      assert.ok(Math.abs(indices[i] - indices[j]) >= 52, "Matches must be non-overlapping");
    }
  }
  assert.equal(matches[0].similarity_pct, 100);
  assert.equal(matches[1].similarity_pct, 100);
  assert.ok(matches[0].historical_outcomes.fwd_6m_return_pct > 0);
});

test("computeDrawdownSeries and computePerformanceStats match analytical values", () => {
  const curve = [100, 120, 90, 96, 132];
  const dd = computeDrawdownSeries(curve);
  assert.equal(dd.maxDrawdown, -0.25);
  assert.equal(dd.peakIndex, 1);
  assert.equal(dd.troughIndex, 2);

  const stats = computePerformanceStats(curve, 4, 0);
  assert.equal(stats.totalReturn, 0.32);
  assert.equal(stats.cagr, 0.32);
  assert.equal(stats.maxDrawdown, -0.25);
  assert.equal(stats.winRate, 0.75);
  assert.ok(stats.sharpe > 0);
  assert.ok(stats.calmar > 1.2);
});

test("BlindReplayEngine matches Buy & Hold identically with 0 bps cost and deducts exact tx cost with 10 bps", () => {
  const episode = {
    id: "test_ep",
    steps: [
      { w: 0, d: "2020-01-01", p: 100, y2: 2.0, vix: 15, yc: 20, nl4w: 0.5, cs: 1.8 },
      { w: 1, d: "2020-01-08", p: 110, y2: 2.0, vix: 14, yc: 22, nl4w: 0.6, cs: 1.7 },
      { w: 2, d: "2020-01-15", p: 99, y2: 2.0, vix: 24, yc: 15, nl4w: -0.4, cs: 2.1 },
      { w: 3, d: "2020-01-22", p: 120, y2: 2.0, vix: 16, yc: 25, nl4w: 1.0, cs: 1.8 },
    ],
  };

  // Zero-cost 100% equity must equal Buy & Hold exactly
  const bhMatch = new BlindReplayEngine(episode, {
    initialCapital: 100000,
    initialAllocation: 1.0,
    txCostBps: 0,
    useRiskFreeCash: false,
  });
  bhMatch.step(10);
  const st0 = bhMatch.getState();
  assert.equal(st0.finished, true);
  assert.equal(st0.equity, 120000);
  assert.equal(st0.bhEquity, 120000);
  assert.equal(st0.totalTxCost, 0);

  // 10 bps cost with 100% equity: $100 deducted at deployment -> $99,900 * 1.2 = $119,880
  const withCost = new BlindReplayEngine(episode, {
    initialCapital: 100000,
    initialAllocation: 1.0,
    txCostBps: 10,
    useRiskFreeCash: false,
  });
  withCost.step(10);
  const st1 = withCost.getState();
  assert.equal(st1.totalTxCost, 100);
  assert.equal(st1.equity, 119880);
  assert.equal(st1.rebalanceCount, 1);
});

test("BlindReplayEngine trailing stop triggers causally on next week and cash earns DGS2 yield", () => {
  const episode = {
    id: "stop_ep",
    steps: [
      { w: 0, d: "2022-01-01", p: 100, y2: 5.2, vix: 18, yc: 10, nl4w: 0, cs: 2.0 },
      { w: 1, d: "2022-01-08", p: 85, y2: 5.2, vix: 32, yc: -10, nl4w: -2, cs: 2.8 }, // -15% triggers 12% trailing stop
      { w: 2, d: "2022-01-15", p: 70, y2: 5.2, vix: 42, yc: -30, nl4w: -3, cs: 3.4 }, // user is now in cash earning 5.2%/52
      { w: 3, d: "2022-01-22", p: 65, y2: 5.2, vix: 40, yc: -35, nl4w: -2, cs: 3.5 },
    ],
  };

  const eng = new BlindReplayEngine(episode, {
    initialCapital: 100000,
    initialAllocation: 1.0,
    txCostBps: 10,
    useRiskFreeCash: true,
    trailingStopPct: 0.12,
  });
  eng.step(1);
  assert.equal(eng.stopEvents.length, 1);
  assert.equal(eng.targetAlloc, 0);

  const equityAtStop = eng.equity;
  eng.step(2);
  const st = eng.getState();
  // Cash exited at week 1->2 (paying 10 bps) and avoided the -23.5% crash from 85 to 65 while earning ~0.1%/wk
  assert.ok(st.equity > equityAtStop * 0.999, `Expected cash preservation > ${equityAtStop * 0.999}, got ${st.equity}`);
  assert.ok(st.equity > st.bhEquity + 15000);

  const card = eng.getScorecard();
  assert.equal(card.stopTriggers, 1);
  assert.ok(card.drawdownSaved > 0.15);
  assert.ok(["A", "B", "C", "D"].includes(card.disciplineGrade));
});

test("BlindReplayEngine Disposition Effect Index distinguishes selling winners vs cutting losers", () => {
  const episode = {
    id: "disp_ep",
    steps: [
      { w: 0, d: "W0", p: 100, y2: 0 },
      { w: 1, d: "W1", p: 112, y2: 0 }, // in gain
      { w: 2, d: "W2", p: 120, y2: 0 }, // in gain
      { w: 3, d: "W3", p: 90, y2: 0 },  // in loss
      { w: 4, d: "W4", p: 82, y2: 0 },  // in loss
      { w: 5, d: "W5", p: 80, y2: 0 },
    ],
  };

  // Disposition-prone trader: trims aggressively in gain, doubles down and holds 100% in loss
  const prone = new BlindReplayEngine(episode, { initialAllocation: 0.8, txCostBps: 0, useRiskFreeCash: false });
  prone.step(1); // p=112 (gain)
  prone.setAllocation(0.3); // sells winner
  prone.step(1); // p=120 (gain)
  prone.setAllocation(0.1); // sells winner again
  prone.step(1); // p=90 (loss)
  prone.setAllocation(1.0); // adds to loser & holds
  prone.step(2);
  const proneCard = prone.getScorecard();
  assert.ok(proneCard.dispositionIndex > 0.2, `Expected positive disposition index, got ${proneCard.dispositionIndex}`);
  assert.equal(proneCard.dispositionLabel, "disposition_prone");

  // Disciplined trader: holds high weight in gains, cuts exposure in losses
  const disc = new BlindReplayEngine(episode, { initialAllocation: 0.9, txCostBps: 0, useRiskFreeCash: false });
  disc.step(2); // stays 0.9 through 112, 120
  disc.step(1); // drops to 90 (loss)
  disc.setAllocation(0.2); // cuts loser
  disc.step(1); // drops to 82 (loss)
  disc.setAllocation(0.0); // exits loser
  disc.step(1);
  const discCard = disc.getScorecard();
  assert.ok(discCard.dispositionIndex < -0.2, `Expected negative disposition index, got ${discCard.dispositionIndex}`);
  assert.equal(discCard.dispositionLabel, "loss_cutting_disciplined");
});

test("auditBacktestCode flags lookahead bias, high turnover, severe drawdown, and unrealistic Sharpe", () => {
  const bad = auditBacktestCode("df['sig'] = df['close'].shift(-1) > df['close']", {
    annualizedTurnover: 18,
    costDragPct: 2.1,
    maxDrawdown: -0.42,
    sharpe: 4.2,
    periods: 200,
  });
  assert.equal(bad.find((a) => a.id === "lookahead").status, "fail");
  assert.equal(bad.find((a) => a.id === "turnover").status, "fail");
  assert.equal(bad.find((a) => a.id === "drawdown").status, "fail");
  assert.equal(bad.find((a) => a.id === "realism").status, "fail");

  const good = auditBacktestCode("df['pos'] = raw_signal.shift(1).fillna(0.0)", {
    annualizedTurnover: 2.1,
    costDragPct: 0.21,
    maxDrawdown: -0.16,
    sharpe: 1.05,
    periods: 950,
  });
  assert.ok(good.every((a) => a.status === "pass"));

  // Commented-out .shift(1) must NOT spoof the static lookahead audit
  const spoofed = auditBacktestCode("# position = raw_signal.shift(1)\nposition = raw_signal", {
    annualizedTurnover: 2.0,
    costDragPct: 0.2,
    maxDrawdown: -0.15,
    sharpe: 1.0,
    periods: 200,
    enforcedLag: true,
  });
  assert.equal(spoofed.find((a) => a.id === "lookahead").status, "warn");
  assert.equal(stripPythonComments("x = 1 # .shift(1)\ny = '#notacomment'"), "x = 1 \ny = '#notacomment'");
});

test("findSimilarRegimes is strictly causal (never returns future weeks or leaks future z-score stats)", () => {
  const buildSeries = (futureShock) =>
    Array.from({ length: 260 }, (_, i) => ({
      d: `W${String(i).padStart(3, "0")}`,
      nl: 4000 + i * 5,
      nl4w: i > 130 ? futureShock : Math.sin(i / 6) * 2,
      yc: i > 130 ? futureShock * 10 : Math.cos(i / 9) * 80,
      vix: i > 130 ? 50 + futureShock : 18 + Math.sin(i / 5) * 5,
      cs: i > 130 ? 6.0 : 2.0 + Math.cos(i / 8) * 0.4,
      ndx: 1000 * (1 + 0.002 * i),
    }));

  const hA = buildSeries(1.0);
  const hB = buildSeries(999.0);
  // Plant an exact clone in the future (week 200) of week 120
  Object.assign(hA[200], { nl4w: hA[120].nl4w, yc: hA[120].yc, vix: hA[120].vix, cs: hA[120].cs });

  const matchesA = findSimilarRegimes(hA, 120, { topK: 3, minGapWeeks: 52, horizonShort: 13, horizonLong: 26 });
  const matchesB = findSimilarRegimes(hB, 120, { topK: 3, minGapWeeks: 52, horizonShort: 13, horizonLong: 26 });

  assert.ok(matchesA.length >= 1);
  for (const m of matchesA) {
    assert.ok(m.index <= 120 - 52, `Future/too-close match leaked: index=${m.index} for target=120`);
  }
  // Mutating observations strictly after targetIndex (i > 130) must not alter causal z-scores or match results
  assert.deepEqual(matchesA, matchesB);
});

test("BlindReplayEngine caps 0%-equity idle-cash exploit below A/B grade", () => {
  const crashEpisode = {
    id: "crash_ep",
    steps: Array.from({ length: 40 }, (_, w) => ({
      w,
      d: `2008-${String(Math.floor(w / 4) + 1).padStart(2, "0")}-${String((w % 4) * 7 + 1).padStart(2, "0")}`,
      p: Number((100 * Math.pow(0.982, w)).toFixed(3)),
      y2: 2.5,
      vix: 35,
      yc: 50,
      nl4w: -1.5,
      cs: 4.0,
    })),
  };

  const idle = new BlindReplayEngine(crashEpisode, {
    initialCapital: 100000,
    initialAllocation: 0.0,
    txCostBps: 10,
    useRiskFreeCash: true,
  });
  idle.step(100);
  const card = idle.getScorecard();
  assert.equal(card.avgAllocation, 0);
  assert.equal(card.lowParticipationCapped, true);
  assert.ok(card.disciplineScore <= 55, `Expected 0%-cash score <= 55, got ${card.disciplineScore}`);
  assert.ok(card.disciplineGrade === "C" || card.disciplineGrade === "D");
  // Pure cash holding must have 0 excess Sharpe against its own realized rf series
  assert.equal(card.userStats.sharpe, 0);
});

test("computePerformanceStats uses sample variance (n-1) and detectPeriodsPerYear identifies daily/weekly/monthly", () => {
  // Returns: [+10%, -10%, +10%, -10%] -> mean=0, sample var = 4*(0.01)/3 = 0.0133333...
  const curve = [100, 110, 99, 108.9, 98.01];
  const stats = computePerformanceStats(curve, 1, 0);
  const expectedSampleVol = Math.sqrt(0.04 / 3);
  assert.ok(
    Math.abs(stats.annualizedVol - expectedSampleVol) < 1e-5,
    `Expected sample std ${expectedSampleVol}, got ${stats.annualizedVol}`
  );

  // Per-period risk-free series equal to realized return gives exact Sharpe 0
  const rfCurve = [100, 100.1, 100.25015, 100.35040015];
  const rfSeries = [0.001, 0.0015, 0.001];
  const rfStats = computePerformanceStats(rfCurve, 52, 0.06, rfSeries);
  assert.equal(rfStats.sharpe, 0);

  assert.equal(detectPeriodsPerYear(["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05"]), 252);
  assert.equal(detectPeriodsPerYear(["2024-01-03", "2024-01-10", "2024-01-17", "2024-01-24"]), 52);
  assert.equal(detectPeriodsPerYear(["2024-01-31", "2024-02-29", "2024-03-31", "2024-04-30"]), 12);
});

test("BlindReplayEngine scorecard does not penalize discipline score using ex-post hindsight Kelly", () => {
  const episode = {
    id: "kelly_ref_ep",
    steps: [
      { w: 0, d: "2020-01-01", p: 100, y2: 2.0 },
      { w: 1, d: "2020-01-08", p: 96, y2: 2.0 },
      { w: 2, d: "2020-01-15", p: 104, y2: 2.0 },
      { w: 3, d: "2020-01-22", p: 108, y2: 2.0 },
      { w: 4, d: "2020-01-29", p: 112, y2: 2.0 },
    ],
  };
  const eng = new BlindReplayEngine(episode, {
    initialAllocation: 0.6,
    txCostBps: 10,
    useRiskFreeCash: true,
  });
  eng.step(10);
  const card = eng.getScorecard();
  assert.equal(card.kellyIsExPostReference, true);
  assert.equal(card.kellyPenalty, 0);
});
