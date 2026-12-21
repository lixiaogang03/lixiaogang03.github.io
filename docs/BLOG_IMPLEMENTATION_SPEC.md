# 编码实施规范(交给实现模型)

项目:Jekyll + GitHub Pages 个人博客(Hux Blog 模板),`/Users/lixiaogang/Work/lixiaogang03.github.io`。
目标:技术沉淀 + 求职品牌。背景见 [BLOG_CAREER_PLAN.md](BLOG_CAREER_PLAN.md)。

## 0. 通用规则(必须遵守)

1. 只用 GitHub Pages 白名单内的 Jekyll 插件(当前仅 `jekyll-paginate`)。不要引入需要自定义构建的 gem;如确需,改用纯 Liquid 实现。
2. 每个任务单独提交(Git commit),提交信息用中文或英文均可,但要说明改动。**不要 push,不要改写 Git 历史,不要删除任何 `_posts/` 内容。**
3. 不要批量修改 `_posts/*.md` 的正文;对 front matter 的批量修改必须先在 3 篇文章上试跑并展示 diff,再全量执行。
4. 每个任务完成后运行 `jekyll build`(或 `bundle exec jekyll build`),确认无报错,并抽查生成的 `_site/` 页面。
5. 保持现有视觉风格(主色 `#0085a1`),新增样式写入 `css/blog-features.css`(已被加载),不要改 `bootstrap*.css`。`hux-blog.min.css` 由 LESS 生成,如无必要不要动。
6. 新增文件名、URL 一律用英文小写;页面内容用中文。
7. 新增的 Markdown 说明文档需在 `_config.yml` 的 `exclude` 中排除。

## 0.1 对前面文档的勘误(已核实代码)

以下条目在之前的文档中写错了,**实现时不要再做**,以实际代码为准:

- Google Fonts 在 `head.html` 中已被注释掉,字体无需改。
- highlight.js 8.6 的引用在 `footer.html` 中已被注释掉,无需删除。
- `<html lang="zh-CN">` 已设置。
- Giscus 评论已启用(`_config.yml` 的 `giscus.enable: true`)。
- Google Analytics 已被注释掉(`ga_track_id` 未启用),所以目前只有百度统计;不需要“迁移 GA4”,是否新增统计由站长决定。
- 首页 `index.html` 已是“按年/月分组的全量归档”,不是分页列表。
- 仍然成立的问题:CSS/JS 的 `?v={{ site.time }}` 缓存破坏、`sw.js` 每个请求都加 `cache-bust=Date.now()`、旧版 html5shiv/respond.js、Font Awesome 4.6.3、AdSense 同步位置、`.travis.yml` 过时、没有 CI、`search.json` 只含标题/URL/日期/标签、无 `description`/系列/精选页。

## 1. 任务清单(按顺序执行)

### 任务 A:文章元数据与系列支持(基础设施)

**目的**:支持 `series`、`type`、`description`,为精选页和系列页做准备。

1. 新增 `_includes/series-nav.html`:
   - 输入:`page.series`(字符串,如 `android-framework`)。
   - 在 `site.posts` 中筛选 `post.series == page.series`,按日期升序,输出:系列名、当前篇序号(第 N / 共 M 篇)、完整列表(当前篇高亮)、上一篇/下一篇(系列内)。
   - 没有 `series` 字段时不输出任何内容。
2. 在 `_layouts/post.html` 正文之后、`pager` 之前 `{% include series-nav.html %}`。
3. 新增数据文件 `_data/series.yml`,格式:
   ```yaml
   android-framework:
     title: "Android 系统与 Framework"
     intro: "一句话导读(先留占位文字,由站长补充)"
   rockchip-bsp:
     title: "Rockchip / Allwinner BSP 与固件"
   ros2-robot:
     title: "ROS2 与无人车"
   ai-practice:
     title: "AI 与大模型实践"
   linux-driver:
     title: "Linux 与驱动"
   ```
4. 新增 `_includes/head.html` 中的 JSON-LD(仅 `page.layout == 'post'`):`BlogPosting`,字段 `headline`、`datePublished`、`author`(`李晓刚`)、`description`、`mainEntityOfPage`、`image`。所有字符串用 `| jsonify` 输出,避免引号破坏 JSON。
5. 扩展 `search.json`:增加 `description`(缺省为空串)和 `series` 字段;所有字符串用 `jsonify` 而非 `escape`(目前 `escape` 会产生 HTML 实体,JSON 里会显示异常)。同时更新 `js/blog-features.js` 或搜索脚本以兼容新增字段(先读代码确认引用位置)。

**验收**:
- 给 3 篇测试文章临时加 `series:`,本地构建后文章页出现系列导航,上一篇/下一篇正确。
- 不含 `series` 的文章页面输出与改动前一致(对比 `_site` 输出的 diff 仅限 JSON-LD)。
- JSON-LD 通过 https://validator.schema.org 或用 `python -m json.tool` 校验可解析。
- `search.json` 是合法 JSON(用 `python3 -m json.tool _site/search.json`)。

