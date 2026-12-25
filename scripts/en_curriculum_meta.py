"""
Structured English metadata for all 10 modules and 46 lessons in InvestLearning.
Applied to web/js/data-curriculum.js and consumed by static SEO/Agent builders.
"""

from __future__ import annotations

MODULE_EN_META: dict[str, dict[str, str]] = {
    "m01": {
        "title_en": "Macroeconomics & Liquidity Cycles",
        "desc_en": "Deconstructs central bank balance sheets, net liquidity transmission, yield-curve recession signals, inventory cycles, FX capital flows, and all-weather regime allocation.",
    },
    "m02": {
        "title_en": "Market Microstructure & Order Flow",
        "desc_en": "Models limit order book matching, price-limit liquidity droughts, order flow imbalance (OFI), Almgren-Chriss market impact execution, and institutional seat flow diagnostics.",
    },
    "m03": {
        "title_en": "Fundamental Analysis & Valuation",
        "desc_en": "Builds three-statement reconciliation, five-factor DuPont decomposition, Beneish M-Score fraud screening, ROIC-WACC moat economics, two-stage DCF, and relative multiple frameworks.",
    },
    "m04": {
        "title_en": "Price Action & Quantitative Technicals",
        "desc_en": "Formalizes market structure (BOS/CHoCH), institutional order blocks and liquidity sweeps, reversal pattern geometry, volatility squeeze breakouts, and volume profile / VWAP execution.",
    },
    "m05": {
        "title_en": "Quantitative Multi-Factor & StatArb",
        "desc_en": "Covers cross-sectional Rank IC/IR factor testing, Barra multi-factor risk attribution, Engle-Granger cointegration pairs trading, purged ML factor synthesis, and dual-momentum rotation.",
    },
    "m06": {
        "title_en": "Portfolio Theory & Risk Sizing",
        "desc_en": "Derives Markowitz mean-variance optimization, equal-risk-contribution Risk Parity, discrete/continuous Kelly sizing, CVaR tail-risk circuit breakers, and barbell convexity defenses.",
    },
    "m07": {
        "title_en": "Behavioral Finance & Psychology",
        "desc_en": "Quantifies Prospect Theory and the disposition effect, enforces pre-trade checklists and cooldown state machines, and applies Bayesian post-mortem attribution and probabilistic decision trees.",
    },
    "m08": {
        "title_en": "Derivatives & Volatility Hedging",
        "desc_en": "Derives Black-Scholes-Merton pricing, dynamic Delta/Gamma/Vega/Theta hedging, multi-leg option structures and earnings IV crush traps, and volatility skew / VIX term-structure diagnostics.",
    },
    "m09": {
        "title_en": "Special Situations & Arbitrage",
        "desc_en": "Models cash merger-arbitrage implied break probabilities, convertible bond double-low rotation, index reconstitution passive-flow arbitrage, and corporate spinoff / net-net deep value.",
    },
    "m10": {
        "title_en": "System Architecture & Execution Engineering",
        "desc_en": "Engineers AST lookahead and survivorship-bias audits, realistic slippage and fee matching simulators, point-in-time split/dividend adjustment pipelines, and pre-trade kill-switch gateways.",
    },
}

