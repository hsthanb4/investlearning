#!/usr/bin/env python3
"""
Generate minimalist 1200x630 Open Graph PNG cards under web/assets/og/
matching the Stripe Press + Bloomberg Editorial design system.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Iterable

from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from en_lessons_data import EN_FLAGSHIP_LESSONS

WEB_DIR = REPO_ROOT / "web"
OG_DIR = WEB_DIR / "assets" / "og"
LIVE_DATA_JSON = WEB_DIR / "js" / "live-market-data.json"

WIDTH = 1200
HEIGHT = 630

# Palette locked to web/css/editorial.css
BG_CANVAS = (250, 250, 250)       # #fafafa
BG_SURFACE = (255, 255, 255)      # #ffffff
GRID_LINE = (238, 238, 240)       # subtle hairline grid
BORDER_HAIRLINE = (224, 224, 228) # crisp card rule
INK_PRIMARY = (9, 9, 11)          # #09090b
INK_SECONDARY = (63, 63, 70)      # #3f3f46
INK_MUTED = (113, 113, 122)       # #71717a
ACCENT_SLATE = (15, 41, 66)       # #0f2942 Deep Oxford Slate
ACCENT_SOFT = (239, 243, 247)
STATUS_EMERALD = (15, 118, 110)

SANS_BOLD_CANDIDATES = [
    ("/System/Library/Fonts/HelveticaNeue.ttc", 1),
    ("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 0),
    ("/System/Library/Fonts/SFNS.ttf", 0),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 0),
]
SANS_REG_CANDIDATES = [
    ("/System/Library/Fonts/HelveticaNeue.ttc", 0),
    ("/System/Library/Fonts/Supplemental/Arial.ttf", 0),
    ("/System/Library/Fonts/SFNS.ttf", 0),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 0),
]
MONO_CANDIDATES = [
    ("/System/Library/Fonts/Menlo.ttc", 1),
    ("/System/Library/Fonts/Menlo.ttc", 0),
    ("/System/Library/Fonts/SFNSMono.ttf", 0),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 0),
]


def load_font(candidates: list[tuple[str, int]], size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path_str, index in candidates:
        p = Path(path_str)
        if p.exists():
            try:
                return ImageFont.truetype(str(p), size=size, index=index)
            except OSError:
                continue
    return ImageFont.load_default()


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.ImageFont, max_width: int, max_lines: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur = ""
    truncated = False
    for idx, word in enumerate(words):
        trial = f"{cur} {word}".strip()
        bbox = draw.textbbox((0, 0), trial, font=font)
        if bbox[2] - bbox[0] <= max_width or not cur:
            cur = trial
        else:
            lines.append(cur)
            if len(lines) >= max_lines:
                truncated = True
                cur = ""
                break
            cur = word
    if cur:
        lines.append(cur)
    if truncated and lines:
        last = lines[-1]
        while len(last) > 4:
            trial = last.rstrip(" ,.;:") + "..."
            bbox = draw.textbbox((0, 0), trial, font=font)
            if bbox[2] - bbox[0] <= max_width:
                lines[-1] = trial
                break
            last = last.rsplit(" ", 1)[0] if " " in last else last[:-1]
    return lines


def draw_brand_mark(draw: ImageDraw.ImageDraw, x: int, y: int, size: int = 40) -> None:
    draw.rounded_rectangle([x, y, x + size, y + size], radius=9, fill=ACCENT_SLATE)
    # Minimal upward trend polyline matching BRAND_MARK_SVG
    pts = [
        (x + size * 0.22, y + size * 0.68),
        (x + size * 0.44, y + size * 0.46),
        (x + size * 0.58, y + size * 0.58),
        (x + size * 0.78, y + size * 0.30),
    ]
    draw.line(pts, fill=BG_SURFACE, width=3)
    draw.line([(x + size * 0.62, y + size * 0.30), (x + size * 0.78, y + size * 0.30), (x + size * 0.78, y + size * 0.46)], fill=BG_SURFACE, width=3)


def render_og_card(
    out_path: Path,
    *,
    eyebrow: str,
    title: str,
    subtitle: str,
    tags: Iterable[str],
    metric_label: str | None = None,
    metric_value: str | None = None,
) -> None:
    img = Image.new("RGB", (WIDTH, HEIGHT), BG_CANVAS)
    draw = ImageDraw.Draw(img)

    # Subtle architectural background grid
    for gx in range(0, WIDTH, 48):
        draw.line([(gx, 0), (gx, HEIGHT)], fill=GRID_LINE, width=1)
    for gy in range(0, HEIGHT, 48):
        draw.line([(0, gy), (WIDTH, gy)], fill=GRID_LINE, width=1)

    # Outer editorial card frame
    pad = 44
    draw.rounded_rectangle([pad, pad, WIDTH - pad, HEIGHT - pad], radius=18, fill=BG_SURFACE, outline=BORDER_HAIRLINE, width=2)
    # Left Oxford Slate vertical accent strip
    draw.rounded_rectangle([pad, pad, pad + 12, HEIGHT - pad], radius=6, fill=ACCENT_SLATE)

    font_brand = load_font(SANS_BOLD_CANDIDATES, 24)
    font_mono_sm = load_font(MONO_CANDIDATES, 17)
    font_mono_xs = load_font(MONO_CANDIDATES, 15)
    font_title = load_font(SANS_BOLD_CANDIDATES, 50)
    font_sub = load_font(SANS_REG_CANDIDATES, 25)
    font_metric = load_font(MONO_CANDIDATES, 32)

    content_x = pad + 54
    right_edge = WIDTH - pad - 54
    max_text_w = right_edge - content_x - (260 if metric_value else 0)

    # Header row: Brand mark + wordmark + right URL badge
    draw_brand_mark(draw, content_x, pad + 42, size=38)
    draw.text((content_x + 52, pad + 47), "InvestLearning", fill=INK_PRIMARY, font=font_brand)

    url_text = "hsthanb4.github.io/investlearning"
    url_bbox = draw.textbbox((0, 0), url_text, font=font_mono_xs)
    draw.text((right_edge - (url_bbox[2] - url_bbox[0]), pad + 52), url_text, fill=INK_MUTED, font=font_mono_xs)

    # Hairline divider under header
    div_y = pad + 104
    draw.line([(content_x, div_y), (right_edge, div_y)], fill=BORDER_HAIRLINE, width=1)

    # Eyebrow
    eye_y = div_y + 34
    draw.text((content_x, eye_y), eyebrow.upper(), fill=ACCENT_SLATE, font=font_mono_sm)

    # Headline (up to 2 lines)
    title_y = eye_y + 36
    title_lines = wrap_text(draw, title, font_title, max_text_w, max_lines=2)
    cur_y = title_y
    for line in title_lines:
        draw.text((content_x, cur_y), line, fill=INK_PRIMARY, font=font_title)
        cur_y += 62

    # Subtitle (up to 2 lines)
    sub_y = cur_y + 14
    sub_lines = wrap_text(draw, subtitle, font_sub, max_text_w, max_lines=2)
    for line in sub_lines:
        draw.text((content_x, sub_y), line, fill=INK_SECONDARY, font=font_sub)
        sub_y += 36

    # Optional right-side live metric box (used on home/widget/pricing cards)
    if metric_label and metric_value:
        box_w = 236
        box_h = 132
        bx0 = right_edge - box_w
        by0 = div_y + 42
        draw.rounded_rectangle([bx0, by0, right_edge, by0 + box_h], radius=12, fill=ACCENT_SOFT, outline=BORDER_HAIRLINE, width=1)
        draw.ellipse([bx0 + 20, by0 + 24, bx0 + 30, by0 + 34], fill=STATUS_EMERALD)
        draw.text((bx0 + 38, by0 + 19), metric_label.upper(), fill=INK_MUTED, font=font_mono_xs)
        draw.text((bx0 + 20, by0 + 58), metric_value, fill=ACCENT_SLATE, font=font_metric)

    # Bottom metadata bar with crisp pills
    foot_y = HEIGHT - pad - 76
    draw.line([(content_x, foot_y - 18), (right_edge, foot_y - 18)], fill=BORDER_HAIRLINE, width=1)

    px = content_x
    for tag in tags:
        tb = draw.textbbox((0, 0), tag, font=font_mono_xs)
        tw = tb[2] - tb[0]
        pill_w = tw + 26
        draw.rounded_rectangle([px, foot_y, px + pill_w, foot_y + 34], radius=17, fill=ACCENT_SOFT, outline=BORDER_HAIRLINE, width=1)
        draw.text((px + 13, foot_y + 8), tag, fill=INK_SECONDARY, font=font_mono_xs)
        px += pill_w + 12

    mit_text = "MIT OPEN-SOURCE · EDUCATIONAL ONLY"
    mb = draw.textbbox((0, 0), mit_text, font=font_mono_xs)
    draw.text((right_edge - (mb[2] - mb[0]), foot_y + 9), mit_text, fill=INK_MUTED, font=font_mono_xs)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, format="PNG", optimize=True)


def main() -> None:
    live = json.loads(LIVE_DATA_JSON.read_text(encoding="utf-8"))
    fed = live.get("metrics", {}).get("fed_liquidity", {})
    net_liq = fed.get("net_liquidity_b")
    net_str = f"${net_liq:,.1f}B" if isinstance(net_liq, (int, float)) else "$5,873B"

    OG_DIR.mkdir(parents=True, exist_ok=True)
    generated: list[Path] = []

    core_cards = [
        (
            "home-en.png",
            "OPEN-SOURCE QUANTITATIVE ENGINEERING",
            "Quantitative Finance for Humans & AI Agents",
            "10 modules, 46 lessons, browser Pyodide Python lab, live FRED telemetry, and six deterministic Quant MCP tools.",
            ["46 Lessons", "Pyodide WASM", "6 MCP Tools"],
            "Fed Net Liq",
            net_str,
        ),
        (
            "lab.png",
            "ZERO-SERVER QUANTITATIVE RESEARCH LAB",
            "Macro Regime Radar, Crisis Replay & Backtest Lab",
            "20 years of Federal Reserve FRED series, blind historical crisis simulator, and client-side Pyodide backtests.",
            ["FRED 2007-2026", "Blind Replay", "Pyodide WASM"],
            "Fed Net Liq",
            net_str,
        ),
        (
            "pricing-en.png",
            "TRANSPARENT GLOBAL ACCESS",
            "Open Core, Quant Pro & Agent API",
            "Permanent MIT Open Core curriculum, institutional Jupyter notebook pack, and metered HTTP 402 Quant MCP API.",
            ["Open Core $0", "Quant Pro", "HTTP 402 API"],
            "Open Core",
            "$0 / MIT",
        ),
        (
            "widget.png",
            "EMBEDDABLE LIVE TELEMETRY WIDGET",
            "Federal Reserve Net Liquidity Feed",
            "Drop-in macro widget displaying WALCL - TGA - ON RRP, 4-week impulse, US 10Y-2Y spread, and VIX regime.",
            ["Light & Dark", "EN / ZH", "Zero Dependencies"],
            "Net Liquidity",
            net_str,
        ),
    ]

    for filename, eyebrow, title, subtitle, tags, m_label, m_val in core_cards:
        out = OG_DIR / filename
        render_og_card(
            out,
            eyebrow=eyebrow,
            title=title,
            subtitle=subtitle,
            tags=tags,
            metric_label=m_label,
            metric_value=m_val,
        )
        generated.append(out)

    for lesson in EN_FLAGSHIP_LESSONS:
        lid = lesson["id"]
        out = OG_DIR / f"{lid}.png"
        render_og_card(
            out,
            eyebrow=f"MODULE {lesson['module_num']} · {lesson['module_title']} · {lid.upper()}",
            title=lesson["title"],
            subtitle=lesson["summary"],
            tags=[lesson["reading_time"], lesson["difficulty"], f"MCP: {lesson['mcp_tool']}"],
        )
        generated.append(out)

    total_kb = sum(p.stat().st_size for p in generated) / 1024.0
    print(f"Generated {len(generated)} 1200x630 PNG OG cards under web/assets/og/ ({total_kb:.1f} KB total)")


if __name__ == "__main__":
    main()
