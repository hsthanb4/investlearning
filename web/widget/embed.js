/**
 * InvestLearning Embeddable Live Macro Net Liquidity Widget Loader
 * Usage:
 *   <div data-investlearning-widget="macro-liquidity" data-theme="light" data-lang="en"></div>
 *   <script src="https://hsthanb4.github.io/investlearning/widget/embed.js" async></script>
 */
(function (root) {
  "use strict";

  var DEFAULT_BASE = "https://hsthanb4.github.io/investlearning/widget/";

  function resolveWidgetBase() {
    try {
      var script = document.currentScript;
      if (script && script.src) {
        return new URL("./", script.src).href;
      }
    } catch (_) {}
    return DEFAULT_BASE;
  }

  function buildWidgetUrl(opts, base) {
    var theme = (opts && opts.theme === "dark") ? "dark" : "light";
    var lang = (opts && opts.lang === "zh") ? "zh" : "en";
    var rootUrl = base || resolveWidgetBase();
    return rootUrl.replace(/\/?$/, "/") + "macro-liquidity.html?theme=" + encodeURIComponent(theme) + "&lang=" + encodeURIComponent(lang);
  }

  function mount(container, opts) {
    if (!container) return null;
    var config = {
      theme: (opts && opts.theme) || container.getAttribute("data-theme") || "light",
      lang: (opts && opts.lang) || container.getAttribute("data-lang") || "en",
      height: (opts && opts.height) || container.getAttribute("data-height") || "238"
    };

    var iframe = document.createElement("iframe");
    iframe.src = buildWidgetUrl(config);
    iframe.title = config.lang === "zh" ? "InvestLearning 美联储净流动性实时组件" : "InvestLearning Live Federal Reserve Net Liquidity Widget";
    iframe.loading = "lazy";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.style.width = "100%";
    iframe.style.maxWidth = "740px";
    iframe.style.height = String(config.height).replace(/px$/i, "") + "px";
    iframe.style.border = "0";
    iframe.style.display = "block";
    iframe.style.overflow = "hidden";
    iframe.setAttribute("scrolling", "no");

    container.innerHTML = "";
    container.appendChild(iframe);
    return iframe;
  }

  function mountAll() {
    var nodes = document.querySelectorAll('[data-investlearning-widget="macro-liquidity"]');
    for (var i = 0; i < nodes.length; i++) {
      if (!nodes[i].getAttribute("data-mounted")) {
        nodes[i].setAttribute("data-mounted", "1");
        mount(nodes[i]);
      }
    }
  }

  function getIframeSnippet(opts) {
    var theme = (opts && opts.theme === "dark") ? "dark" : "light";
    var lang = (opts && opts.lang === "zh") ? "zh" : "en";
    var height = (opts && opts.height) || 238;
    var src = buildWidgetUrl({ theme: theme, lang: lang }, DEFAULT_BASE);
    return '<iframe src="' + src + '" title="InvestLearning Live Fed Net Liquidity" width="100%" height="' + height + '" style="max-width:740px;border:0;border-radius:12px;overflow:hidden;" loading="lazy"></iframe>';
  }

  root.InvestLearningWidget = {
    mount: mount,
    mountAll: mountAll,
    getIframeSnippet: getIframeSnippet,
    buildWidgetUrl: buildWidgetUrl
  };

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", mountAll);
    } else {
      mountAll();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