LESSON_EN_META: dict[str, dict[str, object]] = {
    # Module 01
    "m01_l01": {
        "title_en": "Central Bank Balance Sheets & Net Liquidity Transmission",
        "summary_en": "Decomposes Federal Reserve SOMA liabilities (WALCL - TGA - ON RRP) and PBoC liquidity tools to measure real bank-reserve impulses driving equity discount rates.",
        "objectives_en": [
            "Core Concepts: Master the Federal Reserve balance-sheet liability split across bank reserves, Treasury General Account (TGA), and Overnight Reverse Repo (ON RRP), alongside PBoC OMO/MLF/RRR operations.",
            "Mastery Standard: Compute the 4-week Net Liquidity impulse independently and map expansion versus drainage regimes to systematic equity exposure rules.",
        ],
    },
    "m01_l02": {
        "title_en": "Treasury Yield Curve & Inversion Recession Models",
        "summary_en": "Constructs zero-coupon term structures and forward rates, and calibrates logistic recession-probability models from 10Y-2Y and 10Y-3M yield-curve inversions.",
        "objectives_en": [
            "Core Concepts: Master cubic-spline yield-curve interpolation, implied forward rates, and the bank net-interest-margin channel of curve inversion.",
            "Mastery Standard: Calibrate a logistic recession-warning model on term spreads and distinguish deep inversion warnings from bull-steepening un-inversion risk windows.",
        ],
    },
    "m01_l03": {
        "title_en": "Kitchin Inventory Cycles & Cross-Asset Rotation",
        "summary_en": "Maps the 40-month Kitchin inventory cycle and Merrill Lynch Investment Clock across equities, bonds, commodities, and cash using PMI and PPI dynamics.",
        "objectives_en": [
            "Core Concepts: Map the four Investment Clock quadrants (recovery, overheat, stagflation, recession) onto the four Kitchin inventory phases (active/passive destocking and restocking).",
            "Mastery Standard: Identify the passive-destocking inflection point where revenue rebounds ahead of inventory rebuild, creating high-convexity equity leadership.",
        ],
    },
    "m01_l04": {
        "title_en": "FX Mechanics, Interest Rate Differentials & Capital Flows",
        "summary_en": "Derives Covered Interest Parity (CIP) via FX swaps and quantifies how US-China rate spreads and dollar strength drive cross-border equity flows and defensive rotation.",
        "objectives_en": [
            "Core Concepts: Derive the Covered Interest Parity (CIP) no-arbitrage condition and cross-currency basis transmission into offshore equity flows.",
            "Mastery Standard: Quantify foreign-outflow valuation compression during sharp FX depreciation regimes and rotate systematically toward domestic high-dividend defensive assets.",
        ],
    },
    "m01_l05": {
        "title_en": "All-Weather Macro Regime & Multi-Asset Allocation",
        "summary_en": "Combines net liquidity impulses and VIX volatility regimes into a Markov state machine and builds a mechanically rebalanced all-weather multi-asset ETF portfolio.",
        "objectives_en": [
            "Core Concepts: Understand Markov macro regime-switching state machines linking liquidity impulses, inflation surprises, and volatility states.",
            "Mastery Standard: Construct a balanced multi-asset ETF portfolio (equities, long bonds, gold, commodities) with disciplined periodic rebalancing to reduce drawdown across cycles.",
        ],
    },
    # Module 02
    "m02_l01": {
        "title_en": "Limit Order Book Microstructure & Matching Engine",
        "summary_en": "Dissects continuous double-auction price-time priority matching, multi-level depth ladders, volume-weighted micro-price, and spoofing/iceberg order signatures.",
        "objectives_en": [
            "Core Concepts: Understand limit order book (LOB) continuous matching rules, bid-ask depth ladders, Kyle's Lambda, and volume-weighted Micro-Price.",
            "Mastery Standard: Detect deceptive depth spoofing and hidden iceberg liquidity in live order books while applying order-splitting discipline to contain slippage.",
        ],
    },
    "m02_l02": {
        "title_en": "Price Limits, T+1 Rules & Liquidity Droughts",
        "summary_en": "Contrasts T+1 and daily price-limit constraints against T+0 market-maker venues, modeling limit-down bid evaporation, lock-in risk, and position concentration caps.",
        "objectives_en": [
            "Core Concepts: Contrast T+1 settlement and daily price-limit boundaries against T+0 dealer-supported liquidity mechanics under stress.",
            "Mastery Standard: Enforce strict single-name position concentration limits (<= 20%) and eliminate premature averaging-down during consecutive limit-down liquidity freezes.",
        ],
    },
    "m02_l03": {
        "title_en": "Order Flow Imbalance (OFI) Short-Horizon Prediction",
        "summary_en": "Derives the Cont-Kukanov-Stoikov Order Flow Imbalance equation from top-of-book quote updates to forecast short-term mid-price jumps and filter fake breakouts.",
        "objectives_en": [
            "Core Concepts: Derive the single-step Cont-Kukanov-Stoikov Order Flow Imbalance (OFI) state transition from best-bid and best-ask queue changes.",
            "Mastery Standard: Combine multi-level order depth with Micro-Price skew to filter false intraday traps and validate genuine volume-price breakouts.",
        ],
    },
    "m02_l04": {
        "title_en": "Market Impact Cost & Almgren-Chriss Optimal Execution",
        "summary_en": "Separates permanent information leakage from temporary liquidity impact using the square-root impact law, Almgren-Chriss scheduling, and intraday U-shaped volume slicing.",
        "objectives_en": [
            "Core Concepts: Decompose large-order execution cost into permanent information impact and temporary liquidity depletion under the Almgren-Chriss framework.",
            "Mastery Standard: Apply intraday volume-curve order slicing (TWAP/VWAP) and strict no-averaging-down rules to minimize execution shortfall.",
        ],
    },
    "m02_l05": {
        "title_en": "Institutional Seat Flow & Leverage Diagnostics",
        "summary_en": "Evaluates margin-financing ratios, cross-border institutional flows, and post-close brokerage seat disclosures to distinguish institutional accumulation from crowded retail churn.",
        "objectives_en": [
            "Core Concepts: Build a multi-dimensional flow diagnostic combining cross-border net flows, margin-leverage share, and institutional versus retail brokerage seat footprints.",
            "Mastery Standard: Identify crowded short-term distribution setups where hot-money desks exit into retail inflows, avoiding next-day gap-down traps.",
        ],
    },
    # Module 03
    "m03_l01": {
        "title_en": "Three-Statement Reconciliation & Five-Factor DuPont",
        "summary_en": "Links income statement, balance sheet, and cash flow identities and applies five-factor DuPont decomposition to separate operating profitability from financial leverage.",
        "objectives_en": [
            "Core Concepts: Master the dynamic accounting linkages across the balance sheet, income statement, and cash-basis statement of cash flows.",
            "Mastery Standard: Diagnose leverage-inflated ROE illusions via five-factor DuPont analysis and flag accounting earnings unsupported by operating cash flow.",
        ],
    },
    "m03_l02": {
        "title_en": "Financial Fraud Detection & Beneish M-Score",
        "summary_en": "Applies the eight-variable Beneish M-Score forensic accounting model and cash-conversion red flags to screen out earnings manipulation before valuation.",
        "objectives_en": [
            "Core Concepts: Master the eight forensic ratios of the Beneish M-Score earnings-manipulation probability model and core balance-sheet red flags.",
            "Mastery Standard: Execute a rapid post-filing forensic audit and enforce hard veto rules against simultaneous high cash and high debt or abnormal receivables spikes.",
        ],
    },
    "m03_l03": {
        "title_en": "Economic Moats, ROIC & Value Creation Spreads",
        "summary_en": "Quantifies competitive advantage through the ROIC-minus-WACC Economic Value Added (EVA) spread and reinvestment rate dynamics.",
        "objectives_en": [
            "Core Concepts: Derive Return on Invested Capital (ROIC), Weighted Average Cost of Capital (WACC), and the Economic Value Added (EVA) value-creation equation.",
            "Mastery Standard: Distinguish capital-efficient high-ROIC compounders from growth businesses that destroy shareholder value whenever ROIC falls below WACC.",
        ],
    },
    "m03_l04": {
        "title_en": "Discounted Cash Flow (DCF) & Reverse Valuation",
        "summary_en": "Builds a two-stage Free Cash Flow to the Firm (FCFF) DCF engine with WACC/terminal-growth sensitivity grids and reverse-DCF market-implied expectations.",
        "objectives_en": [
            "Core Concepts: Structure a two-stage Discounted Cash Flow (DCF) model with explicit forecast horizons, Gordon Growth terminal value, and WACC sensitivity.",
            "Mastery Standard: Invert current share prices via Reverse DCF to extract market-implied growth assumptions and enforce a disciplined margin of safety.",
        ],
    },
    "m03_l05": {
        "title_en": "Relative Multiples & Cyclical Stock Inversion",
        "summary_en": "Maps PE, PB, PS, EV/EBITDA, and PEG applicability across business models and explains why deep cyclicals peak at low PE and trough at high or negative PE.",
        "objectives_en": [
            "Core Concepts: Establish a valuation-multiple decision tree defining when PE, PB, PS, EV/EBITDA, and PEG are valid or distorted.",
            "Mastery Standard: Apply counter-cyclical valuation logic to commodity and cyclical industries, avoiding peak-margin low-PE value traps.",
        ],
    },
    # Module 04
    "m04_l01": {
        "title_en": "Market Structure, Stage Analysis & Trend Breakouts",
        "summary_en": "Formalizes swing highs/lows, Break of Structure (BOS), Change of Character (CHoCH), and Stan Weinstein stage transitions for objective trend-following entries.",
        "objectives_en": [
            "Core Concepts: Define swing-high/swing-low market topology, Break of Structure (BOS), Change of Character (CHoCH), and multi-stage trend transitions.",
            "Mastery Standard: Replace lagging indicator guesswork with rule-based structural confirmation and strict invalidation stops.",
        ],
    },
    "m04_l02": {
        "title_en": "Institutional Order Blocks & Liquidity Sweeps",
        "summary_en": "Models supply/demand order blocks and stop-run liquidity sweeps to identify failed breakouts and high-reward reversal entries.",
        "objectives_en": [
            "Core Concepts: Understand institutional order blocks as unexecuted absorption zones and liquidity sweeps targeting clustered stop-loss orders.",
            "Mastery Standard: Recognize failed breakouts that close back inside resistance after sweeping stops, executing asymmetric risk-reward fade or retest entries.",
        ],
    },
    "m04_l03": {
        "title_en": "Quantitative Bottom Reversal Pattern Detection",
        "summary_en": "Encodes geometric symmetry tolerances for Double Bottom (W) and Wyckoff Spring reversals with right-side neckline volume confirmation.",
        "objectives_en": [
            "Core Concepts: Formulate strict geometric tolerance filters (e.g., 5% trough symmetry) for Double Bottom and Wyckoff Spring reversal structures.",
            "Mastery Standard: Avoid premature left-side knife-catching by requiring confirmed neckline breakouts or low-volume retests before entry.",
        ],
    },
    "m04_l04": {
        "title_en": "Bollinger Volatility Squeeze & Adaptive Momentum",
        "summary_en": "Combines Bollinger Bandwidth compression squeezes with Wilder RSI regime filters to capture post-consolidation trend expansions without lookahead bias.",
        "objectives_en": [
            "Core Concepts: Understand Bollinger Bandwidth volatility compression mechanics and why Wilder RSI remains overbought during persistent trends.",
            "Mastery Standard: Eliminate naive counter-trend shorting on RSI > 70 and trade volatility-expansion breakouts with causal, non-lookahead filters.",
        ],
    },
    "m04_l05": {
        "title_en": "Volume Profile, Value Area & Anchored VWAP",
        "summary_en": "Applies Auction Market Theory (VAH/VAL/POC) and event-anchored VWAP to map institutional cost basis and accumulation-versus-distribution shifts.",
        "objectives_en": [
            "Core Concepts: Master Auction Market Theory 70% Value Area (VAH/VAL), Point of Control (POC), and event-anchored VWAP (AVWAP) benchmarks.",
            "Mastery Standard: Differentiate single-peak bottom accumulation from upward cost-basis migration during distribution, avoiding counter-trend entries outside value.",
        ],
    },
    # Module 05
    "m05_l01": {
        "title_en": "Cross-Sectional Single-Factor Testing (Rank IC & IR)",
        "summary_en": "Implements MAD winsorization, cross-sectional Z-score standardization, industry/size OLS neutralization, Rank IC/ICIR significance tests, and quintile spread backtests.",
        "objectives_en": [
            "Core Concepts: Master the institutional factor preprocessing pipeline: MAD outlier clipping, cross-sectional Z-scoring, and industry/market-cap OLS neutralization.",
            "Mastery Standard: Build an end-to-end factor evaluation harness enforcing production thresholds (Rank IC > 0.03, ICIR > 0.50, t-stat > 2.0, monotonic quintiles).",
        ],
    },
    "m05_l02": {
        "title_en": "Fama-French & Barra Multi-Factor Risk Attribution",
        "summary_en": "Decomposes portfolio returns into style betas and idiosyncratic alpha using Fama-French five-factor regressions and Barra structured risk matrices.",
        "objectives_en": [
            "Core Concepts: Master Fama-French five-factor time-series OLS regressions and Barra-style cross-sectional risk decomposition.",
            "Mastery Standard: Audit fund or strategy track records to separate true idiosyncratic stock-selection alpha from unhedged small-cap or style-beta exposure.",
        ],
    },
    "m05_l03": {
        "title_en": "Cointegration Testing & Statistical Arbitrage Pairs",
        "summary_en": "Applies Engle-Granger cointegration, Augmented Dickey-Fuller stationarity tests, and Ornstein-Uhlenbeck half-life estimation to build mean-reverting pairs strategies.",
        "objectives_en": [
            "Core Concepts: Distinguish spurious price correlation from true long-run cointegration and estimate Ornstein-Uhlenbeck mean-reversion half-lives.",
            "Mastery Standard: Parameterize Z-score entry/exit bands and hard 3.5-sigma structural-break stop-losses to prevent ruin when pair relationships break.",
        ],
    },
    "m05_l04": {
        "title_en": "Machine Learning Factor Synthesis & Purged CV",
        "summary_en": "Combines nonlinear tree ensembles with Triple-Barrier labeling and Purged Walk-Forward Cross-Validation to prevent temporal label leakage and overfitting.",
        "objectives_en": [
            "Core Concepts: Apply Triple-Barrier labeling and Purged Walk-Forward Cross-Validation to combine nonlinear alpha signals without temporal leakage.",
            "Mastery Standard: Detect and eliminate overlapping-horizon leakage and lookahead feature contamination in financial machine learning pipelines.",
        ],
    },
    "m05_l05": {
        "title_en": "Cross-Sectional & Time-Series Dual Momentum",
        "summary_en": "Constructs 12-1 cross-sectional momentum portfolios protected by time-series trend filters to mitigate severe bear-market rebound momentum crashes.",
        "objectives_en": [
            "Core Concepts: Implement 12-1 cross-sectional momentum (CSMOM) excluding short-term reversal and diagnose momentum crash convexity in bear rebounds.",
            "Mastery Standard: Validate via backtest how pairing cross-sectional selection with an absolute time-series trend filter cuts maximum drawdown substantially.",
        ],
    },
    # Module 06
    "m06_l01": {
        "title_en": "Markowitz Mean-Variance Portfolio Optimization",
        "summary_en": "Derives the quadratic efficient frontier, examines sample-covariance estimation error, and applies shrinkage and weight constraints for out-of-sample stability.",
        "objectives_en": [
            "Core Concepts: Derive the Markowitz Mean-Variance Optimization (MVO) quadratic program and trace the tangency Sharpe-maximizing frontier.",
            "Mastery Standard: Mitigate covariance estimation noise and corner-solution instability through Ledoit-Wolf shrinkage and explicit weight bounds.",
        ],
    },
    "m06_l02": {
        "title_en": "Risk Parity & Equal Risk Contribution Models",
        "summary_en": "Applies Euler's homogeneous function theorem to compute marginal and total risk contributions, solving for equal-risk-budget portfolios without fragile return forecasts.",
        "objectives_en": [
            "Core Concepts: Derive Marginal Risk Contribution (MRC) and Total Risk Contribution (TRC) via Euler's theorem for portfolio volatility.",
            "Mastery Standard: Prove quantitatively why traditional 60/40 portfolios concentrate ~90% of variance in equities and solve numerically for exact Risk Parity weights.",
        ],
    },
    "m06_l03": {
        "title_en": "Kelly Criterion, Volatility Drag & Risk of Ruin",
        "summary_en": "Derives discrete and continuous-time Kelly sizing, quantifies volatility drag (g = mu - 0.5*sigma^2), and proves why fractional half-Kelly preserves 75% growth with 75% lower variance.",
        "objectives_en": [
            "Core Concepts: Derive the discrete and continuous geometric growth rate parabola g(f) and identify the over-betting ruin boundary at f > 2f*.",
            "Mastery Standard: Enforce fractional half-Kelly (0.5f*) or fixed-risk sizing caps to buffer parameter estimation error and sharply cut drawdown risk.",
        ],
    },
    "m06_l04": {
        "title_en": "Tail Risk (CVaR) & High-Water-Mark Circuit Breakers",
        "summary_en": "Contrasts Gaussian VaR against coherent Expected Shortfall (CVaR) under fat-tailed returns and implements tiered high-water-mark drawdown deleveraging rules.",
        "objectives_en": [
            "Core Concepts: Model power-law fat-tailed return distributions and derive Conditional Value at Risk (CVaR / Expected Shortfall) as a coherent tail measure.",
            "Mastery Standard: Demonstrate how Gaussian VaR severely understates crash risk and enforce automated tiered drawdown deleveraging thresholds.",
        ],
    },
    "m06_l05": {
        "title_en": "Black Swan Defense & Antifragile Barbell Sizing",
        "summary_en": "Uses Extreme Value Theory (Peaks-Over-Threshold) and Taleb's barbell portfolio (safe short-duration bills plus convex tail hedges) to benefit from volatility spikes.",
        "objectives_en": [
            "Core Concepts: Apply Extreme Value Theory (EVT) Peaks-Over-Threshold modeling to tail losses and design convex barbell allocations.",
            "Mastery Standard: Move beyond linear mean-variance assumptions by pairing capital-preserving T-bills with asymmetric convex payoffs for crisis resilience.",
        ],
    },
    # Module 07
    "m07_l01": {
        "title_en": "Prospect Theory & Overcoming the Disposition Effect",
        "summary_en": "Models Kahneman-Tversky's asymmetric S-shaped value function to explain premature profit-taking and refusal to cut losses, mitigated by automated OCO stop orders.",
        "objectives_en": [
            "Core Concepts: Master Kahneman-Tversky Prospect Theory's S-shaped value function (concave in gains, convex in losses) and loss aversion coefficient lambda.",
            "Mastery Standard: Eliminate the disposition effect by pairing every entry with pre-committed stop-loss and take-profit conditional orders that cannot be widened.",
        ],
    },
    "m07_l02": {
        "title_en": "Pre-Trade Checklists & Tilt Cooldown State Machines",
        "summary_en": "Prevents emotional revenge trading after consecutive losses via an aviation-style pre-trade verification gate and a deterministic COOLDOWN / HALTED finite state machine.",
        "objectives_en": [
            "Core Concepts: Understand emotional tilt after losing streaks and model behavioral execution controls as a deterministic finite state machine.",
            "Mastery Standard: Enforce consecutive-loss cooldowns and daily drawdown halts (e.g., 5% daily loss lock) to stop revenge-trading blowups.",
        ],
    },
    "m07_l03": {
        "title_en": "Trade Journaling & Bayesian Post-Mortem Attribution",
        "summary_en": "Separates process quality from outcome luck via Mauboussin's 2x2 matrix and updates strategy edge estimates continuously using Beta-Binomial Bayesian inference.",
        "objectives_en": [
            "Core Concepts: Apply Mauboussin's Process-versus-Outcome attribution matrix and Beta-Binomial Bayesian updating to live trade logs.",
            "Mastery Standard: Distinguish lucky rule-breaking wins from repeatable process skill and detect true strategy edge decay statistically.",
        ],
    },
    "m07_l04": {
        "title_en": "Probabilistic Thinking & Positive-Expectancy Systems",
        "summary_en": "Reframes trading from single-trade prediction into repeated positive-expectancy sampling governed by expectancy thresholds and the Law of Large Numbers.",
        "objectives_en": [
            "Core Concepts: Formulate probabilistic trade admission gates based on risk-unit expectancy E = p*b - (1-p) and sample-size convergence.",
            "Mastery Standard: Detach execution discipline from single-trade randomness and evaluate strategy validity over statistically meaningful trade series.",
        ],
    },
    # Module 08
    "m08_l01": {
        "title_en": "Black-Scholes-Merton Pricing & Protective Puts",
        "summary_en": "Derives the Black-Scholes-Merton PDE and Put-Call Parity via no-arbitrage replication, and applies Protective Put hedging to cap equity portfolio tail losses.",
        "objectives_en": [
            "Core Concepts: Understand Ito's Lemma replication behind the Black-Scholes-Merton PDE and exact Put-Call Parity no-arbitrage bounds.",
            "Mastery Standard: Detect parity conversion/reversal mispricings and structure cost-effective Protective Put insurance for core equity portfolios.",
        ],
    },
    "m08_l02": {
        "title_en": "Option Greeks, Dynamic Delta Hedging & Covered Calls",
        "summary_en": "Computes analytical Delta, Gamma, Vega, Theta, and Rho sensitivities to manage dynamic delta-neutral books and harvest theta systematically via Covered Calls.",
        "objectives_en": [
            "Core Concepts: Derive the option Greeks matrix (Delta, Gamma, Vega, Theta, Rho) and the Gamma-Theta P&L trade-off under realized versus implied volatility.",
            "Mastery Standard: Manage asymmetric buyer/seller risk profiles and execute Covered Call yield-enhancement or delta-hedging rebalance rules.",
        ],
    },
    "m08_l03": {
        "title_en": "Multi-Leg Option Spreads & Earnings IV Crush Traps",
        "summary_en": "Constructs vertical spreads, straddles, and iron condors while modeling post-earnings implied volatility collapse (IV Crush) that destroys naive long-option bets.",
        "objectives_en": [
            "Core Concepts: Analyze payoff surfaces and Greeks of vertical spreads, long straddles, and iron condors across volatility regimes.",
            "Mastery Standard: Select volatility-appropriate multi-leg structures and avoid buying overpriced pre-earnings far-OTM options exposed to severe IV Crush.",
        ],
    },
    "m08_l04": {
        "title_en": "Implied Volatility Skew & VIX Regime Diagnostics",
        "summary_en": "Inverts Black-Scholes via Newton-Raphson to map volatility smiles and crash skew, and interprets model-free VIX levels and term structure for regime timing.",
        "objectives_en": [
            "Core Concepts: Solve implied volatility numerically via Newton-Raphson, map negative crash skew, and understand model-free VIX variance-swap construction.",
            "Mastery Standard: Use VIX term-structure inversion (backwardation) and extreme complacency (<13) versus panic (>35) readings to calibrate portfolio hedges.",
        ],
    },
    # Module 09
    "m09_l01": {
        "title_en": "Cash Merger Arbitrage & Implied Deal-Break Probability",
        "summary_en": "Models cash tender-offer arbitrage spreads, extracts market-implied deal-completion probabilities, and sizes asymmetric event-driven positions safely.",
        "objectives_en": [
            "Core Concepts: Derive cash merger-arbitrage annualized spread yields and the market-implied deal-break probability equation.",
            "Mastery Standard: Quantify asymmetric downside in failed deals, compute exact net spread after borrow/funding costs, and cap single-deal sizing.",
        ],
    },
    "m09_l02": {
        "title_en": "Convertible Bond Pricing & Double-Low Rotation",
        "summary_en": "Values convertible bonds as a bond floor plus embedded call option with downward reset clauses, and tests systematic Double-Low (price + conversion premium) rotation.",
        "objectives_en": [
            "Core Concepts: Decompose convertible bonds into pure-bond downside protection, embedded equity call optionality, and conversion-price reset mechanics.",
            "Mastery Standard: Implement a systematic equal-weight Double-Low convertible rotation screen with liquidity, credit, and forced-redemption filters.",
        ],
    },
    "m09_l03": {
        "title_en": "Index Reconstitution & Passive-Flow Arbitrage",
        "summary_en": "Quantifies predictable passive-ETF demand spikes around CSI 300 / S&P 500 reconstitution dates and enforces disciplined pre-effective-date liquidity exits.",
        "objectives_en": [
            "Core Concepts: Understand mechanical index addition/deletion schedules and price-insensitive closing-auction demand from passive index funds.",
            "Mastery Standard: Measure days-to-cover passive inflow impact and execute disciplined exits into peak pre-effective-date demand rather than holding past inclusion.",
        ],
    },
    "m09_l04": {
        "title_en": "Corporate Spinoffs & Net-Net Deep Value Arbitrage",
        "summary_en": "Exploits forced institutional index selling in corporate spinoffs and screens Graham Net-Net working-capital discounts for deep-bear-market asymmetric value.",
        "objectives_en": [
            "Core Concepts: Understand mandate-driven institutional forced selling during corporate spinoffs and Graham's Net Current Asset Value (NCAV) liquidation floor.",
            "Mastery Standard: Screen diversified baskets of net-cash or spinoff dislocations with clear catalyst monitoring and strict single-position caps.",
        ],
    },
    # Module 10
    "m10_l01": {
        "title_en": "Backtest Lookahead & Survivorship Bias Audits",
        "summary_en": "Builds static AST scanners for future-peeking code bugs, enforces causal signal[t-1] * return[t] execution, and evaluates overfitting via Deflated Sharpe Ratio (DSR).",
        "objectives_en": [
            "Core Concepts: Identify the three fatal backtesting biases—lookahead bias, survivorship bias, and multiple-testing overfitting (Deflated Sharpe Ratio).",
            "Mastery Standard: Audit backtest pipelines to guarantee decision timestamps strictly lag publication timestamps and pass automated AST leakage checks.",
        ],
    },
    "m10_l02": {
        "title_en": "Realistic Slippage, Fee & Microstructure Matching Sim",
        "summary_en": "Simulates exchange minimum commissions, stamp duty, square-root impact slippage, and bar-volume participation caps to expose turnover-fragile paper alpha.",
        "objectives_en": [
            "Core Concepts: Model limit-order queue fills, tiered exchange fees/taxes, square-root market impact, and bar-volume participation limits (e.g., <= 10%).",
            "Mastery Standard: Stress-test high-turnover strategies under realistic friction to verify whether net post-cost Sharpe remains viable.",
        ],
    },
    "m10_l03": {
        "title_en": "Price Adjustment Algorithms & Point-in-Time Data Pipelines",
        "summary_en": "Derives cumulative backward-adjustment factors for splits and dividends and designs bi-temporal Point-in-Time (PIT) databases immune to restatement lookahead.",
        "objectives_en": [
            "Core Concepts: Derive exact cumulative backward-adjustment factors for splits/dividends and bi-temporal Point-in-Time (PIT) schema design.",
            "Mastery Standard: Build reproducible time-series data pipelines that serve only historical snapshots actually knowable on each backtest date.",
        ],
    },
    "m10_l04": {
        "title_en": "Live Pre-Trade Risk Gateway & Kill-Switch Architecture",
        "summary_en": "Implements an order-lifecycle Finite State Machine (FSM), Cancel-on-Disconnect (COD), four-layer pre-trade risk sentinels, and an atomic production Kill Switch.",
        "objectives_en": [
            "Core Concepts: Design deterministic order-lifecycle Finite State Machines (FSM), absorbing terminal states, and Cancel-on-Disconnect safeguards.",
            "Mastery Standard: Architect a physically isolated pre-trade risk gateway with fat-finger caps, position/rate limits, and an immediate global Kill Switch.",
        ],
    },
}
