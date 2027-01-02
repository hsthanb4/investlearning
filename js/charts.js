/**
 * InvestLearning - Interactive Financial & Quantitative Visualization Engines
 * Theme-aware Canvas/SVG/JS Visualizers (Light & Dark Mode Contrast Verified):
 * 1. Candlestick & Technical Indicators (OHLC, MA, Bollinger, MACD, RSI, Crosshair HUD)
 * 2. Limit Order Book (LOB) Depth Ladder & Interactive Trading Simulator
 * 3. Markowitz Efficient Frontier & Monte Carlo Portfolio Optimizer
 * 4. Kelly Criterion & Monte Carlo Wealth/Ruin Simulator
 * 5. DCF Cash Flow Discounting & Sensitivity Heatmap Engine
 * 6. DuPont Three-Factor Diagnostic Engine
 * 7. Trading Friction & High Turnover Decay Simulator
 * 8. CBOE VIX Term-Structure Regime Simulator (Educational)
 */

function getChartPalette() {
  const root = document.documentElement;
  const styles = typeof getComputedStyle === "function" ? getComputedStyle(root) : null;
  const readVar = (name, fallback) => {
    if (!styles) return fallback;
    const v = styles.getPropertyValue(name).trim();
    return v || fallback;
  };
  const isDark = root.getAttribute("data-theme") === "dark";
  return {
    isDark,
    textPrimary: readVar("--text-primary", isDark ? "#fafafa" : "#09090b"),
    textSecondary: readVar("--text-secondary", isDark ? "#a1a1aa" : "#3f3f46"),
    textMuted: readVar("--text-muted", isDark ? "#8b8e9b" : "#71717a"),
    bgCard: readVar("--bg-card", isDark ? "#111216" : "#ffffff"),
    bgSubtle: readVar("--bg-tertiary", isDark ? "#18191f" : "#f4f4f5"),
    borderSubtle: readVar("--border-subtle", isDark ? "rgba(255,255,255,0.08)" : "rgba(9,9,11,0.08)"),
    borderStrong: readVar("--border-strong", isDark ? "rgba(255,255,255,0.22)" : "rgba(9,9,11,0.22)"),
    accent: readVar("--accent", isDark ? "#60a5fa" : "#0f2942"),
    emerald: readVar("--status-emerald", isDark ? "#2dd4bf" : "#0f766e"),
    amber: readVar("--status-amber", isDark ? "#fbbf24" : "#b45309"),
    crimson: readVar("--status-crimson", isDark ? "#f87171" : "#b91c1c"),
    grid: isDark ? "rgba(255, 255, 255, 0.09)" : "rgba(9, 9, 11, 0.09)",
    zeroLine: isDark ? "rgba(255, 255, 255, 0.28)" : "rgba(9, 9, 11, 0.28)",
    crosshair: isDark ? "rgba(255, 255, 255, 0.42)" : "rgba(9, 9, 11, 0.36)",
    badgeBg: isDark ? "#18191f" : "#0f2942",
    badgeInk: "#fafafa",
  };
}

// ===================================================================
// 1. Candlestick & Technical Indicators Interactive Visualizer
// ===================================================================
class KLineVisualizer {
  constructor(canvasId, hudId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas || typeof this.canvas.getContext !== 'function') return;
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.hud = document.getElementById(hudId);
    
    this.period = "1D";
    this.showMA = true;
    this.showBollinger = true;
    this.subIndicator = "MACD"; // 'MACD' or 'RSI'
    
    this.data = [];
    this.hoverIndex = -1;
    this.mouseX = -1;
    this.mouseY = -1;
    
