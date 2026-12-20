# 博客优化建议文档

项目:LXG Blog(Jekyll + GitHub Pages,基于 Hux Blog 模板)
分析日期:2026-12-20

## 1. 现状概览

| 项目 | 数据 |
|---|---|
| 文章数 | 504 篇(2018–2026),2025 年 87 篇、2026 年 97 篇,产出加速 |
| 主要标签 | Android(197)、AI(74)、Linux(61)、驱动(53)、硬件(44)、Rockchip(42)、Tool(33) |
| 仓库体积 | `.git` 594MB,`images/` 371MB,`gif/` 101MB,`img/` 17MB,`pdf/` 4.6MB |
| 大图 | `img/` 中 >500KB 的约 42 个;`images/`、`gif/` 中 >2MB 的约 180 个 |
| 分页 | 每页 10 篇(`paginate: 10`) |
| 评论 | 未启用(Disqus 配置被注释) |
| 统计 | Google Analytics(旧版 analytics.js)+ 百度统计 |
| 其他 | 已有 Open Graph、canonical、RSS、sitemap、PWA/Service Worker、搜索 |

## 2. 优化建议(按优先级)

### P0:性能与仓库体积(收益最大)

1. **压缩图片**:`images/` 达 371MB,`gif/` 101MB,加载慢且拖垮仓库。
   - 批量转换 PNG/JPG 为 WebP,或用 `pngquant`、`mozjpeg`、`squoosh-cli` 压缩,单图控制在 300KB 以内。
   - GIF 改为 MP4/WebM(`<video autoplay loop muted playsinline>`),体积通常减少 80% 以上。
   - 为文章图片加 `loading="lazy"` 和 `decoding="async"`。可在 Markdown 渲染后用 JS 统一添加,或在 `post.html` 中处理。
2. **瘦身 Git 仓库**:`.git` 594MB 会让 clone 和 CI 很慢。
   - 新图片压缩后再提交,避免继续膨胀。
   - 历史大文件可用 `git filter-repo` 清理(需 force push,先备份)。
   - 或把大媒体迁到对象存储/CDN(Cloudflare R2、阿里云 OSS),文章里改用外链。
3. **头图(`header-img`)**:`img/post-bg-*.jpg` 有多张超过 500KB。压缩到约 200KB,并提供移动端小尺寸版本。
4. **GitHub Pages 有 1GB 站点上限**:目前 `images`+`gif`+`img` 约 490MB,按每年约 90 篇的速度增长,应尽早处理。

### P1:SEO 与内容元数据

1. **补全文章 `description`**:`head.html` 已支持 `page.description`,但文章普遍只有 `subtitle`。建议给每篇文章写 80–150 字的摘要。可先为近期和高流量文章补齐。
2. **优化 `keyword`**:`_config.yml` 的全站关键词只有 Android 相关。内容已扩展到 AI、Linux、驱动、ROS2 等,建议更新站点描述和关键词。`meta keywords` 对搜索引擎权重很低,可改为按文章 tags 输出。
3. **结构化数据**:在文章页添加 JSON-LD(`BlogPosting`,含 headline、datePublished、author)。
4. **sitemap/feed 升级**:当前 `sitemap.xml`、`feed.xml` 是手写文件。可改用 `jekyll-sitemap`、`jekyll-feed`、`jekyll-seo-tag`(GitHub Pages 白名单内)。要确认 `lastmod` 和 feed 只输出最近 20 条,避免体积过大。
5. **固定链接**:`permalink: pretty` 下 URL 含中文标题和日期。建议新文章使用英文 slug,或在 front matter 里自定义 `permalink`,避免日后改标题导致链接失效。
6. **站点语言**:在 `<html>` 加 `lang="zh-CN"`。
7. **检查 `robots.txt`、`ads.txt`**:如果没有启用广告,可移除 `ads.txt`。

### P1:内容组织与可读性

