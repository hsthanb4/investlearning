#!/usr/bin/env node
/**
 * Stage standalone vendor data for `investlearning-mcp`, pack tarball via `npm pack`,
 * extract to a fresh /tmp directory outside the repo, and execute a real stdio
 * JSON-RPC 2.0 smoke test covering initialize, tools/list, and all 6 tools.
 */

import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_DIR = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(PKG_DIR, "..");
const VENDOR_DIR = path.join(PKG_DIR, "vendor");

function syncVendorAssets() {
  fs.mkdirSync(VENDOR_DIR, { recursive: true });
  const liveSrc = path.join(REPO_ROOT, "web/js/live-market-data.json");
  const liveDst = path.join(VENDOR_DIR, "live-market-data.json");
  fs.copyFileSync(liveSrc, liveDst);

  const cardSrc = path.join(REPO_ROOT, "web/.well-known/agent-card.json");
  const cardDst = path.join(VENDOR_DIR, "agent-card.json");
  if (!fs.existsSync(cardDst) && fs.existsSync(cardSrc)) {
    fs.copyFileSync(cardSrc, cardDst);
  }

  fs.chmodSync(path.join(PKG_DIR, "src/cli.mjs"), 0o755);
  fs.chmodSync(path.join(PKG_DIR, "src/server.mjs"), 0o755);
}

async function runStdioSmokeTest(cliPath, cwd) {
  const child = spawn(process.execPath, [cliPath], {
    cwd,
    env: { ...process.env, INVESTLEARNING_LIVE_DATA_PATH: "" },
    stdio: ["pipe", "pipe", "pipe"],
  });

  let stderrBuf = "";
  child.stderr.on("data", (chunk) => {
    stderrBuf += chunk.toString();
  });

  const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
  const pending = new Map();

  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const msg = JSON.parse(trimmed);
    const waiter = pending.get(msg.id);
    if (waiter) {
      pending.delete(msg.id);
      waiter.resolve(msg);
    }
  });

  function sendRpc(id, method, params) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Timeout waiting for RPC response id=${id} method=${method}`));
      }, 5000);
      pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer);
          resolve(msg);
        },
      });
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });
  }

  try {
    const init = await sendRpc(1, "initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "pack-verify", version: "1.0.0" },
    });
    assert.equal(init.result.serverInfo.name, "investlearning-quant-mcp");

    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

    const listed = await sendRpc(2, "tools/list", {});
    const toolNames = listed.result.tools.map((t) => t.name).sort();
    assert.deepEqual(toolNames, [
      "calc_kelly_position",
      "calc_option_greeks",
      "calc_portfolio_risk",
      "get_macro_liquidity",
      "run_backtest_audit",
      "run_strategy_stress_test",
    ]);

    const smokePrices = Array.from({ length: 64 }, (_, i) =>
      Number((100 * Math.exp(0.002 * i + 0.08 * Math.sin(i / 6))).toFixed(4))
    );

    const calls = [
      { id: 3, name: "get_macro_liquidity", args: {} },
      { id: 4, name: "calc_kelly_position", args: { win_prob: 0.6, payoff_ratio: 1.0, fraction: 0.5 } },
      { id: 5, name: "calc_portfolio_risk", args: { returns: [0.02, -0.01, 0.015, -0.005, 0.01, -0.02] } },
      {
        id: 6,
        name: "calc_option_greeks",
        args: { option_type: "call", spot: 100, strike: 100, time_to_expiry: 1.0, risk_free_rate: 0.05, volatility: 0.2 },
      },
      {
        id: 7,
        name: "run_backtest_audit",
        args: { prices: [100, 100, 110, 110], signals: [0, 1, 0, 0], commission_bps: 5, slippage_bps: 5 },
      },
      {
        id: 8,
        name: "run_strategy_stress_test",
        args: { prices: smokePrices, strategy: "ma_cross", params: { fast: 5, slow: 15 }, n_sims: 50, seed: 42 },
      },
    ];

    for (const c of calls) {
      const resp = await sendRpc(c.id, "tools/call", { name: c.name, arguments: c.args });
      assert.equal(resp.result.isError, false, `${c.name} returned error: ${JSON.stringify(resp)}`);
      assert.ok(resp.result.structuredContent, `${c.name} missing structuredContent`);
      if (c.name === "run_strategy_stress_test") {
        assert.ok(["PASS", "CAUTION", "REJECT"].includes(resp.result.structuredContent.deployment_verdict));
        assert.equal(typeof resp.result.structuredContent.monte_carlo.p_value, "number");
        assert.equal(typeof resp.result.structuredContent.parameter_sensitivity.cliff_ratio, "number");
      }
    }

    assert.equal(stderrBuf.trim(), "", `Unexpected stderr output: ${stderrBuf}`);
  } finally {
    rl.close();
    child.stdin.end();
    child.kill("SIGTERM");
  }
}

async function main() {
  syncVendorAssets();

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "investlearning-mcp-verify-"));
  try {
    const packOut = execFileSync("npm", ["pack", "--pack-destination", tmpDir, "--silent"], {
      cwd: PKG_DIR,
      encoding: "utf-8",
    }).trim();
    const tarballName = packOut.split(/\r?\n/).pop().trim();
    const tarballPath = path.join(tmpDir, tarballName);
    assert.ok(fs.existsSync(tarballPath), `Tarball not created at ${tarballPath}`);

    const extractDir = path.join(tmpDir, "unpacked");
    fs.mkdirSync(extractDir, { recursive: true });
    execFileSync("tar", ["-xzf", tarballPath, "-C", extractDir]);

    const pkgRoot = path.join(extractDir, "package");
    const cliPath = path.join(pkgRoot, "src/cli.mjs");
    const stressPath = path.join(pkgRoot, "src/stress.mjs");
    const stressCorePath = path.join(pkgRoot, "src/stress-core.mjs");
    const vendorLivePath = path.join(pkgRoot, "vendor/live-market-data.json");
    const vendorCardPath = path.join(pkgRoot, "vendor/agent-card.json");

    assert.ok(fs.existsSync(cliPath), "Extracted package missing src/cli.mjs");
    assert.ok(fs.existsSync(stressPath), "Extracted package missing src/stress.mjs");
    assert.ok(fs.existsSync(stressCorePath), "Extracted package missing src/stress-core.mjs");
    assert.ok(fs.existsSync(vendorLivePath), "Extracted package missing vendor/live-market-data.json");
    assert.ok(fs.existsSync(vendorCardPath), "Extracted package missing vendor/agent-card.json");

    const packedCard = JSON.parse(fs.readFileSync(vendorCardPath, "utf-8"));
    assert.equal(packedCard.skills.length, 6, "Packed vendor/agent-card.json must list all 6 skills");

    await runStdioSmokeTest(cliPath, extractDir);

    const tgzSize = fs.statSync(tarballPath).size;
    console.log(
      `PASS: Packed ${tarballName} (${(tgzSize / 1024).toFixed(1)} KB), extracted to ${extractDir}, and verified all 6 MCP tools over real stdio JSON-RPC 2.0.`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
