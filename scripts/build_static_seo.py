#!/usr/bin/env python3
"""
Build static SEO pages, flagship English landing page, sitemap.xml, robots.txt,
llms.txt (<= 15KB), and .well-known/agent-card.json from curriculum & live data.
"""

from __future__ import annotations

import html
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from en_lessons_data import EN_FLAGSHIP_BY_ID, EN_FLAGSHIP_LESSONS
from render_en_deepdive import build_english_deep_dive_pages
from render_en_pricing import build_english_pricing_page

WEB_DIR = REPO_ROOT / "web"
CURRICULUM_JS = WEB_DIR / "js" / "data-curriculum.js"
LIVE_DATA_JSON = WEB_DIR / "js" / "live-market-data.json"
BASE_URL = "https://invest.payai.win"
REPO_URL = "https://github.com/hsthanb4/investlearning"
CSS_VERSION = "20270101_v50"
DOJO_VERSION = "20270101_v263"

# Only English deep-dive pages that are 1:1 topical matches with the same Chinese lesson ID
# should emit bidirectional hreflang alternates. Module-level EN syntheses (m03_l01, m06_l01)
# span multiple Chinese lessons and must not falsely declare 1:1 hreflang parity.
EXACT_EN_ZH_HREFLANG_IDS = {
    "m01_l01",
    "m02_l01",
    "m04_l01",
    "m05_l01",
    "m07_l01",
    "m08_l01",
    "m09_l01",
    "m10_l01",
}

FONTS_HEAD = ""

THEME_BOOT_SCRIPT = (
    "<script>"
    "(function(){try{var t=localStorage.getItem('investlearning_theme');"
    "if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);"
    "}catch(e){}})();"
    "</script>"
)

LOCALE_BOOT_SCRIPT = (
    "<script>"
    "(function(){try{"
    "var p=new URLSearchParams(window.location.search);"
    "var ql=(p.get('lang')||'').toLowerCase();"
    "var sl=localStorage.getItem('investlearning_locale');"
    "var loc=(ql==='en'||ql==='zh')?ql:((sl==='en'||sl==='zh')?sl:((navigator.language||'zh').toLowerCase().indexOf('zh')===0?'zh':'en'));"
    "document.documentElement.setAttribute('data-locale',loc);"
    "document.documentElement.setAttribute('lang',loc==='en'?'en':'zh-CN');"
    "}catch(e){}})();"
    "</script>"
)

BRAND_MARK_SVG = (
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
    'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'
    '<polyline points="4 17 10 11 14 15 20 7"/>'
    '<polyline points="15 7 20 7 20 12"/>'
    "</svg>"
)

THEME_TOGGLE_SCRIPT = """
  <script>
    (function() {
      var SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="6.34" y2="17.66"/><line x1="17.66" y1="6.34" x2="19.07" y2="4.93"/></svg>';
      var MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
      var btn = document.getElementById('edThemeToggle');
      function syncIcon() {
        if (!btn) return;
        var dark = document.documentElement.getAttribute('data-theme') === 'dark';
        btn.innerHTML = dark ? SUN : MOON;
      }
      syncIcon();
      if (btn) {
        btn.addEventListener('click', function() {
          var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
          document.documentElement.setAttribute('data-theme', next);
          try { localStorage.setItem('investlearning_theme', next); } catch (e) {}
          syncIcon();
        });
      }
      var menuBtn = document.getElementById('edMobileMenuBtn');
      var drawer = document.getElementById('edMobileDrawer');
      if (menuBtn && drawer) {
        function closeDrawer() {
          drawer.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        }
        menuBtn.addEventListener('click', function() {
          var open = drawer.classList.toggle('open');
          menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        drawer.querySelectorAll('a').forEach(function(link) {
          link.addEventListener('click', closeDrawer);
        });
        document.addEventListener('keydown', function(e) {
          if (e.key === 'Escape') closeDrawer();
        });
      }
    })();
  </script>
""".rstrip()


def load_curriculum() -> list[dict[str, Any]]:
    raw = CURRICULUM_JS.read_text(encoding="utf-8")
    return json.loads(raw[raw.index("[") : raw.rindex("]") + 1])


def load_live_data() -> dict[str, Any]:
    return json.loads(LIVE_DATA_JSON.read_text(encoding="utf-8"))


def strip_html(text: str) -> str:
    no_tags = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", html.unescape(no_tags)).strip()


def truncate(text: str, limit: int = 160) -> str:
    clean = strip_html(text)
    if len(clean) <= limit:
        return clean
    cut = clean[: limit - 1]
    next_ch = clean[limit - 1 : limit]
    # Avoid chopping mid-word on ASCII/Latin words
    if next_ch and (next_ch.isalnum() or next_ch in "_-") and cut and (cut[-1].isalnum() or cut[-1] in "_-"):
        last_sep = max(cut.rfind(" "), cut.rfind("，"), cut.rfind("。"), cut.rfind("；"))
        if last_sep >= int(limit * 0.55):
            cut = cut[:last_sep]
    # Trim unclosed parenthetical fragment or dangling connector word
    if cut.count("(") > cut.count(")"):
        p_idx = cut.rfind("(")
        if p_idx >= int(limit * 0.55):
            cut = cut[:p_idx]
    cut = re.sub(r"\s+(?:and|or|to|of|in|on|by|for|via|with|the|a|an|into|from)$", "", cut.rstrip(" ,.;:-—–，。；：("), flags=re.IGNORECASE)
    return cut.rstrip(" ,.;:-—–，。；：(") + "…"


def esc(val: Any) -> str:
    return html.escape(str(val or ""), quote=True)


def flatten_lessons(modules: list[dict[str, Any]]) -> list[tuple[dict[str, Any], dict[str, Any]]]:
    return [(mod, lesson) for mod in modules for lesson in mod.get("lessons", [])]


