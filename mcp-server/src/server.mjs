#!/usr/bin/env node
/**
 * InvestLearning Deterministic Quant Finance MCP Server
 * Transports:
 *   - stdio (default): newline-delimited JSON-RPC 2.0 for Claude Desktop / Cursor / Windsurf
 *   - http (--http or MCP_TRANSPORT=http): Streamable HTTP JSON-RPC 2.0 at POST /mcp
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath, pathToFileURL } from "node:url";
import { TOOL_DEFINITIONS, callTool } from "./tools.mjs";
import { createApiKeyGate, isQuotaExemptMethod } from "./auth.mjs";

const MAX_BODY_BYTES = 1_048_576;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OPENAPI_PATH = path.resolve(__dirname, "../openapi.json");
const VENDOR_AGENT_CARD_PATH = path.resolve(__dirname, "../vendor/agent-card.json");
const REPO_AGENT_CARD_PATH = path.resolve(__dirname, "../../web/.well-known/agent-card.json");
const AGENT_CARD_PATH = fs.existsSync(VENDOR_AGENT_CARD_PATH) ? VENDOR_AGENT_CARD_PATH : REPO_AGENT_CARD_PATH;

const SERVER_INFO = {
  name: "investlearning-quant-mcp",
  version: "1.1.0",
};
const PROTOCOL_VERSION = "2025-03-26";

function rpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

/** Pure JSON-RPC 2.0 MCP message handler */
export function handleJsonRpc(msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return rpcError(msg?.id, -32600, "Invalid JSON-RPC 2.0 request.");
  }

  const { id, method, params } = msg;

  // Notifications carry no id and expect no response
  if (method === "notifications/initialized" || method.startsWith("notifications/")) {
    return null;
  }

  if (method === "initialize") {
    return rpcResult(id, {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
    });
  }

  if (method === "ping") {
    return rpcResult(id, {});
  }

  if (method === "tools/list") {
    return rpcResult(id, { tools: TOOL_DEFINITIONS });
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    if (typeof toolName !== "string") {
      return rpcError(id, -32602, "Missing required string parameter 'name'.");
    }
    try {
      const data = callTool(toolName, params.arguments || {});
      return rpcResult(id, {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        structuredContent: data,
        isError: false,
      });
    } catch (err) {
      return rpcResult(id, {
        content: [{ type: "text", text: `Error: ${err.message}` }],
        isError: true,
      });
    }
  }

  return rpcError(id, -32601, `Method not found: ${method}`);
}

/** Start stdio JSON-RPC loop */
export function startStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let response;
    try {
      response = handleJsonRpc(JSON.parse(trimmed));
    } catch {
      response = rpcError(null, -32700, "Parse error: invalid JSON.");
    }
    if (response !== null) {
      process.stdout.write(JSON.stringify(response) + "\n");
    }
  });
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, X-API-Key, Mcp-Session-Id",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    ...extraHeaders,
  });
  res.end(body);
}

/** Create Streamable HTTP MCP server */
export function createHttpServer(env = process.env) {
  const gate = createApiKeyGate(env);

  return http.createServer((req, res) => {
    const urlPath = (req.url || "/").split("?")[0];

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type, X-API-Key, Mcp-Session-Id",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      });
      return res.end();
    }

    if (req.method === "GET" && urlPath === "/health") {
      return sendJson(res, 200, { status: "ok", server: SERVER_INFO, require_api_key: gate.requireKey });
    }

    if (req.method === "GET" && urlPath === "/openapi.json" && fs.existsSync(OPENAPI_PATH)) {
      return sendJson(res, 200, JSON.parse(fs.readFileSync(OPENAPI_PATH, "utf-8")));
    }

    if (req.method === "GET" && urlPath === "/.well-known/agent-card.json" && fs.existsSync(AGENT_CARD_PATH)) {
      return sendJson(res, 200, JSON.parse(fs.readFileSync(AGENT_CARD_PATH, "utf-8")));
    }

    if (req.method === "POST" && urlPath === "/mcp") {
      const contentLength = Number(req.headers["content-length"]);
      if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
        req.resume();
        return sendJson(res, 413, {
          error: "Payload Too Large",
          code: "PAYLOAD_TOO_LARGE",
          max_bytes: MAX_BODY_BYTES,
          message: `Request body exceeds maximum allowed size of ${MAX_BODY_BYTES} bytes.`,
        });
      }

      const chunks = [];
      let totalBytes = 0;
      let tooLarge = false;

      req.on("data", (chunk) => {
        if (tooLarge) return;
        totalBytes += chunk.length;
        if (totalBytes > MAX_BODY_BYTES) {
          tooLarge = true;
          chunks.length = 0;
          sendJson(res, 413, {
            error: "Payload Too Large",
            code: "PAYLOAD_TOO_LARGE",
            max_bytes: MAX_BODY_BYTES,
            message: `Request body exceeds maximum allowed size of ${MAX_BODY_BYTES} bytes.`,
          });
          return;
        }
        chunks.push(chunk);
      });
      req.on("end", () => {
        if (tooLarge || res.writableEnded) return;
        const raw = Buffer.concat(chunks).toString("utf-8");
        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch {
          return sendJson(res, 400, rpcError(null, -32700, "Parse error: invalid JSON."));
        }

        const deductQuota = !isQuotaExemptMethod(parsed?.method);
        const auth = gate.check(req, { deductQuota });
        if (!auth.allowed) {
          return sendJson(res, auth.status, auth.body);
        }

        const headers = auth.usage ? { "X-Usage-Count": String(auth.usage.used) } : {};
        const response = handleJsonRpc(parsed);
        if (response === null) {
          res.writeHead(202, headers);
          return res.end();
        }
        return sendJson(res, 200, response, headers);
      });
      return;
    }

    return sendJson(res, 404, { error: "Not Found", endpoints: ["POST /mcp", "GET /health", "GET /openapi.json"] });
  });
}

// Entrypoint when executed directly
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const isHttp = process.argv.includes("--http") || process.env.MCP_TRANSPORT === "http";
  if (isHttp) {
    const port = Number(process.env.PORT || 8787);
    const server = createHttpServer(process.env);
    server.listen(port, () => {
      console.error(`[investlearning-quant-mcp] HTTP Streamable MCP listening on http://127.0.0.1:${port}/mcp`);
    });
  } else {
    startStdioServer();
  }
}