### 任务 B:系列索引页与精选页

1. 新增 `series/index.html`(layout: page, permalink `/series/`):读取 `_data/series.yml`,每个系列显示标题、导读、文章数、最近更新日期,链接到该系列页。
2. 新增系列详情页的生成方式:纯 Liquid 无法动态生成多个页面,因此用单页方案:`/series/` 页面内按系列分节(锚点 `#android-framework`),每节列出该系列所有文章(日期升序)。**不要**使用 `jekyll-archives` 等非白名单插件。
3. 新增 `featured/index.html`(layout: page, permalink `/featured/`):列出 front matter 中 `featured: true` 的文章,按 `type`(`source-analysis`、`troubleshooting`、`project`、`ai-practice`)分组展示,每篇显示标题、日期、`description`、标签。附带一个可选字段 `featured_reason`(一句话推荐理由)。
4. `_config.yml` 的 `nav_links` 在最前面增加“精选”(`/featured/`)和“系列”(`/series/`);保留原有 About、Statistics、Tags。
5. 在 3 篇测试文章里临时设置 `featured: true` 和 `type`,验证后恢复(最终的精选名单由站长决定,不要自行选定)。

**验收**:`/featured/`、`/series/` 在本地可访问;没有精选文章时显示友好的空状态文案;导航在移动端折叠菜单中正常显示。

### 任务 C:About 页重构(结构,不编造内容)

文件:`about.html`(现有 15KB,含技能百分比)。

1. 保留现有头像、基本信息卡片样式。
2. 将“技术栈 + 百分比条”替换为“技术方向 + 相关文章”结构:每个方向一个卡片,包含方向名、一两行说明(占位文字)、对应系列链接(使用任务 B 的锚点)、文章数(用 Liquid 按标签或 `series` 动态统计)。
3. 新增版块并全部用占位内容,用 HTML 注释 `<!-- TODO(站长): ... -->` 标明需要站长填写:
   - 一句话定位
   - 代表项目(模板:背景 / 职责 / 难点 / 结果 / 相关文章)×3
   - 经历时间线
   - 联系方式与简历下载(链接指向 `/pdf/resume.pdf`,文件不存在时按钮应隐藏,不要产生 404 链接:用 `{% assign f = site.static_files | where: "path", "/pdf/resume.pdf" %}` 判断)
4. **严禁编造任何经历、项目、数据**。所有个人事实只能用占位符。

**验收**:构建通过;页面无百分比技能条;存在 TODO 占位注释;简历文件不存在时没有死链。

### 任务 D:性能与缓存(小而安全的修复)

1. **静态资源缓存版本**:`head.html`、`footer.html` 中所有 `?v={{ site.time | date: '%s' }}` 改为固定版本变量:在 `_config.yml` 增加 `asset_version: "2026.12.1"`,模板里用 `?v={{ site.asset_version }}`。在 `CLAUDE.md` 的相应位置补一行“修改 CSS/JS 后递增 `asset_version`”。
2. **`sw.js`**:
   - 将 `getFixedUrl` 中每次请求追加 `cache-bust=Date.now()` 的逻辑限制为 HTML 导航请求,对带扩展名的静态资源(`.css .js .png .jpg .webp .svg .woff2`)不再追加。
   - `PRECACHE`/`RUNTIME` 版本号提取为顶部常量 `const VERSION = 'v3'`,并在 activate 时清理旧版本缓存(先读现有 activate 逻辑,若已清理则保持)。
   - 不要缓存大于 1MB 的响应(检查 `Content-Length`,没有该头则放行)。
   - 修改后在 Chrome DevTools 中验证:首次加载、离线打开 `offline.html`、再次发布后能拿到新版 HTML。
3. 删除 `head.html` 中的 IE9 条件注释(html5shiv、respond.js)。
4. 给 AdSense 的 `<script async>` 保留,但确认只在文章页和首页之外不重复加载(阅读 `head.html`/`default.html`,不要删除广告配置,只在存在重复时去重)。

**验收**:构建后 CSS/JS 的 URL 在两次构建间不变;`sw.js` 无语法错误(`node --check sw.js`);页面在无网络时 `offline.html` 可显示。

### 任务 E:图片懒加载与可访问性(低风险批量处理)

1. 在 `_layouts/post.html` 末尾(或 `js/blog-features.js`)增加一段脚本:为 `.post-container img` 中没有 `loading` 属性的图片设置 `loading="lazy"` 和 `decoding="async"`;为没有 `alt` 的图片设置 `alt` 为文章标题(`page.title`)加序号,避免空 alt。
2. 在 `css/blog-features.css` 为 `.post-container img` 设置 `max-width:100%; height:auto;`(先检查是否已存在);为 `.post-container table` 外层增加横向滚动容器(用 JS 包一层 `div.table-scroll`,`overflow-x:auto`)。
3. 图片点击放大:用不到 3KB 的原生 JS 实现 lightbox(遮罩 + 居中大图,点击或 Esc 关闭,`aria-modal`),不引入第三方库。排除链接内的图片(`a > img`)。
4. 代码块复制按钮:检查 `blog-features.js` 是否已有(其注释写明包含 code block 功能),若已有则不重复实现。