def build_lesson_pages(modules: list[dict[str, Any]]) -> list[str]:
    out_dir = WEB_DIR / "lessons"
    out_dir.mkdir(parents=True, exist_ok=True)
    flat = flatten_lessons(modules)
    generated_ids: list[str] = []

    for idx, (mod, lesson) in enumerate(flat):
        lid = lesson["id"]
        generated_ids.append(lid)
        title = lesson["title"]
        title_en = lesson.get("title_en", title)
        summary_en = strip_html(lesson.get("summary_en", ""))
        mod_en = mod.get("title_en", mod["title"])
        canonical = f"{BASE_URL}/lessons/{lid}"
        objectives = [strip_html(o) for o in lesson.get("objectives", [])]
        objectives_en = [strip_html(o) for o in lesson.get("objectives_en", [])]
        bridge = strip_html(lesson.get("chapter_bridge", ""))
        analogy = strip_html(lesson.get("feynman_analogy", ""))
        summary_source = summary_en or bridge or (objectives_en[0] if objectives_en else mod.get("desc_en", ""))
        meta_desc = truncate(f"{title_en} ({title}) — {mod_en}: {summary_source}", 165)

        qa_items = [strip_html(item.get("q", "")) for item in lesson.get("qa", []) if item.get("q")]
        prev_lesson = flat[idx - 1][1] if idx > 0 else None
        next_lesson = flat[idx + 1][1] if idx + 1 < len(flat) else None
        prev_link = (
            f'<a class="ed-btn ed-btn-sm" href="{prev_lesson["id"]}.html" '
            f'data-i18n-zh="上一课：{esc(prev_lesson["title"])}" '
            f'data-i18n-en="Previous: {esc(prev_lesson.get("title_en", prev_lesson["title"]))}">'
            f'上一课：{esc(prev_lesson["title"])}</a>'
            if prev_lesson
            else "<span></span>"
        )
        next_link = (
            f'<a class="ed-btn ed-btn-sm" href="{next_lesson["id"]}.html" '
            f'data-i18n-zh="下一课：{esc(next_lesson["title"])}" '
            f'data-i18n-en="Next: {esc(next_lesson.get("title_en", next_lesson["title"]))}">'
            f'下一课：{esc(next_lesson["title"])}</a>'
            if next_lesson
            else "<span></span>"
        )
        has_en_deepdive = lid in EN_FLAGSHIP_BY_ID
        has_exact_en_hreflang = lid in EXACT_EN_ZH_HREFLANG_IDS
        deepdive_cta = (
            f'        <a class="ed-btn i18n-en-only" href="../en/lessons/{esc(lid)}.html">Read Native English Deep Dive</a>\n'
            if has_exact_en_hreflang
            else ""
        )
        en_alt_link = (
            f'  <link rel="alternate" hreflang="zh-CN" href="{canonical}">\n'
            f'  <link rel="alternate" hreflang="en" href="{BASE_URL}/en/lessons/{lid}">\n'
            f'  <link rel="alternate" hreflang="x-default" href="{canonical}">\n'
            if has_exact_en_hreflang
            else f'  <link rel="alternate" hreflang="zh-CN" href="{canonical}">\n'
            f'  <link rel="alternate" hreflang="en" href="{canonical}?lang=en">\n'
            f'  <link rel="alternate" hreflang="x-default" href="{canonical}">\n'
        )

        faq_entities = []
        for item in lesson.get("qa", [])[:3]:
            q_txt = strip_html(item.get("q", ""))
            a_txt = strip_html(item.get("a") or item.get("ans") or item.get("answer") or "")
            if q_txt and a_txt:
                faq_entities.append(
                    {
                        "@type": "Question",
                        "name": q_txt,
                        "acceptedAnswer": {"@type": "Answer", "text": truncate(a_txt, 320)},
                    }
                )

        ld_graph: list[dict[str, Any]] = [
            {
                "@type": "LearningResource",
                "name": f"{title_en} ({title}) — Module {mod['num']} Lesson {lesson['num']}",
                "description": meta_desc,
                "url": canonical,
                "inLanguage": ["en", "zh-CN"],
                "educationalLevel": "Intermediate to Advanced Quantitative Finance",
                "learningResourceType": "Lesson",
                "isAccessibleForFree": True,
                "license": "https://opensource.org/licenses/MIT",
                "isPartOf": {
                    "@type": "Course",
                    "name": f"InvestLearning: {mod_en}",
                    "description": strip_html(mod.get("desc_en", mod.get("desc", ""))),
                    "url": f"{BASE_URL}/en/",
                    "provider": {"@type": "Organization", "name": "InvestLearning Open-Source Project", "url": REPO_URL},
                },
                "teaches": (objectives_en + objectives)[:4],
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "InvestLearning", "item": f"{BASE_URL}/"},
                    {"@type": "ListItem", "position": 2, "name": f"Module {mod['num']}: {mod_en}", "item": f"{BASE_URL}/en/#curriculum"},
                    {"@type": "ListItem", "position": 3, "name": title_en, "item": canonical},
                ],
            },
        ]
        if faq_entities:
            ld_graph.append({"@type": "FAQPage", "mainEntity": faq_entities})
        json_ld = {"@context": "https://schema.org", "@graph": ld_graph}

        obj_en_html = (
            '<div class="i18n-en-only"><h2>Learning Objectives</h2><ul>' + "".join(f"<li>{esc(o)}</li>" for o in objectives_en) + "</ul></div>"
            if objectives_en
            else ""
        )
        obj_zh_html = (
            '<div class="i18n-zh-only"><h2>本课学习目标</h2><ul>' + "".join(f"<li>{esc(o)}</li>" for o in objectives) + "</ul></div>"
            if objectives
            else ""
        )
        qa_html = (
            '<div class="i18n-zh-only"><h2>核心思考与复盘问题</h2><ul>' + "".join(f"<li>{esc(q)}</li>" for q in qa_items) + "</ul></div>"
            if qa_items
            else ""
        )
        analogy_html = f'<div class="i18n-zh-only"><h2>第一性原理直觉</h2><p>{esc(analogy)}</p></div>' if analogy else ""
        summary_en_html = f'<p class="i18n-en-only"><strong>Overview:</strong> {esc(summary_en)}</p>' if summary_en else ""
        bridge_html = f'<p class="i18n-zh-only"><strong>课程脉络：</strong>{esc(bridge)}</p>' if bridge else ""
        time_zh = str(lesson.get("time", "35 分钟"))
        time_en = time_zh.replace("分钟", "min")

        og_img = f"{BASE_URL}/assets/og/{lid}.png" if has_en_deepdive else f"{BASE_URL}/assets/og/home-en.png"
        has_enrich = (WEB_DIR / "data" / "enrich" / f"{lid}.json").is_file()
        dojo_css_tag = (
            f'\n  <link rel="stylesheet" href="../css/a9-dojo.css?v={DOJO_VERSION}">\n  <link rel="stylesheet" href="../css/a9-dojo-v2.css?v={DOJO_VERSION}">'
            if has_enrich
            else ""
        )
        dojo_mount_html = (
            '\n    <div id="a9DojoModeSwitcher" class="dojo-is-hidden"></div>'
            '\n    <div id="a9DojoPracticalView" class="dojo-is-hidden"></div>'
            if has_enrich
            else ""
        )
        academic_id_attr = ' id="staticAcademicSection"' if has_enrich else ""
        dojo_boot_script = (
            f"""
  <script src="../js/a9-dojo.js?v={DOJO_VERSION}"></script>
  <script src="../js/a9-dojo-v2.js?v={DOJO_VERSION}"></script>
  <script>
    (function() {{
      var cachedEnrich = null;
      var lessonId = {json.dumps(lid)};
      function activeLocale() {{
        return document.documentElement.getAttribute('data-locale') === 'en' ? 'en' : 'zh';
      }}
      function syncStaticI18n() {{
        var loc = activeLocale();
        var btn = document.getElementById('edLocaleToggle');
        if (btn) btn.textContent = loc === 'en' ? 'EN / 中文' : '中文 / EN';
        document.querySelectorAll('[data-i18n-zh][data-i18n-en]').forEach(function(el) {{
          var txt = loc === 'en' ? el.getAttribute('data-i18n-en') : el.getAttribute('data-i18n-zh');
          if (txt !== null) el.textContent = txt;
        }});
        var spaHref = '../index.html?lang=' + loc + '#' + lessonId;
        document.querySelectorAll('[data-spa-lesson-link]').forEach(function(a) {{
          a.setAttribute('href', spaHref);
        }});
        var labHref = '../lab/index.html?lang=' + loc;
        document.querySelectorAll('[data-lab-link]').forEach(function(a) {{
          a.setAttribute('href', labHref);
        }});
      }}
      function mountDojo() {{
        if (!cachedEnrich || typeof window.A9Dojo === 'undefined') return;
        var loc = activeLocale();
        window.A9Dojo.mountLessonDualMode({{
          lessonId: lessonId,
          enrichData: cachedEnrich,
          switcherMount: document.getElementById('a9DojoModeSwitcher'),
          practicalMount: document.getElementById('a9DojoPracticalView'),
          academicElements: [document.getElementById('staticAcademicSection')],
          assetPrefix: '../',
          interactiveSpaHref: '../index.html?lang=' + loc + '#' + lessonId,
          locale: loc
        }});
      }}
      syncStaticI18n();
      var shareBtn = document.getElementById('edShareLessonBtn');
      if (shareBtn) {{
        shareBtn.addEventListener('click', function() {{
          var loc = activeLocale();
          var u = new URL(window.location.href);
          u.searchParams.set('lang', loc);
          var lbl = shareBtn.querySelector('span');
          if (navigator.clipboard && navigator.clipboard.writeText) {{
            navigator.clipboard.writeText(u.toString()).then(function() {{
              if (lbl) lbl.textContent = loc === 'en' ? 'Link Copied' : '已复制链接';
              setTimeout(function() {{ syncStaticI18n(); }}, 1600);
            }}).catch(function() {{}});
          }}
        }});
      }}
      var locBtn = document.getElementById('edLocaleToggle');
      if (locBtn) {{
        locBtn.addEventListener('click', function() {{
          var next = activeLocale() === 'en' ? 'zh' : 'en';
          document.documentElement.setAttribute('data-locale', next);
          document.documentElement.setAttribute('lang', next === 'en' ? 'en' : 'zh-CN');
          try {{ localStorage.setItem('investlearning_locale', next); }} catch (e) {{}}
          syncStaticI18n();
          mountDojo();
        }});
      }}
      if (typeof window.A9Dojo !== 'undefined') {{
        window.A9Dojo.loadLessonEnrich(lessonId, '../').then(function(enrichData) {{
          if (!enrichData) return;
          cachedEnrich = enrichData;
          mountDojo();
        }});
      }}
    }})();
  </script>"""
            if has_enrich
            else ""
        )
        page_html = f"""<!DOCTYPE html>
<html lang="zh-CN" data-theme="light" data-locale="zh">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(title_en)} | {esc(title)} | InvestLearning</title>
  <meta name="description" content="{esc(meta_desc)}">
  <link rel="canonical" href="{canonical}">
{en_alt_link}  <link rel="icon" href="../favicon.ico" sizes="any">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="InvestLearning">
  <meta property="og:title" content="{esc(title_en)} | {esc(title)} | InvestLearning">
  <meta property="og:description" content="{esc(meta_desc)}">
  <meta property="og:url" content="{canonical}">
  <meta property="og:image" content="{og_img}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="{esc(title_en)} — InvestLearning">
  <meta property="og:locale" content="zh_CN">
  <meta property="og:locale:alternate" content="en_US">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{esc(title_en)} | InvestLearning">
  <meta name="twitter:description" content="{esc(meta_desc)}">
  <meta name="twitter:image" content="{og_img}">
  <meta name="twitter:image:alt" content="{esc(title_en)} — InvestLearning">
  {THEME_BOOT_SCRIPT}
  {LOCALE_BOOT_SCRIPT}
  <link rel="stylesheet" href="../css/editorial.css?v={CSS_VERSION}">{dojo_css_tag}
  <script type="application/ld+json">{json.dumps(json_ld, ensure_ascii=False)}</script>
</head>
<body>
  <header class="ed-header">
    <div class="ed-header-inner">
      <a href="../index.html" class="ed-brand">
        <span class="ed-brand-mark" aria-hidden="true">{BRAND_MARK_SVG}</span>
        <span>InvestLearning</span>
      </a>
      <nav class="ed-nav" aria-label="Primary navigation">
        <a href="../index.html" data-i18n-zh="课程总览" data-i18n-en="Overview">课程总览</a>
        <a href="../index.html#{esc(lid)}" class="active" data-spa-lesson-link data-i18n-zh="交互式课程" data-i18n-en="Interactive Lesson">交互式课程</a>
        <a href="../lab/index.html" data-lab-link data-i18n-zh="量化实验室" data-i18n-en="Quant Lab">量化实验室</a>
        <a href="../en/index.html" data-i18n-zh="英文精讲" data-i18n-en="English Hub">英文精讲</a>
        <a href="../legal/disclaimer.html" data-i18n-zh="免责声明" data-i18n-en="Disclaimer">免责声明</a>
      </nav>
      <div class="ed-header-actions">
        <button type="button" class="ed-pill-link" id="edLocaleToggle" title="切换语言 / Switch Language">中文 / EN</button>
        <button class="ed-icon-btn" id="edThemeToggle" aria-label="Toggle color theme" title="Toggle color theme"></button>
        <button type="button" class="ed-icon-btn ed-mobile-menu-btn" id="edMobileMenuBtn" aria-label="Toggle navigation menu" aria-expanded="false" aria-controls="edMobileDrawer">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
        </button>
      </div>
    </div>
    <nav class="ed-mobile-drawer" id="edMobileDrawer" aria-label="Mobile navigation">
      <div class="ed-mobile-drawer-inner">
        <a href="../index.html" data-i18n-zh="课程总览" data-i18n-en="Overview">课程总览</a>
        <a href="../index.html#{esc(lid)}" class="active" data-spa-lesson-link data-i18n-zh="交互式课程与 Python 沙盒" data-i18n-en="Interactive Lesson &amp; Python Lab">交互式课程与 Python 沙盒</a>
        <a href="../lab/index.html" data-lab-link data-i18n-zh="量化实盘实验室" data-i18n-en="Quant Research Lab">量化实盘实验室</a>
        <a href="../en/index.html" data-i18n-zh="英文精讲" data-i18n-en="English Hub">英文精讲</a>
        <a href="../legal/disclaimer.html" data-i18n-zh="免责声明" data-i18n-en="Disclaimer">免责声明</a>
      </div>
    </nav>
  </header>

  <main class="ed-main-narrow">
    <article class="ed-article-card">
      <div class="ed-eyebrow" data-i18n-zh="模块 {esc(mod['num'])} · {esc(mod['title'])} · 第 {esc(lesson['num'])} 课" data-i18n-en="Module {esc(mod['num'])} · {esc(mod_en)} · Lesson {esc(lesson['num'])}">模块 {esc(mod['num'])} · {esc(mod['title'])} · 第 {esc(lesson['num'])} 课</div>
      <h1 class="i18n-zh-only">{esc(title)}</h1>
      <h1 class="i18n-en-only">{esc(title_en)}</h1>
      <div class="ed-meta-row">
        <span class="ed-pill">ID: {esc(lid)}</span>
        <span class="ed-pill" data-i18n-zh="{esc(mod['title'])}" data-i18n-en="{esc(mod_en)}">{esc(mod['title'])}</span>
        <span class="ed-pill" data-i18n-zh="{esc(time_zh)}" data-i18n-en="{esc(time_en)}">{esc(time_zh)}</span>
        <span class="ed-pill" data-i18n-zh="MIT 开源免费" data-i18n-en="MIT Open-Source">MIT 开源免费</span>
      </div>
      {summary_en_html}
      {bridge_html}
      <div class="ed-cta-row">
        <a class="ed-btn ed-btn-primary" href="../index.html#{esc(lid)}" data-spa-lesson-link data-i18n-zh="打开交互式课程与 Python 沙盒" data-i18n-en="Open Interactive Lesson &amp; Python Lab">打开交互式课程与 Python 沙盒</a>
{deepdive_cta}        <a class="ed-btn" href="../index.html" data-i18n-zh="返回 10 大模块总览" data-i18n-en="Explore All 10 Modules">返回 10 大模块总览</a>
      </div>
      <div class="ed-utility-strip">
        <button type="button" class="ed-utility-btn" id="edShareLessonBtn">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
          <span data-i18n-zh="复制分享链接" data-i18n-en="Copy Share Link">复制分享链接</span>
        </button>
        <a class="ed-utility-btn" href="{REPO_URL}" target="_blank" rel="noopener">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          <span data-i18n-zh="GitHub Star 开源仓库" data-i18n-en="Star on GitHub">GitHub Star 开源仓库</span>
        </a>
      </div>
    </article>{dojo_mount_html}

    <section class="ed-article-card"{academic_id_attr}>
      {obj_en_html}
      {obj_zh_html}
      {analogy_html}
      {qa_html}
    </section>

    <div class="ed-disclaimer">
      <div class="i18n-zh-only"><strong>仅供教学与量化工程研究，不构成投资建议：</strong>本课程及配套代码、模拟与历史案例均严格用于教育研究目的，历史回测表现不代表未来收益。详情请阅读 <a href="../legal/disclaimer.html">免责声明</a>。</div>
      <div class="i18n-en-only"><strong>Educational Purpose Only — Not Financial Advice:</strong> This lesson and its accompanying code and simulations are provided strictly for educational and quantitative engineering study. Hypothetical or backtested results are not indicative of future performance. Read the full <a href="../legal/disclaimer.html">Financial &amp; Educational Disclaimer</a>.</div>
    </div>

    <div class="ed-pager">{prev_link}{next_link}</div>
  </main>

  <footer class="ed-footer">
    <div class="ed-footer-inner narrow">
      <span data-i18n-zh="InvestLearning 开源量化金融课程体系（MIT 协议）" data-i18n-en="InvestLearning Open-Source Quantitative Finance Curriculum (MIT License)">InvestLearning 开源量化金融课程体系（MIT 协议）</span>
      <div class="ed-footer-links">
        <a href="../legal/disclaimer.html" data-i18n-zh="免责声明" data-i18n-en="Disclaimer">免责声明</a>
        <a href="../legal/terms.html" data-i18n-zh="服务条款" data-i18n-en="Terms">服务条款</a>
        <a href="../legal/privacy.html" data-i18n-zh="隐私政策" data-i18n-en="Privacy">隐私政策</a>
        <a href="../index.html" data-i18n-zh="首页" data-i18n-en="Home">首页</a>
      </div>
    </div>
  </footer>
{THEME_TOGGLE_SCRIPT}{dojo_boot_script}
</body>
</html>
"""
        (out_dir / f"{lid}.html").write_text(page_html, encoding="utf-8")

    return generated_ids


