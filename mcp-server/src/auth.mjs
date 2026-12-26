/**
 * Optional API key & usage metering middleware for HTTP MCP transport.
 * Free and unauthenticated by default; enable with REQUIRE_API_KEY=true.
 * Protocol handshake/discovery methods (initialize, ping, tools/list, notifications/*)
 * are exempt from metered quota deduction.
 */

export function isQuotaExemptMethod(method) {
  if (typeof method !== "string") return false;
  return (
    method === "initialize" ||
    method === "ping" ||
    method === "tools/list" ||
    method.startsWith("notifications/")
  );
}

export function createApiKeyGate(env = process.env) {
  const requireKey = String(env.REQUIRE_API_KEY || "false").toLowerCase() === "true";
  const keyLimits = new Map();
  const usage = new Map();

  const rawKeys = String(env.MCP_API_KEYS || "").trim();
  if (rawKeys) {
    for (const entry of rawKeys.split(",").map((s) => s.trim()).filter(Boolean)) {
      const [key, limitStr] = entry.split(":");
      const limit = limitStr ? Number(limitStr) : Infinity;
      if (key) keyLimits.set(key.trim(), Number.isFinite(limit) && limit > 0 ? limit : Infinity);
    }
  }

  return {
    requireKey,
    check(req, options = {}) {
      if (!requireKey) return { allowed: true, status: 200 };

      const apiKey = String(req.headers["x-api-key"] || "").trim();
      if (!apiKey || !keyLimits.has(apiKey)) {
        return {
          allowed: false,
          status: 402,
          body: {
            error: "Payment Required",
            code: "API_KEY_REQUIRED",
            message: "Valid X-API-Key header required when REQUIRE_API_KEY=true.",
          },
        };
      }

      const used = usage.get(apiKey) || 0;
      const limit = keyLimits.get(apiKey);
      const deductQuota = options.deductQuota !== false;

      if (!deductQuota) {
        return {
          allowed: true,
          status: 200,
          quotaExempt: true,
          usage: { used, limit: Number.isFinite(limit) ? limit : null },
        };
      }

      if (used >= limit) {
        return {
          allowed: false,
          status: 402,
          body: {
            error: "Payment Required",
            code: "QUOTA_EXCEEDED",
            message: `API key quota exceeded (${used}/${limit} calls).`,
          },
        };
      }

      usage.set(apiKey, used + 1);
      return {
        allowed: true,
        status: 200,
        quotaExempt: false,
        usage: { used: used + 1, limit: Number.isFinite(limit) ? limit : null },
      };
    },
    getUsage(apiKey) {
      return usage.get(apiKey) || 0;
    },
  };
}