**验收**:任意长文页面 DevTools 中图片带 `loading=lazy`;点击图片可放大且可用键盘关闭;窄屏表格可横向滚动且不撑破布局。

### 任务 F:CI 与质量检查(GitHub Actions)

1. 删除 `.travis.yml` 与 `codecov.yml`(确认没有被其他文件引用后再删)。
2. 新增 `.github/workflows/check.yml`,触发于 `pull_request` 和 `push` 到非 `master`/`main` 分支(先用 `git branch` 确认默认分支名):
   - 设置 Ruby,`bundle install`(若没有 `Gemfile`,新增 `Gemfile`:`gem "github-pages", group: :jekyll_plugins`)。
   - `bundle exec jekyll build`。
   - 运行新脚本 `scripts/check_posts.py`。
3. 新增 `scripts/check_posts.py`(仅用标准库 + `yaml` 不可用则手写简易解析;优先使用 `PyYAML` 并在 workflow 中 `pip install pyyaml`):
   - 对 `_posts/*.md` 检查:文件名符合 `YYYY-MM-DD-*.md`;front matter 含 `layout`、`title`、`date`、`tags`;文件名日期与 `date` 一致。
   - 对**本次改动涉及的文章**(用 `git diff --name-only origin/<base>...HEAD`)额外检查:有 `description`,`description` 长度 30–160 字符。历史文章只报告 warning 数量,不失败。
   - 检查被引用的本地图片文件存在(`![](...)` 与 `<img src>` 中的相对/绝对本地路径),缺失则失败。
   - 检查新增图片大小:单个 > 800KB 给 warning,> 3MB 失败(仅检查本次改动的文件)。
   - 退出码:有 error 返回 1。输出格式 `ERROR|WARN path: message`。
4. 在 README/CLAUDE.md 中补充“发布前检查”命令:`python3 scripts/check_posts.py`。

**验收**:本地运行 `python3 scripts/check_posts.py` 在当前仓库上不崩溃,并给出历史问题的统计;故意构造一个缺图片引用的临时文章验证会报错(验证后删除)。

### 任务 G:文章模板与保密扫描脚本

1. 新增 `scripts/new_post.py`:交互或命令行参数(`--title`、`--tags`、`--series`、`--type`)生成 `_posts/YYYY-MM-DD-标题.md`,front matter 模板:
   ```yaml
   ---
   layout:     post
   title:      "..."
   subtitle:   ""
   description: ""
   date:       YYYY-MM-DD
   author:     LXG
   header-img: img/post-bg-android.jpg
   catalog: true
   type: tutorial   # tutorial | troubleshooting | project | note
   series: ""
   tags:
       - ...
   ---
   ```
   正文预置骨架小标题:背景 / 环境与版本 / 原理 / 步骤 / 验证 / 踩坑 / 参考。文件已存在时拒绝覆盖。
2. 新增 `scripts/scan_secrets.py`:扫描 `_posts/`、`about.html`、`_config.yml`,用正则查找并**只输出文件、行号和类型(不输出完整密钥)**:
   - 私网 IP(`10.x`、`172.16–31.x`、`192.168.x`)
   - `password|passwd|token|secret|api[_-]?key` 后跟赋值的行
   - 私钥头(`BEGIN .* PRIVATE KEY`)
   - 邮箱、手机号
   - 常见内部域名后缀(`.corp`、`.internal`、`.local`)
   - 输出汇总到终端,并支持 `--json`。**脚本只读,不修改任何文件。**
3. 不要运行任何修改文章的操作。扫描结果由站长审阅,报告里只给统计和前 50 条位置。

**验收**:两个脚本均可 `python3 scripts/xxx.py --help`;`new_post.py` 在临时目录/`--dry-run` 下可打印预期文件内容;`scan_secrets.py` 在仓库上运行完成并输出统计。

## 2. 暂不实施(需站长决策)

- 重写/删除任何文章内容、批量给文章补 `description`(可先提供“用 AI 生成草稿到单独文件、由人审核后合并”的脚本,但不要直接写入)。
- 图片压缩、GIF 转视频、Git 历史瘦身(破坏性操作,需要备份与确认)。
- 移除 jQuery/Bootstrap、更换构建工具、暗色模式(体量大,另行立项)。
- 广告、统计、域名与托管迁移。

## 3. 交付要求

实现完成后输出一份简短报告:每个任务的状态(完成/部分/跳过及原因)、修改的文件清单、手动验证步骤与结果、遗留问题。