    this.generateMarketData(100);
    this.initEvents();
    this.render();
  }

  generateMarketData(count = 100) {
    this.data = [];
    let price = 150.0;
    let baseDate = new Date();
    baseDate.setDate(baseDate.getDate() - count);

    for (let i = 0; i < count; i++) {
      let changePercent = (Math.random() - 0.49) * 0.04;
      let open = price;
      let close = open * (1 + changePercent);
      let high = Math.max(open, close) + Math.random() * open * 0.015;
      let low = Math.min(open, close) - Math.random() * open * 0.015;
      let volume = Math.floor(50000 + Math.random() * 120000 + Math.abs(changePercent) * 2000000);
      
      let d = new Date(baseDate);
      d.setDate(d.getDate() + i);
      let dateStr = d.toISOString().split('T')[0];

      this.data.push({ date: dateStr, open, high, low, close, volume });
      price = close;
    }
    this.calculateIndicators();
  }

  calculateIndicators() {
    const closes = this.data.map(d => d.close);
    const n = closes.length;

    // 1. Moving Averages
    for (let i = 0; i < n; i++) {
      this.data[i].ma5 = i >= 4 ? closes.slice(i - 4, i + 1).reduce((a, b) => a + b, 0) / 5 : null;
      this.data[i].ma20 = i >= 19 ? closes.slice(i - 19, i + 1).reduce((a, b) => a + b, 0) / 20 : null;
      this.data[i].ma60 = i >= 59 ? closes.slice(i - 59, i + 1).reduce((a, b) => a + b, 0) / 60 : null;

      // Bollinger Bands (20, 2)
      if (i >= 19) {
        let slice = closes.slice(i - 19, i + 1);
        let mean = this.data[i].ma20;
        let variance = slice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / 20;
        let std = Math.sqrt(variance);
        this.data[i].bollUpper = mean + 2 * std;
        this.data[i].bollLower = mean - 2 * std;
      } else {
        this.data[i].bollUpper = null;
        this.data[i].bollLower = null;
      }
    }

    // 2. MACD (12, 26, 9)
    let ema12 = closes[0];
    let ema26 = closes[0];
    let k12 = 2 / 13;
    let k26 = 2 / 27;
    let k9 = 2 / 10;
    let dea = 0;

    for (let i = 0; i < n; i++) {
      if (i > 0) {
        ema12 = closes[i] * k12 + ema12 * (1 - k12);
        ema26 = closes[i] * k26 + ema26 * (1 - k26);
      }
      let dif = ema12 - ema26;
      dea = (i === 0) ? dif : dif * k9 + dea * (1 - k9);
      let hist = (dif - dea) * 2;
      this.data[i].macdDif = dif;
      this.data[i].macdDea = dea;
      this.data[i].macdHist = hist;
    }

    // 3. RSI (14)
    for (let i = 0; i < n; i++) {
      if (i < 14) {
        this.data[i].rsi = 50;
        continue;
      }
      let gains = 0, losses = 0;
      for (let j = i - 13; j <= i; j++) {
        let delta = closes[j] - closes[j - 1];
        if (delta > 0) gains += delta;
        else losses -= delta;
      }
      let rs = (losses === 0) ? 100 : (gains / 14) / (losses / 14);
      this.data[i].rsi = 100 - (100 / (1 + rs));
    }
  }

  addCandleTick() {
    let last = this.data[this.data.length - 1];
    let open = last.close;
    let change = (Math.random() - 0.48) * 0.035;
    let close = open * (1 + change);
    let high = Math.max(open, close) + Math.random() * open * 0.01;
    let low = Math.min(open, close) - Math.random() * open * 0.01;
    let volume = Math.floor(60000 + Math.random() * 150000);

    let d = new Date(last.date);
    d.setDate(d.getDate() + 1);
    let dateStr = d.toISOString().split('T')[0];

    this.data.push({ date: dateStr, open, high, low, close, volume });
    if (this.data.length > 120) this.data.shift();
    this.calculateIndicators();
    this.render();
  }

  initEvents() {
    window.addEventListener('resize', () => this.resizeCanvas());
    this.resizeCanvas();

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - rect.left) * (this.canvas.width / rect.width);
      this.mouseY = (e.clientY - rect.top) * (this.canvas.height / rect.height);
      this.handleHover();
      this.render();
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoverIndex = -1;
      this.mouseX = -1;
      this.mouseY = -1;
      this.updateHudDefault();
      this.render();
    });
  }

  resizeCanvas() {
    const rect = (this.canvas.parentElement && typeof this.canvas.parentElement.getBoundingClientRect === "function") ? this.canvas.parentElement.getBoundingClientRect() : { width: 800, height: 480 };
    this.canvas.width = rect.width;
    this.canvas.height = rect.height || 480;
    this.render();
  }

  handleHover() {
    if (this.mouseX < 0 || this.data.length === 0) return;
    const padding = { left: 50, right: 60, top: 20, bottom: 30 };
    const chartW = this.canvas.width - padding.left - padding.right;
    const candleW = chartW / this.data.length;
    let idx = Math.floor((this.mouseX - padding.left) / candleW);
    idx = Math.max(0, Math.min(this.data.length - 1, idx));
    this.hoverIndex = idx;
    this.updateHud(this.data[idx]);
  }

  updateHud(d) {
    if (!this.hud || !d) return;
    let chg = ((d.close - d.open) / d.open) * 100;
    let isUp = chg >= 0;
    let colorClass = isUp ? "up" : "down";
    let sign = isUp ? "+" : "";

    this.hud.innerHTML = `
      <span>日期: <b>${d.date}</b></span>
      <span>开: <b>${d.open.toFixed(2)}</b></span>
      <span>高: <b>${d.high.toFixed(2)}</b></span>
      <span>低: <b>${d.low.toFixed(2)}</b></span>
      <span>收: <b class="${colorClass}">${d.close.toFixed(2)}</b></span>
      <span>涨跌: <b class="${colorClass}">${sign}${chg.toFixed(2)}%</b></span>
      <span>量: <b>${(d.volume / 1000).toFixed(0)}k</b></span>
      ${d.ma5 ? `<span style="color:#f59e0b">MA5: ${d.ma5.toFixed(2)}</span>` : ''}
      ${d.ma20 ? `<span style="color:#38bdf8">MA20: ${d.ma20.toFixed(2)}</span>` : ''}
      ${this.subIndicator === 'RSI' ? `<span style="color:#a855f7">RSI: ${d.rsi.toFixed(1)}</span>` : `<span style="color:#10b981">DIF: ${d.macdDif.toFixed(2)}</span>`}
    `;
  }

  updateHudDefault() {
    if (this.data.length > 0) {
      this.updateHud(this.data[this.data.length - 1]);
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!ctx || w === 0 || h === 0) return;

    ctx.clearRect(0, 0, w, h);

    const pad = { left: 40, right: 60, top: 25, bottom: 25 };
    const mainH = (h - pad.top - pad.bottom) * 0.65;
    const subH = (h - pad.top - pad.bottom) * 0.28;
    const gap = (h - pad.top - pad.bottom) * 0.07;
    const subTop = pad.top + mainH + gap;
    const chartW = w - pad.left - pad.right;

    const n = this.data.length;
    if (n === 0) return;
    const candleW = chartW / n;

    // Price Bounds
    let minPrice = Infinity, maxPrice = -Infinity;
    let maxVol = 0;
    for (let d of this.data) {
      if (d.low < minPrice) minPrice = d.low;
      if (d.high > maxPrice) maxPrice = d.high;
      if (this.showBollinger && d.bollUpper && d.bollUpper > maxPrice) maxPrice = d.bollUpper;
      if (this.showBollinger && d.bollLower && d.bollLower < minPrice) minPrice = d.bollLower;
      if (d.volume > maxVol) maxVol = d.volume;
    }
    const priceMargin = (maxPrice - minPrice) * 0.06;
    minPrice -= priceMargin;
    maxPrice += priceMargin;

    const priceToY = (p) => pad.top + (1 - (p - minPrice) / (maxPrice - minPrice)) * mainH;
    const volToH = (v) => (v / (maxVol || 1)) * (mainH * 0.22);

    const pal = getChartPalette();

    // 1. Grid Lines
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      let py = pad.top + (mainH / 4) * i;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(w - pad.right, py);
      ctx.stroke();

      // Right axis labels
      let val = maxPrice - ((maxPrice - minPrice) / 4) * i;
      ctx.fillStyle = pal.textMuted;
      ctx.font = "10px JetBrains Mono, monospace";
      ctx.textAlign = "left";
      ctx.fillText(val.toFixed(2), w - pad.right + 6, py + 3);
    }

    // Sub-chart grid
    for (let i = 0; i <= 2; i++) {
      let sy = subTop + (subH / 2) * i;
      ctx.beginPath();
      ctx.moveTo(pad.left, sy);
      ctx.lineTo(w - pad.right, sy);
      ctx.stroke();
    }

    // 2. Bollinger Bands Corridor
    if (this.showBollinger) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < n; i++) {
        if (this.data[i].bollUpper !== null) {
          let x = pad.left + i * candleW + candleW / 2;
          let y = priceToY(this.data[i].bollUpper);
          if (!started) { ctx.moveTo(x, y); started = true; }
          else ctx.lineTo(x, y);
        }
      }
      for (let i = n - 1; i >= 0; i--) {
        if (this.data[i].bollLower !== null) {
          let x = pad.left + i * candleW + candleW / 2;
          let y = priceToY(this.data[i].bollLower);
          ctx.lineTo(x, y);
        }
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(56, 189, 248, 0.05)";
      ctx.fill();

      // Upper and Lower Lines
      ctx.strokeStyle = "rgba(56, 189, 248, 0.4)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 3. Candlesticks and Volume
    for (let i = 0; i < n; i++) {
      const d = this.data[i];
      const x = pad.left + i * candleW;
      const isUp = d.close >= d.open;
      const color = isUp ? "#10b981" : "#f43f5e";
      const bodyTop = priceToY(Math.max(d.open, d.close));
      const bodyBottom = priceToY(Math.min(d.open, d.close));
      const bodyH = Math.max(1, bodyBottom - bodyTop);

      // Volume bar
      ctx.fillStyle = isUp ? "rgba(16, 185, 129, 0.25)" : "rgba(244, 63, 94, 0.25)";
      const vh = volToH(d.volume);
      ctx.fillRect(x + candleW * 0.15, pad.top + mainH - vh, candleW * 0.7, vh);

      // Wick
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + candleW / 2, priceToY(d.high));
      ctx.lineTo(x + candleW / 2, priceToY(d.low));
      ctx.stroke();

      // Candle Body
      ctx.fillStyle = color;
      ctx.fillRect(x + candleW * 0.15, bodyTop, candleW * 0.7, bodyH);
    }

    // 4. Moving Averages (MA5, MA20, MA60)
    if (this.showMA) {
      const drawLine = (prop, col) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        let init = false;
        for (let i = 0; i < n; i++) {
          if (this.data[i][prop] !== null) {
            let cx = pad.left + i * candleW + candleW / 2;
            let cy = priceToY(this.data[i][prop]);
            if (!init) { ctx.moveTo(cx, cy); init = true; }
            else ctx.lineTo(cx, cy);
          }
        }
        ctx.stroke();
      };
      drawLine("ma5", "#f59e0b");
      drawLine("ma20", "#38bdf8");
      drawLine("ma60", "#a855f7");
    }

    // 5. Sub-indicator (MACD or RSI)
    if (this.subIndicator === "MACD") {
      let maxM = 0;
      for (let d of this.data) {
        maxM = Math.max(maxM, Math.abs(d.macdDif || 0), Math.abs(d.macdDea || 0), Math.abs(d.macdHist || 0));
      }
      maxM = (maxM || 1) * 1.2;
      const macdToY = (v) => subTop + (subH / 2) - (v / maxM) * (subH / 2);

      // Zero line
      ctx.strokeStyle = pal.zeroLine;
      ctx.beginPath();
      ctx.moveTo(pad.left, subTop + subH / 2);
      ctx.lineTo(w - pad.right, subTop + subH / 2);
      ctx.stroke();

      // Histogram
      for (let i = 0; i < n; i++) {
        let d = this.data[i];
        let x = pad.left + i * candleW;
        let hy = macdToY(d.macdHist);
        let zy = subTop + subH / 2;
        ctx.fillStyle = d.macdHist >= 0 ? "rgba(16, 185, 129, 0.7)" : "rgba(244, 63, 94, 0.7)";
        ctx.fillRect(x + candleW * 0.2, Math.min(hy, zy), candleW * 0.6, Math.abs(hy - zy));
      }

      // DIF & DEA Lines
      const drawSubLine = (prop, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          let cx = pad.left + i * candleW + candleW / 2;
          let cy = macdToY(this.data[i][prop]);
          if (i === 0) ctx.moveTo(cx, cy);
          else ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      };
      drawSubLine("macdDif", "#38bdf8");
      drawSubLine("macdDea", "#f59e0b");
      
      // Label
      ctx.fillStyle = pal.textMuted;
      ctx.font = "10px JetBrains Mono";
      ctx.fillText("MACD (12,26,9)", pad.left + 8, subTop + 14);
    } else {
      // RSI (14)
      const rsiToY = (r) => subTop + (1 - r / 100) * subH;
      // Overbought 70 / Oversold 30
      ctx.strokeStyle = "rgba(244, 63, 94, 0.4)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.left, rsiToY(70));
      ctx.lineTo(w - pad.right, rsiToY(70));
      ctx.stroke();

      ctx.strokeStyle = "rgba(16, 185, 129, 0.4)";
      ctx.beginPath();
      ctx.moveTo(pad.left, rsiToY(30));
      ctx.lineTo(w - pad.right, rsiToY(30));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = "#a855f7";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        let cx = pad.left + i * candleW + candleW / 2;
        let cy = rsiToY(this.data[i].rsi);
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.stroke();

      ctx.fillStyle = pal.textMuted;
      ctx.font = "10px JetBrains Mono";
      ctx.fillText("RSI (14)", pad.left + 8, subTop + 14);
    }

    // 6. Interactive Crosshair Hover
    if (this.hoverIndex >= 0 && this.hoverIndex < n) {
      let cx = pad.left + this.hoverIndex * candleW + candleW / 2;
      let d = this.data[this.hoverIndex];
      let cy = priceToY(d.close);

      ctx.strokeStyle = pal.crosshair;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);

      // Vertical line
      ctx.beginPath();
      ctx.moveTo(cx, pad.top);
      ctx.lineTo(cx, h - pad.bottom);
      ctx.stroke();

      // Horizontal line
      ctx.beginPath();
      ctx.moveTo(pad.left, cy);
      ctx.lineTo(w - pad.right, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Floating Price Badge on Right Axis
      ctx.fillStyle = pal.accent;
      ctx.fillRect(w - pad.right, cy - 10, pad.right, 20);
      ctx.fillStyle = pal.isDark ? "#09090b" : "#ffffff";
      ctx.font = "10px JetBrains Mono";
      ctx.textAlign = "center";
      ctx.fillText(d.close.toFixed(2), w - pad.right / 2, cy + 3);

      // Date Badge on Bottom Axis
      ctx.fillStyle = pal.badgeBg;
      ctx.fillRect(cx - 35, h - pad.bottom, 70, 18);
      ctx.fillStyle = pal.badgeInk;
      ctx.fillText(d.date.slice(5), cx, h - pad.bottom + 13);
    }
  }
}

