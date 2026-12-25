#!/usr/bin/env python3
"""
Split monolithic web/js/data-curriculum.js (~1.48 MB) into:
  - web/data/curriculum-index.json (< 45 KB): lightweight module & lesson metadata
  - web/data/m01.json .. web/data/m10.json: per-module full lesson payloads
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = REPO_ROOT / "web"
CURRICULUM_JS = WEB_DIR / "js" / "data-curriculum.js"
DATA_DIR = WEB_DIR / "data"

MODULE_INDEX_KEYS = (
    "id",
    "num",
    "folder",
    "title",
    "title_en",
    "desc",
    "desc_en",
    "blue_color",
    "blue_bg",
    "blue_border",
    "lessons_count",
)

LESSON_INDEX_KEYS = (
    "id",
    "num",
    "title",
    "title_en",
    "difficulty",
    "time",
    "status",
    "summary_en",
    "objectives_en",
)


def load_curriculum() -> list[dict[str, Any]]:
    raw = CURRICULUM_JS.read_text(encoding="utf-8")
    return json.loads(raw[raw.index("[") : raw.rindex("]") + 1])


def build_index_entry(mod: dict[str, Any]) -> dict[str, Any]:
    entry = {k: mod[k] for k in MODULE_INDEX_KEYS if k in mod}
    entry["chunk"] = f"data/{mod['id']}.json"
    entry["lessons"] = [
        {k: lesson[k] for k in LESSON_INDEX_KEYS if k in lesson}
        for lesson in mod.get("lessons", [])
    ]
    entry["lessons_count"] = len(entry["lessons"])
    return entry


def main() -> None:
    modules = load_curriculum()
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    index_payload: list[dict[str, Any]] = []
    chunk_sizes: list[tuple[str, int]] = []

    for mod in modules:
        mod_id = mod["id"]
        index_payload.append(build_index_entry(mod))
        chunk_path = DATA_DIR / f"{mod_id}.json"
        chunk_bytes = json.dumps(mod, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        chunk_path.write_bytes(chunk_bytes)
        chunk_sizes.append((mod_id, len(chunk_bytes)))

    index_path = DATA_DIR / "curriculum-index.json"
    index_bytes = json.dumps(index_payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    index_path.write_bytes(index_bytes)

    orig_size = CURRICULUM_JS.stat().st_size
    idx_size = len(index_bytes)
    reduction_pct = (1.0 - idx_size / orig_size) * 100.0

    if idx_size >= 45 * 1024:
        raise ValueError(f"curriculum-index.json exceeded 45 KB target ({idx_size} bytes)")

    print(f"Source: {CURRICULUM_JS.relative_to(REPO_ROOT)} = {orig_size:,} bytes ({orig_size / 1024:.1f} KB)")
    print(f"Index : {index_path.relative_to(REPO_ROOT)} = {idx_size:,} bytes ({idx_size / 1024:.1f} KB)")
    print(f"Initial payload reduction: {reduction_pct:.2f}%")
    print(f"Module chunks generated ({len(chunk_sizes)}):")
    for mod_id, sz in chunk_sizes:
        print(f"  - web/data/{mod_id}.json: {sz:,} bytes ({sz / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
