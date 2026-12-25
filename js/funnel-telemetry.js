/**
 * InvestLearning Privacy-Respecting Funnel Telemetry (<3 KB)
 * - Strictly honors Do Not Track (DNT) and Global Privacy Control (GPC)
 * - Zero cookies, zero PII, zero console errors
 * - Dispatches to GA4 (window.gtag) and/or optional window.INVEST_BILLING_API_BASE
 */
(function (root) {
  "use strict";

  function isDntEnabled() {
    try {
      var nav = root.navigator || {};
      return (
        nav.doNotTrack === "1" ||
        nav.doNotTrack === "yes" ||
        root.doNotTrack === "1" ||
        nav.msDoNotTrack === "1" ||
        nav.globalPrivacyControl === true
      );
    } catch (_) {
      return false;
    }
  }

  function sanitizeProps(props) {
    var clean = {};
    if (!props || typeof props !== "object") return clean;
    var keys = Object.keys(props);
    for (var i = 0; i < keys.length; i++) {
      var k = String(keys[i]).slice(0, 40);
      var v = props[keys[i]];
      if (typeof v === "string") clean[k] = v.slice(0, 120);
      else if (typeof v === "number" && isFinite(v)) clean[k] = v;
      else if (typeof v === "boolean") clean[k] = v;
    }
    return clean;
  }

  function investTrack(eventName, props) {
    if (!eventName || typeof eventName !== "string") return false;
    if (isDntEnabled()) return false;

    var payload = {
      event: eventName.slice(0, 48),
      props: sanitizeProps(props),
      path: (root.location && root.location.pathname) || "",
      ts: Date.now()
    };

    try {
      var log = root.__INVEST_TELEMETRY_LOG__ || [];
      log.push(payload);
      if (log.length > 50) log.shift();
      root.__INVEST_TELEMETRY_LOG__ = log;
    } catch (_) {}

    try {
      if (typeof root.gtag === "function") {
        root.gtag("event", payload.event, payload.props);
      }
    } catch (_) {}

    try {
      var apiBase = typeof root.INVEST_BILLING_API_BASE === "string" ? root.INVEST_BILLING_API_BASE.trim() : "";
      if (apiBase) {
        var endpoint = apiBase.replace(/\/+$/, "") + "/v1/telemetry/event";
        var body = JSON.stringify(payload);
        if (root.navigator && typeof root.navigator.sendBeacon === "function") {
          root.navigator.sendBeacon(endpoint, new Blob([body], { type: "application/json" }));
        } else if (typeof root.fetch === "function") {
          root.fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: body,
            keepalive: true,
            mode: "cors"
          }).catch(function () {});
        }
      }
    } catch (_) {}

    return true;
  }

  root.investTrack = investTrack;
})(typeof window !== "undefined" ? window : globalThis);
