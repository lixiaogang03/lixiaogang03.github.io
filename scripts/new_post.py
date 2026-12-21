#!/usr/bin/env python3
"""生成新文章骨架。

示例:
  python3 scripts/new_post.py --title "RK3588 制作 Ubuntu 固件" --tags Rockchip Linux \
      --series rockchip-bsp --type tutorial
  python3 scripts/new_post.py --title test --dry-run
"""
import argparse
import datetime
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

TEMPLATE = """---
layout:     post
title:      "{title}"
subtitle:   ""
description: ""  # 30-160 字, 用于 SEO 与搜索摘要; 不填 check_posts 会报错
date:       {date}
author:     LXG
header-img: img/post-bg-android.jpg
catalog: true
type: {type}   # tutorial | troubleshooting | project | source-analysis | ai-practice | other
{series_line}tags:
{tags}
---

## 背景

## 环境与版本

## 原理

## 步骤

## 验证

## 踩坑

## 参考
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--title", required=True)
    ap.add_argument("--tags", nargs="*", default=["Android"])
    ap.add_argument("--series", default="")
    ap.add_argument("--type", default="tutorial")
    ap.add_argument("--date", default=datetime.date.today().isoformat())
    ap.add_argument("--dry-run", action="store_true", help="只打印, 不写文件")
    args = ap.parse_args()

    slug = re.sub(r"[\\/:*?\"<>|\s]+", "-", args.title).strip("-")
    path = os.path.join(ROOT, "_posts", "%s-%s.md" % (args.date, slug))
    series_line = 'series: "%s"\n' % args.series if args.series else ""
    content = TEMPLATE.format(
        title=args.title.replace('"', '\\"'), date=args.date, type=args.type,
        series_line=series_line, tags="\n".join("    - " + t for t in args.tags))

    if args.dry_run:
        print("# " + path)
        print(content)
        return 0
    if os.path.exists(path):
        print("文件已存在, 拒绝覆盖: " + path, file=sys.stderr)
        return 1
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)
    print("已创建: " + path)
    return 0


if __name__ == "__main__":
    sys.exit(main())
