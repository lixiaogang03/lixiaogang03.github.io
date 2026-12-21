#!/usr/bin/env python3
"""生成新文章骨架。

示例:
  python3 scripts/new_post.py --title "RK3588 制作 Ubuntu 固件" --tags Rockchip Linux \
      --series rockchip-bsp --type tutorial --applies-to "RK3588 / Ubuntu 22.04 / Kernel 5.10"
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
type: {type}   # tutorial | troubleshooting | project | source-analysis | ai-practice | note | other
{series_line}{applies_line}last_verified: {date}
tags:
{tags}
---

## 核心结论（TL;DR）

- **解决的问题**：
- **核心结论 / 根因**：
- **适用边界**：

## 背景

## 环境与版本

| 项目 | 版本 / 型号 |
| --- | --- |
| 芯片 / 开发板 | |
| 系统 / 内核 / SDK | |
| 外设 / 传感器 | |
| 工具链 / 依赖 | |

## 原理与方案

## 实施步骤

## 实测验证

## 踩坑与纠偏（预期/AI 方案 vs 真机实测）

## 参考
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--title", required=True)
    ap.add_argument("--tags", nargs="*", default=["Android"])
    ap.add_argument("--series", default="")
    ap.add_argument("--type", default="tutorial")
    ap.add_argument("--applies-to", default="", help="适用硬件/系统/内核版本, 如 'RK3588 / Kernel 5.10'")
    ap.add_argument("--date", default=datetime.date.today().isoformat())
    ap.add_argument("--dry-run", action="store_true", help="只打印, 不写文件")
    args = ap.parse_args()

    slug = re.sub(r"[\\/:*?\"<>|\s]+", "-", args.title).strip("-")
    path = os.path.join(ROOT, "_posts", "%s-%s.md" % (args.date, slug))
    series_line = 'series: "%s"\n' % args.series if args.series else ""
    applies_line = 'applies_to: "%s"\n' % args.applies_to.replace('"', '\\"') if args.applies_to else '# applies_to: "芯片 / 系统 / 内核版本"\n'
    content = TEMPLATE.format(
        title=args.title.replace('"', '\\"'), date=args.date, type=args.type,
        series_line=series_line, applies_line=applies_line,
        tags="\n".join("    - " + t for t in args.tags))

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
