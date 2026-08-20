<<<<<<< HEAD
=======
#!/usr/bin/env python3
"""
Scans the content/ folder and writes manifest.json describing the full
folder/file tree. Run this locally if you want to preview the site
before pushing — the GitHub Action runs it automatically on every push,
so it is never required, only useful for local testing.

Usage:
    python3 scripts/generate_manifest.py
"""
>>>>>>> 5586d9efa7e8b3f252acdb2dc135d0e58dafb036

import json
import os
import sys
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT_DIR = os.path.join(ROOT, "content")
OUTPUT_PATH = os.path.join(ROOT, "manifest.json")

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif"}
TEXT_EXTS = {".txt", ".md"}

IGNORE_NAMES = {".DS_Store", "Thumbs.db"}


def classify(filename):
    ext = os.path.splitext(filename)[1].lower()
    if ext in IMAGE_EXTS:
        return "image", ext.lstrip(".")
    if ext in TEXT_EXTS:
        return "text", ext.lstrip(".")
    return None, None


def build_tree(disk_path, rel_path, name):
    node = {"type": "folder", "name": name, "children": []}
    try:
        entries = sorted(os.listdir(disk_path))
    except FileNotFoundError:
        return node

    for entry in entries:
        if entry.startswith(".") or entry in IGNORE_NAMES:
            continue
        full_disk = os.path.join(disk_path, entry)
        full_rel = f"{rel_path}/{entry}" if rel_path else entry

        if os.path.isdir(full_disk):
            node["children"].append(build_tree(full_disk, full_rel, entry))
        else:
            kind, ext = classify(entry)
            if kind is None:
                # skip unsupported file types silently
                continue
            node["children"].append(
                {
                    "type": "file",
                    "name": entry,
                    "kind": kind,
                    "ext": ext,
                    "path": f"content/{full_rel}",
                }
            )
    return node


def main():
    if not os.path.isdir(CONTENT_DIR):
        print(f"content/ folder not found at {CONTENT_DIR}", file=sys.stderr)
        sys.exit(1)

    tree = build_tree(CONTENT_DIR, "", "root")
    manifest = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "tree": tree,
    }

    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    print(f"wrote {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
