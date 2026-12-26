#!/usr/bin/env python3
"""
InvestLearning A9 Practical Dojo — Reusable Multimodal Enrichment Pipeline.

Generates structured practical JSON (`web/data/enrich/<lesson_id>.json`),
editorial WebP visuals (`web/assets/visuals/<module_id>/`), and optional
15-second mechanism videos via any OpenAI-compatible multimodal API endpoint.

Environment Variables:
  MULTIMODAL_API_BASE   OpenAI-compatible API base URL (e.g. https://api.openai.com/v1)
  MULTIMODAL_API_KEY    API key for Bearer authentication (never hardcode in files)
  CHAT_MODEL            Chat completions model ID (default: gpt-4o-mini)
  IMAGE_MODEL           Image generation model ID (default: gpt-image-1)
  VIDEO_MODEL           Video generation model ID (default: sora-2)

Examples:
  # Module 01 full pipeline (text + images + m01_l01 15s clip)
  python3 scripts/enrich_pipeline.py --module m01 --text --images --video-lessons m01_l01 --workers 4

  # Scale to Modules 02..10 or a future m11 module
  python3 scripts/enrich_pipeline.py --module m02 --text --images --workers 4
  python3 scripts/enrich_pipeline.py --module all --text --images --workers 4

  # Validate existing enrich JSON files & rebuild manifest without API calls
  python3 scripts/enrich_pipeline.py --module m01 --validate-only
"""

from __future__ import annotations

import argparse
import concurrent.futures
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from PIL import Image, ImageStat

REPO_ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = REPO_ROOT / "web"
DATA_DIR = WEB_DIR / "data"
ENRICH_DIR = DATA_DIR / "enrich"
VISUALS_DIR = WEB_DIR / "assets" / "visuals"
DEFAULT_REPO_SLUG = "hsthanb4/investlearning"
DEFAULT_RELEASE_TAG = "media-v1"
MAX_WEBP_BYTES = 180 * 1024
MAX_MP4_BYTES = 4 * 1024 * 1024

EDITORIAL_STYLE_LOCK = (
    "Editorial financial magazine illustration in the style of The Economist, Financial Times, "
    "and minimalist print monographs. Warm ivory paper background (#FBF8F3), disciplined low-saturation "
    "palette of terracotta (#CC5A36), spruce green (#5F7355), slate blue (#486A7D), and charcoal ink (#1F1E1B). "
    "Crisp architectural linework, subtle gouache paper grain, balanced museum-grade composition, "
    "generous negative space. STRICT CONSTRAINT: absolutely zero text, no words, no letters, "
    "no numbers, no watermarks, no UI labels anywhere in the image."
)

# Curated historical anchors and visual briefs for Module 01 (other modules auto-derive from lesson metadata)
LESSON_HINTS: dict[str, dict[str, str]] = {
    "m01_l01": {
        "case_history": "2023年Q2-Q4 美联储持续QT缩表但隔夜逆回购(ON RRP)泄洪对冲财政部TGA重建，净流动性逆势企稳并推升美股科技成长股大涨",
        "war_story_hint": "2023年美联储缩表1万亿但纳指暴涨50%（RRP泄洪真相）或 2019年9月美国回购市场流动性瞬间枯竭飙升至10%",
        "cover_visual": (
            "An isometric editorial architectural cutaway of a serene slate-blue central bank master reservoir "
            "releasing warm amber-gold water currents through two stepped sluice basins (one terracotta treasury vault "
            "and one muted olive reserve pond) down into lush spruce-green terraced gardens and rising geometric "
            "market monoliths. Clear visual metaphor of net liquidity flow."
        ),
        "comic_visual": (
            "A clean two-panel horizontal editorial diptych divided by a thin charcoal hairline on warm ivory paper. "
            "Left panel: a panicked tiny investor staring only at a giant shut terracotta dam gate under stormy grey clouds, "
            "missing the underground pipe. Right panel: a calm strategist in spruce-green coat using a brass telescope "
            "to inspect three transparent glass water tanks connected by glowing pipes feeding a flourishing valley."
        ),
        "video_prompt": (
            "金色水流从蓝色石砌水库闸门奔涌流入梯田花园与现代建筑群，手绘建筑插画质感，缓慢平滑镜头推进，10秒横屏动画，无文字"
        ),
        "video_caption": "音画机制动画：央行总水库、财政部 TGA 与逆回购 ON RRP 三池联动的真实净流动性传导路径",
    },
    "m01_l02": {
        "case_history": "2006年底至2008年初 美债10Y-2Y深度倒挂后，2007年下半年倒挂解除转向牛陡(Un-inversion)并引爆次贷系统性去杠杆",
        "war_story_hint": "2023年硅谷银行(SVB)忽视利率期限结构与长债久期错配，48小时挤兑破产；或 2007年美债曲线结束倒挂后的衰退爆发",
        "cover_visual": (
            "An editorial architectural bridge suspended across a misty canyon: on the near pier, short terracotta "
            "pillars rise unusually taller than distant slate-blue piers, creating a subtle downward-sloping golden "
            "tension wire (an inverted yield curve silhouette) with a brass barometer needle hovering in the foreground."
        ),
        "comic_visual": (
            "A clean two-panel horizontal editorial diptych divided by a thin charcoal hairline on warm ivory paper. "
            "Left panel: an impulsive trader sprinting blindly onto a thin frozen river while a crimson warning buoy tilts. "
            "Right panel: a composed analyst standing on firm spruce-green high ground observing an inverted brass balance "
            "scale and shifting from short shaky stilts to a sturdy slate-blue stone bridge."
        ),
    },
    "m01_l03": {
        "case_history": "2020年Q3至2022年Q1 全球制造业从被动去库存复苏切入主动补库存大宗商品过热，再转入滞胀期股债双杀",
        "war_story_hint": "2021-2022年全球航运与半导体从一箱难求到库存积压暴跌的牛鞭效应，或 2009年四万亿后被动去库存的周期牛市",
        "cover_visual": (
            "A refined circular four-quadrant architectural compass clock rendered in editorial print style on warm ivory paper: "
            "four miniature isometric warehouses cycling from empty shelves with rising spruce-green shoots, to bustling terracotta "
            "cranes and copper ingots, to overflowing stacked crates under amber haze, to calm slate-blue rain clearing the yard."
        ),
        "comic_visual": (
            "A clean two-panel horizontal editorial diptych divided by a thin charcoal hairline on warm ivory paper. "
            "Left panel: a crowd chasing an overcrowded conveyor belt piled dangerously high with late-cycle boxes at peak heat. "
            "Right panel: a disciplined strategist calmly planting spruce-green flags beside an almost empty warehouse loading dock "
            "just as fresh cargo trucks arrive at sunrise."
        ),
    },
    "m01_l04": {
        "case_history": "2024年7-8月 美日利差收窄与日本央行意外加息触发全球日元套息交易(Yen Carry Trade)大踩踏与高流动性核心资产闪崩",
        "war_story_hint": "2024年8月5日日元套息交易大崩溃引发日经单日暴跌12%与全球流动性去杠杆，或 1997年亚洲金融危机汇率防线崩塌",
        "cover_visual": (
            "An editorial bird's-eye maritime illustration on warm ivory paper showing interconnected ocean canals between "
            "two stylized harbors: slate-blue and terracotta tidal currents sweeping sleek minimalist cargo vessels across "
            "a brass compass rose as water levels shift between a higher-yield basin and a draining harbor."
        ),
        "comic_visual": (
            "A clean two-panel horizontal editorial diptych divided by a thin charcoal hairline on warm ivory paper. "
            "Left panel: a small boat rowing stubbornly against a massive slate-blue outgoing whirlpool carrying crowded luxury ships away. "
            "Right panel: a calm navigator steering a spruce-green sailboat into a sheltered inner bay anchored by steady golden lighthouses."
        ),
    },
    "m01_l05": {
        "case_history": "2022年 美联储激进加息425bps导致通胀冲击下经典股债双杀，纯静态风险平价遭遇大回撤而带通胀/流动性先验过滤器的动态杠铃脱颖而出",
        "war_story_hint": "2022年经典60/40与静态风险平价遭遇四十年罕见股债双杀，对比加入商品/现金与宏观体制过滤器的全天候韧性",
        "cover_visual": (
            "An editorial still-life architectural sculpture on warm ivory paper: a finely machined brass barbell balanced "
            "on a slate-blue stone fulcrum — one heavy steady sphere made of layered spruce-green stone and gold rings (80% core), "
            "and a compact faceted terracotta prism catching a sharp sunbeam (20% convex asymmetry) under shifting weather arcs."
        ),
        "comic_visual": (
            "A clean two-panel horizontal editorial diptych divided by a thin charcoal hairline on warm ivory paper. "
            "Left panel: a traveler walking into a sudden terracotta lightning storm wearing only a thin summer shirt and holding fragile glass. "
            "Right panel: a calm architect standing inside a four-pillar pavilion of spruce-green, slate-blue, gold, and stone shields, "
            "effortlessly rotating a brass weather dial."
        ),
    },
}


