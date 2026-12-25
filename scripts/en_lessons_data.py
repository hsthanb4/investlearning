"""
Unified registry for the 10 Flagship Native English Quantitative Finance Deep-Dive Lessons.
Imported by scripts/build_static_seo.py to generate web/en/lessons/<id>.html and link from
web/en/index.html, web/sitemap.xml, and web/llms.txt.
"""

from __future__ import annotations

from typing import Any

from en_lessons_part1 import EN_LESSONS_PART1
from en_lessons_part2 import EN_LESSONS_PART2

EN_FLAGSHIP_LESSONS: list[dict[str, Any]] = EN_LESSONS_PART1 + EN_LESSONS_PART2
EN_FLAGSHIP_BY_ID: dict[str, dict[str, Any]] = {
    lesson["id"]: lesson for lesson in EN_FLAGSHIP_LESSONS
}