// ===================================================================
// 2. Limit Order Book (LOB) Depth Ladder & Interactive Engine
// ===================================================================
class LimitOrderBookEngine {
  constructor(ladderContainerId, chartCanvasId, options = {}) {
    this.headless = Boolean(options && options.headless);
    this.container = ladderContainerId && typeof document !== "undefined" ? document.getElementById(ladderContainerId) : null;
    this.canvas = chartCanvasId && typeof document !== "undefined" ? document.getElementById(chartCanvasId) : null;
    this.ctx = this.canvas && typeof this.canvas.getContext === "function" ? this.canvas.getContext("2d") : null;
    if (!this.headless && !this.ctx) return;

    this.bids = [];
    this.asks = [];
    this.midPrice = 180.00;
    this.autoTickTimer = null;

    this.initBook();
    this.render();
  }

  initBook() {
    this.bids = [];
    this.asks = [];
    let base = this.midPrice;

    // Generate 8 bid levels
    let cumBid = 0;
    for (let i = 1; i <= 8; i++) {
      let price = +(base - i * 0.05).toFixed(2);
      let qty = Math.floor(80 + Math.random() * 250);
      cumBid += qty;
      this.bids.push({ price, qty, cumQty: cumBid });
    }

    // Generate 8 ask levels
    let cumAsk = 0;
    for (let i = 1; i <= 8; i++) {
      let price = +(base + i * 0.05).toFixed(2);
      let qty = Math.floor(80 + Math.random() * 250);
      cumAsk += qty;
      this.asks.push({ price, qty, cumQty: cumAsk });
    }
  }

  submitOrder(side, type, price, qty) {
    qty = Math.max(1, parseInt(qty, 10) || 100);
    const limitPrice = Number((parseFloat(price) || this.midPrice).toFixed(2));
    let remaining = qty;
    let executedQty = 0;
    let totalCost = 0;
    let logMsg = "";

    if (type === "MARKET") {
      if (side === "BUY") {
        while (remaining > 0 && this.asks.length > 0) {
          const topAsk = this.asks[0];
          const fill = Math.min(remaining, topAsk.qty);
          remaining -= fill;
          topAsk.qty -= fill;
          executedQty += fill;
          totalCost += fill * topAsk.price;
          if (topAsk.qty === 0) this.asks.shift();
        }
      } else {
        while (remaining > 0 && this.bids.length > 0) {
          const topBid = this.bids[0];
          const fill = Math.min(remaining, topBid.qty);
          remaining -= fill;
          topBid.qty -= fill;
          executedQty += fill;
          totalCost += fill * topBid.price;
          if (topBid.qty === 0) this.bids.shift();
        }
      }
      const avgP = executedQty > 0 ? (totalCost / executedQty).toFixed(2) : "0.00";
      logMsg = `市价${side === "BUY" ? "买入" : "卖出"}成交 ${executedQty} 股，均价 $${avgP}`;
    } else {
      // LIMIT ORDER: strictly enforce price protection (buy <= limitPrice, sell >= limitPrice); rest unfilled remainder
      if (side === "BUY") {
        while (remaining > 0 && this.asks.length > 0 && this.asks[0].price <= limitPrice + 1e-9) {
          const topAsk = this.asks[0];
          const fill = Math.min(remaining, topAsk.qty);
          remaining -= fill;
          topAsk.qty -= fill;
          executedQty += fill;
          totalCost += fill * topAsk.price;
          if (topAsk.qty === 0) this.asks.shift();
        }
        if (remaining > 0) {
          const existing = this.bids.find((b) => Math.abs(b.price - limitPrice) < 1e-9);
          if (existing) existing.qty += remaining;
          else this.bids.push({ price: limitPrice, qty: remaining, cumQty: 0 });
          this.bids.sort((a, b) => b.price - a.price);
        }
        const avgP = executedQty > 0 ? (totalCost / executedQty).toFixed(2) : limitPrice.toFixed(2);
        if (executedQty > 0 && remaining > 0) {
          logMsg = `限价买入(≤$${limitPrice.toFixed(2)}) 部分成交 ${executedQty} 股(均价 $${avgP})，余 ${remaining} 股挂单买盘`;
        } else if (executedQty > 0) {
          logMsg = `限价买入(≤$${limitPrice.toFixed(2)}) 全部成交 ${executedQty} 股，均价 $${avgP}`;
        } else {
          logMsg = `挂单限价买入 $${limitPrice.toFixed(2)}，数量 ${remaining} 股`;
        }
      } else {
        while (remaining > 0 && this.bids.length > 0 && this.bids[0].price >= limitPrice - 1e-9) {
          const topBid = this.bids[0];
          const fill = Math.min(remaining, topBid.qty);
          remaining -= fill;
          topBid.qty -= fill;
          executedQty += fill;
          totalCost += fill * topBid.price;
          if (topBid.qty === 0) this.bids.shift();
        }
        if (remaining > 0) {
          const existing = this.asks.find((a) => Math.abs(a.price - limitPrice) < 1e-9);
          if (existing) existing.qty += remaining;
          else this.asks.push({ price: limitPrice, qty: remaining, cumQty: 0 });
          this.asks.sort((a, b) => a.price - b.price);
        }
        const avgP = executedQty > 0 ? (totalCost / executedQty).toFixed(2) : limitPrice.toFixed(2);
        if (executedQty > 0 && remaining > 0) {
          logMsg = `限价卖出(≥$${limitPrice.toFixed(2)}) 部分成交 ${executedQty} 股(均价 $${avgP})，余 ${remaining} 股挂单卖盘`;
        } else if (executedQty > 0) {
          logMsg = `限价卖出(≥$${limitPrice.toFixed(2)}) 全部成交 ${executedQty} 股，均价 $${avgP}`;
        } else {
          logMsg = `挂单限价卖出 $${limitPrice.toFixed(2)}，数量 ${remaining} 股`;
        }
      }
    }

    this.recomputeCumulatives();
    this.render();
    return logMsg;
  }

  recomputeCumulatives() {
    let cb = 0;
    this.bids.forEach(b => { cb += b.qty; b.cumQty = cb; });
    let ca = 0;
    this.asks.forEach(a => { ca += a.qty; a.cumQty = ca; });

    let bb = this.bids[0] ? this.bids[0].price : this.midPrice - 0.05;
    let ba = this.asks[0] ? this.asks[0].price : this.midPrice + 0.05;
    this.midPrice = +((bb + ba) / 2).toFixed(2);
  }

  randomTick() {
    if (Math.random() < 0.5) {
      this.submitOrder("BUY", "LIMIT", +(this.midPrice - 0.05 * (Math.floor(Math.random() * 3) + 1)).toFixed(2), Math.floor(Math.random() * 50) + 10);
    } else {
      this.submitOrder("SELL", "LIMIT", +(this.midPrice + 0.05 * (Math.floor(Math.random() * 3) + 1)).toFixed(2), Math.floor(Math.random() * 50) + 10);
    }
  }