def resolve_api_config(args: argparse.Namespace) -> dict[str, str]:
    base_url = (args.base_url or os.environ.get("MULTIMODAL_API_BASE") or "").strip().rstrip("/")
    api_key = os.environ.get("MULTIMODAL_API_KEY", "").strip()
    if not base_url:
        raise RuntimeError("Missing API base URL. Set MULTIMODAL_API_BASE or pass --base-url.")
    if not api_key:
        raise RuntimeError("Missing API key. Set MULTIMODAL_API_KEY in the environment.")
    return {
        "base_url": base_url,
        "api_key": api_key,
        "chat_model": (args.chat_model or os.environ.get("CHAT_MODEL") or "gpt-4o-mini").strip(),
        "image_model": (args.image_model or os.environ.get("IMAGE_MODEL") or "gpt-image-1").strip(),
        "video_model": (args.video_model or os.environ.get("VIDEO_MODEL") or "sora-2").strip(),
    }


def http_json(
    url: str,
    api_key: str,
    payload: dict[str, Any] | None = None,
    timeout: int = 180,
) -> dict[str, Any]:
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Accept": "application/json",
    }
    data = None
    method = "GET"
    if payload is not None:
        method = "POST"
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            return json.loads(body)
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")[:500]
        raise RuntimeError(f"HTTP {exc.code} on {url}: {err_body}") from exc


