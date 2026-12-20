# 补充优化建议(第二批)

本文补充 [BLOG_IMPLEMENTATION_SPEC.md](BLOG_IMPLEMENTATION_SPEC.md) 之外的事项。以下数字来自本次对仓库的静态检查。

## 已核实的事实

| 项目 | 结果 |
|---|---|
| `Gemfile` | 不存在,本地构建环境不可复现;规范任务 F 的 CI 依赖它 |
| `description` | 504 篇中约 501 篇缺失 |
| 统计 | 已关闭(`ga_measurement_id` 为空) |
| `feed.xml` | 只输出最近 10 篇 |
| `CNAME` | 内容是 `lixiaogang03.github.io`(默认域名本身),不是自定义域名,疑似误配 |
| 疑似敏感内容 | 约 27 篇含 `password/passwd`,约 38 篇含私网 IP 格式的字符串(可能包含版本号等误报,需人工复核) |
| `.gitignore` | 已忽略 `_site`、`node_modules`;没有忽略 `Gemfile.lock` |
| `images/` | 约 33 个顶层目录,多数按主题分类 |

## 新增建议

### 1. 构建可复现(优先级高,CI 的前置条件)

- 新增 `Gemfile`:`source "https://rubygems.org"` + `gem "github-pages", group: :jekyll_plugins`;`Gemfile.lock` 提交到仓库以固定版本。
- 在 `README.md` 补充本地构建步骤(Ruby 版本、`bundle install`、`bundle exec jekyll serve`)。
- 504 篇文章构建较慢。开发时用 `jekyll serve --incremental` 或 `--limit_posts 30`。

### 2. 修正 `CNAME`

- 如果没有自定义域名,删除 `CNAME` 文件或确认其内容。错误的 CNAME 可能导致 Pages 域名检查失败。
- 如果将来想用自定义域名(求职品牌的一部分,例如 `lixiaogang.dev`),先购买域名,再配置 DNS 和 Pages 的 Custom domain,并开启 Enforce HTTPS。`site.url` 和 canonical 需同步修改。

### 3. 保密信息复核(求职场景下最重要)

- 对“27 篇含 password”和“38 篇含私网 IP 格式”的文章逐篇人工复核。其中多数可能是教程里的示例(如 `adb` 命令、Wi-Fi 示例),但真实的内网地址、账号密码、公司设备信息必须脱敏。
- 复核重点:截图(终端、浏览器地址栏、公司内部系统界面)、日志里的序列号和 MAC 地址、公司项目代号和客户名。
- 若发现已提交到 Git 的真实凭据,需要立刻在对应系统中轮换,再决定是否清理历史(清理历史是破坏性操作,需备份)。

### 4. 内容层面的补充

- **标签治理**:统一命名(“驱动”、“Tool”、“行业”这类中英文混用),建立 `_data/tags.yml` 存放标签的显示名、说明和所属领域,作为唯一来源。
- **重复/低价值文章**:按标题和字数找出过短(例如少于 300 字)的文章,标记为 `type: note` 或合并。
- **订阅**:`feed.xml` 只含最近 10 篇,可提高到 20 篇,并输出完整正文或摘要(二选一并写明);增加按标签的订阅 feed 可选。
- **404 页面**:当前只有 30 行。加上搜索框、“热门文章”和“精选”入口,减少流失。

### 5. 前端体验补充

- 暗色模式(CSS 变量 + `prefers-color-scheme` + 手动切换,代码高亮主题需同步)。
- 阅读进度条、回到顶部按钮(`blog-features.js` 已有回到顶部,检查是否可复用)。
- 首页归档页是全量列表,504 篇一次性渲染会很长:按年份折叠(`<details>` 或手风琴),默认只展开当年;给出年份快速跳转。
- 打印样式(`@media print`),方便把文章导出 PDF。
- 打包 Font Awesome 的子集或用 SVG 图标替换,减少外部依赖。

### 6. 可观测性(替代已关闭的统计)

如果以后想了解读者而又不想加载第三方统计:
- 在 Google Search Console 和 Bing Webmaster Tools 提交 sitemap,看搜索展示和点击(不需要在页面上加脚本)。
- 用 GitHub 仓库的 Traffic 页面查看基础访问量。

### 7. 工作量排序建议

| 顺序 | 事项 |
|---|---|
| 1 | 保密信息人工复核(非代码,站长自己做) |
| 2 | `Gemfile` + README + `CNAME` 确认 |
| 3 | 规范中的任务 A–C(系列、精选、About) |
| 4 | 规范中的任务 D–G(性能、CI、脚本) |
| 5 | 标签治理、首页归档折叠、404 页面、feed 调整 |
| 6 | 暗色模式、打印样式、图标替换 |
| 7 | 图片压缩与仓库瘦身(破坏性,单独立项并先备份) |

## 交给其他模型时的提示

- 先让模型阅读 [BLOG_IMPLEMENTATION_SPEC.md](BLOG_IMPLEMENTATION_SPEC.md) 的第 0 节和 0.1 节(通用规则与勘误),再按任务编号执行。
- 要求每个任务单独提交,先在少量文章上试跑,输出 diff 后再扩大范围。
- 凡涉及个人经历、精选名单、保密判断的内容,让模型留占位符并询问站长,不要自行决定。