def build_english_landing(modules: list[dict[str, Any]], live_data: dict[str, Any]) -> None:
    en_dir = WEB_DIR / "en"
    en_dir.mkdir(parents=True, exist_ok=True)
    m = live_data.get("metrics", {})
    fed = m.get("fed_liquidity", {})
    yc = m.get("yield_curve", {})
    vix = m.get("vix", {})
    dxy = m.get("usd_broad") or m.get("dxy", {})
    updated_at = live_data.get("updated_at", "Daily snapshot")
    source = live_data.get("source", "FRED & Global Market Feeds")

    net_raw = fed.get("net_liquidity_b")
    net_fmt = f"${net_raw:,.1f} B" if isinstance(net_raw, (int, float)) else "-"
    impulse_raw = fed.get("impulse_4w_pct", 0)
    impulse_fmt = f"{'+' if isinstance(impulse_raw, (int, float)) and impulse_raw >= 0 else ''}{impulse_raw}%"
    spread_raw = yc.get("spread_bps", 0)
    spread_fmt = f"{'+' if isinstance(spread_raw, (int, float)) and spread_raw >= 0 else ''}{spread_raw} bps"

    total_lessons = sum(len(mod.get("lessons", [])) for mod in modules)

    # Exact 10-cell asymmetric bento layout: 2-wide + 3-col + 3-col + 2-wide = 10 cells (zero empty slots)
    bento_variants = {
        0: "bento-wide bento-slate",
        1: "bento-wide bento-tinted",
        4: "bento-tinted",
        8: "bento-wide",
        9: "bento-wide bento-slate",
    }

    deepdive_cards = "".join(
        f'<a class="ed-deepdive-card" href="lessons/{esc(d["id"])}.html">'
        f"<div>"
        f'<div class="bento-head"><span class="bento-num">MODULE {esc(d["module_num"])} · {esc(d["id"].upper())}</span>'
        f'<span class="bento-count">{esc(d["reading_time"])}</span></div>'
        f'<h3>{esc(d["title"])}</h3>'
        f'<p>{esc(truncate(d["summary"], 135))}</p>'
        f"</div>"
        f'<div class="ed-deepdive-foot"><span>Read Deep Dive + Pyodide Lab</span><span>MCP: {esc(d["mcp_tool"])}</span></div>'
        f"</a>"
        for d in EN_FLAGSHIP_LESSONS
    )

    mod_cards = []
    for idx, mod in enumerate(modules):
        variant = bento_variants.get(idx, "")
        lesson_items = []
        for l in mod.get("lessons", []):
            lid = l["id"]
            l_en = l.get("title_en", l["title"])
            if lid in EXACT_EN_ZH_HREFLANG_IDS:
                href = f"lessons/{esc(lid)}.html"
                badge = '<span class="bento-badge-en">EN Deep Dive</span>'
            else:
                href = f"../lessons/{esc(lid)}.html"
                badge = ""
            lesson_items.append(
                f"<li>"
                f'<span class="bento-lesson-main"><span class="bento-lesson-num">L{esc(l["num"])}</span>'
                f'<a href="{href}">{esc(l_en)}</a>{badge}</span>'
                f'<a class="bento-open-link" href="../index.html?lang=en#{esc(lid)}">Lab</a>'
                f"</li>"
            )
        mod_cards.append(
            f'<article class="bento-card {variant}">'
            f"<div>"
            f'<div class="bento-head">'
            f'<span class="bento-num">MODULE {esc(mod["num"])}</span>'
            f'<span class="bento-count">{len(mod.get("lessons", []))} lessons</span>'
            f"</div>"
            f'<h3>{esc(mod.get("title_en", mod["title"]))}</h3>'
            f'<div class="bento-zh">{esc(mod.get("desc_en", mod["title"]))}</div>'
            f"</div>"
            f'<ul class="bento-lessons">{"".join(lesson_items)}</ul>'
            f"</article>"
        )

    course_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Course",
                "name": "InvestLearning: Open-Source Quantitative Finance & Engineering Curriculum",
                "description": f"Open-source 10-module, {total_lessons}-lesson quantitative finance curriculum with Pyodide browser Python execution and deterministic Quant MCP server for humans and AI Agents.",
                "url": f"{BASE_URL}/en/",
                "inLanguage": ["en", "zh-CN"],
                "license": "https://opensource.org/licenses/MIT",
                "isAccessibleForFree": True,
                "provider": {"@type": "Organization", "name": "InvestLearning Open-Source Project", "url": REPO_URL},
            },
            {
                "@type": "FAQPage",
                "mainEntity": [
                    {
                        "@type": "Question",
                        "name": "How can engineers and AI agents use InvestLearning?",
                        "acceptedAnswer": {
                            "@type": "Answer",
                            "text": "Engineers can study 46 interactive lessons with browser Pyodide Python execution and a 20-year FRED Quant Lab; AI agents can connect to six deterministic Quant MCP tools via npx -y investlearning-mcp."
                        },
                    },
                    {
                        "@type": "Question",
                        "name": "Are the curriculum and local Quant MCP server free?",
                        "acceptedAnswer": {
                            "@type": "Answer",
                            "text": "Yes. All 10 modules, 46 lessons, browser Pyodide sandboxes, FRED Quant Lab, and local stdio Quant MCP server are permanently open-source under the MIT License."
                        },
                    },
                ],
            },
        ],
    }

    page_html = f"""<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>InvestLearning | Open-Source Quantitative Finance Curriculum &amp; Quant MCP Server</title>
  <meta name="description" content="Global open-source quantitative finance curriculum (10 modules, {total_lessons} lessons), live Federal Reserve net liquidity snapshot, browser Pyodide Python sandbox, and deterministic Quant Finance MCP server for AI Agents.">
  <link rel="canonical" href="{BASE_URL}/en/">
  <link rel="alternate" hreflang="en" href="{BASE_URL}/en/">
  <link rel="alternate" hreflang="zh-CN" href="{BASE_URL}/">
  <link rel="alternate" hreflang="x-default" href="{BASE_URL}/">
  <link rel="icon" href="../favicon.ico" sizes="any">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="InvestLearning">
  <meta property="og:title" content="InvestLearning | Quantitative Finance Curriculum &amp; Quant MCP Server">
  <meta property="og:description" content="10 modules, {total_lessons} lessons, real browser Pyodide Python execution, live FRED macro snapshot, and 6 deterministic Quant MCP tools.">
  <meta property="og:url" content="{BASE_URL}/en/">
  <meta property="og:image" content="{BASE_URL}/assets/og/home-en.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="InvestLearning Open-Source Quantitative Finance Curriculum">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="InvestLearning | Quantitative Finance Curriculum &amp; Quant MCP Server">
  <meta name="twitter:description" content="10 modules, {total_lessons} lessons, browser Pyodide Python lab, live FRED macro feed, and deterministic Quant MCP server.">
  <meta name="twitter:image" content="{BASE_URL}/assets/og/home-en.png">
  <meta name="twitter:image:alt" content="InvestLearning Open-Source Quantitative Finance Curriculum">
  {THEME_BOOT_SCRIPT}
  <link rel="stylesheet" href="../css/editorial.css?v={CSS_VERSION}">
  <script defer src="../js/funnel-telemetry.js?v={CSS_VERSION}"></script>
  <script type="application/ld+json">{json.dumps(course_ld, ensure_ascii=False)}</script>
</head>
<body>
  <header class="ed-header">
    <div class="ed-header-inner">
      <a href="index.html" class="ed-brand">
        <span class="ed-brand-mark" aria-hidden="true">{BRAND_MARK_SVG}</span>
        <span>InvestLearning</span>
      </a>
      <nav class="ed-nav" aria-label="Primary navigation">
        <a href="#curriculum">Curriculum</a>
        <a href="../lab/index.html">Quant Lab</a>
        <a href="#deepdives">Deep Dives</a>
        <a href="#mcp">Quant MCP</a>
        <a href="pricing.html">Pricing</a>
      </nav>
      <div class="ed-header-actions">
        <a href="../index.html?lang=zh" class="ed-pill-link">中文 / EN</a>
        <button class="ed-icon-btn" id="edThemeToggle" aria-label="Toggle color theme" title="Toggle color theme"></button>
        <a href="{REPO_URL}" target="_blank" rel="noopener" class="ed-icon-btn" aria-label="GitHub Repository" title="GitHub Repository">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>
        </a>
        <button type="button" class="ed-icon-btn ed-mobile-menu-btn" id="edMobileMenuBtn" aria-label="Toggle navigation menu" aria-expanded="false" aria-controls="edMobileDrawer">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
        </button>
      </div>
    </div>
    <nav class="ed-mobile-drawer" id="edMobileDrawer" aria-label="Mobile navigation">
      <div class="ed-mobile-drawer-inner">
        <a href="#macro">Live Macro</a>
        <a href="#curriculum">Curriculum</a>
        <a href="../lab/index.html">Quant Lab</a>
        <a href="#deepdives">Deep Dives</a>
        <a href="#mcp">Quant MCP</a>
        <a href="pricing.html">Pricing</a>
        <a href="../index.html?lang=zh">中文主站 (Interactive App)</a>
      </div>
    </nav>
  </header>

  <main class="ed-main">
    <!-- Section 1: Split Editorial Hero + Live Macro Telemetry Card -->
    <section class="ed-hero">
      <div>
        <div class="ed-eyebrow">OPEN-SOURCE QUANTITATIVE ENGINEERING</div>
        <h1 class="ed-hero-h1">Quantitative Finance for Humans &amp; AI Agents</h1>
        <p class="ed-hero-sub">Ten structured modules, live FRED regime radar &amp; crisis replay, Pyodide backtesting, and six deterministic Quant MCP tools.</p>
        <div class="ed-cta-row">
          <a class="ed-btn ed-btn-primary" href="../lab/index.html">Open Quant &amp; Crisis Lab</a>
          <a class="ed-btn" href="#deepdives">Read 10 English Deep Dives</a>
          <a class="ed-btn" href="#mcp">Connect Quant MCP</a>
        </div>
        <div class="ed-utility-strip">
          <a class="ed-utility-btn" href="{REPO_URL}" target="_blank" rel="noopener">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            <span>Star on GitHub</span>
          </a>
          <button type="button" class="ed-utility-btn" id="enCopyShareBtn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            <span>Copy Share Link</span>
          </button>
        </div>
      </div>

      <aside class="telemetry-card" aria-label="Live Federal Reserve Macro Telemetry">
        <div class="telemetry-card-head">
          <span class="telemetry-title">
            <span class="status-dot" id="heroStatusDot" aria-hidden="true"></span>
            <span>Macro Liquidity Telemetry</span>
          </span>
          <span class="telemetry-ts" id="heroUpdatedAt">{esc(updated_at)}</span>
        </div>
        <div class="telemetry-primary-metric">
          <div class="telemetry-label">Federal Reserve Net Liquidity</div>
          <div class="telemetry-value-lg" id="heroNetLiq">{esc(net_fmt)}</div>
          <div class="telemetry-equation" id="heroEquation">WALCL ${esc(fed.get("walcl_b", "-"))}B − TGA ${esc(fed.get("tga_b", "-"))}B − RRP ${esc(fed.get("rrp_b", "-"))}B</div>
        </div>
        <div class="telemetry-subgrid">
          <div>
            <div class="telemetry-label">4W Impulse</div>
            <div class="telemetry-mini-val" id="heroImpulse">{esc(impulse_fmt)}</div>
            <div class="telemetry-mini-sub">vs ${esc(fed.get("net_liq_4w_b", "-"))} B</div>
          </div>
          <div>
            <div class="telemetry-label">US 10Y − 2Y</div>
            <div class="telemetry-mini-val" id="heroSpread">{esc(spread_fmt)}</div>
            <div class="telemetry-mini-sub" id="heroYc">{esc(yc.get("us10y", "-"))}% / {esc(yc.get("us02y", "-"))}%</div>
          </div>
          <div>
            <div class="telemetry-label">VIX / USD Broad</div>
            <div class="telemetry-mini-val" id="heroVixDxy">{esc(vix.get("value", "-"))} / {esc(dxy.get("value", "-"))}</div>
            <div class="telemetry-mini-sub">FRED DTWEXBGS</div>
          </div>
        </div>
      </aside>
    </section>

    <!-- Section 2: Three Core Pillars & Embeddable Telemetry Feeds (Zero Metric Duplication) -->
    <section class="ed-section" id="macro">
      <div class="ed-section-head">
        <h2>Interactive Learning Stack &amp; Open Telemetry Feeds</h2>
        <p>Every concept connects first-principles intuition, 20-year Federal Reserve historical evidence, browser Python execution, and deterministic MCP tools.</p>
      </div>
      <div class="macro-strip">
        <div class="macro-strip-cell">
          <div class="telemetry-label">01 · CURRICULUM</div>
          <div class="macro-strip-val">10 EN + {total_lessons} ZH</div>
          <div class="macro-strip-meta">10 English deep-dive monographs + complete {total_lessons}-lesson Chinese curriculum with bilingual Dojo &amp; Pyodide labs</div>
        </div>
        <div class="macro-strip-cell">
          <div class="telemetry-label">02 · QUANT &amp; CRISIS LAB</div>
          <div class="macro-strip-val">20Y FRED History</div>
          <div class="macro-strip-meta">Causal regime percentiles, blind crisis replay &amp; anti-lookahead Pyodide backtests</div>
        </div>
        <div class="macro-strip-cell">
          <div class="telemetry-label">03 · DETERMINISTIC MCP</div>
          <div class="macro-strip-val">6 Quant Tools</div>
          <div class="macro-strip-meta">Zero-hallucination Kelly, VaR/CVaR, BSM Greeks &amp; overfitting stress tests</div>
        </div>
        <div class="macro-strip-cell">
          <div class="telemetry-label">04 · LICENSE &amp; PRIVACY</div>
          <div class="macro-strip-val">$0 · MIT Open Core</div>
          <div class="macro-strip-meta">100% static client-side execution · Zero login or tracking cookies</div>
        </div>
      </div>
      <div class="macro-feed-foot">
        <span>Macro Feed Updated: <span class="tabular" id="enUpdatedAt">{esc(updated_at)}</span> · Source: <span id="enSource">{esc(source)}</span></span>
        <div class="ed-cta-row">
          <button class="ed-btn ed-btn-sm" id="openEmbedModalBtn" type="button">Embed Live Widget</button>
          <a class="ed-btn ed-btn-sm" href="../widget/macro-liquidity.html" target="_blank" rel="noopener">Open Standalone Widget</a>
          <a href="../js/live-market-data.json">JSON Feed</a>
          <a href="../.well-known/agent-card.json">Agent Card</a>
          <a href="../llms.txt">llms.txt</a>
        </div>
      </div>
    </section>

    <!-- Section 3: 10 Flagship Native English Deep-Dive Lessons -->
    <section class="ed-section" id="deepdives">
      <div class="ed-section-head">
        <div class="ed-eyebrow">PUBLICATION-GRADE ENGLISH CURRICULUM</div>
        <h2>10 Flagship English Deep-Dive Monographs</h2>
        <p>Ten standalone English deep-dive monographs (one per module, including cross-lesson syntheses for Module 03 valuation and Module 06 Kelly/Risk Parity/CVaR) — paired with the full {total_lessons}-lesson Chinese curriculum, interactive bilingual Dojo packs, and Pyodide Python labs.</p>
      </div>
      <div class="ed-deepdive-grid">{deepdive_cards}</div>
    </section>

    <!-- Section 4: 10-Module Curriculum Bento Grid -->
    <section class="ed-section" id="curriculum">
      <div class="ed-section-head">
        <h2>Full Curriculum Architecture (10 EN Monographs + {total_lessons} ZH Lessons)</h2>
        <p>Every lesson ships with English metadata, bilingual Practical Dojo drills, and browser Pyodide execution. Full long-form text for all {total_lessons} lessons is published in Chinese, while 10 flagship monographs are authored natively in English.</p>
      </div>
      <div class="bento-grid">{''.join(mod_cards)}</div>
    </section>

    <!-- Section 5: Pyodide Sandbox & Deterministic Quant MCP Showcase -->
    <section class="ed-section" id="mcp">
      <div class="ed-section-head">
        <div class="ed-eyebrow">DETERMINISTIC AGENT INFRASTRUCTURE</div>
        <h2>Pyodide Sandbox &amp; Quant Finance MCP Server</h2>
        <p>Run verified Python modules directly in browser WebAssembly across all {total_lessons} lessons, or wire Claude Desktop, Cursor, and custom agents to six zero-hallucination quantitative tools.</p>
      </div>

      <div class="mcp-split">
        <div class="tool-list">
          <div class="tool-item">
            <div class="tool-item-name">get_macro_liquidity</div>
            <p class="tool-item-desc">Reads structured Fed Net Liquidity (WALCL − TGA − RRP), 10Y−2Y yield curve, VIX, and USD Broad (DTWEXBGS) snapshots with timestamps.</p>
          </div>
          <div class="tool-item">
            <div class="tool-item-name">calc_kelly_position</div>
            <p class="tool-item-desc">Computes exact full/half Kelly sizing, geometric growth drag (g = μ − ½σ²), and drawdown-constrained position caps.</p>
          </div>
          <div class="tool-item">
            <div class="tool-item-name">calc_portfolio_risk</div>
            <p class="tool-item-desc">Returns annualized return, volatility, Sharpe, Sortino, Maximum Drawdown, and historical VaR/CVaR (95% &amp; 99%).</p>
          </div>
          <div class="tool-item">
            <div class="tool-item-name">calc_option_greeks</div>
            <p class="tool-item-desc">Exact Black-Scholes-Merton pricing, Delta, Gamma, Vega, Theta, Rho, and Newton-Raphson implied volatility solver.</p>
          </div>
          <div class="tool-item">
            <div class="tool-item-name">run_backtest_audit</div>
            <p class="tool-item-desc">Enforces strict anti-lookahead execution (signal[t-1] × return[t]) with walk-forward OOS retention, cost survival bps, and regime attribution.</p>
          </div>
          <div class="tool-item">
            <div class="tool-item-name">run_strategy_stress_test</div>
            <p class="tool-item-desc">Overfitting gate: ±20% parameter cliff detection, seeded Monte Carlo permutation p-value, breakeven friction bps, and PASS/CAUTION/REJECT verdict.</p>
          </div>
        </div>

        <div class="terminal-frame">
          <div class="terminal-bar">
            <div class="terminal-dots" aria-hidden="true">
              <span class="terminal-dot"></span>
              <span class="terminal-dot"></span>
              <span class="terminal-dot"></span>
            </div>
            <div class="terminal-tabs" role="tablist" aria-label="MCP transport configuration">
              <button class="terminal-tab active" data-snippet="claude" role="tab" aria-selected="true">claude_desktop.json</button>
              <button class="terminal-tab" data-snippet="stdio" role="tab" aria-selected="false">stdio</button>
              <button class="terminal-tab" data-snippet="http" role="tab" aria-selected="false">HTTP JSON-RPC</button>
            </div>
            <button class="terminal-copy-btn" id="copyMcpBtn" type="button">Copy</button>
          </div>
          <pre class="terminal-body"><code id="mcpSnippetCode">{{
  "mcpServers": {{
    "investlearning-quant": {{
      "command": "npx",
      "args": ["-y", "investlearning-mcp"]
    }}
  }}
}}</code></pre>
          <div class="terminal-meta">
            <span>Node &gt;= 18 · Zero external dependencies</span>
            <a href="{REPO_URL}/tree/main/mcp-server" target="_blank" rel="noopener">mcp-server/README.md</a>
            <a href="{REPO_URL}/tree/main/skills/quant-risk-auditor" target="_blank" rel="noopener">Quant Risk Auditor Skill</a>
            <a href="../.well-known/agent-card.json">A2A Agent Card</a>
          </div>
        </div>
      </div>
    </section>

    <!-- Section 5: Transparent Access & Open-Source Roadmap -->
    <section class="ed-section" id="roadmap">
      <div class="ed-section-head">
        <h2>Open-Source Access &amp; Roadmap</h2>
        <p>Core curriculum, browser execution, and local MCP tooling remain permanently open-source under the MIT License.</p>
      </div>
      <div class="roadmap-columns">
        <div class="roadmap-col featured">
          <div class="roadmap-kicker">OPEN CORE · MIT LICENSE</div>
          <div class="roadmap-price">$0 · Forever</div>
          <h3>Full Curriculum &amp; Local MCP</h3>
          <p>All {total_lessons} lessons, browser Pyodide sandbox, live macro widget, and local <code>npx -y investlearning-mcp</code> server remain permanently free under MIT.</p>
        </div>
        <div class="roadmap-col">
          <div class="roadmap-kicker">QUANT PRO · HOSTED WORKFLOW</div>
          <div class="roadmap-price">$19/mo · $149/yr</div>
          <h3>Cloud Sync, Audit Packs &amp; Support</h3>
          <p>Cross-device progress sync, curated institutional backtest audit packs &amp; quarterly regime briefings, 5,000 monthly hosted MCP calls, and priority support. <a href="pricing.html">View tiers &rarr;</a></p>
        </div>
        <div class="roadmap-col">
          <div class="roadmap-kicker">QUANT AGENT API · HTTP 402</div>
          <div class="roadmap-price">Pay-As-You-Go</div>
          <h3>Metered Remote Quant Endpoints</h3>
          <p>Hosted <code>POST /mcp</code> with Prepaid Credits, HTTP 402 / x402 machine payments, and PPP regional pricing. <a href="pricing.html">Compare plans &rarr;</a></p>
        </div>
      </div>
    </section>

    <div class="ed-disclaimer">
      <strong>Educational Purpose Only — Not Financial or Investment Advice:</strong> InvestLearning is an open-source educational project and is not registered with the SEC, FINRA, CFTC, FCA, CSRC, or any financial regulator. Hypothetical and backtested results have inherent limitations and do not guarantee future performance. Read our <a href="../legal/disclaimer.html">Disclaimer</a>, <a href="../legal/terms.html">Terms of Use</a>, and <a href="../legal/privacy.html">Privacy Policy</a>.
    </div>
  </main>

  <!-- Embed Live Widget Modal -->
  <div class="ed-modal-overlay" id="embedWidgetModal" role="dialog" aria-modal="true" aria-labelledby="embedModalTitle">
    <div class="ed-modal-card">
      <div class="ed-modal-head">
        <div>
          <div class="ed-eyebrow">EMBEDDABLE LIVE TELEMETRY</div>
          <h3 id="embedModalTitle">Embed Live Federal Reserve Net Liquidity Widget</h3>
          <p>Drop directly into Substack, Notion, Ghost, or quantitative research blogs. Updates automatically from our daily FRED snapshot.</p>
        </div>
        <button class="ed-icon-btn" id="closeEmbedModalBtn" type="button" aria-label="Close embed modal">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>

      <div class="ed-widget-controls">
        <div class="ed-seg-group" role="group" aria-label="Widget theme">
          <button class="ed-seg-btn active" type="button" data-w-theme="light">Light</button>
          <button class="ed-seg-btn" type="button" data-w-theme="dark">Dark</button>
        </div>
        <div class="ed-seg-group" role="group" aria-label="Widget language">
          <button class="ed-seg-btn active" type="button" data-w-lang="en">English</button>
          <button class="ed-seg-btn" type="button" data-w-lang="zh">中文</button>
        </div>
      </div>

      <div class="ed-widget-preview-box">
        <iframe id="embedPreviewFrame" src="../widget/macro-liquidity.html?theme=light&amp;lang=en" title="Live Macro Liquidity Widget Preview" loading="lazy"></iframe>
      </div>

      <div class="terminal-frame">
        <div class="terminal-bar">
          <div class="terminal-dots" aria-hidden="true">
            <span class="terminal-dot"></span>
            <span class="terminal-dot"></span>
            <span class="terminal-dot"></span>
          </div>
          <span class="ed-py-status">HTML &lt;iframe&gt; Embed Snippet</span>
          <button class="terminal-copy-btn" id="copyEmbedBtn" type="button">Copy Snippet</button>
        </div>
        <pre class="terminal-body"><code id="embedSnippetCode">&lt;iframe src="{BASE_URL}/widget/macro-liquidity.html?theme=light&amp;lang=en" title="InvestLearning Live Fed Net Liquidity" width="100%" height="238" style="max-width:740px;border:0;border-radius:12px;overflow:hidden;" loading="lazy"&gt;&lt;/iframe&gt;</code></pre>
      </div>
    </div>
  </div>

  <footer class="ed-footer">
    <div class="ed-footer-inner">
      <span>InvestLearning Contributors · MIT License</span>
      <div class="ed-footer-links">
        <a href="../lab/index.html">Quant Lab</a>
        <a href="pricing.html">Pricing</a>
        <a href="../widget/macro-liquidity.html">Macro Widget</a>
        <a href="../legal/disclaimer.html">Disclaimer</a>
        <a href="../legal/terms.html">Terms</a>
        <a href="../legal/privacy.html">Privacy</a>
        <a href="../llms.txt">llms.txt</a>
        <a href="../.well-known/agent-card.json">Agent Card</a>
        <a href="../index.html?lang=zh">Chinese Edition</a>
      </div>
    </div>
  </footer>
{THEME_TOGGLE_SCRIPT}
  <script>
    (function() {{
      var SNIPPETS = {{
        claude: '{{\\n  "mcpServers": {{\\n    "investlearning-quant": {{\\n      "command": "npx",\\n      "args": ["-y", "investlearning-mcp"]\\n    }}\\n  }}\\n}}',
        stdio: '# Local stdio MCP server (Node >= 18, zero dependencies)\\nnpx -y investlearning-mcp\\n# Or from a local clone:\\nnode mcp-server/src/cli.mjs',
        http: '# HTTP Streamable JSON-RPC endpoint (POST /mcp)\\nMCP_TRANSPORT=http PORT=8787 node mcp-server/src/cli.mjs'
      }};
      var codeEl = document.getElementById('mcpSnippetCode');
      var copyBtn = document.getElementById('copyMcpBtn');
      var activeSnippet = 'claude';
      document.querySelectorAll('.terminal-tab').forEach(function(tab) {{
        tab.addEventListener('click', function() {{
          var key = tab.getAttribute('data-snippet');
          activeSnippet = key || 'claude';
          document.querySelectorAll('.terminal-tab').forEach(function(t) {{
            var active = t === tab;
            t.classList.toggle('active', active);
            t.setAttribute('aria-selected', active ? 'true' : 'false');
          }});
          if (codeEl && SNIPPETS[key]) codeEl.textContent = SNIPPETS[key];
        }});
      }});
      if (copyBtn && codeEl) {{
        copyBtn.addEventListener('click', function() {{
          navigator.clipboard.writeText(codeEl.textContent || '').then(function() {{
            copyBtn.textContent = 'Copied';
            if (typeof window.investTrack === 'function') {{
              window.investTrack('mcp_snippet_copied', {{ tab: activeSnippet }});
            }}
            setTimeout(function() {{ copyBtn.textContent = 'Copy'; }}, 1800);
          }}).catch(function() {{}});
        }});
      }}

      var enShareBtn = document.getElementById('enCopyShareBtn');
      if (enShareBtn) {{
        enShareBtn.addEventListener('click', function() {{
          var lbl = enShareBtn.querySelector('span');
          navigator.clipboard.writeText(window.location.href).then(function() {{
            if (lbl) lbl.textContent = 'Link Copied';
            setTimeout(function() {{ if (lbl) lbl.textContent = 'Copy Share Link'; }}, 1600);
          }}).catch(function() {{}});
        }});
      }}

      // Embed Live Widget Modal
      var embedModal = document.getElementById('embedWidgetModal');
      var openEmbedBtn = document.getElementById('openEmbedModalBtn');
      var closeEmbedBtn = document.getElementById('closeEmbedModalBtn');
      var embedFrame = document.getElementById('embedPreviewFrame');
      var embedCodeEl = document.getElementById('embedSnippetCode');
      var copyEmbedBtn = document.getElementById('copyEmbedBtn');
      var widgetState = {{ theme: 'light', lang: 'en' }};

      function syncEmbedWidget() {{
        var qs = '?theme=' + widgetState.theme + '&lang=' + widgetState.lang;
        if (embedFrame) embedFrame.src = '../widget/macro-liquidity.html' + qs;
        if (embedCodeEl) {{
          embedCodeEl.textContent =
            '<iframe src="{BASE_URL}/widget/macro-liquidity.html' + qs +
            '" title="InvestLearning Live Fed Net Liquidity" width="100%" height="238" ' +
            'style="max-width:740px;border:0;border-radius:12px;overflow:hidden;" loading="lazy"></iframe>';
        }}
      }}

      if (openEmbedBtn && embedModal) {{
        openEmbedBtn.addEventListener('click', function() {{
          embedModal.classList.add('open');
          syncEmbedWidget();
        }});
      }}
      if (closeEmbedBtn && embedModal) {{
        closeEmbedBtn.addEventListener('click', function() {{ embedModal.classList.remove('open'); }});
      }}
      if (embedModal) {{
        embedModal.addEventListener('click', function(e) {{
          if (e.target === embedModal) embedModal.classList.remove('open');
        }});
      }}
      document.addEventListener('keydown', function(e) {{
        if (e.key === 'Escape' && embedModal) embedModal.classList.remove('open');
      }});
      document.querySelectorAll('[data-w-theme]').forEach(function(btn) {{
        btn.addEventListener('click', function() {{
          widgetState.theme = btn.getAttribute('data-w-theme') === 'dark' ? 'dark' : 'light';
          document.querySelectorAll('[data-w-theme]').forEach(function(b) {{ b.classList.toggle('active', b === btn); }});
          syncEmbedWidget();
        }});
      }});
      document.querySelectorAll('[data-w-lang]').forEach(function(btn) {{
        btn.addEventListener('click', function() {{
          widgetState.lang = btn.getAttribute('data-w-lang') === 'zh' ? 'zh' : 'en';
          document.querySelectorAll('[data-w-lang]').forEach(function(b) {{ b.classList.toggle('active', b === btn); }});
          syncEmbedWidget();
        }});
      }});
      if (copyEmbedBtn && embedCodeEl) {{
        copyEmbedBtn.addEventListener('click', function() {{
          navigator.clipboard.writeText(embedCodeEl.textContent || '').then(function() {{
            copyEmbedBtn.textContent = 'Copied';
            if (typeof window.investTrack === 'function') {{
              window.investTrack('embed_copied', {{ theme: widgetState.theme, lang: widgetState.lang }});
            }}
            setTimeout(function() {{ copyEmbedBtn.textContent = 'Copy Snippet'; }}, 1800);
          }}).catch(function() {{}});
        }});
      }}

      fetch('../js/live-market-data.json?t=' + Date.now())
        .then(function(r) {{ return r.ok ? r.json() : null; }})
        .then(function(data) {{
          if (!data || !data.metrics) return;
          var f = data.metrics.fed_liquidity || {{}};
          var y = data.metrics.yield_curve || {{}};
          var v = data.metrics.vix || {{}};
          var d = data.metrics.usd_broad || data.metrics.dxy || {{}};
          var set = function(id, val) {{
            var el = document.getElementById(id);
            if (el && val !== undefined) el.textContent = val;
          }};
          set('heroUpdatedAt', data.updated_at);
          set('enUpdatedAt', data.updated_at);
          set('enSource', data.source);
          if (f.net_liquidity_b !== undefined) {{
            var fmtNet = '$' + Number(f.net_liquidity_b).toLocaleString('en-US', {{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}) + ' B';
            set('heroNetLiq', fmtNet);
            set('enNetLiq', fmtNet);
          }}
          if (f.walcl_b !== undefined && f.tga_b !== undefined && f.rrp_b !== undefined) {{
            set('heroEquation', 'WALCL $' + f.walcl_b + 'B − TGA $' + f.tga_b + 'B − RRP $' + f.rrp_b + 'B');
          }}
          if (f.impulse_4w_pct !== undefined) {{
            var imp = (f.impulse_4w_pct >= 0 ? '+' : '') + f.impulse_4w_pct + '%';
            set('heroImpulse', imp);
            set('enImpulse', imp);
            var dot = document.getElementById('heroStatusDot');
            if (dot) {{
              dot.className = 'status-dot' + (f.impulse_4w_pct < -1 ? ' status-dot-crimson' : (f.impulse_4w_pct < 1 ? ' status-dot-amber' : ''));
            }}
          }}
          if (y.spread_bps !== undefined) {{
            var sp = (y.spread_bps >= 0 ? '+' : '') + y.spread_bps + ' bps';
            set('heroSpread', sp);
            set('enSpread', sp);
          }}
          if (y.us10y !== undefined && y.us02y !== undefined) {{
            set('heroYc', y.us10y + '% / ' + y.us02y + '%');
            set('enYcSub', '10Y ' + y.us10y + '% / 2Y ' + y.us02y + '% (' + (y.date || '') + ')');
          }}
          if (v.value !== undefined && d.value !== undefined) {{
            set('heroVixDxy', v.value + ' / ' + d.value);
            set('enVixDxy', v.value + ' / ' + d.value);
          }}
        }})
        .catch(function() {{}});
    }})();
  </script>
</body>
</html>
"""
    (en_dir / "index.html").write_text(page_html, encoding="utf-8")


