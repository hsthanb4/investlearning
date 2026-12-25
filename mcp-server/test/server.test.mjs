import test from "node:test";
import assert from "node:assert/strict";
import {
  getMacroLiquidity,
  calcKellyPosition,
  calcPortfolioRisk,
  calcOptionGreeks,
  runBacktestAudit,
} from "../src/math.mjs";
import { handleJsonRpc, createHttpServer } from "../src/server.mjs";

function approx(actual, expected, tol = 1e-4, msg = "") {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected} ± ${tol}, got ${actual}`
  );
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
  // Binary: p=0.6, b=1 -> f* = (0.6*1 - 0.4)/1 = 0.20, half = 0.10
  const bin = calcKellyPosition({ win_prob: 0.6, payoff_ratio: 1.0, fraction: 0.5 });
  assert.equal(bin.has_positive_edge, true);
  approx(bin.full_kelly, 0.2, 1e-6);
  approx(bin.half_kelly, 0.1, 1e-6);
  approx(bin.fractional_kelly, 0.1, 1e-6);

  // Continuous: mu=0.10, sigma=0.20, rf=0.02 -> f* = 0.08 / 0.04 = 2.0; drag = 0.5 * 0.04 = 0.02; unlevered g = 0.08
  const cont = calcKellyPosition({ mean_return: 0.10, volatility: 0.20, risk_free_rate: 0.02, fraction: 0.5 });
  approx(cont.full_kelly, 2.0, 1e-6);
  approx(cont.half_kelly, 1.0, 1e-6);
  approx(cont.volatility_drag, 0.02, 1e-6);
  approx(cont.unlevered_geometric_growth, 0.08, 1e-6);

  // Negative edge clamps full_kelly to 0
  const neg = calcKellyPosition({ win_prob: 0.4, payoff_ratio: 1.0 });
  assert.equal(neg.has_positive_edge, false);
  assert.equal(neg.full_kelly, 0);
  assert.ok(neg.raw_kelly < 0);

  assert.throws(() => calcKellyPosition({ win_prob: 1.2, payoff_ratio: 1.0 }));
  assert.throws(() => calcKellyPosition({ mean_return: 0.1, volatility: 0 }));
});

test("calcPortfolioRisk computes exact Max Drawdown, Sharpe, Sortino, and historical VaR/CVaR", () => {
  // Equity path: 1 -> 1.10 -> 0.88 (-20% DD from 1.10) -> 0.968 -> 1.0648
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
  // Textbook case: S=100, K=100, T=1, r=0.05, sigma=0.20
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

  // Put-Call Parity: C - P = S - K * exp(-rT)
  approx(call.price - put.price, 100 - 100 * Math.exp(-0.05), 1e-5, "Put-Call Parity");

  // Newton-Raphson IV solver round-trip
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

test("runBacktestAudit strictly enforces signal[t-1] anti-lookahead and deducts costs", () => {
  // Price jumps +10% on bar 2 (100 -> 100 -> 110 -> 110)
  // Oracle signal fires ONLY at bar 2 [0, 0, 1, 0]:
  // - Strict causal execution applies signal[1]=0 to bar 2 (+10%), and signal[2]=1 to bar 3 (0%), earning 0% gross!
  // - Naive lookahead would have earned +10%, triggering lookahead_bias_risk = true.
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
  // Turnover = 1 (entered position 1 at t=3 from signal[2]=1), cost = 20 bps = 0.002
  approx(oracleAudit.cumulative_cost_drag, 0.002, 1e-6);
  approx(oracleAudit.final_equity, 99800, 0.01);

  // Legitimate pre-positioned signal [0, 1, 0, 0] enters before bar 2 jump and captures +10% minus 2 trades * 20bps
  const validAudit = runBacktestAudit({
    prices,
    signals: [0, 1, 0, 0],
    commission_bps: 10,
    slippage_bps: 10,
    initial_capital: 100000,
  });
  approx(validAudit.total_return_gross, 0.10, 1e-6);
  assert.equal(validAudit.trade_count, 2);
  // Bar 2: +10% - 0.2% = +9.8%; Bar 3: 0% - 0.2% = -0.2% => 100000 * 1.098 * 0.998 = 109580.4
  approx(validAudit.final_equity, 109580.4, 0.05);
});

test("MCP JSON-RPC 2.0 protocol handles initialize, tools/list, tools/call, and errors", () => {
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

  const errResp = handleJsonRpc({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name: "nonexistent_tool", arguments: {} },
  });
  assert.equal(errResp.result.isError, true);
});

test("HTTP Streamable MCP enforces X-API-Key with HTTP 402 when REQUIRE_API_KEY=true", async () => {
  const server = createHttpServer({ REQUIRE_API_KEY: "true", MCP_API_KEYS: "secret-key:2" });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const payload = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" });

    // Missing API key -> 402 Payment Required
    const r402 = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
    });
    assert.equal(r402.status, 402);

    // Valid API key call #1 & #2 -> 200 OK
    const r1 = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": "secret-key" },
      body: payload,
    });
    assert.equal(r1.status, 200);
    const body1 = await r1.json();
    assert.equal(body1.result.tools.length, 5);

    const r2 = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": "secret-key" },
      body: payload,
    });
    assert.equal(r2.status, 200);

    // Quota exhausted call #3 -> 402 Payment Required
    const r3 = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": "secret-key" },
      body: payload,
    });
    assert.equal(r3.status, 402);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