  render() {
    if (!this.container) return;

    let bestBid = this.bids[0] ? this.bids[0].price : 0;
    let bestAsk = this.asks[0] ? this.asks[0].price : 0;
    let spread = +(bestAsk - bestBid).toFixed(2);
    let maxCum = Math.max(
      this.bids[this.bids.length - 1]?.cumQty || 1,
      this.asks[this.asks.length - 1]?.cumQty || 1
    );

    let html = `
      <div class="lob-ladder-panel">
        <div class="lob-ladder-header">
          <span>深度占比</span>
          <span>挂单量</span>
          <span>价格 ($)</span>
          <span style="text-align:right">累积量</span>
        </div>
        <div class="lob-asks-list" style="display:flex; flex-direction:column-reverse;">
    `;

    // Render 6 Asks
    for (let i = Math.min(5, this.asks.length - 1); i >= 0; i--) {
      let a = this.asks[i];
      let pct = ((a.cumQty / maxCum) * 100).toFixed(0);
      html += `
        <div class="lob-row">
          <div class="lob-depth-bar ask" style="width: ${pct}%"></div>
          <span style="color:var(--accent-red)">${pct}%</span>
          <span style="font-weight:600">${a.qty}</span>
          <span style="color:var(--accent-red); font-weight:700;">$${a.price.toFixed(2)}</span>
          <span style="text-align:right; color:var(--text-muted)">${a.cumQty}</span>
        </div>
      `;
    }

    html += `
      </div>
      <div class="lob-mid-spread">
        <span>中间价: <b style="color:var(--accent-gold)">$${this.midPrice.toFixed(2)}</b></span>
        <span>买卖点差: <b style="color:var(--text-primary)">$${spread.toFixed(2)}</b> (${((spread / this.midPrice) * 10000).toFixed(1)} bps)</span>
      </div>
      <div class="lob-bids-list">
    `;

    // Render 6 Bids
    for (let i = 0; i < Math.min(6, this.bids.length); i++) {
      let b = this.bids[i];
      let pct = ((b.cumQty / maxCum) * 100).toFixed(0);
      html += `
        <div class="lob-row">
          <div class="lob-depth-bar bid" style="width: ${pct}%"></div>
          <span style="color:var(--accent-green)">${pct}%</span>
          <span style="font-weight:600">${b.qty}</span>
          <span style="color:var(--accent-green); font-weight:700;">$${b.price.toFixed(2)}</span>
          <span style="text-align:right; color:var(--text-muted)">${b.cumQty}</span>
        </div>
      `;
    }

    html += `</div></div>`;
    this.container.innerHTML = html;
    this.renderDepthChart();
  }

  renderDepthChart() {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const pad = 25;
    const maxCum = Math.max(
      this.bids[this.bids.length - 1]?.cumQty || 1000,
      this.asks[this.asks.length - 1]?.cumQty || 1000
    ) * 1.1;

    // Draw Bids (Green area, left side)
    ctx.beginPath();
    ctx.moveTo(w / 2, h - pad);
    for (let i = 0; i < this.bids.length; i++) {
      let x = (w / 2) - (i / this.bids.length) * (w / 2 - pad);
      let y = (h - pad) - (this.bids[i].cumQty / maxCum) * (h - pad * 2);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(pad, h - pad);
    ctx.closePath();
    ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
    ctx.fill();
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw Asks (Red area, right side)
    ctx.beginPath();
    ctx.moveTo(w / 2, h - pad);
    for (let i = 0; i < this.asks.length; i++) {
      let x = (w / 2) + (i / this.asks.length) * (w / 2 - pad);
      let y = (h - pad) - (this.asks[i].cumQty / maxCum) * (h - pad * 2);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w - pad, h - pad);
    ctx.closePath();
    ctx.fillStyle = "rgba(244, 63, 94, 0.2)";
    ctx.fill();
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Mid price dividing line
    ctx.strokeStyle = "rgba(245, 158, 11, 0.7)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 10);
    ctx.lineTo(w / 2, h - pad);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// ===================================================================
// 3. Markowitz Efficient Frontier Optimizer
// ===================================================================
class MarkowitzOptimizer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas || typeof this.canvas.getContext !== 'function') return;
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');

    // Default asset expectations
    this.retA = 0.12; this.volA = 0.18; // Equities
    this.retB = 0.04; this.volB = 0.06; // Treasuries
    this.retC = 0.08; this.volC = 0.14; // Gold / Commodity
    this.rhoAB = -0.10;
    this.rhoAC = 0.15;
    this.rhoBC = 0.05;
    this.rf = 0.025;

    this.portfolios = [];
    this.tangency = null;
    this.mvp = null;

    this.solve();
    this.render();
  }

  updateParams(params) {
    Object.assign(this, params);
    this.solve();
    this.render();
  }

  solve() {
    this.portfolios = [];
    let maxSharpe = -Infinity;
    let minVol = Infinity;

    const rA = this.retA, rB = this.retB, rC = this.retC;
    const sA = this.volA, sB = this.volB, sC = this.volC;
    const covAB = this.rhoAB * sA * sB;
    const covAC = this.rhoAC * sA * sC;
    const covBC = this.rhoBC * sB * sC;

    // Deterministic simplex grid (45 steps => 1,081 exact portfolios, reproducible on every redraw)
    const steps = 45;
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= steps - i; j++) {
        const k = steps - i - j;
        const w1 = i / steps;
        const w2 = j / steps;
        const w3 = k / steps;

        const pRet = w1 * rA + w2 * rB + w3 * rC;
        const pVar = (w1 * sA) ** 2 + (w2 * sB) ** 2 + (w3 * sC) ** 2 +
                   2 * w1 * w2 * covAB + 2 * w1 * w3 * covAC + 2 * w2 * w3 * covBC;
        const pVol = Math.sqrt(Math.max(0.0001, pVar));
        const sharpe = (pRet - this.rf) / pVol;

        const p = { w1, w2, w3, ret: pRet, vol: pVol, sharpe };
        this.portfolios.push(p);

        if (sharpe > maxSharpe) {
          maxSharpe = sharpe;
          this.tangency = p;
        }
        if (pVol < minVol) {
          minVol = pVol;
          this.mvp = p;
        }
      }
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!ctx || w === 0 || h === 0) return;

    ctx.clearRect(0, 0, w, h);

    const pad = { left: 55, right: 30, top: 30, bottom: 40 };
    const maxVol = 0.25;
    const minRet = 0.01;
    const maxRet = 0.16;

    const volToX = (v) => pad.left + (v / maxVol) * (w - pad.left - pad.right);
    const retToY = (r) => (h - pad.bottom) - ((r - minRet) / (maxRet - minRet)) * (h - pad.top - pad.bottom);

    const pal = getChartPalette();

    // Grid & Axes
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      let v = (maxVol / 5) * i;
      let x = volToX(v);
      ctx.beginPath(); ctx.moveTo(x, pad.top); ctx.lineTo(x, h - pad.bottom); ctx.stroke();
      ctx.fillStyle = pal.textMuted;
      ctx.font = "10px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText((v * 100).toFixed(0) + "%", x, h - pad.bottom + 15);
    }
    for (let i = 0; i <= 4; i++) {
      let r = minRet + ((maxRet - minRet) / 4) * i;
      let y = retToY(r);
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();
      ctx.fillStyle = pal.textMuted;
      ctx.font = "10px JetBrains Mono, monospace";
      ctx.textAlign = "right";
      ctx.fillText((r * 100).toFixed(1) + "%", pad.left - 8, y + 4);
    }

    // Axis Titles
    ctx.fillStyle = pal.textSecondary;
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("年化预期收益率 E(R)", pad.left + 4, pad.top - 10);
    ctx.textAlign = "right";
    ctx.fillText("组合波动率 σ", w - pad.right, h - 8);

    // Draw Portfolios (Scatter Dots)
    for (let p of this.portfolios) {
      let x = volToX(p.vol);
      let y = retToY(p.ret);
      let s = p.sharpe;
      let norm = Math.max(0, Math.min(1, (s - 0.1) / 0.8));
      ctx.fillStyle = pal.isDark
        ? `rgba(${Math.round(96 + norm * 140)}, ${Math.round(165 + norm * 50)}, ${Math.round(250 - norm * 140)}, 0.45)`
        : `rgba(${Math.round(15 + norm * 30)}, ${Math.round(41 + norm * 90)}, ${Math.round(95 + norm * 80)}, 0.34)`;
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Individual Assets
    ctx.textAlign = "left";
    const drawAssetDot = (ret, vol, label, color) => {
      let x = volToX(vol), y = retToY(ret);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.bgCard;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "600 10px system-ui, sans-serif";
      const labelX = x + 8 > w - 85 ? x - 74 : x + 8;
      ctx.fillText(label, labelX, y + 3);
    };
    drawAssetDot(this.retA, this.volA, "资产A(股票)", pal.crimson);
    drawAssetDot(this.retB, this.volB, "资产B(国债)", pal.accent);
    drawAssetDot(this.retC, this.volC, "资产C(黄金)", pal.amber);

    // Draw CAL (Capital Allocation Line)
    if (this.tangency) {
      let rfX = volToX(0);
      let rfY = retToY(this.rf);
      let tanX = volToX(this.tangency.vol);
      let tanY = retToY(this.tangency.ret);

      ctx.strokeStyle = pal.amber;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rfX, rfY);
      let slope = (tanY - rfY) / Math.max(0.001, tanX - rfX);
      ctx.lineTo(volToX(0.24), rfY + slope * (volToX(0.24) - rfX));
      ctx.stroke();

      // Tangency Portfolio Dot (Max Sharpe)
      ctx.fillStyle = pal.amber;
      ctx.beginPath();
      ctx.arc(tanX, tanY, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.bgCard;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = pal.amber;
      ctx.font = "700 11px system-ui, sans-serif";
      const tanLabel = `切点组合 (Max Sharpe=${this.tangency.sharpe.toFixed(2)})`;
      const tanLabelX = tanX + 10 > w - 185 ? Math.max(pad.left + 4, tanX - 180) : tanX + 10;
      ctx.fillText(tanLabel, tanLabelX, Math.max(pad.top + 12, tanY - 8));
    }

    // Minimum Variance Portfolio (MVP)
    if (this.mvp) {
      let mx = volToX(this.mvp.vol);
      let my = retToY(this.mvp.ret);
      ctx.fillStyle = pal.emerald;
      ctx.beginPath();
      ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.bgCard;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = pal.emerald;
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.fillText("MVP 最小方差", mx + 8, my + 14);
    }

    // Parameter sensitivity reminder on canvas
    ctx.fillStyle = pal.textMuted;
    ctx.font = "500 10px system-ui, sans-serif";
    ctx.textAlign = "left";
    const tanW = this.tangency
      ? `切点权重: 股${(this.tangency.w1 * 100).toFixed(0)}% / 债${(this.tangency.w2 * 100).toFixed(0)}% / 金${(this.tangency.w3 * 100).toFixed(0)}%（高度依赖上方手填 E(R)）`
      : "提示：最优权重高度依赖你手动填写的预期收益 E(R)";
    ctx.fillText(tanW, pad.left + 4, h - 8);
  }
}

