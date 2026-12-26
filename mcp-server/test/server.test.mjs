import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import {
  getMacroLiquidity,
  calcKellyPosition,
  calcPortfolioRisk,
  calcOptionGreeks,
  runBacktestAudit,
} from "../src/math.mjs";
import {
  walkForwardAudit,
  costSensitivityMatrix,
  regimeAttribution,
  runStrategyStressTest,
} from "../src/stress.mjs";
import { handleJsonRpc, createHttpServer } from "../src/server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(__dirname, "../src/cli.mjs");

function approx(actual, expected, tol = 1e-4, msg = "") {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected} ± ${tol}, got ${actual}`
  );
}

function buildPricesFromReturns(returns, startPrice = 100) {
  const prices = [startPrice];
  for (const r of returns) {
    prices.push(Number((prices[prices.length - 1] * (1 + r)).toFixed(6)));
  }
  return prices;
}

test("getMacroLiquidity reads live-market-data.json and preserves Net Liquidity identity", () => {
  const macro = getMacroLiquidity();
  assert.ok(macro.updated_at);
  assert.ok(macro.source);
  const fl = macro.fed_liquidity;
  assert.equal(typeof fl.walcl_b, "number");
  assert.equal(typeof fl.tga_b, "number");
  assert.equal(typeof fl.rrp_b, "number");
  approx(fl.walcl_b - fl.tga_b - fl.rrp_b, fl.net_liquidity_b, 0.2, "Net Liquidity = WALCL - TGA - RRP");
  assert.equal(typeof macro.yield_curve.spread_bps, "number");
  assert.equal(typeof macro.vix.value, "number");
  assert.equal(typeof macro.dxy.value, "number");
});

test("calcKellyPosition matches binary and continuous Kelly ground truths and edge cases", () => {
  const bin = calcKellyPosition({ win_prob: 0.6, payoff_ratio: 1.0, fraction: 0.5 });
  assert.equal(bin.has_positive_edge, true);
  approx(bin.full_kelly, 0.2, 1e-6);
  approx(bin.half_kelly, 0.1, 1e-6);
  approx(bin.fractional_kelly, 0.1, 1e-6);

  const cont = calcKellyPosition({ mean_return: 0.10, volatility: 0.20, risk_free_rate: 0.02, fraction: 0.5 });
  approx(cont.full_kelly, 2.0, 1e-6);
  approx(cont.half_kelly, 1.0, 1e-6);
  approx(cont.volatility_drag, 0.02, 1e-6);
  approx(cont.unlevered_geometric_growth, 0.08, 1e-6);

  const neg = calcKellyPosition({ win_prob: 0.4, payoff_ratio: 1.0 });
  assert.equal(neg.has_positive_edge, false);
  assert.equal(neg.full_kelly, 0);
  assert.ok(neg.raw_kelly < 0);

  // Binary-bet ruin zone (fApplied >= 1.0) must flag ruin_risk and NOT silently fall back to Gaussian approx
  const ruin = calcKellyPosition({ win_prob: 0.8, payoff_ratio: 2.0, fraction: 1.5 });
  assert.equal(ruin.ruin_risk, true);
  assert.ok(typeof ruin.ruin_warning === "string" && ruin.ruin_warning.includes("Ruin"));
  assert.equal(ruin.expected_geometric_growth_at_fraction, null);
  assert.equal(ruin.approx_prob_drawdown_hit, 1);

  assert.throws(() => calcKellyPosition({ win_prob: 1.2, payoff_ratio: 1.0 }));
  assert.throws(() => calcKellyPosition({ mean_return: 0.1, volatility: 0 }));
});

test("calcPortfolioRisk empirical VaR/CVaR avoids off-by-one indexing at exact quantiles", () => {
  // 20 observations: worst is -0.10, second worst is -0.05, rest +0.01
  const rets20 = [-0.10, -0.05, ...Array(18).fill(0.01)];
  const r20 = calcPortfolioRisk({ returns: rets20, periods_per_year: 252 });
  // For n=20, 95% VaR (alpha=0.05) -> ceil(1) - 1 = index 0 -> 0.10 (NOT index 1 = 0.05!)
  approx(r20.var_95, 0.10, 1e-6, "n=20 95% VaR must be index 0");
  approx(r20.cvar_95, 0.10, 1e-6, "n=20 95% CVaR must average the single worst obs");

  // 100 observations: worst 5 are -0.10, -0.09, -0.08, -0.07, -0.06; 6th worst is -0.02
  const rets100 = [-0.10, -0.09, -0.08, -0.07, -0.06, -0.02, ...Array(94).fill(0.01)];
  const r100 = calcPortfolioRisk({ returns: rets100, periods_per_year: 252 });
  // alpha=0.05 -> ceil(5) - 1 = index 4 -> -0.06 -> VaR 0.06; CVaR = mean(0.10..0.06) = 0.08
  approx(r100.var_95, 0.06, 1e-6, "n=100 95% VaR must be 5th worst observation (index 4)");
  approx(r100.cvar_95, 0.08, 1e-6, "n=100 95% CVaR must average the 5 worst observations");
  // alpha=0.01 -> ceil(1) - 1 = index 0 -> VaR 0.10, CVaR 0.10
  approx(r100.var_99, 0.10, 1e-6, "n=100 99% VaR must be worst observation (index 0)");
  approx(r100.cvar_99, 0.10, 1e-6, "n=100 99% CVaR must be worst observation");
});

test("calcPortfolioRisk computes exact Max Drawdown, Sharpe, Sortino, and historical VaR/CVaR", () => {
  const rets = [0.10, -0.20, 0.10, 0.10, -0.05, 0.02, -0.01, 0.03, 0.04, -0.02];
  const risk = calcPortfolioRisk({ returns: rets, periods_per_year: 252, risk_free_rate: 0 });
  assert.equal(risk.observations, 10);
  approx(risk.max_drawdown, -0.2, 1e-6, "Max drawdown should be -20%");
  assert.equal(risk.max_drawdown_peak_index, 0);
  assert.equal(risk.max_drawdown_trough_index, 1);
  assert.ok(risk.annualized_volatility > 0);
  assert.ok(risk.cvar_95 >= risk.var_95);
  assert.ok(risk.cvar_99 >= risk.var_99);
  approx(risk.var_99, 0.2, 1e-6, "Worst 1% tail loss in 10 obs is 20%");
});

test("calcOptionGreeks matches Hull Black-Scholes textbook case, Put-Call parity, and IV solver", () => {
  const call = calcOptionGreeks({
    option_type: "call",
    spot: 100,
    strike: 100,
    time_to_expiry: 1.0,
    risk_free_rate: 0.05,
    volatility: 0.20,
  });
  const put = calcOptionGreeks({
    option_type: "put",
    spot: 100,
    strike: 100,
    time_to_expiry: 1.0,
    risk_free_rate: 0.05,
    volatility: 0.20,
  });

  approx(call.price, 10.450584, 1e-4, "BSM Call price");
  approx(put.price, 5.573526, 1e-4, "BSM Put price");
  approx(call.delta, 0.636831, 1e-4, "BSM Call delta");
  approx(put.delta, -0.363169, 1e-4, "BSM Put delta");
  approx(call.gamma, 0.018762, 1e-4, "BSM Gamma");
  approx(call.vega, 37.524035, 1e-3, "BSM Vega");
  approx(call.theta_annual, -6.414028, 1e-3, "BSM Call Theta");
  approx(call.rho, 53.232482, 1e-3, "BSM Call Rho");

  approx(call.price - put.price, 100 - 100 * Math.exp(-0.05), 1e-5, "Put-Call Parity");

  const ivRes = calcOptionGreeks({
    option_type: "call",
    spot: 100,
    strike: 100,
    time_to_expiry: 1.0,
    risk_free_rate: 0.05,
    market_price: call.price,
  });
  assert.equal(ivRes.iv_solver.converged, true);
  approx(ivRes.implied_volatility, 0.20, 1e-5, "Recovered IV");
});

test("runBacktestAudit strictly enforces signal[t-1] anti-lookahead, deducts costs, and includes upgraded diagnostics", () => {
  const prices = [100, 100, 110, 110];
  const oracleSignals = [0, 0, 1, 0];
  const oracleAudit = runBacktestAudit({
    prices,
    signals: oracleSignals,
    commission_bps: 10,
    slippage_bps: 10,
    initial_capital: 100000,
  });
  assert.equal(oracleAudit.bias_checks.anti_lookahead_enforced, true);
  approx(oracleAudit.total_return_gross, 0.0, 1e-6, "Strict execution gets 0% on unshifted oracle signal");
  approx(oracleAudit.bias_checks.naive_unshifted_return, 0.10, 1e-6, "Naive lookahead would get +10%");
  assert.equal(oracleAudit.bias_checks.lookahead_bias_risk, true);
  approx(oracleAudit.cumulative_cost_drag, 0.002, 1e-6);
  approx(oracleAudit.final_equity, 99800, 0.01);
  // Gracefully handles short series without breaking backwards compatibility
  assert.equal(oracleAudit.walk_forward.available, false);
  assert.equal(oracleAudit.walk_forward.overfitting_risk, "INSUFFICIENT_DATA");
  assert.equal(oracleAudit.cost_sensitivity.matrix.length, 5);
  assert.ok(oracleAudit.regime_attribution.regimes);

  const validAudit = runBacktestAudit({
    prices,
    signals: [0, 1, 0, 0],
    commission_bps: 10,
    slippage_bps: 10,
    initial_capital: 100000,
    include_walk_forward: false,
  });
  approx(validAudit.total_return_gross, 0.10, 1e-6);
  assert.equal(validAudit.trade_count, 2);
  approx(validAudit.final_equity, 109580.4, 0.05);
  assert.equal(validAudit.walk_forward, null);
});

test("walkForwardAudit separates stable trend signal (LOW risk) from synthetic curve-fit collapse (HIGH risk)", () => {
  // Stable upward trend with mild oscillation
  const stableRets = Array.from({ length: 120 }, (_, i) => 0.0025 + 0.001 * Math.sin(i * 0.7));
  const stablePrices = buildPricesFromReturns(stableRets);
  const stableSignals = new Array(stablePrices.length).fill(1);

  const stableWf = walkForwardAudit({
    prices: stablePrices,
    signals: stableSignals,
    folds: 4,
    mode: "expanding",
    commission_bps: 2,
    slippage_bps: 2,
  });
  assert.equal(stableWf.available, true);
  assert.equal(stableWf.folds_evaluated, 4);
  assert.equal(stableWf.folds.length, 4);
  assert.ok(stableWf.is_sharpe > 1);
  assert.ok(stableWf.oos_sharpe > 1);
  assert.ok(stableWf.oos_sharpe_retention >= 0.7, `Expected high retention, got ${stableWf.oos_sharpe_retention}`);
  assert.equal(stableWf.overfitting_risk, "LOW");
  assert.equal(stableWf.positive_oos_folds, 4);

  // Rolling mode also evaluates 4 folds cleanly
  const rollingWf = walkForwardAudit({
    prices: stablePrices,
    signals: stableSignals,
    folds: 4,
    mode: "rolling",
  });
  assert.equal(rollingWf.mode, "rolling");
  assert.equal(rollingWf.folds_evaluated, 4);
  assert.equal(rollingWf.overfitting_risk, "LOW");

  // Curve-fit collapse: strong IS in first 60 bars, severe collapse in last 60 bars
  const collapseRets = Array.from({ length: 120 }, (_, i) =>
    i < 60 ? 0.004 + 0.0015 * Math.sin(i) : -0.006 + 0.002 * Math.cos(i)
  );
  const collapsePrices = buildPricesFromReturns(collapseRets);
  const collapseSignals = new Array(collapsePrices.length).fill(1);

  const collapseWf = walkForwardAudit({
    prices: collapsePrices,
    signals: collapseSignals,
    folds: 4,
    commission_bps: 2,
    slippage_bps: 2,
  });
  assert.equal(collapseWf.available, true);
  assert.ok(collapseWf.is_sharpe > 0, `Expected positive IS Sharpe, got ${collapseWf.is_sharpe}`);
  assert.ok(collapseWf.oos_sharpe < 0, `Expected negative OOS Sharpe, got ${collapseWf.oos_sharpe}`);
  assert.ok(collapseWf.oos_sharpe_retention < 0.4);
  assert.equal(collapseWf.overfitting_risk, "HIGH");
});

test("costSensitivityMatrix monotonically decreases net Sharpe with friction and finds exact breakeven bps", () => {
  // Active trading strategy: +0.35% on long bars (even pairs), flat on odd pairs -> frequent turnover
  const rets = [];
  const signals = [1];
  for (let i = 0; i < 80; i++) {
    const isLongBar = i % 2 === 0;
    rets.push(isLongBar ? 0.0035 + 0.0005 * Math.sin(i) : -0.002);
    // Causal signal[i] governs return[i + 1]
    signals.push(isLongBar ? 0 : 1);
  }
  const prices = buildPricesFromReturns(rets);

  const res = costSensitivityMatrix({
    prices,
    signals,
    cost_grid_bps: [0, 5, 15, 30, 50],
  });
  assert.deepEqual(res.cost_grid_bps, [0, 5, 15, 30, 50]);
  assert.equal(res.matrix.length, 5);
  assert.ok(res.breakeven_cost_bps > 15 && res.breakeven_cost_bps < 60, `Unexpected breakeven_cost_bps=${res.breakeven_cost_bps}`);
  assert.ok(res.breakeven_sharpe_bps >= res.breakeven_cost_bps);

  // Monotonically decreasing net Sharpe and net CAGR as round-trip bps rises
  for (let i = 1; i < res.matrix.length; i++) {
    assert.ok(
      res.matrix[i].sharpe_ratio < res.matrix[i - 1].sharpe_ratio,
      `Sharpe should decrease monotonically: ${res.matrix[i - 1].sharpe_ratio} -> ${res.matrix[i].sharpe_ratio}`
    );
    assert.ok(
      res.matrix[i].annualized_return_cagr < res.matrix[i - 1].annualized_return_cagr,
      `CAGR should decrease monotonically`
    );
  }

  // Exact breakeven verification: +/- 0.5 bps brackets zero crossing for CAGR and Sharpe
  const checkCagr = costSensitivityMatrix({
    prices,
    signals,
    cost_grid_bps: [Math.max(0, res.breakeven_cost_bps - 0.5), res.breakeven_cost_bps + 0.5],
  });
  assert.ok(checkCagr.matrix[0].annualized_return_cagr > 0);
  assert.ok(checkCagr.matrix[1].annualized_return_cagr < 0);

  const checkSharpe = costSensitivityMatrix({
    prices,
    signals,
    cost_grid_bps: [Math.max(0, res.breakeven_sharpe_bps - 0.5), res.breakeven_sharpe_bps + 0.5],
  });
  assert.ok(checkSharpe.matrix[0].sharpe_ratio > 0);
  assert.ok(checkSharpe.matrix[1].sharpe_ratio < 0);
});

test("regimeAttribution supports both auto-derived volatility regimes and custom macro regime labels", () => {
  // First 40 bars: calm uptrend (easing / low_vol); Next 40 bars: choppy crash (tightening / high_vol)
  const rets = Array.from({ length: 80 }, (_, i) =>
    i < 40
      ? 0.003 + 0.0005 * Math.sin(i)
      : -0.008 + (i % 2 === 0 ? 0.025 : -0.025)
  );
  const prices = buildPricesFromReturns(rets);
  const signals = new Array(prices.length).fill(1);

  // Auto-derived rolling volatility regimes
  const autoReg = regimeAttribution({ prices, signals, commission_bps: 0, slippage_bps: 0 });
  assert.equal(autoReg.regime_source, "auto_rolling_volatility");
  assert.ok(autoReg.regimes.low_vol);
  assert.ok(autoReg.regimes.high_vol);
  assert.ok(autoReg.regimes.low_vol.sharpe_ratio > autoReg.regimes.high_vol.sharpe_ratio);
  assert.ok(autoReg.vulnerable_regimes.some((v) => v.regime === "high_vol"));
  assert.ok(autoReg.warnings.length >= 1);

  // Custom macro labels aligned with prices
  const labels = prices.map((_, idx) => (idx <= 40 ? "easing" : "tightening"));
  const customReg = regimeAttribution({
    prices,
    signals,
    regime_labels: labels,
    commission_bps: 0,
    slippage_bps: 0,
  });
  assert.equal(customReg.regime_source, "custom");
  assert.equal(customReg.regimes.easing.observations, 40);
  assert.equal(customReg.regimes.tightening.observations, 40);
  assert.ok(customReg.regimes.easing.sharpe_ratio > 0);
  assert.ok(customReg.regimes.tightening.sharpe_ratio < 0);
  assert.ok(customReg.vulnerable_regimes.some((v) => v.regime === "tightening"));

  // Non-contiguous episodes must NOT be chained into a synthetic compound drawdown
  // Two separate 1-bar -10% 'stress' periods separated by calm periods -> max_episode_drawdown = -0.10 (NOT -0.19)
  const sepRets = [-0.10, 0.05, 0.05, -0.10, 0.05];
  const sepPrices = buildPricesFromReturns(sepRets);
  const sepSignals = new Array(sepPrices.length).fill(1);
  const sepLabels = ["calm", "stress", "calm", "calm", "stress", "calm"];
  const sepReg = regimeAttribution({
    prices: sepPrices,
    signals: sepSignals,
    regime_labels: sepLabels,
    commission_bps: 0,
    slippage_bps: 0,
  });
  assert.equal(sepReg.regimes.stress.episodes_count, 2);
  approx(sepReg.regimes.stress.max_episode_drawdown, -0.10, 1e-5, "Separated stress episodes must not chain drawdowns");
  approx(sepReg.regimes.stress.worst_period_return, -0.10, 1e-5);
});

test("runStrategyStressTest detects fragile parameter cliffs, produces reproducible MC p-value, and emits verdicts", () => {
  // 1. Fragile single-parameter resonance peak: momentum(lookback=10, threshold=0.025)
  // Cycle length 15: dip at bar 0 (-3%), recover at bar 1, flat bars 2..10, +2% jump at bar 11, -1.96% reversal at bar 12.
  // Only lookback=10 fires on bar 10 -> captures +2% jump; lookback=11 fires on bar 11 -> hit by -1.96% drop!
  const fragileCycle = [-0.03, 1 / 0.97 - 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.02, 1 / 1.02 - 1, 0, 0];
  const fragileRets = [];
  for (let c = 0; c < 12; c++) fragileRets.push(...fragileCycle);
  const fragilePrices = buildPricesFromReturns(fragileRets);

  const fragileRun1 = runStrategyStressTest({
    prices: fragilePrices,
    strategy: "momentum",
    params: { lookback: 10, threshold: 0.025 },
    commission_bps: 2,
    slippage_bps: 2,
    n_sims: 200,
    seed: 12345,
  });
  const fragileRun2 = runStrategyStressTest({
    prices: fragilePrices,
    strategy: "momentum",
    params: { lookback: 10, threshold: 0.025 },
    commission_bps: 2,
    slippage_bps: 2,
    n_sims: 200,
    seed: 12345,
  });

  // 100% deterministic Mulberry32 reproducibility
  assert.deepEqual(fragileRun1.monte_carlo, fragileRun2.monte_carlo);
  assert.ok(fragileRun1.monte_carlo.p_value >= 0 && fragileRun1.monte_carlo.p_value <= 1);
  assert.equal(fragileRun1.monte_carlo.n_sims, 200);

  // Detects fragile parameter cliff
  assert.ok(fragileRun1.parameter_sensitivity.base_sharpe > 1);
  assert.equal(fragileRun1.parameter_sensitivity.is_fragile, true);
  assert.ok(fragileRun1.parameter_sensitivity.cliff_ratio > 0.75);
  assert.equal(fragileRun1.deployment_verdict, "REJECT");
  assert.ok(fragileRun1.verdict_reasons.some((r) => r.includes("parameter cliff")));

  // 2. Robust multi-cycle trend strategy: smooth bull/bear waves where ma_cross avoids bear legs cleanly
  const robustRets = [];
  for (let cycle = 0; cycle < 4; cycle++) {
    for (let i = 0; i < 30; i++) robustRets.push(0.008 + 0.001 * Math.sin(i));
    for (let i = 0; i < 20; i++) robustRets.push(-0.009 + 0.001 * Math.cos(i));
  }
  const robustPrices = buildPricesFromReturns(robustRets);
  const robustLabels = robustPrices.map((_, idx) => ((idx % 50) < 30 ? "expansion" : "contraction"));

  const robustRes = runStrategyStressTest({
    prices: robustPrices,
    strategy: "ma_cross",
    params: { fast: 5, slow: 15 },
    commission_bps: 5,
    slippage_bps: 5,
    n_sims: 200,
    seed: 42,
    regime_labels: robustLabels,
  });

  assert.equal(robustRes.parameter_sensitivity.is_fragile, false);
  assert.ok(robustRes.monte_carlo.p_value < 0.05, `Expected significant timing edge, got p=${robustRes.monte_carlo.p_value}`);
  assert.equal(robustRes.monte_carlo.statistically_significant, true);
  assert.equal(robustRes.walk_forward.overfitting_risk, "LOW");
  assert.ok(robustRes.cost_sensitivity.breakeven_cost_bps > 50);
  assert.equal(robustRes.regime_attribution.regime_source, "custom");
  assert.equal(robustRes.deployment_verdict, "CAUTION");
  assert.ok(robustRes.regime_attribution.vulnerable_regimes.some((v) => v.regime === "contraction"));

  // 3. Long/short trend follower captures both expansion & contraction -> unconditional PASS verdict
  const passRes = runStrategyStressTest({
    prices: robustPrices,
    strategy: "ma_cross",
    params: { fast: 5, slow: 15 },
    allow_short: true,
    commission_bps: 5,
    slippage_bps: 5,
    n_sims: 200,
    seed: 42,
    regime_labels: robustLabels,
  });
  assert.equal(passRes.parameter_sensitivity.is_fragile, false);
  assert.ok(passRes.monte_carlo.p_value < 0.05);
  assert.equal(passRes.walk_forward.overfitting_risk, "LOW");
  assert.equal(passRes.regime_attribution.vulnerable_regimes.length, 0);
  assert.equal(passRes.deployment_verdict, "PASS");

  // 4. vol_target strategy runs end-to-end cleanly & invalid strategy fails fast
  const volRes = runStrategyStressTest({
    prices: robustPrices,
    strategy: "vol_target",
    params: { lookback: 15, target_vol: 0.15, max_leverage: 1.5 },
    n_sims: 50,
    seed: 7,
  });
  assert.equal(volRes.strategy, "vol_target");
  assert.ok(volRes.parameter_sensitivity.neighbors_evaluated > 0);
  assert.ok(["PASS", "CAUTION", "REJECT"].includes(volRes.deployment_verdict));
  assert.throws(() => runStrategyStressTest({ prices: robustPrices, strategy: "unknown_strat" }));
});

test("MCP JSON-RPC 2.0 protocol handles initialize, tools/list (6 tools), tools/call, and errors", () => {
  const initResp = handleJsonRpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(initResp.result.serverInfo.name, "investlearning-quant-mcp");

  const listResp = handleJsonRpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const names = listResp.result.tools.map((t) => t.name).sort();
  assert.deepEqual(names, [
    "calc_kelly_position",
    "calc_option_greeks",
    "calc_portfolio_risk",
    "get_macro_liquidity",
    "run_backtest_audit",
    "run_strategy_stress_test",
  ]);

  const callResp = handleJsonRpc({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "calc_option_greeks",
      arguments: { option_type: "call", spot: 100, strike: 100, time_to_expiry: 1, risk_free_rate: 0.05, volatility: 0.2 },
    },
  });
  assert.equal(callResp.result.isError, false);
  approx(callResp.result.structuredContent.price, 10.450584, 1e-4);

  const stressPrices = Array.from({ length: 60 }, (_, i) => Number((100 * Math.exp(0.002 * i + 0.08 * Math.sin(i / 5))).toFixed(4)));
  const stressResp = handleJsonRpc({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: {
      name: "run_strategy_stress_test",
      arguments: { prices: stressPrices, strategy: "ma_cross", params: { fast: 5, slow: 15 }, n_sims: 50, seed: 42 },
    },
  });
  assert.equal(stressResp.result.isError, false);
  assert.ok(["PASS", "CAUTION", "REJECT"].includes(stressResp.result.structuredContent.deployment_verdict));

  const errResp = handleJsonRpc({
    jsonrpc: "2.0",
    id: 5,
    method: "tools/call",
    params: { name: "nonexistent_tool", arguments: {} },
  });
  assert.equal(errResp.result.isError, true);
});

test("MCP stdio transport serves tools/list (6 tools) and run_strategy_stress_test over child process", async () => {
  const child = spawn(process.execPath, [CLI_PATH], { stdio: ["pipe", "pipe", "pipe"] });
  const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
  const pending = new Map();
  rl.on("line", (line) => {
    if (!line.trim()) return;
    const msg = JSON.parse(line);
    const waiter = pending.get(msg.id);
    if (waiter) {
      pending.delete(msg.id);
      waiter.resolve(msg);
    }
  });

  const sendRpc = (id, method, params) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`stdio timeout for ${method}`)), 5000);
      pending.set(id, { resolve: (m) => { clearTimeout(timer); resolve(m); } });
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });

  try {
    const listed = await sendRpc(1, "tools/list", {});
    assert.equal(listed.result.tools.length, 6);

    const prices = Array.from({ length: 64 }, (_, i) => Number((100 * Math.exp(0.002 * i + 0.08 * Math.sin(i / 6))).toFixed(4)));
    const resp = await sendRpc(2, "tools/call", {
      name: "run_strategy_stress_test",
      arguments: { prices, strategy: "momentum", params: { lookback: 10 }, n_sims: 50, seed: 42 },
    });
    assert.equal(resp.result.isError, false);
    assert.ok(["PASS", "CAUTION", "REJECT"].includes(resp.result.structuredContent.deployment_verdict));
  } finally {
    rl.close();
    child.stdin.end();
    child.kill("SIGTERM");
  }
});

test("HTTP Streamable MCP enforces X-API-Key, exempts discovery methods from quota, and returns HTTP 413 on >1MB bodies", async () => {
  const server = createHttpServer({ REQUIRE_API_KEY: "true", MCP_API_KEYS: "secret-key:2" });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const initPayload = JSON.stringify({ jsonrpc: "2.0", id: 0, method: "initialize", params: {} });
    const pingPayload = JSON.stringify({ jsonrpc: "2.0", id: 10, method: "ping" });
    const listPayload = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    const notifPayload = JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" });
    const prices = Array.from({ length: 50 }, (_, i) => Number((100 * Math.exp(0.002 * i + 0.07 * Math.sin(i / 5))).toFixed(4)));
    const stressPayload = JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "run_strategy_stress_test", arguments: { prices, strategy: "ma_cross", params: { fast: 4, slow: 12 }, n_sims: 40 } },
    });

    // Missing API key -> HTTP 402
    const r402 = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: listPayload,
    });
    assert.equal(r402.status, 402);

    // Protocol handshake/discovery methods (initialize, ping, tools/list, notifications/*) consume 0 quota
    for (const payload of [initPayload, pingPayload, listPayload, listPayload, notifPayload]) {
      const r = await fetch(`${baseUrl}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-API-Key": "secret-key" },
        body: payload,
      });
      assert.ok(r.status === 200 || r.status === 202, `Expected 200/202 for exempt method, got ${r.status}`);
      assert.equal(r.headers.get("x-usage-count"), "0");
    }

    // Metered tools/call #1 -> usage = 1
    const rCall1 = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": "secret-key" },
      body: stressPayload,
    });
    assert.equal(rCall1.status, 200);
    assert.equal(rCall1.headers.get("x-usage-count"), "1");
    const body1 = await rCall1.json();
    assert.equal(body1.result.isError, false);
    assert.ok(["PASS", "CAUTION", "REJECT"].includes(body1.result.structuredContent.deployment_verdict));

    // Metered tools/call #2 -> usage = 2 (reaches limit)
    const rCall2 = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": "secret-key" },
      body: stressPayload,
    });
    assert.equal(rCall2.status, 200);
    assert.equal(rCall2.headers.get("x-usage-count"), "2");

    // tools/list remains exempt even after metered quota is exhausted
    const rListAfter = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": "secret-key" },
      body: listPayload,
    });
    assert.equal(rListAfter.status, 200);
    assert.equal((await rListAfter.json()).result.tools.length, 6);

    // Metered tools/call #3 -> HTTP 402 QUOTA_EXCEEDED
    const rCall3 = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": "secret-key" },
      body: stressPayload,
    });
    assert.equal(rCall3.status, 402);

    // Oversized body (> 1 MB) -> HTTP 413 Payload Too Large
    const hugeBody = JSON.stringify({ jsonrpc: "2.0", id: 99, method: "tools/call", pad: "x".repeat(1_100_000) });
    const r413 = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": "secret-key" },
      body: hugeBody,
    });
    assert.equal(r413.status, 413);
    const body413 = await r413.json();
    assert.equal(body413.code, "PAYLOAD_TOO_LARGE");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
