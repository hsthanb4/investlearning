#!/usr/bin/env python3
"""
Build real public Federal Reserve (FRED) historical datasets for the
InvestLearning Quant Research & Historical Crisis Lab.

Data Policy:
- 100% legitimate, publicly redistributable St. Louis Fed (FRED) CSV endpoints.
- Zero commercial scraping, zero fabricated or synthetic market prices.
- Strictly causal weekly alignment (each Wednesday observation uses only
  values dated <= that Wednesday within a bounded lookback window).

Outputs:
- web/data/macro-history.json
- web/data/crisis-episodes.json
"""

from __future__ import annotations

import bisect
import csv
import datetime as dt
import io
import json
import math
import os
import shutil
import subprocess
import urllib.request
from typing import Dict, List, Optional, Sequence, Tuple

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MACRO_OUT = os.path.join(ROOT_DIR, "web", "data", "macro-history.json")
CRISIS_OUT = os.path.join(ROOT_DIR, "web", "data", "crisis-episodes.json")

START_DATE = "2007-01-01"
FRED_BASE_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv"

SERIES_META = {
    "WALCL": {
        "name": "Federal Reserve Total Assets",
        "units": "Millions USD (converted to Billions USD)",
        "required": True,
        "min_rows": 800,
    },
    "WTREGEN": {
        "name": "U.S. Treasury General Account (TGA)",
        "units": "Millions USD (converted to Billions USD)",
        "required": True,
        "min_rows": 800,
    },
    "RRPONTSYD": {
        "name": "Overnight Reverse Repurchase Agreements (ON RRP)",
        "units": "Billions USD",
        "required": True,
        "min_rows": 1000,
    },
    "DGS10": {
        "name": "10-Year Treasury Constant Maturity Rate",
        "units": "Percent",
        "required": True,
        "min_rows": 3500,
    },
    "DGS2": {
        "name": "2-Year Treasury Constant Maturity Rate",
        "units": "Percent",
        "required": True,
        "min_rows": 3500,
    },
    "VIXCLS": {
        "name": "CBOE Volatility Index (VIX)",
        "units": "Index",
        "required": True,
        "min_rows": 3500,
    },
    "BAA10Y": {
        "name": "Moody's Seasoned Baa Corporate Bond Spread vs 10Y Treasury",
        "units": "Percent",
        "required": True,
        "min_rows": 3500,
    },
    "BAMLH0A0HYM2": {
        "name": "ICE BofA US High Yield Index Option-Adjusted Spread",
        "units": "Percent (rolling public FRED window)",
        "required": False,
        "min_rows": 250,
    },
    "NASDAQCOM": {
        "name": "NASDAQ Composite Index",
        "units": "Index",
        "required": True,
        "min_rows": 3500,
    },
    "DTWEXBGS": {
        "name": "Nominal Broad U.S. Dollar Index",
        "units": "Index (Jan 2006 = 100)",
        "required": True,
        "min_rows": 3500,
    },
    "SP500": {
        "name": "S&P 500 Index",
        "units": "Index (10-year public FRED window)",
        "required": False,
        "min_rows": 1500,
    },
}