def build_sitemap(lesson_ids: list[str], en_deepdive_ids: list[str]) -> None:
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    urls = (
        [
            (f"{BASE_URL}/", "1.0"),
            (f"{BASE_URL}/en/", "0.9"),
            (f"{BASE_URL}/lab/", "0.9"),
            (f"{BASE_URL}/en/pricing", "0.8"),
            (f"{BASE_URL}/widget/macro-liquidity", "0.7"),
            (f"{BASE_URL}/legal/disclaimer", "0.4"),
            (f"{BASE_URL}/legal/terms", "0.4"),
            (f"{BASE_URL}/legal/privacy", "0.4"),
        ]
        + [(f"{BASE_URL}/en/lessons/{lid}", "0.9") for lid in en_deepdive_ids]
        + [(f"{BASE_URL}/lessons/{lid}", "0.8") for lid in lesson_ids]
    )

    entries = "\n".join(
        f"  <url>\n    <loc>{loc}</loc>\n    <lastmod>{today}</lastmod>\n    <priority>{prio}</priority>\n  </url>"
        for loc, prio in urls
    )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{entries}\n"
        "</urlset>\n"
    )
    (WEB_DIR / "sitemap.xml").write_text(xml, encoding="utf-8")


def build_robots() -> None:
    robots = "\n".join(
        [
            "User-agent: *",
            "Allow: /",
            "",
            "User-agent: Googlebot",
            "Allow: /",
            "",
            "User-agent: Bingbot",
            "Allow: /",
            "",
            "User-agent: GPTBot",
            "Allow: /",
            "",
            "User-agent: OAI-SearchBot",
            "Allow: /",
            "",
            "User-agent: ClaudeBot",
            "Allow: /",
            "",
            "User-agent: PerplexityBot",
            "Allow: /",
            "",
            f"Sitemap: {BASE_URL}/sitemap.xml",
            "",
        ]
    )
    (WEB_DIR / "robots.txt").write_text(robots, encoding="utf-8")


