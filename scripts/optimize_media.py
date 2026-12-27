#!/usr/bin/env python3
"""Safely compress oversized JPG/JPEG and resize oversized PNG images using macOS sips.

Keeps original file extensions and paths intact so no Markdown image links need changing.
Replaces a file only when the compressed output is at least 10% smaller.
"""

import argparse
import os
import shutil
import subprocess
import sys
import tempfile


def get_pixel_width(path):
    res = subprocess.run(
        ["sips", "-g", "pixelWidth", path],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        return None
    for line in res.stdout.splitlines():
        if "pixelWidth:" in line:
            try:
                return int(line.split("pixelWidth:")[1].strip())
            except ValueError:
                return None
    return None


def compress_image(path, max_width, quality, dry_run):
    ext = os.path.splitext(path)[1].lower()
    orig_size = os.path.getsize(path)
    width = get_pixel_width(path)
    if width is None:
        return False, 0, "skip (cannot read dimensions)"

    cmd = None
    if ext in (".jpg", ".jpeg"):
        if orig_size <= 300 * 1024:
            return False, 0, "skip (<=300KB)"
        cmd = ["sips", "-s", "format", "jpeg", "-s", "formatOptions", str(quality)]
        if width > max_width:
            cmd += ["--resampleWidth", str(max_width)]
    elif ext == ".png":
        if orig_size <= 500 * 1024 or width <= max_width:
            return False, 0, "skip (<=500KB or width<=max)"
        cmd = ["sips", "-s", "format", "png", "--resampleWidth", str(max_width)]
    else:
        return False, 0, "skip (unsupported ext)"

    fd, tmp_path = tempfile.mkstemp(suffix=ext, dir=os.path.dirname(path))
    os.close(fd)
    try:
        full_cmd = cmd + [path, "--out", tmp_path]
        res = subprocess.run(full_cmd, capture_output=True, text=True)
        if res.returncode != 0 or not os.path.exists(tmp_path):
            return False, 0, f"error: {res.stderr.strip()}"
        new_size = os.path.getsize(tmp_path)
        saved = orig_size - new_size
        if new_size > 0 and saved >= orig_size * 0.10:
            if not dry_run:
                shutil.move(tmp_path, path)
                tmp_path = None
            return True, saved, f"{orig_size/1024:.0f}KB -> {new_size/1024:.0f}KB (-{saved*100/orig_size:.0f}%)"
        return False, 0, f"keep (saved {saved*100/orig_size:.1f}% < 10%)"
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)


def collect_targets(roots):
    targets = []
    for root in roots:
        if not os.path.isdir(root):
            continue
        for dirpath, _, filenames in os.walk(root):
            for fn in sorted(filenames):
                ext = os.path.splitext(fn)[1].lower()
                if root == "img" and ext not in (".jpg", ".jpeg"):
                    continue
                if ext in (".jpg", ".jpeg", ".png"):
                    targets.append(os.path.join(dirpath, fn))
    return sorted(targets)


def main():
    parser = argparse.ArgumentParser(description="Safely optimize oversized blog images via macOS sips.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="Preview savings without modifying files (default)")
    mode.add_argument("--apply", action="store_true", help="Apply optimizations in place")
    parser.add_argument("--max-width", type=int, default=1600, help="Maximum pixel width (default: 1600)")
    parser.add_argument("--quality", type=int, default=80, help="JPEG quality 1-100 (default: 80)")
    args = parser.parse_args()

    dry_run = not args.apply
    if not shutil.which("sips"):
        print("Error: macOS 'sips' command not found.", file=sys.stderr)
        return 1

    targets = collect_targets(["images", "img"])
    updated = 0
    total_saved = 0
    errors = 0

    for path in targets:
        ext = os.path.splitext(path)[1].lower()
        sz = os.path.getsize(path)
        if ext in (".jpg", ".jpeg") and sz <= 300 * 1024:
            continue
        if ext == ".png" and sz <= 500 * 1024:
            continue
        ok, saved, msg = compress_image(path, args.max_width, args.quality, dry_run)
        if msg.startswith("error:"):
            errors += 1
            print(f"ERR  {path}: {msg}")
        elif ok:
            updated += 1
            total_saved += saved
            prefix = "WOULD" if dry_run else "DONE "
            print(f"{prefix} {path}: {msg}")

    # Report remaining heavy assets that benefit from ffmpeg/cwebp
    gif_bytes = 0
    gif_count = 0
    for root in ("gif", "images"):
        if not os.path.isdir(root):
            continue
        for dp, _, fns in os.walk(root):
            for fn in fns:
                if fn.lower().endswith(".gif"):
                    gif_count += 1
                    gif_bytes += os.path.getsize(os.path.join(dp, fn))

    large_png_count = 0
    large_png_bytes = 0
    if os.path.isdir("images"):
        for dp, _, fns in os.walk("images"):
            for fn in fns:
                if fn.lower().endswith(".png"):
                    fp = os.path.join(dp, fn)
                    s = os.path.getsize(fp)
                    if s > 500 * 1024:
                        large_png_count += 1
                        large_png_bytes += s

    action_word = "would optimize" if dry_run else "optimized"
    print("\n--- Summary ---")
    print(f"{action_word}: {updated} files, saved {total_saved / (1024 * 1024):.2f} MB, errors: {errors}")
    print(f"Remaining PNGs > 500KB: {large_png_count} files ({large_png_bytes / (1024 * 1024):.1f} MB) [use cwebp/pngquant for further WebP/lossy compression]")
    print(f"Remaining GIFs: {gif_count} files ({gif_bytes / (1024 * 1024):.1f} MB) [use ffmpeg to convert to MP4/WebM]")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
