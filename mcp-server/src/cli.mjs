#!/usr/bin/env node
/**
 * Standalone CLI entrypoint for `npx -y investlearning-mcp`
 * Supports stdio JSON-RPC 2.0 (default) and Streamable HTTP (`--http` or MCP_TRANSPORT=http).
 */

import { startStdioServer, createHttpServer } from "./server.mjs";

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