def build_llms_txt(modules: list[dict[str, Any]], live_data: dict[str, Any]) -> int:
    fed = live_data.get("metrics", {}).get("fed_liquidity", {})
    yc = live_data.get("metrics", {}).get("yield_curve", {})
    lines = [
        "# InvestLearning",
        "",
        "> Open-source quantitative finance curriculum (10 native English deep-dive monographs + complete 46-lesson Chinese curriculum across 10 modules), browser Pyodide Python sandbox, live Federal Reserve macro liquidity feed, and a deterministic Quant Finance MCP server. Educational purpose only; not investment advice.",
        "",
        "## Core Entry Points",
        f"- [English Overview & Quant MCP Guide]({BASE_URL}/en/)",
        f"- [Quant Research & Historical Crisis Lab (FRED Radar, Blind Replay & Pyodide Backtest)]({BASE_URL}/lab/)",
        f"- [Pricing: Open Core ($0), Quant Pro & HTTP 402 Agent API]({BASE_URL}/en/pricing)",
        f"- [Embeddable Live Macro Net Liquidity Widget]({BASE_URL}/widget/macro-liquidity)",
        f"- [Interactive Platform (ZH/EN)]({BASE_URL}/)",
        f"- [Live Macro Liquidity JSON]({BASE_URL}/js/live-market-data.json) — Updated {live_data.get('updated_at', '')}; Net Liquidity ${fed.get('net_liquidity_b', '')}B, 10Y-2Y {yc.get('spread_bps', '')} bps",
        f"- [Historical Macro Regime JSON (FRED 2007-2026 Weekly)]({BASE_URL}/data/macro-history.json)",
        f"- [Anonymized Historical Crisis Episodes JSON (FRED)]({BASE_URL}/data/crisis-episodes.json)",
        f"- [A2A Agent Discovery Card]({BASE_URL}/.well-known/agent-card.json)",
        f"- [Quant Risk Auditor Agent Skill]({REPO_URL}/tree/main/skills/quant-risk-auditor)",
        f"- [GitHub Repository & MCP Server (`npx -y investlearning-mcp`)]({REPO_URL})",
        "",
        "## Deterministic Quant Finance MCP Tools (`mcp-server/`)",
        "- `get_macro_liquidity`: Read live Fed Net Liquidity (WALCL - TGA - RRP), 10Y-2Y yield curve, VIX, and USD Broad (DTWEXBGS) snapshot.",
        "- `calc_kelly_position`: Compute exact full/half Kelly sizing, geometric growth drag (g = mu - 0.5*sigma^2), and drawdown cap.",
        "- `calc_portfolio_risk`: Compute annualized return, volatility, Sharpe, Sortino, Max Drawdown, and historical VaR/CVaR (95%/99%).",
        "- `calc_option_greeks`: Exact Black-Scholes-Merton price, Delta, Gamma, Vega, Theta, Rho, and Newton-Raphson implied volatility.",
        "- `run_backtest_audit`: Strict anti-lookahead (signal[t-1] * return[t]) backtest with walk-forward IS/OOS retention, cost survival matrix, and regime attribution.",
        "- `run_strategy_stress_test`: Institutional overfitting & stress test (+/-20% parameter cliff detection, seeded Monte Carlo permutation p-value, breakeven friction bps, regime vulnerability, and PASS/CAUTION/REJECT verdict).",
        "",
        "## Flagship Native English Deep-Dive Lessons (10 Modules)",
    ]
    for d in EN_FLAGSHIP_LESSONS:
        lines.append(f"- [{d['id']}: {d['title']}]({BASE_URL}/en/lessons/{d['id']}) (MCP: `{d['mcp_tool']}`)")
    lines.extend(
        [
            "",
            "## Full Curriculum Index (46 Chinese Lessons with Bilingual Dojo & Pyodide Labs)",
        ]
    )
    for mod in modules:
        lines.append(f"### Module {mod['num']}: {mod.get('title_en', mod['title'])}")
        for lesson in mod.get("lessons", []):
            lid = lesson["id"]
            l_en = lesson.get("title_en", lesson["title"])
            lines.append(f"- [{lid}: {l_en}]({BASE_URL}/lessons/{lid})")
    lines.extend(
        [
            "",
            "## Legal & Compliance",
            f"- [Financial & Educational Disclaimer]({BASE_URL}/legal/disclaimer)",
            f"- [Terms of Use (MIT License)]({BASE_URL}/legal/terms)",
            f"- [Privacy Policy]({BASE_URL}/legal/privacy)",
            "",
        ]
    )
    content = "\n".join(lines)
    size = len(content.encode("utf-8"))
    if size > 15000:
        raise ValueError(f"web/llms.txt exceeds 15,000-byte limit ({size} bytes)")
    (WEB_DIR / "llms.txt").write_text(content, encoding="utf-8")
    return size


