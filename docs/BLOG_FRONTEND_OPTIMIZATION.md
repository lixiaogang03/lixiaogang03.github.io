# 前端设计优化建议

基于对 `_includes/head.html`、`footer.html`、`css/`、`js/`、`less/` 的静态检查。没有做真机或 Lighthouse 实测。

## 1. 现状

- 技术栈:Hux Blog 模板,Bootstrap 3 + jQuery,LESS + Grunt 构建。
- 资源体积:`bootstrap.min.css` 117KB,`hux-blog.min.css` 21KB,`jquery.min.js` 84KB,`bootstrap.min.js` 35KB,另有 `blog-features.js` 21KB。
- 外部依赖:Font Awesome 4.6.3(cdnjs)、Google Fonts(Lora、Open Sans 共 12 个字重)、Google AdSense、GA、百度统计、html5shiv/respond.js。
- 响应式:`hux-blog.less` 中有 19 处 `@media`;没有暗色模式。

## 2. 主要问题与建议

### P0:加载性能与稳定性

1. **字体请求使用 `http://`,且有 12 个字重**(`head.html` 第 76–77 行)
   - HTTPS 站点下属于混合内容,可能被浏览器拦截或升级。
   - Google Fonts 在国内经常加载慢或失败,会阻塞渲染。
   - 建议:正文使用系统字体栈,例如 `-apple-system, "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif`。Lora 衬线字体本来就不含中文,对中文文章没有效果。如果保留英文字体,只保留 400/700 两个字重,加 `font-display: swap` 并自托管。
2. **所有 CSS/JS 都带 `?v={{ site.time }}`**
   - 每次构建都会改变 URL,用户每次发布后都要重新下载全部静态资源,也会让 Service Worker 缓存失效。
   - 建议:改为基于文件内容的版本号(哈希),或用固定版本号手动递增。
3. **仍带有 `http://cdn.bootcss.com/highlight.js/8.6`**(`footer.html` 第 161 行)
   - 版本过旧(8.6),并且 bootcss CDN 已不稳定。如果项目已使用 Jekyll Rouge + `syntax.css`,应移除这个重复的高亮库。
4. **脚本加载**
   - 在 `head` 中同步加载 AdSense 之外的脚本会阻塞渲染;在 `footer` 的几个内联脚本可以合并。
   - 给非关键脚本加 `defer`/`async`(`blog-features.js` 已有 `defer`)。
5. **移除过时的兼容代码**:`html5shiv`、`respond.js` 是为 IE8/9 准备的,可以删除。
6. **Font Awesome 4.6.3 体积较大**:整套字体只用到少量图标。可改用内联 SVG(GitHub、RSS、标签等),或用 Font Awesome 的子集。
7. **AdSense**:如果收益有限,可以评估移除。广告脚本会拖慢 LCP,造成布局偏移(CLS)。保留时要为广告位设置固定高度。

### P1:阅读体验(核心体验)

1. **正文排版**
   - 中文正文建议字号 16–17px,行高 1.75–1.9,正文宽度 700–760px,段落间距 1em 以上。
   - 避免 Lora 这样的西文衬线字体与中文混排造成字重不一致。
   - 代码块使用等宽字体栈:`ui-monospace, "SF Mono", Menlo, Consolas, monospace`,并设置 `overflow-x: auto`,字号比正文小一级。
2. **代码块**
   - 增加“复制”按钮和语言标签。
   - 增加行内代码的样式区分(背景、圆角、内边距)。
   - 长日志、堆栈类内容可折叠(`<details>`)。
3. **暗色模式**
   - 阅读技术文章多在夜间。使用 CSS 变量 + `prefers-color-scheme: dark`,再提供手动切换并写入 `localStorage`。
   - 同时需要提供暗色的代码高亮主题(`syntax.css`)。
4. **图片展示**
   - 文章内图片统一 `max-width: 100%; height: auto`,添加点击放大(lightbox)。
   - 为图片添加宽高属性或 `aspect-ratio`,避免加载时页面跳动。
   - 添加 `loading="lazy"`。
5. **表格**:宽表格在手机上要可以横向滚动(外层包裹 `overflow-x: auto`)。
6. **目录(catalog)**
   - 滚动高亮当前章节、支持折叠;移动端改为顶部折叠目录或悬浮按钮。
7. **阅读进度条**:顶部加 2–3px 的进度条,长文(源码分析)更友好。

### P1:首页与导航