EPISODE_SPECS = [
    {
        "id": "episode_a",
        "masked_title_en": "Episode A",
        "masked_title_zh": "匿名周期 A",
        "masked_subtitle_en": "Scenario I · Macro Credit & Equity Stress",
        "masked_subtitle_zh": "场景 I · 宏观信用与权益波动周期",
        "start": "2007-06-06",
        "end": "2009-12-30",
        "reveal": {
            "title_en": "2007-2009 Global Financial Crisis",
            "title_zh": "2007-2009 全球金融危机",
            "period_label": "Jun 2007 - Dec 2009",
            "summary_en": (
                "Subprime mortgage losses cascaded into wholesale funding freezes and the Lehman Brothers "
                "collapse. Corporate Baa spreads surged past 6%, VIX topped 70, and the NASDAQ fell over 50% "
                "before the Federal Reserve doubled its balance sheet via QE1 in late 2008."
            ),
            "summary_zh": (
                "次贷违约演化为银行间批发融资冻结与雷曼破产。Baa 信用利差突破 6%、VIX 飙升逾 70、"
                "纳斯达克最大回撤超过 50%，直至美联储在 2008 年底启动 QE1 将资产负债表翻倍后市场逐步见底。"
            ),
            "key_lessons_en": [
                "Credit spreads (Baa-10Y) widened months before equity liquidation accelerated.",
                "Yield curve re-steepening from inversion often coincides with recession onset rather than safety.",
                "Sizing down during volatility regime breaks preserves capital to re-enter once Fed liquidity expands.",
            ],
            "key_lessons_zh": [
                "信用利差（Baa-10Y）往往在权益流动性踩踏爆发前数月便已系统性走阔。",
                "收益率曲线从倒挂重新陡峭化（牛陡）常伴随衰退落地，而非风险解除。",
                "在波动率体制切换初期主动降仓，才能在美联储扩表拐点保有再配置本金。",
            ],
        },
    },
    {
        "id": "episode_b",
        "masked_title_en": "Episode B",
        "masked_title_zh": "匿名周期 B",
        "masked_subtitle_en": "Scenario II · Balance Sheet Runoff & Vol Shock",
        "masked_subtitle_zh": "场景 II · 缩表与波动率冲击周期",
        "start": "2017-10-04",
        "end": "2019-10-02",
        "reveal": {
            "title_en": "2018 Quantitative Tightening & Volmageddon Cycle",
            "title_zh": "2018 缩表紧缩与波动率冲击周期",
            "period_label": "Oct 2017 - Oct 2019",
            "summary_en": (
                "As the Federal Reserve accelerated Quantitative Tightening and raised rates toward 2.5%, "
                "low-volatility complacency broke in February 2018 and culminated in a sharp Q4 2018 drawdown "
                "until the January 2019 policy pivot and August 2019 yield curve inversion."
            ),
            "summary_zh": (
                "美联储加速缩表并将利率推升至 2.5% 区间，2018 年 2 月低波策略踩踏后，四季度在净流动性"
                "收缩与紧缩预期下爆发深幅回撤，直至 2019 年初政策转向与 8 月收益率曲线倒挂。"
            ),
            "key_lessons_en": [
                "Sustained negative net liquidity impulse creates fragile air pockets even during solid earnings.",
                "Chasing rebounds right after a volatility spike increases turnover drag without improving Sharpe.",
                "Flattening 10Y-2Y spreads narrowed the margin of safety well ahead of Q4 2018.",
            ],
            "key_lessons_zh": [
                "即使企业盈利尚可，持续为负的净流动性脉冲也会在市场中制造脆弱的流动性真空。",
                "波动率飙升后的频繁追涨杀跌会放大换手损耗，但并不提升风险调整收益。",
                "10Y-2Y 利差持续收窄在 2018 年四季度下跌前便已给出安全边际收缩信号。",
            ],
        },
    },
    {
        "id": "episode_c",
        "masked_title_en": "Episode C",
        "masked_title_zh": "匿名周期 C",
        "masked_subtitle_en": "Scenario III · Exogenous Shock & Policy Surge",
        "masked_subtitle_zh": "场景 III · 外生冲击与流动性剧烈扩张",
        "start": "2019-09-04",
        "end": "2021-09-01",
        "reveal": {
            "title_en": "2020 Pandemic Crash & Historic QE Surge",
            "title_zh": "2020 疫情闪崩与史诗级 QE 扩张",
            "period_label": "Sep 2019 - Sep 2021",
            "summary_en": (
                "An exogenous global shutdown triggered one of the fastest 30% equity drawdowns on record "
                "with VIX above 75. The Federal Reserve injected nearly $3 trillion of net liquidity within "
                "months, propelling an extraordinary multi-quarter equity rally."
            ),
            "summary_zh": (
                "全球疫情停摆引发史上最快的 30% 级权益闪崩，VIX 冲破 75。随后美联储在数月内注入近 3 万亿"
                "美元净流动性，推动风险资产进入剧烈的单边修复与扩张周期。"
            ),
            "key_lessons_en": [
                "Extreme VIX spikes paired with massive positive Fed liquidity impulses behave differently from prolonged credit crunches.",
                "Panic capitulation into cash without a re-entry rule causes severe opportunity cost during V-shaped recoveries.",
                "Distinguishing liquidity-starved bear markets from policy-flooded inflections is critical.",
            ],
            "key_lessons_zh": [
                "伴随史诗级正向净流动性脉冲的 VIX 尖峰，与漫长信用出清熊市具有截然不同的演化路径。",
                "在恐慌底部清仓却缺乏再入场规则，会在 V 型修复中承受巨大的踏空成本。",
                "区分“流动性抽水型熊市”与“政策洪峰拐点”是宏观择时的核心。",
            ],
        },
    },
    {
        "id": "episode_d",
        "masked_title_en": "Episode D",
        "masked_title_zh": "匿名周期 D",
        "masked_subtitle_en": "Scenario IV · Rate Shock & Curve Inversion",
        "masked_subtitle_zh": "场景 IV · 激进加息与深度倒挂周期",
        "start": "2021-10-06",
        "end": "2023-10-04",
        "reveal": {
            "title_en": "2022-2023 Federal Reserve Rate Hike Bear Market",
            "title_zh": "2022-2023 美联储激进加息熊市",
            "period_label": "Oct 2021 - Oct 2023",
            "summary_en": (
                "Four-decade-high inflation forced the fastest rate hiking cycle since 1980. Quantitative "
                "Tightening plus $2T+ parked in ON RRP drained net liquidity, inverting 10Y-2Y beyond -100 bps "
                "and compressing long-duration growth multiples by more than 30%."
            ),
            "summary_zh": (
                "四十年高通胀迫使美联储启动 1980 年以来最陡峭的加息周期。缩表叠加逾 2 万亿美元资金沉淀在"
                "ON RRP 中抽干净流动性，10Y-2Y 倒挂突破 -100 bps，长久期成长资产估值大幅压缩超 30%。"
            ),
            "key_lessons_en": [
                "Rising 2Y Treasury yields create a real cash hurdle rate while compressing equity duration.",
                "ON RRP absorption drains bank reserves even before headline Fed assets decline rapidly.",
                "High-conviction holding through a slow 12-month bleed tests loss-aversion far more than a 4-week crash.",
            ],
            "key_lessons_zh": [
                "2 年期美债收益率快速抬升，一方面提供可观无风险现金收益，一方面压制高久期资产估值。",
                "即便美联储总资产尚未大幅下降，ON RRP 虹吸也会提前抽离银行体系净流动性。",
                "长达 12 个月的阴跌熊市比 4 周闪崩更能暴露处置效应与扛单心理。",
            ],
        },
    },
]


