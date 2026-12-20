#!/usr/bin/env python3
"""只读扫描: 查找文章中可能的敏感信息。只输出文件/行号/类型, 不输出完整内容, 不修改任何文件。

用法: python3 scripts/scan_secrets.py [--json] [--limit 50]
结果仅为候选项, 需要人工复核 (可能有大量误报, 如版本号、示例命令)。
"""
import argparse
import json
import os
import re
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

RULES = [
    ("private_ip", re.compile(r"(?<![\d.])(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(?![\d.])")),
    ("credential_assign", re.compile(r"(?i)(password|passwd|token|secret|api[_-]?key)\s*[:=]\s*[\"']?[^\s\"']{4,}")),
    ("private_key", re.compile(r"BEGIN [A-Z ]*PRIVATE KEY")),
    ("email", re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")),
    ("phone_cn", re.compile(r"(?<!\d)1[3-9]\d{9}(?!\d)")),
    ("internal_domain", re.compile(r"(?i)\b[\w-]+(\.[\w-]+)*\.(corp|internal|intra|lan)\b")),
    ("mac_address", re.compile(r"(?i)\b(?:[0-9a-f]{2}:){5}[0-9a-f]{2}\b")),
]


def targets():
    for d, _, names in os.walk(os.path.join(ROOT, "_posts")):
        for n in names:
            if n.endswith((".md", ".markdown")):
                yield os.path.join(d, n)
    for extra in ("about.html", "_config.yml"):
        p = os.path.join(ROOT, extra)
        if os.path.exists(p):
            yield p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--limit", type=int, default=50)
    args = ap.parse_args()

    hits = []
    for path in targets():
        rel = os.path.relpath(path, ROOT)
        try:
            lines = open(path, encoding="utf-8", errors="ignore").read().splitlines()
        except OSError:
            continue
        for i, line in enumerate(lines, 1):
            for kind, rx in RULES:
                if rx.search(line):
                    hits.append({"file": rel, "line": i, "type": kind})

    counts = Counter(h["type"] for h in hits)
    files = Counter(h["type"] for h in {(h["file"], h["type"]): h for h in hits}.values())
    if args.json:
        print(json.dumps({"counts": counts, "files_per_type": files, "hits": hits}, ensure_ascii=False, indent=2))
        return 0
    print("按类型统计 (命中行数 / 涉及文件数):")
    for kind in sorted(counts):
        print("  %-18s %5d / %d" % (kind, counts[kind], files[kind]))
    print("\n前 %d 条位置:" % args.limit)
    for h in hits[:args.limit]:
        print("  %s:%d  [%s]" % (h["file"], h["line"], h["type"]))
    if len(hits) > args.limit:
        print("  ... 共 %d 条, 使用 --json 查看全部" % len(hits))
    return 0


if __name__ == "__main__":
    sys.exit(main())
