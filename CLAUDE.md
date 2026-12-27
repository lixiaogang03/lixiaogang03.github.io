# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Jekyll-based static blog site hosted on GitHub Pages. It's a personal technical blog (LXG Blog) focused on Android development, containing Chinese-language posts about Android source code analysis, system architecture, and various technical topics.

**Live Site**: https://lixiaogang03.github.io/

## Build & Development Commands

### Local Preview
```bash
# Start Jekyll server with auto-rebuild
jekyll serve -w

# Preview the built site (Python 2)
npm run preview

# Preview the built site (Python 3)
npm run py3view

# Watch LESS files and serve (Python 2)
npm run watch

# Watch LESS files and serve (Python 3)
npm run py3wa
```

### Build Assets
```bash
# Build LESS to CSS and minify JS
grunt

# Watch for LESS file changes and auto-compile
grunt watch
```

### Deploy
**修改 CSS/JS 后需递增 `_config.yml` 中的 `asset_version`**(静态资源 `?v=` 参数不再随构建时间变化)。

The site automatically deploys to GitHub Pages when pushing to the `master` branch. No manual deployment is needed.

## Architecture

### Jekyll Structure
- **_posts/**: Blog posts in Markdown format with YAML front matter
  - Naming convention: `YYYY-MM-DD-Title.md`
  - Front matter includes: `layout`, `title`, `subtitle`, `date`, `author`, `header-img`, `catalog`, `tags`
- **_layouts/**: HTML templates for different page types
  - `default.html`: Base layout with header/footer
  - `post.html`: Individual blog post layout with comments, like button, catalog
  - `page.html`: Static pages (about, tags, etc.)
  - `keynote.html`: Presentation-style posts
- **_includes/**: Reusable HTML components (head, nav, footer)
- **_config.yml**: Site configuration (title, description, social links, Giscus settings)

### Assets Pipeline
- **less/**: LESS source files compiled to CSS via Grunt
  - `hux-blog.less`: Main styles entry point
  - `variables.less`: Color/size variables
  - `sidebar.less`, `side-catalog.less`: Component styles
- **css/**: Compiled CSS output (generated, don't edit directly) plus hand-maintained `blog-features.css` (search/code-block/like/back-to-top styles, NOT generated from LESS)
- **js/**: JavaScript files (jQuery, Bootstrap, custom blog features)
  - `hux-blog.js`: Main blog functionality (navigation, responsive tables, catalog)
  - `blog-features.js`: Hand-maintained feature bundle (search overlay, code-block copy button, like button, back-to-top); reads `window.__BLOG__` (baseurl/version) injected by `footer.html`

### Key Features
- **Home / Archive**: Homepage shows a 4-card pinned featured section (`home_pin: true`, falling back to `featured: true`) followed by the latest 12 technical posts (automatically filtering out `hidden_from_home: true`, `type: note`, and `随笔`/`游记` tags); the full year/month directory lives at `archive/index.html` (`/archive/`). Keep heavy archive markup out of `index.html`
- **Series**: `_data/series.yml` defines series (`title` + `intro`); posts join a series with `series: <key>` in front matter. `/series/` lists all series, and posts show a series nav with prev/next (`_includes/series-nav.html`)
- **Featured**: `/featured/` groups posts with `featured: true` by `type` (`source-analysis|troubleshooting|project|ai-practice|tutorial|other`); optional `featured_reason` is shown under the title
- **Giscus Comments**: GitHub Discussions-based comments (configured under `giscus:` in `_config.yml`)
- **Like System**: One-way like button (like once per browser, cannot un-like) with a real global count via the free CountAPI service (`https://countapi.mileshilliard.com`, key format `lxgblog_like_<djb2 hash of post URL>`); per-browser liked flag and a cached last-seen count live in `localStorage` (in `js/blog-features.js`). The upstream service is slow/flaky, so the code request-times-out at 8s, retries once only on explicit failures (a timed-out `hit` may already have counted), gives optimistic feedback and rolls it back on failure
- **Side Catalog**: Auto-generated table of contents for posts with `catalog: true`
- **Tag System**: Featured tags on homepage and dedicated tags page
- **Search**: Title/tag/subtitle/摘要 search via SimpleJekyllSearch and `search.json` (index is fetched lazily on first search open)
- **Code Blocks**: Language label + copy button enhancement; blocks over 60 lines (long logs/configs) are collapsed by default with an expand toggle in `js/blog-features.js` / `css/blog-features.css`
- **Back to Top**: Floating button with scroll progress ring
- **SEO / GEO**: Open Graph/Twitter Card meta in `_includes/head.html`, single JSON-LD `BlogPosting` block in `_layouts/post.html`, `sitemap.xml`, `robots.txt`, and dynamic `llms.txt` (`/llms.txt`) for AI search/agents
- **PWA Support**: Progressive web app with service worker (`sw.js`); versioned static assets (`?v=`) are cache-first, and responses >1MB or `.gif`/`.mp4`/`.webm`/`.pdf` are skipped from runtime cache

## Working with Content

### Creating New Posts
1. Create file in `_posts/` with naming pattern: `YYYY-MM-DD-Title.md`
2. Add required front matter:
```yaml
---
layout: post
title: Your Title
subtitle: Optional Subtitle
date: YYYY-MM-DD
author: LXG
header-img: img/post-bg-image.jpg
catalog: true
series: android-framework   # optional: key defined in _data/series.yml
featured: true              # optional: show on /featured/
home_pin: true              # optional (with featured): pin into the 4-card homepage featured grid
type: tutorial              # optional: source-analysis|troubleshooting|project|ai-practice|tutorial|note|other
featured_reason: "一句话推荐理由"   # optional (with featured)
applies_to: "RK3588 / Kernel 5.10" # optional: shown as top version/hardware banner in post.html
last_verified: YYYY-MM-DD          # optional: shown in banner & JSON-LD dateModified
mathjax: true   # optional: add ONLY if the post contains LaTeX math ($...$ / $$...$$)
tags:
    - Tag1
    - Tag2
---
```
3. Write content in Markdown below the front matter
4. MathJax is disabled site-wide (`mathjax: false` in `_config.yml`); it loads only for posts with `mathjax: true`

### Modifying Styles
1. Edit LESS files in `less/` directory (never edit CSS directly)
2. Run `grunt` to compile LESS to CSS
3. Or use `grunt watch` for automatic compilation during development

### Navigation Links
Edit the navigation bar in `_includes/nav.html`. The footer links are in `_includes/footer.html`.

## Configuration Notes

- **Site Config**: All main configuration is in `_config.yml`
- **Navigation**: Nav links are an explicit whitelist in `_config.yml` (`nav_links`); add new pages there, they no longer auto-appear
- **Comments**: Giscus comments are tied to GitHub Discussions in this repository
- **MathJax**: Disabled site-wide (`mathjax: false`); enable per post with `mathjax: true`
- **Analytics**: GA4 only; set `ga_measurement_id` in `_config.yml` (empty by default, script not loaded)
- **No Pagination**: jekyll-paginate is not enabled (it would generate duplicate `/page2..N/`); the homepage shows pinned featured posts plus the latest 12 technical posts and links to `/archive/`
- **Markdown Engine**: Uses kramdown with GFM (GitHub Flavored Markdown)
- **Syntax Highlighting**: Uses rouge highlighter

## Checks

- `scripts/check_posts.py` validates front matter and image refs; strict checks (required front matter, date match, 30-160 char `description`, image size) apply only to posts added relative to `--base`; modified old posts only warn. CI runs it plus `bundle exec jekyll build` on every push to `master` and on PRs (`.github/workflows/check.yml`)
- `scripts/new_post.py` scaffolds a new post; `scripts/scan_secrets.py` scans for accidental secrets

## Dependencies

- **Jekyll**: Static site generator (install via Ruby gems; `Gemfile` pins `github-pages`)
- **Grunt**: Task runner for asset compilation (install via npm)
- **Node Modules**: Bootstrap, Less compiler, jQuery (see `package.json`)

## Important Files to Preserve

- `_config.yml`: Core site configuration
- `sw.js`: Service worker for PWA functionality
- `search.json`: Search index template (title/url/date/tags/description/series)
- `_data/series.yml`: Series definitions (title/intro) used by `/series/` and the in-post series nav
- `sitemap.xml` / `robots.txt`: SEO files (Liquid-generated sitemap; robots.txt points to it)
- `js/blog-features.js` + `css/blog-features.css`: Custom feature bundle loaded on every page (referenced from `_includes/footer.html` and `_includes/head.html`)
- `Gruntfile.js`: Asset build configuration (compiles `less/hux-blog.less` → `css/hux-blog.(min.)css`, uglifies `js/hux-blog.js`)