def fetch_fred_csv(series_id: str) -> List[Tuple[str, float]]:
    """Fetch official FRED CSV observations from START_DATE onward."""
    url = f"{FRED_BASE_URL}?id={series_id}&cosd={START_DATE}"
    text = _download_text(url)
    reader = csv.reader(io.StringIO(text))
    header = next(reader, None)
    if not header or len(header) < 2:
        raise RuntimeError(f"Malformed CSV header for {series_id}: {header}")

    rows: List[Tuple[str, float]] = []
    for row in reader:
        if len(row) < 2:
            continue
        raw_date, raw_val = row[0].strip(), row[1].strip()
        if raw_val in ("", ".", "NA"):
            continue
        val = float(raw_val)
        if not math.isfinite(val):
            continue
        rows.append((raw_date, val))
    return rows


def _download_text(url: str) -> str:
    """Download public FRED CSV via curl -4 (with urllib fallback)."""
    if shutil.which("curl"):
        proc = subprocess.run(
            ["curl", "-4", "-sS", "--fail", "--retry", "3", "--retry-delay", "2", "--max-time", "30", url],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout:
            return proc.stdout
        raise RuntimeError(f"curl failed ({proc.returncode}) for {url}: {proc.stderr.strip()}")

    with urllib.request.urlopen(url, timeout=30) as resp:
        return resp.read().decode("utf-8")


def parse_ymd(date_str: str) -> dt.date:
    return dt.date.fromisoformat(date_str)


class CausalSeriesIndex:
    """Causal as-of lookup index (strictly <= target date, within max_lag_days)."""

    def __init__(self, rows: Sequence[Tuple[str, float]]) -> None:
        self.dates = [parse_ymd(d) for d, _ in rows]
        self.date_strs = [d for d, _ in rows]
        self.values = [v for _, v in rows]

    def asof(self, target: dt.date, max_lag_days: int = 10) -> Optional[float]:
        idx = bisect.bisect_right(self.dates, target) - 1
        if idx < 0:
            return None
        if (target - self.dates[idx]).days > max_lag_days:
            return None
        return self.values[idx]


def compute_percentile(values: Sequence[float], target: float) -> float:
    """Midpoint empirical percentile rank in [0, 100]."""
    valid = [v for v in values if v is not None and math.isfinite(v)]
    if not valid:
        raise ValueError("Cannot compute percentile of empty series")
    less = sum(1 for v in valid if v < target)
    equal = sum(1 for v in valid if v == target)
    return round(((less + 0.5 * equal) / len(valid)) * 100.0, 1)


def compute_window_percentiles(
    rows: Sequence[dict], key: str, idx: int
) -> Dict[str, Optional[float]]:
    val = rows[idx].get(key)
    if val is None:
        return {"value": None, "p5y": None, "p10y": None, "pAll": None, "nAll": 0}
    hist = [r.get(key) for r in rows[: idx + 1] if r.get(key) is not None]
    w5 = [r.get(key) for r in rows[max(0, idx - 259) : idx + 1] if r.get(key) is not None]
    w10 = [r.get(key) for r in rows[max(0, idx - 519) : idx + 1] if r.get(key) is not None]
    return {
        "value": val,
        "p5y": compute_percentile(w5, val) if len(w5) >= 26 else None,
        "p10y": compute_percentile(w10, val) if len(w10) >= 260 else None,
        "pAll": compute_percentile(hist, val) if hist else None,
        "nAll": len(hist),
    }


def forward_stats(rows: Sequence[dict], idx: int, h_short: int = 13, h_long: int = 26) -> dict:
    p0 = rows[idx]["ndx"]
    p_short = rows[idx + h_short]["ndx"]
    p_long = rows[idx + h_long]["ndx"]
    fwd_3m = ((p_short / p0) - 1.0) * 100.0
    fwd_6m = ((p_long / p0) - 1.0) * 100.0

    window = [rows[k]["ndx"] for k in range(idx, idx + h_long + 1)]
    peak = window[0]
    max_dd = 0.0
    weekly_rets = []
    for k in range(1, len(window)):
        if window[k] > peak:
            peak = window[k]
        dd = (window[k] - peak) / peak
        if dd < max_dd:
            max_dd = dd
        weekly_rets.append((window[k] - window[k - 1]) / window[k - 1])

    mean_r = sum(weekly_rets) / len(weekly_rets)
    var_r = sum((r - mean_r) ** 2 for r in weekly_rets) / len(weekly_rets)
    ann_vol = math.sqrt(var_r * 52.0) * 100.0

    return {
        "fwd_3m_return_pct": round(fwd_3m, 2),
        "fwd_6m_return_pct": round(fwd_6m, 2),
        "fwd_6m_max_drawdown_pct": round(max_dd * 100.0, 2),
        "fwd_6m_ann_vol_pct": round(ann_vol, 2),
    }


def find_similar_regimes(
    rows: Sequence[dict],
    target_idx: int,
    top_k: int = 3,
    min_gap_weeks: int = 52,
    horizon_long: int = 26,
    features: Tuple[str, ...] = ("nl4w", "yc", "vix", "cs"),
) -> List[dict]:
    """Z-score RMS Euclidean similarity matching with temporal separation."""
    stats = {}
    for feat in features:
        vals = [r[feat] for r in rows if r.get(feat) is not None]
        mean = sum(vals) / len(vals)
        std = math.sqrt(sum((v - mean) ** 2 for v in vals) / len(vals))
        stats[feat] = (mean, std if std > 1e-12 else 1.0)

    target = rows[target_idx]
    candidates = []
    for i, row in enumerate(rows):
        if abs(i - target_idx) < min_gap_weeks:
            continue
        if i + horizon_long >= len(rows):
            continue
        sq_sum = 0.0
        for feat in features:
            mean, std = stats[feat]
            z_t = (target[feat] - mean) / std
            z_i = (row[feat] - mean) / std
            sq_sum += (z_t - z_i) ** 2
        rms_dist = math.sqrt(sq_sum / len(features))
        sim_pct = 100.0 / (1.0 + rms_dist)
        candidates.append((rms_dist, sim_pct, i))

    candidates.sort(key=lambda item: item[0])
    chosen: List[dict] = []
    chosen_indices: List[int] = []
    for rms_dist, sim_pct, idx in candidates:
        if any(abs(idx - prev) < min_gap_weeks for prev in chosen_indices):
            continue
        chosen_indices.append(idx)
        r = rows[idx]
        chosen.append(
            {
                "index": idx,
                "date": r["d"],
                "similarity_pct": round(sim_pct, 1),
                "rms_z_distance": round(rms_dist, 3),
                "snapshot": {
                    "nl": r["nl"],
                    "nl4w": r["nl4w"],
                    "yc": r["yc"],
                    "vix": r["vix"],
                    "cs": r["cs"],
                    "ndx": r["ndx"],
                },
                "historical_outcomes": forward_stats(rows, idx, 13, horizon_long),
            }
        )
        if len(chosen) >= top_k:
            break
    return chosen


def align_weekly_history(raw: Dict[str, List[Tuple[str, float]]]) -> List[dict]:
    """Align all FRED series strictly causally on WALCL Wednesday reporting dates."""
    walcl_rows = raw["WALCL"]
    idx_map = {sid: CausalSeriesIndex(rows) for sid, rows in raw.items()}

    aligned: List[dict] = []
    for date_str, walcl_m in walcl_rows:
        d = parse_ymd(date_str)
        tga_m = idx_map["WTREGEN"].asof(d, max_lag_days=10)
        dgs10 = idx_map["DGS10"].asof(d, max_lag_days=10)
        dgs2 = idx_map["DGS2"].asof(d, max_lag_days=10)
        vix = idx_map["VIXCLS"].asof(d, max_lag_days=10)
        cs = idx_map["BAA10Y"].asof(d, max_lag_days=10)
        ndx = idx_map["NASDAQCOM"].asof(d, max_lag_days=10)

        if None in (tga_m, dgs10, dgs2, vix, cs, ndx):
            continue

        # ON RRP facility was intermittent/zero prior to late 2013; use causal reading if active within 10d, else 0.0
        rrp_b = idx_map["RRPONTSYD"].asof(d, max_lag_days=10)
        if rrp_b is None:
            rrp_b = 0.0

        walcl_b = walcl_m / 1000.0
        tga_b = tga_m / 1000.0
        net_liq_b = walcl_b - tga_b - rrp_b

        hy = idx_map["BAMLH0A0HYM2"].asof(d, max_lag_days=10) if "BAMLH0A0HYM2" in idx_map else None
        dxy = idx_map["DTWEXBGS"].asof(d, max_lag_days=14) if "DTWEXBGS" in idx_map else None
        sp500 = idx_map["SP500"].asof(d, max_lag_days=10) if "SP500" in idx_map else None

        aligned.append(
            {
                "d": date_str,
                "nl": round(net_liq_b, 1),
                "nl4w": 0.0,  # populated in second pass
                "walcl": round(walcl_b, 1),
                "tga": round(tga_b, 1),
                "rrp": round(rrp_b, 1),
                "yc": round((dgs10 - dgs2) * 100.0, 1),
                "y10": round(dgs10, 2),
                "y2": round(dgs2, 2),
                "vix": round(vix, 2),
                "cs": round(cs, 2),
                "hy": round(hy, 2) if hy is not None else None,
                "dxy": round(dxy, 2) if dxy is not None else None,
                "ndx": round(ndx, 2),
                "sp500": round(sp500, 2) if sp500 is not None else None,
            }
        )

    for i in range(len(aligned)):
        if i >= 4 and aligned[i - 4]["nl"] > 0:
            aligned[i]["nl4w"] = round(
                ((aligned[i]["nl"] - aligned[i - 4]["nl"]) / aligned[i - 4]["nl"]) * 100.0, 2
            )

    return aligned


def build_crisis_episodes(aligned: Sequence[dict]) -> List[dict]:
    episodes = []
    for spec in EPISODE_SPECS:
        slice_rows = [r for r in aligned if spec["start"] <= r["d"] <= spec["end"]]
        if len(slice_rows) < 60:
            raise RuntimeError(
                f"Episode {spec['id']} ({spec['start']}..{spec['end']}) has too few rows: {len(slice_rows)}"
            )
        base_price = slice_rows[0]["ndx"]
        steps = []
        for idx, r in enumerate(slice_rows):
            steps.append(
                {
                    "w": idx,
                    "d": r["d"],
                    "p": round((r["ndx"] / base_price) * 100.0, 3),
                    "raw_ndx": r["ndx"],
                    "nl": r["nl"],
                    "nl4w": r["nl4w"],
                    "yc": r["yc"],
                    "y2": r["y2"],
                    "vix": r["vix"],
                    "cs": r["cs"],
                }
            )

        peak = steps[0]["p"]
        max_dd = 0.0
        for st in steps:
            if st["p"] > peak:
                peak = st["p"]
            dd = (st["p"] - peak) / peak
            if dd < max_dd:
                max_dd = dd

        episodes.append(
            {
                "id": spec["id"],
                "masked_title_en": spec["masked_title_en"],
                "masked_title_zh": spec["masked_title_zh"],
                "masked_subtitle_en": spec["masked_subtitle_en"],
                "masked_subtitle_zh": spec["masked_subtitle_zh"],
                "weeks_count": len(steps),
                "benchmark_return_pct": round(((steps[-1]["p"] / steps[0]["p"]) - 1.0) * 100.0, 2),
                "benchmark_max_drawdown_pct": round(max_dd * 100.0, 2),
                "reveal": {
                    **spec["reveal"],
                    "start_date": steps[0]["d"],
                    "end_date": steps[-1]["d"],
                    "start_ndx": steps[0]["raw_ndx"],
                    "end_ndx": steps[-1]["raw_ndx"],
                },
                "steps": steps,
            }
        )
    return episodes


def main() -> None:
    now_utc = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    print(f"[{now_utc}] Fetching official FRED CSV series since {START_DATE}...")

    raw: Dict[str, List[Tuple[str, float]]] = {}
    series_audit: Dict[str, dict] = {}

    for sid, meta in SERIES_META.items():
        rows = fetch_fred_csv(sid)
        if len(rows) < meta["min_rows"]:
            msg = f"Series {sid} returned only {len(rows)} rows (expected >= {meta['min_rows']})"
            if meta["required"]:
                raise RuntimeError(msg)
            print(f"  WARN: {msg}")
        raw[sid] = rows
        series_audit[sid] = {
            "name": meta["name"],
            "units": meta["units"],
            "observations": len(rows),
            "start": rows[0][0],
            "end": rows[-1][0],
        }
        print(f"  OK {sid:13s}: {len(rows):5d} obs ({rows[0][0]} -> {rows[-1][0]})")

    aligned = align_weekly_history(raw)
    if len(aligned) < 800:
        raise RuntimeError(f"Aligned weekly series too short: {len(aligned)} rows")

    latest_idx = len(aligned) - 1
    latest_row = aligned[latest_idx]
    percentiles = {
        key: compute_window_percentiles(aligned, key, latest_idx)
        for key in ("nl", "nl4w", "yc", "vix", "cs", "hy")
    }
    similar = find_similar_regimes(aligned, latest_idx, top_k=3, min_gap_weeks=52, horizon_long=26)

    macro_payload = {
        "meta": {
            "generated_at": now_utc,
            "source": "Federal Reserve Economic Data (FRED), Federal Reserve Bank of St. Louis",
            "source_url": "https://fred.stlouisfed.org/",
            "frequency": "weekly_wednesday_causal",
            "date_range": {
                "start": aligned[0]["d"],
                "end": aligned[-1]["d"],
                "weeks": len(aligned),
            },
            "series_ids": list(SERIES_META.keys()),
            "series_audit": series_audit,
            "formulas": {
                "net_liquidity_b": "WALCL/1000 - WTREGEN/1000 - RRPONTSYD",
                "yield_spread_bps": "(DGS10 - DGS2) * 100",
                "similarity_features": ["nl4w", "yc", "vix", "cs"],
            },
            "disclaimer": (
                "Educational and historical reference only. Derived exclusively from public "
                "Federal Reserve (FRED) historical series. Not financial advice or return forecasts."
            ),
        },
        "latest": {
            "index": latest_idx,
            "observation": latest_row,
            "percentiles": percentiles,
        },
        "similar_regimes": similar,
        "series": aligned,
    }

    episodes = build_crisis_episodes(aligned)
    crisis_payload = {
        "meta": {
            "generated_at": now_utc,
            "source": "Federal Reserve Economic Data (FRED) — NASDAQCOM, WALCL, WTREGEN, RRPONTSYD, DGS10, DGS2, VIXCLS, BAA10Y",
            "series_ids": ["NASDAQCOM", "WALCL", "WTREGEN", "RRPONTSYD", "DGS10", "DGS2", "VIXCLS", "BAA10Y"],
            "episodes_count": len(episodes),
            "disclaimer": (
                "Educational historical replay simulator using real public FRED market and macro data. "
                "Past market behavior does not guarantee future results. Not financial advice."
            ),
        },
        "episodes": episodes,
    }

    os.makedirs(os.path.dirname(MACRO_OUT), exist_ok=True)
    with open(MACRO_OUT, "w", encoding="utf-8") as f:
        json.dump(macro_payload, f, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    with open(CRISIS_OUT, "w", encoding="utf-8") as f:
        json.dump(crisis_payload, f, ensure_ascii=False, separators=(",", ":"), allow_nan=False)

    macro_kb = os.path.getsize(MACRO_OUT) / 1024.0
    crisis_kb = os.path.getsize(CRISIS_OUT) / 1024.0
    print(f"\nWrote {MACRO_OUT} ({macro_kb:.1f} KB, {len(aligned)} weeks: {aligned[0]['d']} -> {aligned[-1]['d']})")
    print(f"Wrote {CRISIS_OUT} ({crisis_kb:.1f} KB, {len(episodes)} episodes)")
    print(f"Total JSON payload: {macro_kb + crisis_kb:.1f} KB")
    print(f"Latest observation ({latest_row['d']}): NL=${latest_row['nl']}B ({latest_row['nl4w']:+.2f}% 4W), "
          f"10Y-2Y={latest_row['yc']:+.1f}bps, VIX={latest_row['vix']}, Baa-10Y={latest_row['cs']}%, HY={latest_row['hy']}%")
    print("Top 3 historically similar regimes to latest:")
    for m in similar:
        o = m["historical_outcomes"]
        print(f"  {m['date']} (sim={m['similarity_pct']}%, d={m['rms_z_distance']}) -> "
              f"3M={o['fwd_3m_return_pct']:+.1f}%, 6M={o['fwd_6m_return_pct']:+.1f}%, "
              f"6M MaxDD={o['fwd_6m_max_drawdown_pct']:.1f}%")


if __name__ == "__main__":
    main()