1. **文章列表**
   - 现在以标题 + 副标题为主。建议补充日期、标签、阅读时长、摘要(2 行截断),便于快速判断。
   - 504 篇文章、每页 10 篇共 51 页,翻页成本高。建议增加按年份/标签的归档、置顶“精选/入门路线”区块。
2. **导航栏**:当前只有 About、Statistics、Tags。建议增加“归档”“专题/系列”“搜索”入口,并让搜索支持快捷键(`/` 或 `Ctrl+K`)。
3. **头图(header)**
   - 每篇文章都有大头图,会占用首屏并拉高流量。可降低头图高度(如 40vh),或对技术文章使用纯色/渐变头部,将内容尽早展示在首屏。
   - 头图上文字要保证对比度(加遮罩层),符合 WCAG AA。
4. **侧边栏**:在移动端默认隐藏或折叠,避免文章末尾出现大段推荐内容。
5. **标签页(`tags.html`)**:标签很多时,使用按数量排序的标签云 + 搜索过滤,而不是平铺。

### P2:视觉与一致性

1. **设计令牌**:将颜色、间距、圆角、阴影统一为 CSS 变量(`--color-primary`、`--space-2`),替代分散的 LESS 变量,便于做暗色模式和换肤。
2. **统一组件风格**:按钮、标签(chip)、卡片、引用块、提示块(Note/Warning/Tip)统一设计。技术博客的提示块使用频率高。
3. **微交互**:链接 hover、标签 hover、按钮 focus 状态保持一致,过渡 150–200ms;尊重 `prefers-reduced-motion`。
4. **打印样式**:添加 `@media print`,隐藏导航、侧边栏和广告,方便保存 PDF。
5. **Favicon / PWA 图标**:提供 SVG favicon 以及 192/512 的 maskable 图标。

### P2:无障碍(Accessibility)

1. 图片必须有 `alt`(很多 Markdown 图片是空的或默认的)。
2. 提高对比度:浅灰色文字(如 `#999`)在白底下不满足 4.5:1。
3. 键盘可达:导航、搜索、目录都能用 Tab 操作,焦点样式不要被 `outline: none` 去掉。
4. 语义化:使用 `<main>`、`<nav>`、`<article>`、`<header>`;加 `<html lang="zh-CN">`;加“跳到正文”链接。
5. 移动端点击区域至少 44×44px。

### P3:前端工程化

1. **替换 jQuery + Bootstrap 3**
   - 实际使用的功能很少(导航折叠、栅格、少量动画)。可逐步用原生 JS + 少量自定义 CSS(Grid/Flexbox)替代,总体可减少约 200KB。
   - 如果短期不重构,至少裁剪 Bootstrap,只保留用到的模块(通过 LESS 按需引入)。
2. **构建流程**:Grunt 较老,可换成 Vite/esbuild + PostCSS(自动前缀、压缩、PurgeCSS 去除未使用样式)。
3. **仓库中同时存在 `*.css` 与 `*.min.css`、`jquery.js` 与 `jquery.min.js`**:未压缩版本可删除或不提交,减少混淆。
4. **脚本整理**:`footer.html` 含大量内联脚本(统计、搜索、高亮等)。抽取到独立 JS 文件并 `defer`,并为 CSP 做准备。
5. **性能预算**:首页 CSS+JS < 150KB(gzip)、LCP < 2.5s、CLS < 0.1,通过 Lighthouse CI 在 GitHub Actions 中检查。

## 3. 推荐的实施顺序

| 顺序 | 事项 | 预期收益 |
|---|---|---|
| 1 | 修复 `http://` 字体、改系统字体栈;去掉 `?v=site.time`;删除 highlight.js 旧 CDN 与 html5shiv/respond.js | 加载速度提升,国内可用性更好 |
| 2 | 正文排版调整(字号/行高/宽度)、代码块复制按钮、图片懒加载与点击放大 | 阅读体验明显提升 |
| 3 | 暗色模式 + 设计令牌(CSS 变量) | 夜间可读性,风格统一 |
| 4 | 首页列表信息增强、导航加入归档与搜索、头图高度优化 | 内容发现效率提升 |
| 5 | 无障碍修复(alt、对比度、语义化标签、lang) | 可访问性与 SEO |
| 6 | 逐步去除 jQuery/Bootstrap 依赖,升级构建工具 | 长期可维护性与体积减少 |

> 以上排序以“改动小、收益大”为原则。第 1 步改动集中在 `head.html` 和 `footer.html`,风险低,可先做。需要我直接实施哪几项,告诉我即可。