1. **标签治理**:Android 标签占比高达 197 篇,过于宽泛。建议增加二级分类,如 Framework、Binder、Input、Display、Camera、Audio、Network。同时统一标签大小写和中英文命名,如“驱动”、“硬件”、“Tool”、“行业”。
2. **系列文章导航**:对 Android 源码分析、Rockchip/Allwinner 平台、ROS2、AI 这类连续主题,用 front matter 的 `series:` 字段,在文章底部生成“系列目录/上一篇/下一篇”。
3. **专题聚合页**:为热门主题建立专题索引页(类似 `/series/android-framework/`),方便新读者入门,也有利于 SEO 内链。
4. **首页分页**:每页 10 篇,504 篇共 51 页。建议改成“归档页(按年份)+ 精选文章”,并在首页置顶精选或最新专题。
5. **内容质量**:对 2018–2020 年的老文章检查 Android 版本是否过时,并在文首加“适用版本”提示。对内容过短、只有笔记性质的文章合并或标记。
6. **目录(`catalog: true`)**:确认长文均启用,并保证目录在移动端可折叠。

### P2:功能增强

1. **评论系统**:当前没有评论。推荐基于 GitHub 的 Giscus 或 utterances,无需后端,适合技术博客。
2. **搜索**:`search.json` 只有 13 行,先确认是否包含全文。文章增多后,可用 Lunr.js/Pagefind(静态全文索引,支持中文分词需额外配置)。
3. **阅读体验**:添加阅读时长、字数、最后更新时间(`last_modified_at`)、回到顶部、代码块复制按钮和暗色模式。
4. **统计页(`statistics.html`)**:已有,可补充按标签、按年份的趋势图。
5. **相关文章**:文章底部按共同标签推荐 3–5 篇。

### P2:统计与隐私

1. **Google Analytics 升级**:`footer.html` 里使用的是已停用的 Universal Analytics(`analytics.js`),数据已不再收集。应迁移到 GA4(`gtag.js`),或换用 Plausible/Umami 等轻量方案。
2. **百度统计**:确认 `_baId` 仍有效。
3. **异步加载**:统计脚本放在页面底部并使用 `async`。

### P2:PWA / Service Worker

1. `sw.js` 缓存版本为 `precache-v2`,当前站点更新频繁(每周多篇),需要在发布时递增版本,或使用基于内容哈希的版本,避免用户看到旧内容。
2. 限制运行时缓存的体积,不缓存大图和 GIF,避免占满用户存储。
3. 确认 `offline.html` 与 manifest 图标可用(用 Lighthouse 检测)。

### P3:工程化与自动化

1. **CI**:`.travis.yml` 已过时,Travis CI 对开源项目基本不可用。可改为 GitHub Actions:构建 Jekyll、检查死链(`htmlproofer`)、校验 front matter、压缩图片。
2. **新文章脚手架**:用脚本生成包含 front matter 的模板(标题、日期、tags、description),避免遗漏字段。
3. **依赖现代化**:`Gruntfile.js` + LESS 构建较老。可考虑保留产物即可,只在需要改样式时再用,或迁移到 Sass/原生 CSS。同时检查 `package.json` 里的依赖是否有已知漏洞(`npm audit`)。
4. **仓库清理**:将 `CLAUDE.md`、`README.md` 保持在 `exclude` 中(已完成);新增的文档文件(如本文件)也应加入 `exclude`,避免被发布。
5. **死链与外链**:定期扫描外部链接,尤其是 2018–2020 年的文章。

## 3. 建议执行路线

| 阶段 | 事项 | 预期收益 |
|---|---|---|
| 第 1 周 | 压缩 `img/` 头图;新文章图片统一压缩;GA 迁移 GA4 | 加载速度提升,统计恢复 |
| 第 2 周 | GIF 转视频;图片懒加载;`sw.js` 缓存策略调整 | 页面体积大幅下降 |
| 第 3–4 周 | 补全近 100 篇文章的 `description`;JSON-LD;`lang` 属性 | SEO 提升 |
| 第 2 月 | 标签/系列重构;专题页;相关文章 | 阅读深度和留存提升 |
| 第 3 月 | Giscus 评论;GitHub Actions;历史大文件清理 | 互动与可维护性提升 |

## 4. 验证指标

- Lighthouse(移动端):性能 ≥ 85,SEO ≥ 95,PWA 可安装。
- 首页总传输体积 < 1.5MB;文章页首屏图片 < 500KB。
- Search Console:收录数、点击率、核心网页指标(LCP < 2.5s)。
- 仓库 clone 时间与体积明显下降。

> 注:以上数据来自对仓库的静态检查,没有运行线上性能测试。实施前建议先用 Lighthouse 和 Search Console 取得基线数据。
