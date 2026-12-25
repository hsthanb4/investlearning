#!/usr/bin/env python3
"""
Idempotently polish web/js/data-curriculum.js:
- Fix prose typos (double periods/commas, unbalanced parentheses)
- Remove unverifiable institutional overclaims
- Inject English metadata (desc_en for 10 modules; title_en, summary_en, objectives_en for 46 lessons)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

from en_curriculum_meta import LESSON_EN_META, MODULE_EN_META

CURRICULUM_JS = REPO_ROOT / "web" / "js" / "data-curriculum.js"


def clean_prose(text: str) -> str:
    text = text.replace("。。", "。").replace("，，", "，")
    text = text.replace(
        "（盈利区凹、亏损区凸。",
        "（盈利区凹、亏损区凸）。",
    )
    text = text.replace(
        "为什么华尔街顶级对冲基金（如文艺复兴 Renaissance Technologies）在实盘中普遍将仓位硬性压缩至",
        "为什么系统化量化机构在实盘风控标准中普遍将仓位硬性压缩至",
    )
    text = text.replace("顶级对冲基金", "系统化量化投研机构")
    return text


def clean_recursive(obj: Any, *, key_name: str = "") -> Any:
    if key_name == "code":
        return obj
    if isinstance(obj, str):
        return clean_prose(obj)
    if isinstance(obj, list):
        return [clean_recursive(item, key_name=key_name) for item in obj]
    if isinstance(obj, dict):
        return {k: clean_recursive(v, key_name=k) for k, v in obj.items()}
    return obj


def main() -> None:
    raw = CURRICULUM_JS.read_text(encoding="utf-8")
    start = raw.index("[")
    end = raw.rindex("]") + 1
    prefix = raw[:start]
    suffix = raw[end:]

    modules: list[dict[str, Any]] = json.loads(raw[start:end])
    modules = clean_recursive(modules)

    lesson_count = 0
    for mod in modules:
        mid = mod["id"]
        if mid not in MODULE_EN_META:
            raise KeyError(f"Missing MODULE_EN_META entry for {mid}")
        mod["title_en"] = MODULE_EN_META[mid]["title_en"]
        mod["desc_en"] = MODULE_EN_META[mid]["desc_en"]

        for lesson in mod.get("lessons", []):
            lid = lesson["id"]
            if lid not in LESSON_EN_META:
                raise KeyError(f"Missing LESSON_EN_META entry for {lid}")
            en = LESSON_EN_META[lid]
            lesson["title_en"] = en["title_en"]
            lesson["summary_en"] = en["summary_en"]
            lesson["objectives_en"] = en["objectives_en"]
            lesson_count += 1

    output = prefix + json.dumps(modules, ensure_ascii=False, indent=2) + suffix
    CURRICULUM_JS.write_text(output, encoding="utf-8")
    print(f"Polished {len(modules)} modules and {lesson_count} lessons in {CURRICULUM_JS.name}")


if __name__ == "__main__":
    main()
