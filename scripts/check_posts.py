#!/usr/bin/env python3
"""检查 _posts 的 front matter 与资源引用。

用法: python3 scripts/check_posts.py [--base origin/master]
历史文章只统计 warning; 本次新增的文章 (相对 --base, diff-filter=A) 做严格检查。
"""
import argparse
import os
import re
import subprocess
import sys

try:
    import yaml
except ImportError:  # 没有 PyYAML 时退化为简易解析
    yaml = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POSTS = os.path.join(ROOT, "_posts")
NAME_RE = re.compile(r"^(\d{4}-\d{2}-\d{2})-.+\.(md|markdown)$")
IMG_MD = re.compile(r"!\[[^\]]*\]\(([^)\s]+)")
IMG_HTML = re.compile(r"<img[^>]+src=[\"']([^\"']+)[\"']", re.I)
REQUIRED = ["layout", "title", "date", "tags"]


def parse_front_matter(text):
    m = re.match(r"^---\s*\r?\n(.*?)\r?\n---\s*\r?\n", text, re.S)
    if not m:
        return None, text
    raw = m.group(1)
    body = text[m.end():]
    if yaml:
        try:
            return yaml.safe_load(raw) or {}, body
        except yaml.YAMLError:
            return None, body
    data = {}
    for line in raw.splitlines():
        km = re.match(r"^([A-Za-z_-]+):\s*(.*)$", line)
        if km:
            data[km.group(1)] = km.group(2).strip() or True
    return data, body


def changed_files(base, diff_filter="AM"):
    try:
        out = subprocess.check_output(
            ["git", "diff", "--name-only", "--diff-filter=" + diff_filter, base + "...HEAD"],
            cwd=ROOT, stderr=subprocess.DEVNULL).decode("utf-8")
    except Exception:
        print("WARN|无法计算 git diff 基准 %s, 本次跳过改动文件的严格检查" % base, file=sys.stderr)
        return set()
    return set(line.strip() for line in out.splitlines() if line.strip())


def local_path(ref):
    ref = ref.split("#")[0].split("?")[0]
    if re.match(r"^(https?:)?//|^data:|^mailto:", ref) or "{{" in ref:
        return None
    if ref.startswith("/"):
        return os.path.join(ROOT, ref.lstrip("/"))
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="origin/master")
    args = ap.parse_args()

    changed = changed_files(args.base)
    # 严格检查只针对本次新增的文章, 修改老文章只告警
    added = changed_files(args.base, "A")
    errors, warns = [], []
    no_desc = 0

    files = sorted(f for f in os.listdir(POSTS) if f.endswith((".md", ".markdown")))
    for name in files:
        rel = "_posts/" + name
        strict = rel in added
        path = os.path.join(POSTS, name)
        text = open(path, encoding="utf-8").read()

        def issue(msg, hard=True):
            if strict and hard:
                errors.append("ERROR|%s: %s" % (rel, msg))
            else:
                warns.append("WARN|%s: %s" % (rel, msg))

        m = NAME_RE.match(name)
        if not m:
            issue("文件名不符合 YYYY-MM-DD-标题.md")
        fm, body = parse_front_matter(text)
        if fm is None:
            issue("缺少或无法解析 front matter")
            continue
        for key in REQUIRED:
            if not fm.get(key):
                issue("front matter 缺少 %s" % key)
        if m and fm.get("date"):
            if str(fm["date"])[:10] != m.group(1):
                issue("文件名日期 %s 与 date %s 不一致" % (m.group(1), str(fm["date"])[:10]))
        desc = fm.get("description")
        if not desc:
            no_desc += 1
            if rel in added:
                issue("缺少 description")
        elif rel in added and not (30 <= len(str(desc)) <= 160):
            issue("description 长度应在 30-160 字符 (当前 %d)" % len(str(desc)))

        for ref in IMG_MD.findall(body) + IMG_HTML.findall(body):
            p = local_path(ref)
            if p is None:
                continue
            if not os.path.exists(p):
                issue("引用的图片不存在: " + ref)
            elif strict:
                size = os.path.getsize(p)
                if size > 3 * 1024 * 1024:
                    issue("图片过大 (%.1fMB): %s" % (size / 1048576.0, ref))
                elif size > 800 * 1024:
                    warns.append("WARN|%s: 图片较大 (%dKB): %s" % (rel, size // 1024, ref))

    for line in errors:
        print(line)
    shown = warns[:50]
    for line in shown:
        print(line)
    if len(warns) > len(shown):
        print("... 还有 %d 条 warning 未显示" % (len(warns) - len(shown)))
    print("\n文章 %d 篇, 缺 description %d 篇, error %d, warning %d, 本次改动文章 %d 篇"
          % (len(files), no_desc, len(errors), len(warns),
             len([f for f in changed if f.startswith("_posts/")])))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
