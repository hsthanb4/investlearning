#!/usr/bin/env python3
"""
Automated Real-Time Macro & Market Data Sync for InvestLearning.
Fetches official St. Louis Fed (FRED) CSV series via curl (with urllib fallback)
or derives a 100% consistent snapshot directly from web/data/macro-history.json,
writes web/js/live-market-data.json, and syncs mcp-server/vendor/live-market-data.json.
"""
from __future__ import annotations

import argparse
import bisect
import csv
import datetime as dt
import io
import json
import os
import shutil
import subprocess
import urllib.request
from typing import List, Optional, Sequence, Tuple

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVE_JSON_PATH = os.path.join(ROOT_DIR, "web", "js", "live-market-data.json")
VENDOR_LIVE_JSON_PATH = os.path.join(ROOT_DIR, "mcp-server", "vendor", "live-market-data.json")
MACRO_HISTORY_PATH = os.path.join(ROOT_DIR, "web", "data", "macro-history.json")
FRED_BASE_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv"


def _download_text(url: str) -> str:
    """Download public FRED CSV via curl -4 --retry 3 (with urllib fallback)."""
    if shutil.which("curl"):
        proc = subprocess.run(
            ["curl", "-4", "-sS", "--fail", "--retry", "3", "--retry-delay", "2", "--max-time", "20", url],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout:
            return proc.stdout
        raise RuntimeError(f"curl failed ({proc.returncode}) for {url}: {proc.stderr.strip()}")

    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (InvestLearning-AutoUpdater/2.0)"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read().decode("utf-8")


def fetch_fred_series(series_id: str, max_rows: int = 60) -> List[Tuple[str, float]]:
    """Fetch the last N valid observations from FRED public CSV endpoint."""
    url = f"{FRED_BASE_URL}?id={series_id}"
    text = _download_text(url)
    reader = csv.reader(io.StringIO(text))
    next(reader, None)
    valid_rows: List[Tuple[str, float]] = []
    for row in reader:
        if len(row) >= 2 and row[1] not in (".", "", "NA"):
            try:
                valid_rows.append((row[0].strip(), float(row[1].strip())))
            except ValueError:
                pass
    return valid_rows[-max_rows:]


def _asof_value(
    rows: Sequence[Tuple[str, float]], target_date_str: str, max_lag_days: int = 10
) -> Optional[float]:
    """Causal as-of lookup matching target date (strictly <= target_date within max_lag_days)."""
    if not rows:
        return None
    dates = [dt.date.fromisoformat(d) for d, _ in rows]
    target = dt.date.fromisoformat(target_date_str)
    idx = bisect.bisect_right(dates, target) - 1
    if idx < 0:
        return None
    if (target - dates[idx]).days > max_lag_days:
        return None
    return rows[idx][1]


def _build_fed_liquidity_payload(
    date: str,
    walcl_b: float,
    tga_b: float,
    rrp_b: float,
    net_liq_b: float,
    net_liq_4w: float,
    impulse_4w: float,
) -> dict:
    """Objective historical liquidity regime description (no investment advice)."""
    if impulse_4w >= 1.0:
        signal = "🟢 净流动性扩张区间 (4W ≥ +1.0%)"
        conclusion = (
            f"📊 宏观流动性体制读数（数据截至 {date}）：当前美联储净流动性为 ${net_liq_b:,.1f} B，"
            f"4周脉冲为 {impulse_4w:+.2f}%（🟢 扩张区间）。"
            "历史流动性扩张区间的统计特征参考，不构成投资建议。"
        )
    elif impulse_4w >= -1.0:
        signal = "🟡 净流动性存量平衡区间 (-1.0% ~ +1.0%)"
        conclusion = (
            f"📊 宏观流动性体制读数（数据截至 {date}）：当前美联储净流动性为 ${net_liq_b:,.1f} B，"
            f"4周脉冲为 {impulse_4w:+.2f}%（🟡 存量平衡区间）。"
            "历史流动性中性波动区间的统计特征参考，不构成投资建议。"
        )
    else:
        signal = "🔴 净流动性收缩区间 (4W < -1.0%)"
        conclusion = (
            f"📊 宏观流动性体制读数（数据截至 {date}）：当前美联储净流动性为 ${net_liq_b:,.1f} B，"
            f"4周脉冲为 {impulse_4w:+.2f}%（🔴 收缩区间）。"
            "历史流动性紧缩区间的统计特征参考，不构成投资建议。"
        )

    return {
        "date": date,
        "walcl_b": round(walcl_b, 1),
        "tga_b": round(tga_b, 1),
        "rrp_b": round(rrp_b, 1),
        "net_liquidity_b": round(net_liq_b, 1),
        "impulse_4w_pct": round(impulse_4w, 2),
        "net_liq_4w_b": round(net_liq_4w, 1),
        "signal": signal,
        "conclusion": conclusion,
    }


def _build_snapshot_payload(
    updated_at: str,
    fetch_status: str,
    fed_liq: dict,
    y10_date: str,
    y10: float,
    y2: float,
    vix_date: str,
    vix_val: float,
    usd_date: str,
    usd_val: Optional[float],
) -> dict:
    spread_bps = int(round((y10 - y2) * 100.0))
    usd_block = {
        "date": usd_date,
        "value": round(usd_val, 2) if usd_val is not None else None,
        "series_id": "DTWEXBGS",
        "label": "USD Broad (DTWEXBGS)",
    }
    return {
        "updated_at": updated_at,
        "fetch_status": fetch_status,
        "source": "Federal Reserve Economic Data (FRED: WALCL, WTREGEN, RRPONTSYD, DGS10, DGS2, VIXCLS, DTWEXBGS)",
        "metrics": {
            "fed_liquidity": fed_liq,
            "yield_curve": {
                "date": y10_date,
                "us10y": round(y10, 2),
                "us02y": round(y2, 2),
                "spread_bps": spread_bps,
                "regime": "🟢 正利差常态陡峭" if spread_bps > 0 else "🔴 收益率曲线倒挂预警",
            },
            "vix": {
                "date": vix_date,
                "value": round(vix_val, 2),
                "regime": (
                    "🔴 极度恐慌 (>30)"
                    if vix_val > 30
                    else ("🟢 常态平稳" if vix_val >= 13 else "🟡 极度自满 (<13)")
                ),
            },
            # Legacy key `dxy` retained for API/JSON backward compatibility; true FRED series is DTWEXBGS.
            "dxy": usd_block,
            "usd_broad": usd_block,
        },
    }


def derive_from_macro_history(history_path: str = MACRO_HISTORY_PATH) -> dict:
    """Derive live-market-data.json directly from macro-history.json for 100% single-source consistency."""
    with open(history_path, "r", encoding="utf-8") as f:
        mh = json.load(f)

    series = mh.get("series") or []
    if not series:
        raise RuntimeError(f"Empty series in {history_path}")

    latest = mh.get("latest", {}).get("observation") or series[-1]
    latest_date = latest["d"]
    prev4 = series[-5] if len(series) >= 5 else series[0]
    net_liq_b = float(latest["nl"])
    net_liq_4w = float(prev4["nl"])
    impulse_4w = (
        float(latest["nl4w"])
        if latest.get("nl4w") is not None
        else (((net_liq_b - net_liq_4w) / net_liq_4w) * 100.0 if net_liq_4w > 0 else 0.0)
    )

    fed_liq = _build_fed_liquidity_payload(
        date=latest_date,
        walcl_b=float(latest["walcl"]),
        tga_b=float(latest["tga"]),
        rrp_b=float(latest["rrp"]),
        net_liq_b=net_liq_b,
        net_liq_4w=net_liq_4w,
        impulse_4w=impulse_4w,
    )

    updated_at = mh.get("meta", {}).get("generated_at") or f"{latest_date} 00:00 UTC"
    return _build_snapshot_payload(
        updated_at=updated_at,
        fetch_status="synced_from_macro_history",
        fed_liq=fed_liq,
        y10_date=latest_date,
        y10=float(latest["y10"]),
        y2=float(latest["y2"]),
        vix_date=latest_date,
        vix_val=float(latest["vix"]),
        usd_date=latest_date,
        usd_val=float(latest["dxy"]) if latest.get("dxy") is not None else None,
    )


def fetch_live_snapshot() -> dict:
    """Fetch fresh FRED series directly with causal date-aligned 4W RRP lookup."""
    now_utc = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    walcl = fetch_fred_series("WALCL", 12)
    wtregen = fetch_fred_series("WTREGEN", 12)
    rrp = fetch_fred_series("RRPONTSYD", 45)
    dgs10 = fetch_fred_series("DGS10", 15)
    dgs2 = fetch_fred_series("DGS2", 15)
    vix = fetch_fred_series("VIXCLS", 15)
    usd_broad = fetch_fred_series("DTWEXBGS", 15)

    if not (walcl and wtregen and dgs10 and dgs2 and vix):
        raise RuntimeError("One or more required FRED series returned empty data")

    latest_date = walcl[-1][0]
    walcl_b = walcl[-1][1] / 1000.0
    tga_m = _asof_value(wtregen, latest_date, max_lag_days=10)
    if tga_m is None:
        raise RuntimeError(f"No WTREGEN reading aligned to {latest_date}")
    tga_b = tga_m / 1000.0
    rrp_b = _asof_value(rrp, latest_date, max_lag_days=10) or 0.0
    net_liq_b = walcl_b - tga_b - rrp_b

    # Causal date-aligned 4-week baseline matching walcl[-5][0]
    base_date = walcl[-5][0] if len(walcl) >= 5 else walcl[0][0]
    w4_b = (walcl[-5][1] if len(walcl) >= 5 else walcl[0][1]) / 1000.0
    t4_m = _asof_value(wtregen, base_date, max_lag_days=10)
    t4_b = (t4_m / 1000.0) if t4_m is not None else (wtregen[0][1] / 1000.0)
    r4_b = _asof_value(rrp, base_date, max_lag_days=10) or 0.0
    net_liq_4w = w4_b - t4_b - r4_b
    impulse_4w = ((net_liq_b - net_liq_4w) / net_liq_4w) * 100.0 if net_liq_4w > 0 else 0.0

    fed_liq = _build_fed_liquidity_payload(
        date=latest_date,
        walcl_b=walcl_b,
        tga_b=tga_b,
        rrp_b=rrp_b,
        net_liq_b=net_liq_b,
        net_liq_4w=net_liq_4w,
        impulse_4w=impulse_4w,
    )

    y10_date = dgs10[-1][0]
    y10_val = dgs10[-1][1]
    y2_val = _asof_value(dgs2, y10_date, max_lag_days=10)
    if y2_val is None:
        y2_val = dgs2[-1][1]

    return _build_snapshot_payload(
        updated_at=now_utc,
        fetch_status="live_ok",
        fed_liq=fed_liq,
        y10_date=y10_date,
        y10=y10_val,
        y2=y2_val,
        vix_date=vix[-1][0],
        vix_val=vix[-1][1],
        usd_date=usd_broad[-1][0] if usd_broad else latest_date,
        usd_val=usd_broad[-1][1] if usd_broad else None,
    )


def _write_targets(data: dict) -> None:
    payload = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    for target in (LIVE_JSON_PATH, VENDOR_LIVE_JSON_PATH):
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "w", encoding="utf-8") as f:
            f.write(payload)
        print(f"Saved {target}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Sync InvestLearning live FRED macro snapshot.")
    parser.add_argument(
        "--from-history",
        action="store_true",
        help="Derive live-market-data.json directly from web/data/macro-history.json (single source of truth).",
    )
    args = parser.parse_args()

    if args.from_history:
        data = derive_from_macro_history(MACRO_HISTORY_PATH)
        _write_targets(data)
        print("Derived live snapshot from macro-history.json:", data["metrics"]["fed_liquidity"]["date"])
        return

    try:
        data = fetch_live_snapshot()
        print("Fetched live Fed Net Liquidity:", data["metrics"]["fed_liquidity"])
    except Exception as exc:
        print(f"Warning during live FRED fetch: {exc}")
        if os.path.exists(MACRO_HISTORY_PATH):
            print("Falling back to unified derivation from web/data/macro-history.json...")
            data = derive_from_macro_history(MACRO_HISTORY_PATH)
            data["fetch_status"] = "stale_cached_from_history"
        elif os.path.exists(LIVE_JSON_PATH):
            with open(LIVE_JSON_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
            # NEVER fabricate a fresh updated_at on fetch failure; preserve real updated_at.
            data["fetch_status"] = "stale_cached"
        else:
            raise

    _write_targets(data)


if __name__ == "__main__":
    main()