def http_download(url: str, api_key: str, base_url: str = "", timeout: int = 180) -> bytes:
    resolved = urllib.parse.urljoin(base_url + "/", url) if url.startswith("/") and base_url else url
    headers = {"Authorization": f"Bearer {api_key}"} if ("127.0.0.1" in resolved or "localhost" in resolved) else {}
    req = urllib.request.Request(resolved, headers=headers, method="GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def strip_html(text: str) -> str:
    clean = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", clean).strip()


def extract_json_object(raw_text: str) -> dict[str, Any]:
    """Parse JSON object from model output, tolerating code fences or stray wrapper prose."""
    text = (raw_text or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s*```$", "", text)
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end > start:
        parsed = json.loads(text[start : end + 1])
        if isinstance(parsed, dict):
            return parsed
    raise ValueError("Model response did not contain a valid JSON object")


def validate_enrich_schema(data: dict[str, Any], expected_lesson_id: str | None = None) -> list[str]:
    """Strict schema validation for web/data/enrich/<lesson_id>.json."""
    errors: list[str] = []
    if not isinstance(data, dict):
        return ["Root must be a JSON object"]

    lid = data.get("lesson_id")
    if not isinstance(lid, str) or not lid:
        errors.append("lesson_id must be a non-empty string")
    elif expected_lesson_id and lid != expected_lesson_id:
        errors.append(f"lesson_id mismatch: {lid} != {expected_lesson_id}")

    for key in ("module_id", "title_zh"):
        if not isinstance(data.get(key), str) or not data[key].strip():
            errors.append(f"{key} must be a non-empty string")

    tldr = data.get("tldr_a9")
    if not isinstance(tldr, dict):
        errors.append("tldr_a9 must be an object")
    else:
        for k in ("hook", "plain_intuition", "metaphor"):
            if not isinstance(tldr.get(k), str) or len(tldr[k].strip()) < 10:
                errors.append(f"tldr_a9.{k} must be a descriptive string (>=10 chars)")

    bp = data.get("barbell_playbook")
    if not isinstance(bp, dict):
        errors.append("barbell_playbook must be an object")
    else:
        c80 = bp.get("core_80")
        if not isinstance(c80, dict):
            errors.append("barbell_playbook.core_80 must be an object")
        else:
            if not isinstance(c80.get("title"), str) or not c80["title"].strip():
                errors.append("core_80.title required")
            acts = c80.get("actions")
            if not isinstance(acts, list) or len(acts) < 2 or not all(isinstance(x, str) and len(x.strip()) >= 8 for x in acts):
                errors.append("core_80.actions must have >=2 concrete action strings")
            if not isinstance(c80.get("metrics_threshold"), str) or len(c80["metrics_threshold"].strip()) < 6:
                errors.append("core_80.metrics_threshold required")

        s20 = bp.get("spec_20")
        if not isinstance(s20, dict):
            errors.append("barbell_playbook.spec_20 must be an object")
        else:
            if not isinstance(s20.get("title"), str) or not s20["title"].strip():
                errors.append("spec_20.title required")
            setups = s20.get("asymmetric_setups")
            if not isinstance(setups, list) or len(setups) < 2 or not all(isinstance(x, str) and len(x.strip()) >= 8 for x in setups):
                errors.append("spec_20.asymmetric_setups must have >=2 concrete setup strings")
            for k in ("risk_cap", "invalidation"):
                if not isinstance(s20.get(k), str) or len(s20[k].strip()) < 8:
                    errors.append(f"spec_20.{k} required")

    ws = data.get("war_story")
    if not isinstance(ws, dict):
        errors.append("war_story must be an object")
    else:
        for k in ("title", "year", "signal_on_tape", "turning_point", "a9_takeaway"):
            if not isinstance(ws.get(k), str) or not ws[k].strip():
                errors.append(f"war_story.{k} required")

    chk = data.get("a9_checklist")
    if not isinstance(chk, list) or not (4 <= len(chk) <= 6):
        errors.append("a9_checklist must contain 4-6 items")
    else:
        for i, item in enumerate(chk):
            if not isinstance(item, dict):
                errors.append(f"a9_checklist[{i}] must be object")
                continue
            for k in ("id", "item", "threshold"):
                if not isinstance(item.get(k), str) or not item[k].strip():
                    errors.append(f"a9_checklist[{i}].{k} required")

    pitfalls = data.get("pitfalls")
    if not isinstance(pitfalls, list) or len(pitfalls) != 3:
        errors.append("pitfalls must contain exactly 3 items")
    else:
        for i, p in enumerate(pitfalls):
            if not isinstance(p, dict):
                errors.append(f"pitfalls[{i}] must be object")
                continue
            for k in ("retail_trap", "a9_lens"):
                if not isinstance(p.get(k), str) or len(p[k].strip()) < 10:
                    errors.append(f"pitfalls[{i}].{k} must be >=10 chars")

    pc = data.get("playable_case")
    if not isinstance(pc, dict):
        errors.append("playable_case must be an object")
    else:
        if pc.get("initial_capital") != 1000000:
            errors.append("playable_case.initial_capital must equal 1000000")
        for k in ("title", "codename", "briefing"):
            if not isinstance(pc.get(k), str) or len(pc[k].strip()) < 4:
                errors.append(f"playable_case.{k} required")
        rounds = pc.get("rounds")
        if not isinstance(rounds, list) or len(rounds) != 3:
            errors.append("playable_case.rounds must contain exactly 3 rounds")
        else:
            for r_idx, rnd in enumerate(rounds):
                if not isinstance(rnd, dict):
                    errors.append(f"rounds[{r_idx}] must be object")
                    continue
                sigs = rnd.get("signals")
                if not isinstance(sigs, list) or not (3 <= len(sigs) <= 4):
                    errors.append(f"rounds[{r_idx}].signals must have 3-4 items")
                else:
                    for s_idx, sig in enumerate(sigs):
                        if not isinstance(sig, dict) or not sig.get("label") or not sig.get("value"):
                            errors.append(f"rounds[{r_idx}].signals[{s_idx}] invalid")
                choices = rnd.get("choices")
                if not isinstance(choices, list) or len(choices) != 3:
                    errors.append(f"rounds[{r_idx}].choices must have exactly 3 options")
                else:
                    styles = {c.get("style") for c in choices if isinstance(c, dict)}
                    if styles != {"core", "barbell", "degen"}:
                        errors.append(f"rounds[{r_idx}].choices styles must be {{core, barbell, degen}}, got {styles}")
                    for c_idx, ch in enumerate(choices):
                        if not isinstance(ch, dict):
                            continue
                        for k in ("id", "label", "detail", "feedback"):
                            if not isinstance(ch.get(k), str) or not ch[k].strip():
                                errors.append(f"rounds[{r_idx}].choices[{c_idx}].{k} required")
                        for nk in ("return_pct", "drawdown_pct"):
                            val = ch.get(nk)
                            if not isinstance(val, (int, float)) or not (-80 <= val <= 150):
                                errors.append(f"rounds[{r_idx}].choices[{c_idx}].{nk} invalid numeric range: {val}")
        rev = pc.get("reveal")
        if not isinstance(rev, dict):
            errors.append("playable_case.reveal must be object")
        else:
            for k in ("historical_event", "period", "asset_focus", "what_actually_happened"):
                if not isinstance(rev.get(k), str) or not rev[k].strip():
                    errors.append(f"playable_case.reveal.{k} required")
            archs = rev.get("archetypes")
            if not isinstance(archs, dict) or not {"core", "barbell", "degen", "mixed"}.issubset(archs.keys()):
                errors.append("playable_case.reveal.archetypes must contain keys core, barbell, degen, mixed")
            else:
                for ak in ("core", "barbell", "degen", "mixed"):
                    av = archs.get(ak)
                    if not isinstance(av, dict) or not av.get("title") or not av.get("diagnosis"):
                        errors.append(f"archetypes.{ak} must have title and diagnosis")

    quiz = data.get("quiz")
    if not isinstance(quiz, list) or len(quiz) != 3:
        errors.append("quiz must contain exactly 3 items")
    else:
        for i, q in enumerate(quiz):
            if not isinstance(q, dict):
                errors.append(f"quiz[{i}] must be object")
                continue
            opts = q.get("options")
            ci = q.get("correct_index")
            if not isinstance(q.get("scenario"), str) or len(q["scenario"].strip()) < 12:
                errors.append(f"quiz[{i}].scenario too short")
            if not isinstance(opts, list) or not (3 <= len(opts) <= 4):
                errors.append(f"quiz[{i}].options must have 3-4 strings")
            if not isinstance(ci, int) or not (0 <= ci < (len(opts) if isinstance(opts, list) else 0)):
                errors.append(f"quiz[{i}].correct_index out of range")
            if not isinstance(q.get("explanation"), str) or len(q["explanation"].strip()) < 15:
                errors.append(f"quiz[{i}].explanation too short")

    cp = data.get("comic_panel")
    if not isinstance(cp, dict):
        errors.append("comic_panel must be object")
    else:
        for k in ("title", "caption", "left_label", "right_label"):
            if not isinstance(cp.get(k), str) or not cp[k].strip():
                errors.append(f"comic_panel.{k} required")

    media = data.get("media")
    if not isinstance(media, dict):
        errors.append("media must be object")
    else:
        for k in ("cover", "cover_alt", "comic", "comic_alt"):
            if not isinstance(media.get(k), str) or not media[k].strip():
                errors.append(f"media.{k} required")
        vid = media.get("video")
        if vid is not None:
            if not isinstance(vid, dict):
                errors.append("media.video must be null or object")
            else:
                for k in ("url", "poster", "caption"):
                    if not isinstance(vid.get(k), str) or not vid[k].strip():
                        errors.append(f"media.video.{k} required")
                if not isinstance(vid.get("duration_sec"), (int, float)) or vid["duration_sec"] <= 0:
                    errors.append("media.video.duration_sec must be positive number")

    return errors


def build_text_prompt(mod: dict[str, Any], lesson: dict[str, Any]) -> tuple[str, str]:
    lid = lesson["id"]
    hint = LESSON_HINTS.get(lid, {})
    case_history = hint.get(
        "case_history",
        f"围绕「{lesson['title']}」选取一场真实且经典的全球或A股金融史重大行情拐点",
    )
    war_story_hint = hint.get(
        "war_story_hint",
        f"与「{lesson['title']}」强相关的真实金融史经典暴赚或爆仓案例（带明确年份与数据）",
    )
    objectives_str = "；".join(strip_html(o) for o in lesson.get("objectives", []))
    qa_topics = "；".join(strip_html(q.get("q", ""))[:120] for q in lesson.get("qa", []))
    analogy = strip_html(lesson.get("feynman_analogy", ""))
    bridge = strip_html(lesson.get("chapter_bridge", ""))

    system_prompt = (
        "你是顶级对冲基金宏观交易主管兼金融出版编辑，正在把学术量化课程升级为面向大众理性投资者的『哑铃型复利实战道场（A6 → A9）』。"
        "读者拥有持续主动现金流或主业储蓄，目标是通过「80% 稳健复利底仓 + 20% 适量受控高赔率投机（赔率>=3:1、单笔最大止损硬上限<=总净值1%-2%）」稳步跨越资产阶梯直至 A9。"
        "写作风格：冷静、锋利、零水话、第一性原理、直接说清楚钱是怎么赚的、怎么亏的；禁止喊单、禁止浮夸口号、禁止泛泛鸡汤。"
        "你必须只输出严格合法的单个 JSON 对象，不要输出任何额外解释文字。"
    )

    user_prompt = f"""请为以下课程生成严格符合指定 JSON Schema 的实战增补内容：

【课程元数据】
- lesson_id: {lid}
- module_id: {mod['id']}
- 模块名: {mod['title']}
- 课程名: {lesson['title']}
- 课程脉络: {bridge}
- 学习目标: {objectives_str}
- 现有类比参考: {analogy}
- 课后核心考题方向: {qa_topics}
- 建议历史大案题材: {war_story_hint}
- 建议3轮匿名模拟器真实历史原型（注意：briefing与rounds中严禁剧透真实年份、地名或真实指数/股票名称！只在reveal中揭晓！）: {case_history}

【严格 JSON 结构要求（字段名必须一字不差）】
{{
  "lesson_id": "{lid}",
  "module_id": "{mod['id']}",
  "version": 1,
  "title_zh": "{lesson['title']}",
  "tldr_a9": {{
    "hook": "1句锋利金句（25-45字，直击本课钱怎么赚、怎么亏）",
    "plain_intuition": "100-180字30秒人话直觉，不堆砌黑话，讲清因果传导与定价本质",
    "metaphor": "60-110字形象生活隐喻，让人过目不忘"
  }},
  "barbell_playbook": {{
    "core_80": {{
      "title": "80% 稳健复利底仓用法",
      "actions": [
        "动作1：带具体量化阈值、仓位区间与资产标的类别（如宽基ETF/短债/红利/黄金）",
        "动作2：带明确触发条件与再平衡/降仓纪律",
        "动作3：持续主动现金流 / 主业储蓄分批建仓与定投节奏规则"
      ],
      "metrics_threshold": "1句核心红绿灯量化阈值总结"
    }},
    "spec_20": {{
      "title": "20% 适量高赔率投机仓用法",
      "asymmetric_setups": [
        "非对称机会1：如何利用本课信号捕捉赔率>=3:1的拐点（如买方期权凸性、错杀波段、顺势加仓）",
        "非对称机会2：右侧确认或流动性共振时的具体切入与分批止盈结构"
      ],
      "risk_cap": "明确写出单笔最大止损硬上限<=总净值1%-2%的具体执行方式（含期权权利金封顶或止损位以损定量）",
      "invalidation": "明确的逻辑证伪与强制离场条件（量化指标破位即认错）"
    }}
  }},
  "war_story": {{
    "title": "真实金融史大案标题（12-26字）",
    "year": "具体年份或时间段（如 2023 或 2007-2008）",
    "signal_on_tape": "当时盘面与宏观数据的真实关键读数与异常信号（70-120字）",
    "turning_point": "胜负手拆解：暴赚者做对了什么，爆仓者死在哪个盲区（90-150字）",
    "a9_takeaway": "提炼给A9实盘的1-2条铁律（50-90字）"
  }},
  "a9_checklist": [
    {{"id": "{lid}_c1", "item": "可执行检查项1（具体指标+动作）", "threshold": "量化阈值1"}},
    {{"id": "{lid}_c2", "item": "可执行检查项2", "threshold": "量化阈值2"}},
    {{"id": "{lid}_c3", "item": "可执行检查项3", "threshold": "量化阈值3"}},
    {{"id": "{lid}_c4", "item": "可执行检查项4", "threshold": "量化阈值4"}},
    {{"id": "{lid}_c5", "item": "可执行检查项5（风控止损红线）", "threshold": "单笔<=1.5%净值"}}
  ],
  "pitfalls": [
    {{"retail_trap": "散户/A7直觉陷阱1（尖锐真实）", "a9_lens": "A9职业视角与反制动作1"}},
    {{"retail_trap": "散户/A7直觉陷阱2", "a9_lens": "A9职业视角与反制动作2"}},
    {{"retail_trap": "散户/A7直觉陷阱3", "a9_lens": "A9职业视角与反制动作3"}}
  ],
  "playable_case": {{
    "title": "匿名历史关头实战标题（绝不能出现年份和真实标的名！）",
    "codename": "代号 · 4-8字",
    "briefing": "匿名盘面背景简报（80-130字，初始虚拟资金100万，严禁出现真实年份/历史人名/指数名，只用『核心宽基』『长久期科技成长』『避险长债』等匿名称呼）",
    "initial_capital": 1000000,
    "rounds": [
      {{
        "round": 1,
        "phase_label": "第一轮 · 简短阶段名",
        "situation": "匿名推演情境（70-120字，不要剧透历史）",
        "signals": [
          {{"label": "真实宏观/盘面指标1", "value": "具体数值", "tone": "warn"}},
          {{"label": "真实指标2", "value": "具体数值", "tone": "bull"}},
          {{"label": "真实指标3", "value": "具体数值", "tone": "bear"}},
          {{"label": "真实指标4", "value": "具体数值", "tone": "neutral"}}
        ],
        "choices": [
          {{
            "id": "A",
            "style": "core",
            "label": "稳健防守/核心底仓方案标题",
            "detail": "具体仓位配比与防守动作",
            "return_pct": 2.8,
            "drawdown_pct": 1.5,
            "feedback": "本轮真实走势结果与犀利点评（50-90字）"
          }},
          {{
            "id": "B",
            "style": "barbell",
            "label": "哑铃适量高赔率出击方案标题",
            "detail": "80%底仓+20%受控高赔率仓位（含<=1.5%止损硬约束）",
            "return_pct": 9.4,
            "drawdown_pct": 3.2,
            "feedback": "本轮真实走势结果与犀利点评（50-90字）"
          }},
          {{
            "id": "C",
            "style": "degen",
            "label": "激进重仓/情绪化陷阱方案标题",
            "detail": "凭直觉满仓/高杠杆逆势或追高动作",
            "return_pct": -14.5,
            "drawdown_pct": 19.0,
            "feedback": "本轮真实走势结果与爆亏复盘（50-90字）"
          }}
        ]
      }},
      {{
        "round": 2,
        "phase_label": "第二轮 · 简短阶段名",
        "situation": "...",
        "signals": [ ... 3-4个真实指标卡 ... ],
        "choices": [ ... 必须包含 style 为 core, barbell, degen 各1个 ... ]
      }},
      {{
        "round": 3,
        "phase_label": "第三轮 · 终局拐点",
        "situation": "...",
        "signals": [ ... 3-4个真实指标卡 ... ],
        "choices": [ ... 必须包含 style 为 core, barbell, degen 各1个 ... ]
      }}
    ],
    "reveal": {{
      "historical_event": "此刻正式揭晓真实历史事件名称",
      "period": "真实历史时间段",
      "asset_focus": "真实对应的市场与核心资产",
      "what_actually_happened": "120-200字还原真实历史演进与本课机制如何精准兑现",
      "archetypes": {{
        "barbell": {{"title": "A9 哑铃猎手", "diagnosis": "肯定80/20纪律与非对称赔率意识，并指出下一阶段需警惕的偏差"}},
        "core": {{"title": "稳健复利守门人", "diagnosis": "肯定极低回撤与生存能力，同时指出如何用不超过2%预算的凸性仓位避免错失大周期主升"}},
        "degen": {{"title": "高波动情绪赌徒", "diagnosis": "一针见血剖析其行为偏差（叙事陷阱/无止损重仓/忽略分母水位），给出量化纠偏方案"}},
        "mixed": {{"title": "进阶体系交易者", "diagnosis": "分析其在防守与进攻间切换的得失，强调信号一致性与仓位边界"}}
      }}
    }}
  }},
  "quiz": [
    {{
      "id": "{lid}_q1",
      "scenario": "实战情景判断题1（给出一组真实盘面/宏观读数，考条件反射决策，绝不考背诵定义）",
      "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "correct_index": 1,
      "explanation": "深度解析（70-120字，讲清正确原因与其他干扰项错在哪里）"
    }},
    {{
      "id": "{lid}_q2",
      "scenario": "实战情景判断题2",
      "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "correct_index": 2,
      "explanation": "深度解析"
    }},
    {{
      "id": "{lid}_q3",
      "scenario": "实战情景判断题3（偏20%投机仓风控与失效止损）",
      "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "correct_index": 0,
      "explanation": "深度解析"
    }}
  ],
  "comic_panel": {{
    "title": "一图秒懂标题（8-18字）",
    "caption": "25-50字金句说明，点破左右两侧视角差异",
    "left_label": "散户 / A7 直觉视角（简短8-14字）",
    "right_label": "A9 职业量化视角（简短8-14字）"
  }}
}}

注意：
1. playable_case 的3轮选项顺序不必固定，可在不同轮次自然排列，但每轮必须恰好包含 style 分别为 "core"、"barbell"、"degen" 的3个选项；return_pct 为小数（如 8.5 或 -12.4），drawdown_pct 为非负数（如 3.2）。
2. quiz 的 correct_index 在 3 题中请合理分布（不要全选同一个索引）。
3. 严禁在 playable_case.title、briefing、rounds 中暴露真实年份（如 2007/2008/2020/2022/2023/2024）或真实股票/指数/央行名称。
4. 直接输出纯 JSON 对象，确保所有字符串正确转义。"""
    return system_prompt, user_prompt


def generate_text_for_lesson(
    mod: dict[str, Any],
    lesson: dict[str, Any],
    cfg: dict[str, str],
    force: bool = False,
    max_retries: int = 3,
) -> Path:
    lid = lesson["id"]
    mod_id = mod["id"]
    ENRICH_DIR.mkdir(parents=True, exist_ok=True)
    out_path = ENRICH_DIR / f"{lid}.json"

    existing_media: dict[str, Any] | None = None
    if out_path.is_file():
        try:
            existing = json.loads(out_path.read_text(encoding="utf-8"))
            existing_media = existing.get("media") if isinstance(existing, dict) else None
            if not force and not validate_enrich_schema(existing, expected_lesson_id=lid):
                print(f"[text] {lid}: valid cache exists, skipping (use --force to regenerate)")
                return out_path
        except Exception:
            pass

    default_media = {
        "cover": f"assets/visuals/{mod_id}/{lid}_cover.webp",
        "cover_alt": f"{lesson['title']} — 编辑部概念视觉隐喻",
        "comic": f"assets/visuals/{mod_id}/{lid}_comic.webp",
        "comic_alt": f"{lesson['title']} — 散户直觉 vs A9 职业视角对比图",
        "video": existing_media.get("video") if isinstance(existing_media, dict) else None,
    }

    sys_prompt, user_prompt = build_text_prompt(mod, lesson)
    last_err = ""
    for attempt in range(1, max_retries + 1):
        try:
            print(f"[text] {lid}: generating via chat model (attempt {attempt}/{max_retries})...")
            payload = {
                "model": cfg["chat_model"],
                "messages": [
                    {"role": "system", "content": sys_prompt},
                    {
                        "role": "user",
                        "content": user_prompt
                        if not last_err
                        else f"{user_prompt}\n\n上次输出校验失败，请修正以下问题后重新输出完整纯 JSON：{last_err}",
                    },
                ],
                "stream": False,
                "temperature": 0.45,
            }
            resp = http_json(f"{cfg['base_url']}/chat/completions", cfg["api_key"], payload=payload, timeout=240)
            content = resp["choices"][0]["message"]["content"]
            parsed = extract_json_object(content)
            parsed["lesson_id"] = lid
            parsed["module_id"] = mod_id
            parsed["version"] = 1
            parsed["title_zh"] = lesson["title"]
            parsed["media"] = default_media
            if isinstance(parsed.get("playable_case"), dict):
                parsed["playable_case"]["initial_capital"] = 1000000
                for idx, rnd in enumerate(parsed["playable_case"].get("rounds") or [], start=1):
                    if isinstance(rnd, dict):
                        rnd["round"] = idx

            errs = validate_enrich_schema(parsed, expected_lesson_id=lid)
            if errs:
                last_err = "; ".join(errs[:8])
                print(f"[text] {lid}: schema validation failed: {last_err}")
                continue

            out_path.write_text(json.dumps(parsed, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            print(f"[text] {lid}: saved valid JSON -> {out_path.relative_to(REPO_ROOT)}")
            return out_path
        except Exception as exc:
            last_err = str(exc)
            print(f"[text] {lid}: error on attempt {attempt}: {last_err}")
            time.sleep(2 * attempt)

    raise RuntimeError(f"Failed to generate valid enrich JSON for {lid} after {max_retries} attempts: {last_err}")


def build_image_prompts(mod: dict[str, Any], lesson: dict[str, Any]) -> tuple[str, str]:
    lid = lesson["id"]
    hint = LESSON_HINTS.get(lid, {})
    cover_core = hint.get(
        "cover_visual",
        f"An editorial conceptual architectural metaphor illustrating quantitative finance principle '{lesson.get('title_en') or lesson['title']}' in '{mod.get('title_en') or mod['title']}'.",
    )
    comic_core = hint.get(
        "comic_visual",
        f"A clean two-panel horizontal editorial diptych divided by a thin charcoal hairline on warm ivory paper comparing emotional retail trading pitfalls on the left versus calm systematic institutional execution on the right for '{lesson.get('title_en') or lesson['title']}'.",
    )
    return (
        f"{cover_core} {EDITORIAL_STYLE_LOCK}",
        f"{comic_core} {EDITORIAL_STYLE_LOCK}",
    )


def verify_and_compress_webp(raw_bytes: bytes, out_path: Path, max_bytes: int = MAX_WEBP_BYTES) -> int:
    """Validate decoded image is non-blank/non-corrupt and compress to lightweight 16:9 WebP."""
    with Image.open(io.BytesIO(raw_bytes)) as img:
        img.load()
        rgb = img.convert("RGB")
        w, h = rgb.size
        if w < 320 or h < 180:
            raise ValueError(f"Image resolution too small: {w}x{h}")
        stat = ImageStat.Stat(rgb)
        avg_std = sum(stat.stddev) / 3.0
        if avg_std < 8.0:
            raise ValueError(f"Image appears blank or flat (stddev={avg_std:.2f})")

        best_bytes: bytes | None = None
        for target_w in (1280, 1120, 960):
            if w > target_w:
                target_h = max(1, int(round(h * (target_w / w))))
                resized = rgb.resize((target_w, target_h), Image.Resampling.LANCZOS)
            else:
                resized = rgb
            for quality in (84, 78, 72, 66, 60, 54):
                buf = io.BytesIO()
                resized.save(buf, format="WEBP", quality=quality, method=6)
                candidate = buf.getvalue()
                best_bytes = candidate
                if len(candidate) <= max_bytes:
                    out_path.parent.mkdir(parents=True, exist_ok=True)
                    out_path.write_bytes(candidate)
                    with Image.open(out_path) as check_img:
                        check_img.verify()
                    return len(candidate)

        assert best_bytes is not None
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(best_bytes)
        return len(best_bytes)


def is_valid_webp_file(img_path: Path) -> bool:
    if not img_path.is_file() or img_path.stat().st_size < 4096 or img_path.stat().st_size > MAX_WEBP_BYTES:
        return False
    try:
        with Image.open(img_path) as img:
            img.load()
            w, h = img.size
            if w < 320 or h < 180:
                return False
            stat = ImageStat.Stat(img.convert("RGB"))
            return (sum(stat.stddev) / 3.0) >= 8.0
    except Exception:
        return False


def generate_single_image(
    prompt: str,
    out_path: Path,
    cfg: dict[str, str],
    force: bool = False,
    max_retries: int = 3,
) -> Path:
    if not force and is_valid_webp_file(out_path):
        print(f"[image] {out_path.name}: valid WebP exists ({out_path.stat().st_size // 1024}KB), skipping")
        return out_path

    last_err = ""
    for attempt in range(1, max_retries + 1):
        try:
            print(f"[image] {out_path.name}: generating via image model (attempt {attempt}/{max_retries})...")
            payload = {
                "model": cfg["image_model"],
                "prompt": prompt,
                "size": "16:9",
                "response_format": "url",
            }
            resp = http_json(f"{cfg['base_url']}/images/generations", cfg["api_key"], payload=payload, timeout=300)
            items = resp.get("data") or []
            if not items or not items[0].get("url"):
                raise ValueError(f"Unexpected image response: {str(resp)[:200]}")
            img_url = items[0]["url"]
            raw = http_download(img_url, cfg["api_key"], base_url=cfg["base_url"], timeout=180)
            size_bytes = verify_and_compress_webp(raw, out_path)
            print(f"[image] {out_path.name}: saved {size_bytes / 1024:.1f}KB -> {out_path.relative_to(REPO_ROOT)}")
            return out_path
        except Exception as exc:
            last_err = str(exc)
            print(f"[image] {out_path.name}: attempt {attempt} failed: {last_err}")
            time.sleep(3 * attempt)

    raise RuntimeError(f"Failed generating image {out_path.name}: {last_err}")


def resolve_ffmpeg_exe() -> str:
    sys_ffmpeg = shutil.which("ffmpeg")
    if sys_ffmpeg:
        return sys_ffmpeg
    try:
        import imageio_ffmpeg  # type: ignore

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        pass
    uv_bin = shutil.which("uv")
    if uv_bin:
        proc = subprocess.run(
            [uv_bin, "run", "--with", "imageio-ffmpeg", "python3", "-c", "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())"],
            capture_output=True,
            text=True,
            check=False,
        )
        exe = proc.stdout.strip().splitlines()[-1].strip() if proc.stdout.strip() else ""
        if exe and Path(exe).is_file():
            return exe
    raise RuntimeError("ffmpeg not found in PATH and imageio-ffmpeg could not be resolved")


def compress_video_and_poster(
    raw_mp4: Path,
    compressed_mp4: Path,
    poster_webp: Path,
    max_bytes: int = MAX_MP4_BYTES,
) -> tuple[int, int]:
    ffmpeg = resolve_ffmpeg_exe()
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tf:
        tmp_poster_png = Path(tf.name)
    try:
        subprocess.run(
            [
                ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
                "-ss", "1.5", "-i", str(raw_mp4), "-frames:v", "1",
                str(tmp_poster_png),
            ],
            check=True,
        )
        poster_size = verify_and_compress_webp(tmp_poster_png.read_bytes(), poster_webp, max_bytes=150 * 1024)
    finally:
        tmp_poster_png.unlink(missing_ok=True)

    for scale_w, crf, ab in ((960, 26, "96k"), (960, 29, "80k"), (854, 31, "64k"), (720, 33, "64k")):
        subprocess.run(
            [
                ffmpeg, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(raw_mp4),
                "-vf", f"scale='min({scale_w},iw)':-2",
                "-c:v", "libx264", "-preset", "medium", "-crf", str(crf),
                "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", ab, "-ac", "2",
                "-movflags", "+faststart",
                str(compressed_mp4),
            ],
            check=True,
        )
        mp4_size = compressed_mp4.stat().st_size
        if mp4_size <= max_bytes:
            return mp4_size, poster_size
    return compressed_mp4.stat().st_size, poster_size


def upload_video_to_release(
    mp4_path: Path,
    repo_slug: str = DEFAULT_REPO_SLUG,
    release_tag: str = DEFAULT_RELEASE_TAG,
) -> str:
    """Ensure GitHub Release exists and upload MP4 asset; return public download URL."""
    check = subprocess.run(
        ["gh", "release", "view", release_tag, "--repo", repo_slug],
        capture_output=True,
        text=True,
        check=False,
    )
    if check.returncode != 0:
        subprocess.run(
            [
                "gh", "release", "create", release_tag,
                "--repo", repo_slug,
                "--title", "InvestLearning Multimodal Media Assets",
                "--notes", "Compressed educational video assets for InvestLearning Practical Dojo (hosted outside git history).",
            ],
            check=True,
        )
    subprocess.run(
        ["gh", "release", "upload", release_tag, str(mp4_path), "--repo", repo_slug, "--clobber"],
        check=True,
    )
    return f"https://github.com/{repo_slug}/releases/download/{release_tag}/{mp4_path.name}"


def generate_video_for_lesson(
    mod: dict[str, Any],
    lesson: dict[str, Any],
    cfg: dict[str, str],
    output_dir: Path,
    upload_release: str | None = None,
    repo_slug: str = DEFAULT_REPO_SLUG,
    max_retries: int = 3,
    video_duration: int = 10,
) -> dict[str, Any]:
    lid = lesson["id"]
    mod_id = mod["id"]
    hint = LESSON_HINTS.get(lid, {})
    prompt = hint.get(
        "video_prompt",
        f"手绘金融编辑部建筑插画质感，围绕「{lesson['title']}」核心物理传导机制生成一段横屏动画，平滑镜头推进，无文字",
    )
    caption = hint.get("video_caption", f"音画机制短片：{lesson['title']}")

    task_id = ""
    video_url = ""
    last_err = ""
    for attempt in range(1, max_retries + 1):
        try:
            print(f"[video] {lid}: submitting {video_duration}s 16:9 job to video model (attempt {attempt}/{max_retries})...")
            req_payload: dict[str, Any] = {
                "model": cfg["video_model"],
                "prompt": prompt,
                "duration": video_duration,
                "aspect_ratio": "16:9",
            }
            submit_resp = http_json(
                f"{cfg['base_url']}/videos",
                cfg["api_key"],
                payload=req_payload,
                timeout=120,
            )
            task_id = submit_resp.get("id") or ""
            if not task_id:
                raise RuntimeError(f"Video submit did not return task id: {submit_resp}")
            print(f"[video] {lid}: queued task_id={task_id}, polling up to 600s...")

            deadline = time.time() + 600
            video_url = ""
            while time.time() < deadline:
                time.sleep(8)
                status_resp = http_json(f"{cfg['base_url']}/videos/{task_id}", cfg["api_key"], timeout=60)
                st = (status_resp.get("status") or "").lower()
                prog = status_resp.get("progress", 0)
                print(f"[video] {lid}: status={st} progress={prog}%")
                if st in ("succeeded", "completed"):
                    video_url = (status_resp.get("result") or {}).get("url") or f"{cfg['base_url']}/videos/{task_id}/content"
                    break
                if st in ("failed", "error", "cancelled"):
                    raise RuntimeError(f"Video generation failed: {status_resp.get('error') or status_resp}")
            else:
                raise TimeoutError(f"Video task {task_id} timed out after 600s")
            if video_url:
                break
        except Exception as exc:
            last_err = str(exc)
            print(f"[video] {lid}: attempt {attempt} failed: {last_err}")
            time.sleep(5)
    else:
        raise RuntimeError(f"Video generation failed for {lid} after {max_retries} attempts: {last_err}")

    output_dir.mkdir(parents=True, exist_ok=True)
    raw_mp4 = output_dir / f"{lid}_raw.mp4"
    slug_name = "m01_l01_net_liquidity.mp4" if lid == "m01_l01" else f"{lid}_mechanism.mp4"
    compressed_mp4 = output_dir / slug_name
    poster_webp = VISUALS_DIR / mod_id / f"{lid}_video_poster.webp"

    print(f"[video] {lid}: downloading raw video...")
    try:
        raw_bytes = http_download(f"{cfg['base_url']}/videos/{task_id}/content", cfg["api_key"], base_url=cfg["base_url"], timeout=240)
    except Exception:
        raw_bytes = http_download(video_url, cfg["api_key"], base_url=cfg["base_url"], timeout=240)
    raw_mp4.write_bytes(raw_bytes)
    print(f"[video] {lid}: raw video downloaded ({len(raw_bytes) / (1024 * 1024):.2f} MB), compressing with ffmpeg...")

    mp4_size, poster_size = compress_video_and_poster(raw_mp4, compressed_mp4, poster_webp)
    print(
        f"[video] {lid}: compressed MP4={mp4_size / (1024 * 1024):.2f}MB ({compressed_mp4}), "
        f"poster WebP={poster_size / 1024:.1f}KB ({poster_webp.relative_to(REPO_ROOT)})"
    )

    public_url = ""
    if upload_release:
        print(f"[video] {lid}: uploading {compressed_mp4.name} to GitHub Release {upload_release}...")
        public_url = upload_video_to_release(compressed_mp4, repo_slug=repo_slug, release_tag=upload_release)
        print(f"[video] {lid}: release asset URL -> {public_url}")

    video_meta = {
        "url": public_url or f"https://github.com/{repo_slug}/releases/download/{DEFAULT_RELEASE_TAG}/{slug_name}",
        "poster": f"assets/visuals/{mod_id}/{lid}_video_poster.webp",
        "duration_sec": video_duration,
        "caption": caption,
    }

    enrich_path = ENRICH_DIR / f"{lid}.json"
    if enrich_path.is_file():
        doc = json.loads(enrich_path.read_text(encoding="utf-8"))
        doc.setdefault("media", {})["video"] = video_meta
        enrich_path.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"[video] {lid}: updated media.video in {enrich_path.relative_to(REPO_ROOT)}")

    return {"mp4_path": str(compressed_mp4), "mp4_bytes": mp4_size, "video_meta": video_meta}


def write_enrich_manifest() -> Path:
    """Write web/data/enrich/index.json listing all valid enriched lesson IDs (prevents 404 fetches)."""
    ENRICH_DIR.mkdir(parents=True, exist_ok=True)
    lessons: list[str] = []
    for p in sorted(ENRICH_DIR.glob("m*_l*.json")):
        try:
            doc = json.loads(p.read_text(encoding="utf-8"))
            if not validate_enrich_schema(doc, expected_lesson_id=p.stem):
                lessons.append(p.stem)
        except Exception:
            continue
    manifest_path = ENRICH_DIR / "index.json"
    manifest = {"version": 1, "lessons": lessons}
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[manifest] wrote {len(lessons)} enriched lessons -> {manifest_path.relative_to(REPO_ROOT)}")
    return manifest_path


def load_modules(module_arg: str) -> list[dict[str, Any]]:
    if module_arg.lower() == "all":
        paths = sorted(DATA_DIR.glob("m[0-9][0-9].json"))
    else:
        paths = [DATA_DIR / f"{m.strip()}.json" for m in module_arg.split(",") if m.strip()]
    modules = []
    for p in paths:
        if not p.is_file():
            raise FileNotFoundError(f"Module data file not found: {p}")
        modules.append(json.loads(p.read_text(encoding="utf-8")))
    return modules


def main() -> int:
    parser = argparse.ArgumentParser(description="InvestLearning Multimodal Enrichment Pipeline")
    parser.add_argument("--module", default="m01", help="Module id(s), e.g. m01, m02,m03, or all (supports future m11)")
    parser.add_argument("--lessons", default="", help="Optional comma-separated lesson ids, e.g. m01_l01,m01_l02")
    parser.add_argument("--text", action="store_true", help="Generate/validate structured practical JSON via chat model")
    parser.add_argument("--images", action="store_true", help="Generate editorial WebP cover + comic images")
    parser.add_argument("--video-lessons", default="", help="Comma-separated lesson ids for 15s mechanism clips")
    parser.add_argument("--upload-release", default="", help="Optional GitHub Release tag (e.g. media-v1) to upload compressed MP4")
    parser.add_argument("--video-out-dir", default="/tmp/investlearning_media", help="Scratch directory outside git repo for MP4 processing")
    parser.add_argument("--workers", type=int, default=4, help="Concurrent workers for text/image generation")
    parser.add_argument("--base-url", default="", help="OpenAI-compatible API base URL (overrides MULTIMODAL_API_BASE)")
    parser.add_argument("--chat-model", default="", help="Chat model ID (overrides CHAT_MODEL)")
    parser.add_argument("--image-model", default="", help="Image model ID (overrides IMAGE_MODEL)")
    parser.add_argument("--video-model", default="", help="Video model ID (overrides VIDEO_MODEL)")
    parser.add_argument("--force", action="store_true", help="Regenerate even if valid output already exists")
    parser.add_argument("--validate-only", action="store_true", help="Only validate existing enrich JSON files & rebuild manifest")
    args = parser.parse_args()

    modules = load_modules(args.module)
    lesson_filter = {x.strip() for x in args.lessons.split(",") if x.strip()}
    targets: list[tuple[dict[str, Any], dict[str, Any]]] = []
    for mod in modules:
        for les in mod.get("lessons", []):
            if not lesson_filter or les["id"] in lesson_filter:
                targets.append((mod, les))

    if not targets:
        print("No matching lessons found.", file=sys.stderr)
        return 1

    if args.validate_only:
        failed = 0
        for _, les in targets:
            lid = les["id"]
            ep = ENRICH_DIR / f"{lid}.json"
            if not ep.is_file():
                print(f"[validate] MISSING: {ep.relative_to(REPO_ROOT)}")
                failed += 1
                continue
            doc = json.loads(ep.read_text(encoding="utf-8"))
            errs = validate_enrich_schema(doc, expected_lesson_id=lid)
            if errs:
                print(f"[validate] FAIL {lid}: {errs}")
                failed += 1
            else:
                print(f"[validate] PASS {lid}")
        write_enrich_manifest()
        return 1 if failed else 0

    if not (args.text or args.images or args.video_lessons):
        parser.error("Specify at least one stage: --text, --images, --video-lessons, or --validate-only")

    cfg = resolve_api_config(args)
    workers = max(1, min(args.workers, 8))

    if args.text:
        with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
            futs = [
                ex.submit(generate_text_for_lesson, mod, les, cfg, args.force)
                for mod, les in targets
            ]
            for fut in concurrent.futures.as_completed(futs):
                fut.result()
        write_enrich_manifest()

    if args.images:
        image_jobs: list[tuple[str, Path]] = []
        for mod, les in targets:
            lid = les["id"]
            mod_id = mod["id"]
            cover_p, comic_p = build_image_prompts(mod, les)
            image_jobs.append((cover_p, VISUALS_DIR / mod_id / f"{lid}_cover.webp"))
            image_jobs.append((comic_p, VISUALS_DIR / mod_id / f"{lid}_comic.webp"))

        with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
            futs = [
                ex.submit(generate_single_image, prompt, out_p, cfg, args.force)
                for prompt, out_p in image_jobs
            ]
            for fut in concurrent.futures.as_completed(futs):
                fut.result()

    video_ids = [x.strip() for x in args.video_lessons.split(",") if x.strip()]
    if video_ids:
        lesson_map = {les["id"]: (mod, les) for mod, les in targets}
        for vid_lid in video_ids:
            if vid_lid not in lesson_map:
                raise ValueError(f"Video lesson {vid_lid} not found in selected module(s)")
            mod, les = lesson_map[vid_lid]
            generate_video_for_lesson(
                mod,
                les,
                cfg=cfg,
                output_dir=Path(args.video_out_dir),
                upload_release=args.upload_release or None,
            )
        write_enrich_manifest()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