// ===================================================================
// 4. Kelly Criterion & Monte Carlo Wealth Simulator
// ===================================================================
class KellySimulator {
  constructor(canvasId, curveCanvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas || typeof this.canvas.getContext !== 'function') return;
    this.curveCanvas = document.getElementById(curveCanvasId);
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.curveCtx = this.curveCanvas ? this.curveCanvas.getContext('2d') : null;

    this.winRate = 0.55;       // p
    this.payoffRatio = 1.5;    // b
    this.strategy = "HALF_KELLY"; // FULL, HALF, DOUBLE, FIXED
    this.customF = null;

    this.initialCapital = 10000;
    this.numRounds = 100;
    this.numPaths = 50;

    this.paths = [];
    this.stats = {};

    this.runSimulation();
    this.render();
  }

  getOptimalKelly() {
    let p = this.winRate;
    let b = this.payoffRatio;
    let q = 1 - p;
    let f = (b * p - q) / b;
    return Math.max(0, f);
  }

  getBetFraction() {
    let opt = this.getOptimalKelly();
    if (this.customF !== null) return this.customF;
    if (this.strategy === "FULL_KELLY") return opt;
    if (this.strategy === "HALF_KELLY") return opt * 0.5;
    if (this.strategy === "DOUBLE_KELLY") return opt * 2.0;
    if (this.strategy === "FIXED_2PCT") return 0.02;
    return opt * 0.5;
  }

  runSimulation() {
    this.paths = [];
    let f = this.getBetFraction();
    let p = this.winRate;
    let b = this.payoffRatio;
    let ruinedCount = 0;
    let terminalWealths = [];

    for (let path = 0; path < this.numPaths; path++) {
      let series = [this.initialCapital];
      let capital = this.initialCapital;
      let isRuined = false;

      for (let t = 1; t <= this.numRounds; t++) {
        if (capital <= 10) {
          capital = 0;
          series.push(0);
          isRuined = true;
          continue;
        }
        let bet = capital * f;
        let win = Math.random() < p;
        if (win) {
          capital = Math.max(0, capital + bet * b);
        } else {
          capital = Math.max(0, capital - bet);
        }
        if (capital <= 10) {
          capital = 0;
          isRuined = true;
        }
        series.push(capital);
        if (capital < this.initialCapital * 0.15) isRuined = true;
      }
      this.paths.push(series);
      if (isRuined) ruinedCount++;
      terminalWealths.push(capital);
    }

    terminalWealths.sort((a, b) => a - b);
    let median = terminalWealths[Math.floor(terminalWealths.length / 2)];
    let growthVal = f >= 1.0
      ? -Infinity
      : (p * Math.log(1 + b * f) + (1 - p) * Math.log(Math.max(1e-9, 1 - f)));

    this.stats = {
      f: f,
      optF: this.getOptimalKelly(),
      ruinRate: ((ruinedCount / this.numPaths) * 100).toFixed(1),
      medianWealth: Math.max(0, median).toFixed(0),
      growthRate: Number.isFinite(growthVal) ? growthVal.toFixed(4) : "-∞ (Ruin)"
    };
  }

  render() {
    this.renderPaths();
    this.renderGrowthCurve();
    if (this.stats) {
      const optEl = document.getElementById("kellyOptimalFVal");
      if (optEl) optEl.textContent = (this.getOptimalKelly() * 100).toFixed(1) + "%";
      const ruinEl = document.getElementById("kellyRuinRateVal");
      if (ruinEl) ruinEl.textContent = this.stats.ruinRate + "%";
      const medEl = document.getElementById("kellyMedianVal");
      if (medEl) medEl.textContent = "$" + (+this.stats.medianWealth).toLocaleString();
    }
  }

  renderPaths() {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const pal = getChartPalette();
    const pad = { left: 60, right: 30, top: 25, bottom: 30 };
    // Log scale from $100 to $1,000,000
    const minY = 2; // 10^2 = 100
    const maxY = 6; // 10^6 = 1,000,000

    const tToX = (t) => pad.left + (t / this.numRounds) * (w - pad.left - pad.right);
    const wealthToY = (val) => {
      let logV = Math.log10(Math.max(10, val));
      let clamped = Math.max(minY, Math.min(maxY, logV));
      return (h - pad.bottom) - ((clamped - minY) / (maxY - minY)) * (h - pad.top - pad.bottom);
    };

    // Log Grid
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let p = minY; p <= maxY; p++) {
      let y = wealthToY(Math.pow(10, p));
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();
      ctx.fillStyle = pal.textMuted;
      ctx.font = "10px JetBrains Mono, monospace";
      ctx.textAlign = "right";
      ctx.fillText("$" + Math.pow(10, p).toLocaleString(), pad.left - 8, y + 3);
    }

    // Initial Capital Line ($10,000)
    let initY = wealthToY(this.initialCapital);
    ctx.strokeStyle = pal.zeroLine;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(pad.left, initY); ctx.lineTo(w - pad.right, initY); ctx.stroke();
    ctx.setLineDash([]);

    // Draw Paths
    for (let path of this.paths) {
      ctx.beginPath();
      let terminal = path[path.length - 1];
      let color = terminal > this.initialCapital
        ? (pal.isDark ? "rgba(45, 212, 191, 0.38)" : "rgba(15, 118, 110, 0.42)")
        : (pal.isDark ? "rgba(248, 113, 113, 0.42)" : "rgba(185, 28, 28, 0.38)");
      if (this.strategy === "FULL_KELLY") {
        color = pal.isDark ? "rgba(96, 165, 250, 0.42)" : "rgba(15, 41, 66, 0.38)";
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.25;

      for (let t = 0; t <= this.numRounds; t++) {
        let x = tToX(t);
        let y = wealthToY(path[t]);
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  renderGrowthCurve() {
    if (!this.curveCtx || !this.curveCanvas) return;
    const ctx = this.curveCtx;
    const w = this.curveCanvas.width;
    const h = this.curveCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const pal = getChartPalette();
    const pad = 26;
    const p = this.winRate;
    const b = this.payoffRatio;
    const optF = this.getOptimalKelly();
    const currentF = this.getBetFraction();

    // Scale x-axis dynamically so currentF never draws outside the canvas even when currentF > 0.9
    const maxF = Math.max(0.95, Math.min(2.2, Math.max(optF * 1.4, currentF * 1.15)));
    const curveMaxF = Math.min(0.99, maxF);

    let maxG = -Infinity, minG = Infinity;
    let points = [];
    for (let f = 0.01; f <= curveMaxF; f += 0.01) {
      let g = p * Math.log(1 + b * f) + (1 - p) * Math.log(Math.max(0.001, 1 - f));
      points.push({ f, g });
      if (g > maxG) maxG = g;
      if (g < minG && g > -0.25) minG = g;
    }
    minG = Math.min(-0.06, minG);
    maxG = Math.max(0.06, maxG);

    const fToX = (f) => pad + (Math.min(maxF, Math.max(0, f)) / maxF) * (w - pad * 2);
    const gToY = (g) => (h - pad) - ((Math.max(minG, Math.min(maxG, g)) - minG) / (maxG - minG)) * (h - pad * 2);

    // Zero growth line
    let zy = gToY(0);
    ctx.strokeStyle = pal.zeroLine;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pad, zy); ctx.lineTo(w - pad, zy); ctx.stroke();

    // Ruin boundary line at f = 100% when visible
    if (maxF > 1.0) {
      let rx = fToX(1.0);
      ctx.strokeStyle = pal.crimson;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(rx, pad); ctx.lineTo(rx, h - pad); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Growth Curve
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    points.forEach((pt, i) => {
      let x = fToX(pt.f);
      let y = gToY(pt.g);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Mark Peak (Optimal Kelly)
    let peakX = fToX(optF);
    let peakG = optF < 1 ? p * Math.log(1 + b * optF) + (1 - p) * Math.log(Math.max(0.001, 1 - optF)) : minG;
    let peakY = gToY(peakG);
    ctx.fillStyle = pal.amber;
    ctx.beginPath(); ctx.arc(peakX, peakY, 5, 0, Math.PI * 2); ctx.fill();

    // Current Bet Indicator (always inside canvas bounds)
    let curX = fToX(currentF);
    let curG = currentF >= 1.0
      ? minG
      : p * Math.log(1 + b * currentF) + (1 - p) * Math.log(Math.max(0.001, 1 - currentF));
    let curY = gToY(curG);
    ctx.fillStyle = pal.crimson;
    ctx.beginPath(); ctx.arc(curX, curY, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.bgCard;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = pal.textPrimary;
    ctx.font = "600 10px JetBrains Mono, monospace";
    ctx.textAlign = "left";
    const peakLabel = `f*=${(optF * 100).toFixed(1)}%`;
    const peakLabelX = Math.max(pad, Math.min(w - pad - 68, peakX - 24));
    ctx.fillText(peakLabel, peakLabelX, Math.max(pad + 8, peakY - 9));

    const curLabel = `f=${(currentF * 100).toFixed(1)}%${currentF >= 1.0 ? " (Ruin)" : ""}`;
    ctx.fillStyle = pal.crimson;
    const curLabelX = Math.max(pad, Math.min(w - pad - 84, curX - 28));
    ctx.fillText(curLabel, curLabelX, Math.min(h - 6, curY + 15));
  }
}

// ===================================================================
// 5. DCF Valuation & Sensitivity Matrix Engine
// ===================================================================
class DCFValuationEngine {
  constructor(matrixContainerId, metricsContainerId) {
    this.matrixContainer = document.getElementById(matrixContainerId);
    this.metricsContainer = document.getElementById(metricsContainerId);

    this.fcf0 = 1200;       // 百万元
    this.growthYears = 5;   // 显性预测期
    this.growthRate = 0.15; // 高速增长阶段 g1
    this.terminalG = 0.025; // 永续增长率 g2
    this.wacc = 0.085;      // 折现率 WACC
    this.netDebt = 1500;    // 净债务
    this.shares = 600;      // 总股本 (百万股)
    this.currentPrice = 48.0; // 当前市场价

    this.render();
  }

  updateParams(params) {
    Object.assign(this, params);
    this.render();
  }

  calculateDCF(customWACC = this.wacc, customTermG = this.terminalG) {
    let pvFCF = 0;
    let lastFCF = this.fcf0;

    for (let t = 1; t <= this.growthYears; t++) {
      lastFCF *= (1 + this.growthRate);
      let pv = lastFCF / Math.pow(1 + customWACC, t);
      pvFCF += pv;
    }

    // Terminal Value (Gordon Growth)
    let tv = (lastFCF * (1 + customTermG)) / Math.max(0.005, customWACC - customTermG);
    let pvTV = tv / Math.pow(1 + customWACC, this.growthYears);

    let enterpriseValue = pvFCF + pvTV;
    let equityValue = enterpriseValue - this.netDebt;
    let intrinsicPerShare = equityValue / this.shares;
    let marginOfSafety = ((intrinsicPerShare - this.currentPrice) / this.currentPrice) * 100;

    return {
      pvFCF,
      pvTV,
      enterpriseValue,
      equityValue,
      intrinsicPerShare,
      marginOfSafety
    };
  }

  render() {
    const baseResult = this.calculateDCF();

    // 1. Render Summary Metrics
    if (this.metricsContainer) {
      let isUnder = baseResult.marginOfSafety >= 0;
      let tagClass = isUnder ? "badge-easy" : "badge-hard";
      this.metricsContainer.innerHTML = `
        <div class="stat-metric-card">
          <div class="stat-metric-title">每股内在价值 (Intrinsic Value)</div>
          <div class="stat-metric-val" style="color: ${isUnder ? 'var(--accent-green)' : 'var(--accent-red)'}">
            $${baseResult.intrinsicPerShare.toFixed(2)}
          </div>
          <div style="font-size:0.75rem; color:var(--text-muted); margin-top:4px;">
            当前股价: $${this.currentPrice.toFixed(2)} | 安全边际: 
            <span class="${tagClass}">${baseResult.marginOfSafety >= 0 ? '+' : ''}${baseResult.marginOfSafety.toFixed(1)}%</span>
          </div>
        </div>
        <div class="stat-metric-card">
          <div class="stat-metric-title">企业总价值 (Enterprise Value)</div>
          <div class="stat-metric-val">$${(baseResult.enterpriseValue / 1000).toFixed(2)}B</div>
          <div style="font-size:0.72rem; color:var(--text-muted); margin-top:2px;">
            显性现金流现值: $${(baseResult.pvFCF / 1000).toFixed(2)}B | 终值现值: $${(baseResult.pvTV / 1000).toFixed(2)}B
          </div>
        </div>
      `;
    }

    // 2. Render 5x5 Sensitivity Heatmap Table
    if (this.matrixContainer) {
      const waccs = [0.075, 0.080, 0.085, 0.090, 0.095];
      const termGs = [0.015, 0.020, 0.025, 0.030, 0.035];

      let html = `
        <table class="heatmap-table">
          <thead>
            <tr>
              <th style="text-align:left;">永续增长 \\ WACC</th>
              ${waccs.map(w => `<th ${w === this.wacc ? 'style="color:var(--accent-gold); border-bottom:2px solid var(--accent-gold)"' : ''}>${(w * 100).toFixed(1)}%</th>`).join('')}
            </tr>
          </thead>
          <tbody>
      `;

      termGs.forEach(g => {
        let isCurrentG = Math.abs(g - this.terminalG) < 0.001;
        html += `<tr><td style="font-weight:700; background:var(--bg-tertiary); ${isCurrentG ? 'color:var(--accent-gold);' : ''}">${(g * 100).toFixed(1)}%</td>`;

        waccs.forEach(w => {
          let res = this.calculateDCF(w, g);
          let diff = res.marginOfSafety;
          let isCurrentCell = isCurrentG && Math.abs(w - this.wacc) < 0.001;

          // Theme-aware high-contrast color scale
          const pal = getChartPalette();
          let bgCol = "transparent";
          let textCol = "var(--text-primary)";
          if (diff > 25) {
            bgCol = pal.isDark ? "rgba(45, 212, 191, 0.24)" : "rgba(15, 118, 110, 0.16)";
            textCol = pal.emerald;
          } else if (diff > 5) {
            bgCol = pal.isDark ? "rgba(45, 212, 191, 0.14)" : "rgba(15, 118, 110, 0.09)";
            textCol = pal.emerald;
          } else if (diff > -5) {
            bgCol = pal.isDark ? "rgba(251, 191, 36, 0.16)" : "rgba(180, 83, 9, 0.1)";
            textCol = pal.amber;
          } else if (diff > -25) {
            bgCol = pal.isDark ? "rgba(248, 113, 113, 0.18)" : "rgba(185, 28, 28, 0.1)";
            textCol = pal.crimson;
          } else {
            bgCol = pal.isDark ? "rgba(248, 113, 113, 0.30)" : "rgba(185, 28, 28, 0.18)";
            textCol = pal.crimson;
          }

          let borderStyle = isCurrentCell ? 'outline: 2px solid var(--accent-gold); box-shadow: 0 0 10px rgba(245,158,11,0.5);' : '';
          html += `
            <td class="heatmap-cell" style="background:${bgCol}; color:${textCol}; ${borderStyle}" title="WACC: ${(w*100).toFixed(1)}%, g: ${(g*100).toFixed(1)}%, 估值: $${res.intrinsicPerShare.toFixed(2)}">
              $${res.intrinsicPerShare.toFixed(1)}
            </td>
          `;
        });
        html += `</tr>`;
      });

      html += `</tbody></table>`;
      this.matrixContainer.innerHTML = html;
    }
  }
}


// ===================================================================
// 6. DuPont Three-Factor Diagnostic Engine
// ===================================================================
class DupontDiagnosticEngine {
  constructor(marginInputId, turnoverInputId, leverageInputId) {
    this.marginInput = document.getElementById(marginInputId);
    this.turnoverInput = document.getElementById(turnoverInputId);
    this.leverageInput = document.getElementById(leverageInputId);
    this.render();
  }

  calculate() {
    const margin = parseFloat(this.marginInput?.value || 18.0) / 100.0;
    const turnover = parseFloat(this.turnoverInput?.value || 0.80);
    const leverage = parseFloat(this.leverageInput?.value || 1.80);

    const roe = margin * turnover * leverage * 100.0;
    const debtRatio = leverage > 1.0 ? ((leverage - 1.0) / leverage) * 100.0 : 0;

    let archetype = "高端品牌护城河型";
    let archeDesc = "高利润驱动，不依赖负债";
    let diagnosis = `<span class="status-dot"></span> <b>体检诊断</b>：该企业呈现典型高定价权护城河特征，ROE 扎实健康，属于低杠杆内生造血模型。`;

    if (leverage >= 4.0) {
      archetype = "高负债脆弱警示型";
      archeDesc = "资产负债率超 75%，抗冲击能力弱";
      diagnosis = `<span class="status-dot status-dot-crimson"></span> <b>杠杆风险提示</b>：该企业 ROE 表面尚可，但主要依赖 4 倍以上财务杠杆拉升。若外部利率抬升或现金流收紧，偿债压力将显著放大。`;
    } else if (turnover >= 1.8 && margin <= 0.08) {
      archetype = "高周转效率驱动型";
      archeDesc = "微利高周转驱动，依赖供应链效率";
      diagnosis = `<span class="status-dot"></span> <b>体检诊断</b>：典型微利高周转商业模式（如会员制商超），依靠高效供应链周转创造 ROE，需持续跟踪存货与应收账款周转天数。`;
    } else if (margin >= 0.30 && turnover <= 0.5) {
      archetype = "超高毛利定价权型";
      archeDesc = "高净利率，具备显著定价权";
      diagnosis = `<span class="status-dot"></span> <b>体检诊断</b>：高毛利与高净利率驱动模型。即便资产周转较慢，无需高杠杆亦可维持较高 ROE 水平。`;
    } else if (margin < 0.04 && turnover < 0.5) {
      archetype = "低效资本回报警示型";
      archeDesc = "低利润且低周转，资本效率偏弱";
      diagnosis = `<span class="status-dot status-dot-amber"></span> <b>资本效率提示</b>：主营盈利能力与资产周转率双低，资本回报水平弱于无风险收益率基准，需警惕长期资本侵蚀风险。`;
    }

    return { margin, turnover, leverage, roe, debtRatio, archetype, archeDesc, diagnosis };
  }

  render() {
    const res = this.calculate();

    const mVal = document.getElementById("dupontMarginVal");
    if (mVal) mVal.textContent = (res.margin * 100).toFixed(1) + "%";

    const tVal = document.getElementById("dupontTurnoverVal");
    if (tVal) tVal.textContent = res.turnover.toFixed(2) + "x";

    const lVal = document.getElementById("dupontLeverageVal");
    if (lVal) lVal.textContent = res.leverage.toFixed(2) + "x";

    const roeVal = document.getElementById("dupontRoeVal");
    if (roeVal) roeVal.textContent = res.roe.toFixed(1) + "%";

    const roeSub = document.getElementById("dupontRoeSub");
    if (roeSub) roeSub.textContent = `${(res.margin*100).toFixed(1)}% × ${res.turnover.toFixed(2)} × ${res.leverage.toFixed(2)}`;

    const debtVal = document.getElementById("dupontDebtRatio");
    if (debtVal) debtVal.textContent = res.debtRatio.toFixed(1) + "%";

    const debtSub = document.getElementById("dupontDebtSub");
    if (debtSub) {
      debtSub.textContent = res.debtRatio > 70 ? "负债率偏高（>70%），需警惕偿债压力" : (res.debtRatio < 30 ? "负债率偏低（<30%），资产负债表稳健" : "财务杠杆处于常态区间");
    }

    const archVal = document.getElementById("dupontArchetype");
    if (archVal) archVal.textContent = res.archetype;

    const archDesc = document.getElementById("dupontArchetypeDesc");
    if (archDesc) archDesc.textContent = res.archeDesc;

    const diagBanner = document.getElementById("dupontDiagnosisBanner");
    if (diagBanner) diagBanner.innerHTML = res.diagnosis;

    const badge = document.getElementById("dupontArchetypeBadge");
    if (badge) badge.textContent = `商业模式：${res.archetype}`;
  }
}

// ===================================================================
// 7. Trading Friction & High Turnover Decay Simulator
// ===================================================================
class FrictionSimulator {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas && typeof this.canvas.getContext === 'function' ? this.canvas.getContext('2d') : null;
    this.capital = 100000;
    this.turnoverMode = "DAILY"; // DAILY (240), WEEKLY (50), MONTHLY (12), QUARTERLY (4)
    this.orderSize = 100000; // Default full-capital rotation to match textbook 240x turnover decay
    this.slippage = 0.0010; // 0.10% 单边 (双边滑点 0.20% + 印花税 0.05% + 双边佣金 0.05% ≈ 0.30%/次)
    this.stampDuty = 0.0005; // 0.05% 卖出
    this.commissionRate = 0.00025; // 万 2.5 (单笔最低 5 元)

    this.render();
  }

  updateParams(params) {
    Object.assign(this, params);
    this.render();
  }

  calculate() {
    let tradesPerYear = 240;
    if (this.turnoverMode === "DAILY") tradesPerYear = 240;
    else if (this.turnoverMode === "WEEKLY") tradesPerYear = 50;
    else if (this.turnoverMode === "MONTHLY") tradesPerYear = 12;
    else if (this.turnoverMode === "QUARTERLY") tradesPerYear = 4;

    const effectiveInitialNotional = Math.min(this.orderSize, this.capital);
    const initBuyComm = effectiveInitialNotional > 0 ? Math.max(5, effectiveInitialNotional * this.commissionRate) : 0;
    const initSellComm = effectiveInitialNotional > 0 ? Math.max(5, effectiveInitialNotional * this.commissionRate) : 0;
    const initStamp = effectiveInitialNotional * this.stampDuty;
    const initSlip = effectiveInitialNotional * this.slippage * 2; // 双边滑点

    const roundTripFriction = initBuyComm + initSellComm + initStamp + initSlip;
    const frictionRatePerTrade = roundTripFriction / Math.max(1, effectiveInitialNotional);

    let equityActive = this.capital;
    let equityPassive = this.capital;
    let curveActive = [equityActive];
    let curvePassive = [equityPassive];

    const tradesPerDay = tradesPerYear / 240;
    let totalFrictionPaid = 0;

    // Accurately apply per-order minimum 5 RMB commission + proportional duty/slippage
    // strictly against actual traded notional min(orderSize, equityActive)
    for (let d = 1; d <= 240; d++) {
      if (equityActive <= 0) {
        curveActive.push(0);
        curvePassive.push(equityPassive);
        continue;
      }
      const tradedNotional = Math.min(this.orderSize, equityActive);
      const buyComm = Math.max(5, tradedNotional * this.commissionRate);
      const sellComm = Math.max(5, tradedNotional * this.commissionRate);
      const stamp = tradedNotional * this.stampDuty;
      const slip = tradedNotional * this.slippage * 2;
      const roundTripCost = buyComm + sellComm + stamp + slip;

      const lossToday = Math.min(equityActive, roundTripCost * tradesPerDay);
      equityActive = Math.max(0, equityActive - lossToday);
      totalFrictionPaid += lossToday;

      curveActive.push(equityActive);
      curvePassive.push(equityPassive);
    }

    const lossRatio = ((this.capital - equityActive) / Math.max(1, this.capital)) * 100.0;
    const remainingRatio = (equityActive / Math.max(1, this.capital)) * 100.0;

    return {
      tradesPerYear,
      roundTripFriction,
      frictionRatePerTrade,
      totalFrictionPaid,
      finalEquity: equityActive,
      lossRatio,
      remainingRatio,
      curveActive,
      curvePassive
    };
  }

  render() {
    const res = this.calculate();

    const elTotalLoss = document.getElementById("frictionTotalLoss");
    if (elTotalLoss) elTotalLoss.textContent = `¥${res.totalFrictionPaid.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

    const elLossPct = document.getElementById("frictionLossPct");
    if (elLossPct) elLossPct.textContent = `年化摩擦损耗 ${res.lossRatio.toFixed(1)}%`;

    const elRemain = document.getElementById("frictionRemaining");
    if (elRemain) elRemain.textContent = `¥${res.finalEquity.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

    const elRemainPct = document.getElementById("frictionRemainingPct");
    if (elRemainPct) elRemainPct.textContent = `剩余本金 ${res.remainingRatio.toFixed(1)}%`;

    const elRate = document.getElementById("frictionRatePerRound");
    const sizeSharePct = ((Math.min(this.orderSize, this.capital) / Math.max(1, this.capital)) * 100).toFixed(0);
    const annTurnover = ((res.tradesPerYear * Math.min(this.orderSize, this.capital)) / Math.max(1, this.capital)).toFixed(1);
    if (elRate) elRate.textContent = `${(res.frictionRatePerTrade * 100).toFixed(2)}%/次 (单笔占本金 ${sizeSharePct}% · 年周转 ${annTurnover}x)`;

    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const pal = getChartPalette();
    const pad = { left: 60, right: 25, top: 20, bottom: 25 };
    const maxVal = Math.max(1, this.capital * 1.05);
    const minVal = 0;

    const xPos = (t) => pad.left + (t / 240) * (w - pad.left - pad.right);
    const yPos = (v) => (h - pad.bottom) - ((v - minVal) / (maxVal - minVal)) * (h - pad.top - pad.bottom);

    // Grid lines
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      let y = pad.top + (i / 4) * (h - pad.top - pad.bottom);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();

      let val = maxVal - (i / 4) * (maxVal - minVal);
      ctx.fillStyle = pal.textMuted;
      ctx.font = "10px JetBrains Mono, monospace";
      ctx.textAlign = "left";
      ctx.fillText(`¥${(val/1000).toFixed(0)}k`, 8, y + 4);
    }

    // Passive benchmark line
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = pal.zeroLine;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xPos(0), yPos(this.capital));
    ctx.lineTo(xPos(240), yPos(this.capital));
    ctx.stroke();
    ctx.setLineDash([]);

    const curveColor = res.lossRatio > 15 ? pal.crimson : pal.accent;
    ctx.strokeStyle = curveColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    res.curveActive.forEach((v, i) => {
      let x = xPos(i);
      let y = yPos(v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Fill area under active curve
    ctx.fillStyle = res.lossRatio > 15
      ? (pal.isDark ? "rgba(248, 113, 113, 0.14)" : "rgba(185, 28, 28, 0.08)")
      : (pal.isDark ? "rgba(96, 165, 250, 0.14)" : "rgba(15, 41, 66, 0.08)");
    ctx.beginPath();
    ctx.moveTo(xPos(0), yPos(minVal));
    res.curveActive.forEach((v, i) => ctx.lineTo(xPos(i), yPos(v)));
    ctx.lineTo(xPos(240), yPos(minVal));
    ctx.closePath();
    ctx.fill();

    // End point marker
    let lastX = xPos(240);
    let lastY = yPos(res.finalEquity);
    ctx.fillStyle = curveColor;
    ctx.beginPath();
    ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ===================================================================
// 8. CBOE VIX Term-Structure & Volatility Regime Analyzer (Educational)
// ===================================================================
class VixRegimeSimulator {
  constructor(levelInputId, termModeName) {
    this.levelInput = document.getElementById(levelInputId);
    this.termModeName = termModeName;
    this.render();
  }

  calculate() {
    const vix = parseFloat(this.levelInput?.value || 20.0);
    const isBackwardation = document.querySelector(`input[name="${this.termModeName}"]:checked`)?.value === "BACKWARDATION";
    const disclaimer = "（教学声明：以上为历史波动率期限结构特征的定性机制演示，非实时预测，不构成任何投资或择时建议。）";

    let regime = "常态平稳 · 温和升水";
    let regimeShort = "常态升水";
    let termProfile = "Contango (远月 > 近月)";
    let volRiskBand = "常态风险敞口";
    let advice = `<span class="status-dot"></span> <b>体制机制分析</b>：VIX 处于 13–25 常态区间且期限结构保持升水（Contango），说明短期对冲需求温和、做市商隐含波动率定价平稳。${disclaimer}`;

    if (vix > 30.0) {
      if (isBackwardation) {
        regime = "危机防御区 · 期限深度倒挂";
        regimeShort = "危机防御(VIX>30)";
        termProfile = "Steep Backwardation (近月 >> 远月)";
        volRiskBand = "权益压至 20%–35%（全站总纲）";
        advice = `<span class="status-dot status-dot-crimson"></span> <b>体制机制分析（与 M01/M06 统一）</b>：VIX 突破 30 且近远月倒挂（Backwardation），触发全站危机防御红线！历史案例（如 2008 年 10 月 VIX 破 38 后股市仍继续腰斩）警示此时绝不可满仓抄底，应先压缩权益至 20%–35% 防御基线，待 VIX 连续 5 日回落 &lt; 28 且恢复升水后再右侧恢复。${disclaimer}`;
      } else {
        regime = "危机防御区 · 高波持续";
        regimeShort = "危机防御(VIX>30)";
        termProfile = "Elevated Contango (远月 > 近月)";
        volRiskBand = "权益压至 20%–35%（全站总纲）";
        advice = `<span class="status-dot status-dot-crimson"></span> <b>体制机制分析（与 M01/M06 统一）</b>：现货 VIX 突破 30 危机防御阈值，即使远月仍呈升水，仍说明市场预期高波动将持续而非一次性出清。须按总纲收紧仓位至防御区间并严控杠杆，警惕高隐波下追买期权的 Theta/Vega 双重损耗。${disclaimer}`;
      }
    } else if (vix >= 25.0) {
      if (isBackwardation) {
        regime = "警戒中性区 · 短期期限倒挂";
        regimeShort = "警戒倒挂(25–30)";
        termProfile = "Event Backwardation (近月 > 远月)";
        volRiskBand = "权益收敛至 40%–60%（中性区）";
        advice = `<span class="status-dot status-dot-crimson"></span> <b>体制机制分析（与 M01/M06 统一）</b>：VIX 位于 25–30 警戒区间且出现期限倒挂，反映近月宏观事件或流动性冲击显著推高短期对冲需求。组合权益宜收敛至中性区 40%–60%，并与信用利差交叉验证是否升级为系统性危机。${disclaimer}`;
      } else {
        regime = "警戒中性区 · 升水缓冲";
        regimeShort = "警戒升水(25–30)";
        termProfile = "Contango (远月 > 近月)";
        volRiskBand = "权益收敛至 40%–60%（中性区）";
        advice = `<span class="status-dot status-dot-amber"></span> <b>体制机制分析（与 M01/M06 统一）</b>：VIX 处于 25–30 偏高区间且保持升水，按全站宏观状态表对应存量中性区（权益 40%–60%），暂停新增高 Beta 投机仓并严守单票 ≤ 15% 上限。${disclaimer}`;
      }
    } else if (vix <= 13.0) {
      if (isBackwardation) {
        regime = "低波区间 · 近月结构倒挂";
        regimeShort = "低波结构异动";
        termProfile = "Flat / Mild Backwardation";
        volRiskBand = "低基数·事件定价异动";
        advice = `<span class="status-dot status-dot-amber"></span> <b>体制机制分析</b>：整体 VIX 低于 13 处于历史低分位，却出现近月高于远月的反常结构，通常对应极端低波环境下的特定近月事件风险定价，需警惕波动率由低基数向上脉冲的非线性凸性风险。${disclaimer}`;
      } else {
        regime = "极低波动 · 陡峭升水";
        regimeShort = "低波陡峭升水";
        termProfile = "Steep Contango (远月 >> 近月)";
        volRiskBand = "低波自满·廉价尾部对冲窗";
        advice = `<span class="status-dot status-dot-amber"></span> <b>体制机制分析</b>：VIX 低于 13 且期限结构呈陡峭升水，历史上对应低实际波动率与高自满度阶段。该环境下保护性期权的隐含波动率成本处于相对低位，而波动率卖方策略的盈亏比往往明显收窄。${disclaimer}`;
      }
    } else if (isBackwardation) {
      regime = "常态区间 · 近月异动倒挂";
      regimeShort = "常态近月倒挂";
      termProfile = "Near-Term Backwardation";
      volRiskBand = "常态基数·局部紧张信号";
      advice = `<span class="status-dot status-dot-amber"></span> <b>体制机制分析</b>：现货 VIX 虽仍在 13–25 常态区间，但期限结构已转为近月高于远月（Backwardation），属于典型的早期压力或关键事件窗口信号，需重点观察现货波动率是否进一步突破 25 阈值。${disclaimer}`;
    }

    return { vix, isBackwardation, regime, regimeShort, termProfile, volRiskBand, advice };
  }

  render() {
    const res = this.calculate();

    const lvlVal = document.getElementById("vixLevelVal");
    if (lvlVal) lvlVal.textContent = res.vix.toFixed(1);

    const elRegime = document.getElementById("vixRegimeTitle");
    if (elRegime) elRegime.textContent = res.regime;

    const elWin = document.getElementById("vixWinRate");
    if (elWin) {
      elWin.textContent = res.termProfile;
      const box = elWin.closest(".result-kpi-box");
      const lbl = box?.querySelector(".result-kpi-label");
      const sub = box?.querySelector(".result-kpi-sub");
      if (lbl) lbl.textContent = "波动率期限结构状态";
      if (sub) sub.textContent = res.isBackwardation ? "近月隐含波动率高于远月" : "远月隐含波动率高于近月";
    }

    const elRet = document.getElementById("vixAvgReturn");
    if (elRet) {
      elRet.textContent = res.volRiskBand;
      const box = elRet.closest(".result-kpi-box");
      const lbl = box?.querySelector(".result-kpi-label");
      const sub = box?.querySelector(".result-kpi-sub");
      if (lbl) lbl.textContent = "历史波动率体制分类";
      if (sub) sub.textContent = "定性教学机制参考 · 非收益预测";
    }

    const elAdv = document.getElementById("vixAdviceBox");
    if (elAdv) elAdv.innerHTML = res.advice;

    const badge = document.getElementById("vixRegimeBadge");
    if (badge) badge.textContent = `波动率体制：${res.regimeShort}`;
  }
}