def build_agent_card() -> None:
    well_known = WEB_DIR / ".well-known"
    well_known.mkdir(parents=True, exist_ok=True)
    card = {
        "name": "InvestLearning Quant Finance Agent",
        "description": "Deterministic quantitative finance calculation & institutional strategy stress-testing tools (macro liquidity, Kelly sizing, portfolio risk/VaR/CVaR, Black-Scholes Greeks/IV, anti-lookahead walk-forward backtest audit, parameter cliff & Monte Carlo overfitting stress test) plus 46-lesson open-source curriculum index. Educational and research purpose only; not investment advice.",
        "url": f"{BASE_URL}/en/",
        "version": "1.1.0",
        "provider": {"organization": "InvestLearning Open-Source Project", "url": REPO_URL},
        "documentationUrl": f"{BASE_URL}/llms.txt",
        "capabilities": {
            "streaming": False,
            "pushNotifications": False,
            "stateTransitionHistory": False,
            "mcp": {
                "protocolVersion": "2025-03-26",
                "transports": ["stdio", "streamable-http"],
                "localCommand": "npx -y investlearning-mcp",
                "httpEndpointPath": "/mcp",
                "openapiSpec": f"{REPO_URL}/blob/main/mcp-server/openapi.json",
            },
        },
        "defaultInputModes": ["application/json", "text/plain"],
        "defaultOutputModes": ["application/json", "text/plain"],
        "authentication": {
            "schemes": ["none", "apiKey"],
            "apiKeyHeader": "X-API-Key",
            "notes": "Free and unauthenticated by default for local stdio/dev; hosted HTTP deployments may enable REQUIRE_API_KEY=true returning HTTP 402 Payment Required when missing/exhausted.",
        },
        "skills": [
            {
                "id": "get_macro_liquidity",
                "name": "Federal Reserve Net Liquidity & Macro Snapshot",
                "description": "Returns structured WALCL, TGA, ON RRP, Net Liquidity, 10Y-2Y yield curve, VIX, and DXY with dates and source.",
                "tags": ["macro", "liquidity", "fred", "yield-curve", "vix"],
            },
            {
                "id": "calc_kelly_position",
                "name": "Kelly Position Sizing & Geometric Growth Drag",
                "description": "Computes exact full/half Kelly fraction, geometric growth drag g = mu - 0.5*sigma^2, and drawdown-constrained sizing.",
                "tags": ["kelly", "position-sizing", "risk"],
            },
            {
                "id": "calc_portfolio_risk",
                "name": "Portfolio Risk, Sharpe/Sortino & VaR/CVaR",
                "description": "Computes annualized return, volatility, Sharpe, Sortino, Max Drawdown, and historical VaR/CVaR (95%/99%).",
                "tags": ["portfolio", "sharpe", "sortino", "var", "cvar"],
            },
            {
                "id": "calc_option_greeks",
                "name": "Black-Scholes-Merton Greeks & Implied Volatility",
                "description": "Exact BSM European option price, Delta, Gamma, Vega, Theta, Rho, and Newton-Raphson implied volatility solver.",
                "tags": ["options", "black-scholes", "greeks", "implied-volatility"],
            },
            {
                "id": "run_backtest_audit",
                "name": "Anti-Lookahead Backtest, Walk-Forward & Regime Audit",
                "description": "Enforces signal[t-1] * return[t] execution with commission/slippage bps, walk-forward IS/OOS Sharpe retention, round-trip cost survival matrix, and macro/volatility regime attribution.",
                "tags": ["backtest", "lookahead-bias", "walk-forward", "slippage", "regime-attribution", "audit"],
            },
            {
                "id": "run_strategy_stress_test",
                "name": "Institutional Strategy Overfitting & Stress Test",
                "description": "Evaluates parameterized strategies (ma_cross, momentum, vol_target) via +/-20% parameter cliff detection, seeded Mulberry32 Monte Carlo permutation p-value, walk-forward retention, breakeven transaction cost bps, regime vulnerability warnings, and PASS/CAUTION/REJECT deployment verdict.",
                "tags": ["stress-test", "overfitting", "parameter-cliff", "monte-carlo", "walk-forward", "regime-attribution"],
            },
        ],
        "legal": {
            "disclaimer": f"{BASE_URL}/legal/disclaimer",
            "terms": f"{BASE_URL}/legal/terms",
            "privacy": f"{BASE_URL}/legal/privacy",
            "license": "MIT",
        },
    }
    (well_known / "agent-card.json").write_text(json.dumps(card, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    modules = load_curriculum()
    live_data = load_live_data()
    lesson_ids = build_lesson_pages(modules)
    en_deepdive_ids = build_english_deep_dive_pages(
        web_dir=WEB_DIR,
        base_url=BASE_URL,
        repo_url=REPO_URL,
        css_version=CSS_VERSION,
        fonts_head=FONTS_HEAD,
        theme_boot_script=THEME_BOOT_SCRIPT,
        brand_mark_svg=BRAND_MARK_SVG,
        theme_toggle_script=THEME_TOGGLE_SCRIPT,
    )
    build_english_landing(modules, live_data)
    build_english_pricing_page(
        web_dir=WEB_DIR,
        base_url=BASE_URL,
        repo_url=REPO_URL,
        css_version=CSS_VERSION,
        fonts_head=FONTS_HEAD,
        theme_boot_script=THEME_BOOT_SCRIPT,
        brand_mark_svg=BRAND_MARK_SVG,
        theme_toggle_script=THEME_TOGGLE_SCRIPT,
        total_lessons=len(lesson_ids),
    )
    build_sitemap(lesson_ids, en_deepdive_ids)
    build_robots()
    llms_bytes = build_llms_txt(modules, live_data)
    build_agent_card()
    print(
        f"Generated {len(lesson_ids)} bilingual lesson pages, {len(en_deepdive_ids)} English deep-dive pages, "
        f"web/en/index.html, web/en/pricing.html, web/sitemap.xml, web/robots.txt, web/llms.txt ({llms_bytes} bytes), "
        f"web/.well-known/agent-card.json"
    )


if __name__ == "__main__":
    main()
