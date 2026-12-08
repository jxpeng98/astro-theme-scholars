# 结构与内容修复计划

日期：2026-12-04。依据：同日对 `main` / `1270329`（v0.9.0）的页面结构与内容审查。

2026-12-07 复查 `fix/batch-a` / `800401b` 后补充：A7、C5、C6、决策 D6（与批次 D 的任务 D6 不是一回事）、E6，B2 的一处术语，以及“随批处理”中的四项。同日按截图复查 `4b7a092`：A7 增加两处样式修正，E1 和“随批处理”各增加一项。

**目标**：修复已确认的缺陷，统一页面命名与视觉层级，补齐学术站点常用的内容能力，修好模板更新的保护机制。

**原则**

- 向后兼容：已有站点的 `site.config.ts`、`src/data/**` 和内容 frontmatter 不做任何修改也能照常构建，外观不出现意料之外的变化。新增字段一律可选；旧字段和旧网址继续有效，需要迁移时在构建日志中提示。
- 每批一个分支、一个 PR、一次发版，下游的更新 PR 可以按批审阅、按批回退。
- 每项修复都带回归检查：先写能复现问题的失败用例，再改代码。

---

## 待确认决策

括号内为推荐。B–E 批依赖这些决策，A 批不依赖。

| # | 决策 | 选项 | 推荐 |
| --- | --- | --- | --- |
| D1 | 论文页网址与名称 | a `/publications`，导航和标题都叫 Publications；b `/research`，导航 Research、标题 Publications；c 保持 `/researches`，只统一文案 | **a**：网址、导航、标题三者一致；旧网址重定向 |
| D2 | 页头视觉体系 | a 一个 `PageHeader` 组件、两种变体（栏目页 / 博客杂志风），首页区块标题统一；b 全站统一为栏目页样式；c 全站改为杂志风 | **a**：保留博客现有特色，同时把差异收敛成有意的设计 |
| D3 | 论文字段方案 | a 新增 `category`、`selected`、`hidden` 和链接字段，`public` 继续兼容；b 只扩展 `public` 的取值 | **a**：字段含义清楚，与 al-folio 等常见约定一致，方便用户迁移 |
| D4 | 可选功能范围 | News 区块、RSS、首页区块排序、全部界面文案集中管理（为中文界面铺路） | **做前三项**；界面文案只把**标题类**改为可配置，按钮文案暂不做国际化 |
| D5 | 下游站点是否保护 README | a 保护 `README.md`、`README.zh-CN.md`；b 继续每次同步 | **a**：用户通常会改写 README，每次更新都被覆盖不合理 |
| D6 | 网页字体来源 | a 字体文件随站点一起发布；b 保持 Google Fonts，改为不阻塞渲染的加载方式；c 维持现状 | **a**：不依赖第三方域名（中国大陆访问 Google 不稳定），也没有 GDPR 顾虑；顺带完成上次审查留下的字体加载测量 |

## 批次总览

| 批次 | 内容 | 依赖 | 版本 |
| --- | --- | --- | --- |
| A | 已确认缺陷与模板同步 | 无 | 0.9.1 |
| B | 信息架构与命名 | D1、D4 | 0.10.0 |
| C | 论文内容模型 | D3；在 B 之后（共用 `PublicationList`） | 0.10.0 |
| D | About、项目、教学与首页 | D4；B4 的状态标签工具 | 0.11.0 |
| E | 视觉一致性 | D2、D6；在 D 之后（About 和详情页模板会先变） | 0.11.0 |

---

## 批次 A · 已确认缺陷与模板同步（0.9.1）

### A1 统一日期格式

- [x] 新建 `src/lib/date.ts`：`formatDate(date, locale)` 固定 `timeZone: "UTC"`，按 年、短月份、日 输出；年份统一用 `getUTCFullYear()`。
- [x] 替换 `src/components/PostCard.astro:16`、`src/pages/posts/[...slug].astro:69,86`、`src/pages/posts/index.astro:17`，语言统一取 `siteConfig.language`。
- [x] 新建 `tests/date.test.ts`：在 `process.env.TZ = "America/Los_Angeles"` 下，`2024-07-12` 仍显示 12 日；`zh-CN` 输出中文格式。
- [x] `scripts/assert-built-site.mjs`：检查每个 `<time datetime>` 的可见文本，其中的日、年数字必须与 `datetime` 一致。
- [x] `.github/workflows/ci.yml` 的验证步骤设置 `TZ: America/Los_Angeles`，让时区偏移在 CI 中一定会暴露。

### A2 404 页

- [x] 新建 `src/pages/404.astro`：使用 Layout 并设 `noindex`，标题 "Page not found"，一句说明，加上返回首页的链接和主导航链接。
- [x] 产物断言：`dist/404.html` 存在且带 `noindex`；sitemap 不含 `/404`（sitemap 3.7.4 会自动排除状态页，已核对源码）。

### A3 默认分享图

- [x] 新建预渲染端点 `src/pages/[socialImage].png.ts`，输出 `/og-profile.png`：用 Sharp 把本地 SVG 头像转成 600×600、纸色背景的 PNG。没有用 `/social-card.png`，因为 `site.config.ts` 的注释建议用户自己放这个文件。只在配置用到时生成；头像文件缺失或无法渲染时只给警告、不生成，构建不受影响。
- [x] `src/config/site.ts`：分享图就是头像（未配置 `ogImage`，或显式写成头像路径，如旧版演示配置里的 `/profile.svg`）且头像是本地 SVG 时，改用 `/og-profile.png`，宽高 600。其他 SVG 分享图由 `astro.config.ts` 中的集成在构建日志给出警告，不报错。
- [x] 更新 `tests/site-config.test.ts` 的默认值断言，并覆盖位图头像、旧配置、自定义 SVG 和远程 SVG。
- [x] 产物断言：分享图不能是 SVG 头像本身；引用 `/og-profile.png` 时，它必须是 600×600 的 PNG（头像文件缺失时跳过；A7 改为与页面声明的尺寸比对）。没有禁止所有 `.svg`，因为下游显式配置的 SVG 或 SVG 文章封面会让模板更新的 `pnpm verify` 失败。

### A4 `<dd>` 默认缩进

- [x] `src/layouts/Layout.astro:248` 的全局重置加入 `dd`。
- [x] 浏览器回归：断言 About 的 Profile 卡片和详情页 Details 中 `dd` 的左外边距为 0。

### A5 中文阅读时长

- [x] `src/lib/reading-time.ts`：中日韩字符（汉字、假名、谚文）按每分钟 300 字单独计算，其余文本仍按每分钟 200 词，两者相加后向上取整。
- [x] `tests/reading-time.test.ts`：3000 个汉字算 10 分钟；中英混排单独一例；纯英文的结果不变。

### A6 模板同步保护

- [x] `scripts/sync-template-release.mjs`：读取模板一侧 `.template-sync.json` 的 `protected` 和 `exclude`，与下游配置**取并集**（读取方式和现有的 `remove` 一样）。这样模板新增的保护规则才能到达已有站点，因为下游自己那份配置文件本身受保护、不会被更新。合并后仍沿用 `.template-sync.json` 只在首次安装时复制的规则。
- [x] `.template-sync.json`：
  - `protected` 增加 `src/assets/posts/**`；如果 D5 选 a，再加 `README.md`、`README.zh-CN.md`。
  - `exclude` 增加 `docs/superpowers/**` 和 `docs/frontend-*.md`，不再把维护者内部文档同步到下游。已经同步过去的旧文档不自动删除，因为下游可能在同一目录里放了自己的文件。
- [x] `tests/template-sync.test.ts`：
  - 下游配置里没有、模板配置里有的保护路径，同步时仍然生效。
  - 被排除的维护文档不会被复制。
  - 现有用例“下游的 `.template-sync.json` 不被覆盖”保持通过。
- [x] README 中英文说明：保护列表只会增加，下游无法取消模板设定的保护。

### A7 复查修正（发版前）

- [x] 日期断言按页面语言比对：`scripts/assert-built-site.mjs` 读取 `<html lang>`，用 `Intl.DateTimeFormat#formatToParts` 取 UTC 下的年和日（保留该语言的数字和历法），再与 `<time>` 文本中的数字串比对。原来只认 ASCII 数字，`language` 为 th、fa、ar-EG、bn、mr、ne 等时 `pnpm verify` 失败，下游 CI 和模板更新 PR 都会受阻。
  - 已核对 23 种语言、3 个日期（含跨年）：正确日期都能通过，时区偏移一天的日期都会被拒绝。
- [x] 分享图：断言改为比对 `/og-profile.png` 的实际尺寸与页面声明的 `og:image:width/height`；`src/pages/[socialImage].png.ts` 在 `public/og-profile.png` 已存在时不再生成。原来站点自备该文件（如 1200×630）时，页面输出正确但 verify 失败。
- [x] `pnpm test` 改为 `vitest run --dir tests`。原来的 `tests` 参数按文件名过滤，会把 `.claude/worktrees/` 里的测试一起运行。
- [x] `scripts/check-content-variants.mjs` 新增变体：`language: "th"`，加上站点自备的 1200×630 `/og-profile.png`。修复前先确认它依次在日期断言和分享图断言处失败。同步更新 `docs/content-authoring.md` 的覆盖说明。
- [x] 首页精选项目卡片顶部一行（精选标签、状态、时段）不能换行，又受 `body` 的 `overflow-wrap: anywhere` 影响，在 375px 和 320px 下被挤压："active" 拆成两行，另外两个标签也各折成两行。给这一行加 `flex-wrap`（`src/pages/index.astro:199`）。其他页面在 375px 下没有标签折行。
- [x] 隐藏的 "Skip to main content" 链接底边贴着视口顶端，`shadow-lg` 在每页左上角漏出一块淡灰阴影，浅色模式下可见。改为只在聚焦时显示阴影（`src/layouts/Layout.astro:657`）。
  - 这两处都在 `e2e/site.spec.ts` 中加了浏览器回归，修复前在 Chromium 和 WebKit 中都失败。

### A 批验收

- [x] `pnpm verify`、`pnpm test:browser --project=chromium --project=webkit` 通过。本机 Firefox 受 macOS 27 问题影响，交给 CI 验证。
  - 结果：Chromium 的“mobile menu”用例偶发失败（单独重复 5 次失败 3 次），在 `main` 上同样复现，不是本批引入，另行排查。
- [x] 分别在 `TZ=America/Los_Angeles` 和中文系统语言下构建，日期与 `datetime` 一致。
- [x] 写 CHANGELOG 0.9.1，同步更新 README 中英文。
- [x] A7 之后在 `TZ=America/Los_Angeles` 下重跑单元测试、`astro check`、构建、产物断言和内容变体，全部通过。加入两处样式修正后，以上检查和浏览器回归（Chromium、WebKit）都重跑过：只有上面提到的 “mobile menu” 用例在 Chromium 中偶发失败（单独重复 5 次失败 2 次），其余全部通过。
- [x] 打标签前把 CHANGELOG 0.9.1 的日期改成实际发版日期（2026-12-08）。

---

## 批次 B · 信息架构与命名（0.10.0）

### B1 论文页网址与名称（按 D1-a 写）

- [ ] `src/pages/researches.astro` 改名为 `src/pages/publications.astro`；在 `astro.config.ts` 增加 `redirects: { "/researches": "/publications" }`，静态构建会为旧网址生成一个跳转页。
- [ ] `.template-sync.json` 的 `remove` 加入 `src/pages/researches.astro`。否则下游残留的旧页面文件会优先于重定向生效。
- [ ] `src/config/site.ts`：默认导航改为 `/publications`，用户自定义 `navLinks` 里的 `/researches` 自动改写成新网址，保证导航高亮正确。配置键 `pageTitles.researches` 保持不变，已有配置不会失效。
- [ ] 同步更新所有引用：`src/pages/index.astro:311`、两份 README 的路由表、`docs/content-authoring.md:130`、`e2e/site.spec.ts`（5 处）、`scripts/assert-built-site.mjs:164`。
- [ ] 验收：
  - 访问旧网址会跳转到新网址。
  - sitemap 只包含新网址；如果跳转页也被收录，用 sitemap 的 `filter` 排除。
  - 在论文页时导航正确高亮。

### B2 统一术语

- [ ] 按以下词表统一：
  - 博客：栏目叫 Blog，条目叫 post（"Read post"、"All posts"、"Featured post"、"Share"）。"Archive" 只用作博客页里历史列表的标题。
  - 项目：统一叫 project。首页默认标题 "Featured Projects"，标签 "Featured"，按钮 "View project"。
  - 教学：筛选按钮 "Recent / Past"，小节标题 "Recent courses / Past courses"。
  - 论文：
    - 小节标题改用复数（Publications / Working Papers / Works in Progress）。
    - 筛选按钮直接用显示名，去掉代码里的小写转换和 CSS 的 `capitalize`。
    - 论文页每条记录上的分类标签去掉：`PublicationList` 新增 `showCategory` 参数，首页仍然显示。
  - About：页内跳转导航与小节标题用同一个词（目前导航是 "Service"，标题是 "Academic Service"，见 `about.astro:58,201`）。
- [ ] 涉及文件：`PostCard.astro`、`posts/index.astro`、`posts/[...slug].astro`、`index.astro`、`config/site.ts`、`teaching.astro`、`publications.astro`、`FilterBar.astro`、`PublicationList.astro`、`about.astro`。
- [ ] 验收：
  - 全站搜索，除演示配置外不再出现旧词（如 "Read note"、"Initiative"）。
  - e2e 断言筛选按钮的可访问名称与对应小节标题一致。

### B3 栏目开关与空状态

- [ ] 配置新增 `sections?: { publications?, teaching?, projects?, posts? }`，默认全部开启。关闭某个栏目后：
  - 默认导航和自定义导航里指向它的链接都去掉；
  - 对应的首页区块不渲染；
  - 详情页路由不生成；
  - 列表页跳转回首页，并从 sitemap 中排除。
- [ ] Teaching、Projects、Blog 内容为空时，显示与 Research 一致的空状态提示，统一用 `data-empty-state` 标记。
- [ ] 测试：
  - `tests/site-config.test.ts`：关闭栏目后导航和首页区块的结果正确。
  - `scripts/check-content-variants.mjs`：增加一个“关闭 teaching”的构建变体；在空集合变体中断言出现空状态标记。

### B4 状态显示标签

- [ ] 新建 `src/lib/labels.ts`：
  - 项目：`active` 显示为 Active，`past` 显示为 Past，`unspecified` 不显示标签。
  - 教学：`current`、`recent`、`past` 各对应一个显示名。
  - 首页、项目列表、项目详情、课程详情都使用这套映射。
- [ ] 单元测试覆盖映射；产物断言页面中不出现 "unspecified" 字样。

### B5 标题可配置与兜底文案（按 D4 推荐写）

- [ ] 删除 4 处带演示口吻的默认描述：`publications.astro`（原 `researches.astro:48`）、`projects.astro:33`、`teaching.astro:20`、`posts/index.astro:24`。页面简介为空字符串时不渲染，包括 About 现在输出的空 `<p>`。
- [ ] `site.config` 新增可选的 `labels`，覆盖目前写死在代码里的标题和说明：
  - About 的 4 个小节；
  - 项目的 3 个分组、教学的 2 个分组；
  - 论文分类的显示名（C4 也会用到）。
  - 默认值就是 B2 定下的英文文案。
- [ ] 测试：`tests/site-config.test.ts` 覆盖默认值和局部覆盖；产物断言简介为空时页面里没有空的 `page-description`。

### B 批验收

- [ ] `pnpm verify` 和浏览器回归通过；e2e 中的网址改为 `/publications/`，并增加一条旧网址跳转的用例。
- [ ] 截图核对首页、论文、教学、项目、博客页面，分别在桌面浅色（1280px）和手机深色（375px）下检查。
- [ ] CHANGELOG 的 Upgrade notes 写明：网址变化及自动重定向、术语变化、`sections` 和 `labels` 的用法；同步更新 README 中英文。

---

## 批次 C · 论文内容模型（0.10.0，按 D3-a 写）

### C1 突出本人署名

- [ ] 配置新增 `publications.highlightAuthors?: string[]`，默认是 `[author]`。匹配规则：姓相同、且名的首字母相同；这样 "Latticewell, Mira"、"Mira Latticewell"、"M. Latticewell" 都能匹配上。机构作者不参与匹配。解析姓名复用 `src/lib/bibtex.ts` 里的 `nameParts`（需要先导出）。
- [ ] `PublicationList.astro:53`：匹配到的作者用 `<strong>` 标出，作者顺序和逗号分隔保持不变。
- [ ] 测试覆盖：几种不同写法都能匹配；同姓但名字不同的人不会被误标；机构作者不受影响。

### C2 链接字段

- [ ] 新增可选字段：
  - `doi`：生成 `https://doi.org/…` 链接；
  - `pdf`、`code`、`slides`、`video`、`poster`；
  - `arxiv`：根据编号生成 `https://arxiv.org/abs/…`；
  - 原有的 `url` 保留。
- [ ] 标题链接按 `doi` → `url` → `pdf` 的顺序取第一个存在的。每个存在的字段生成一个按钮，按固定顺序排列。
- [ ] `url` 以 `.pdf` 结尾时按钮仍显示 "PDF"，保证现有站点外观不变；否则显示 "Link"。
- [ ] 校验：链接必须是 `http(s)` 地址或以 `/` 开头的站内路径（如 `/papers/x.pdf`），否则构建报错，并指出是哪个条目键。
- [ ] 把新图标加入 `uno.config.ts` 的 safelist，例如 academicons 的 DOI、arXiv 图标。
- [ ] 测试：解析和渲染的单元测试；内容变体里加一条带全部字段的论文；e2e 检查按钮的可访问名称包含论文标题。

### C3 手动挑选精选论文

- [ ] 新增字段 `selected = {true}`。首页展示标记了 `selected` 的论文（按年份倒序，最多 3 篇）。
- [ ] 如果没有任何论文标记 `selected`，沿用现有规则（最新的 3 篇 Publication），已有站点不受影响。修改位置 `src/lib/papers.ts:14`。
- [ ] 单元测试覆盖“有标记”和“无标记”两种情况。

### C4 分类与隐藏

- [ ] 新增字段：
  - `category = {…}`：自由文本，优先级高于 `public`；
  - `hidden = {true}`：从所有列表中排除。
- [ ] `public` 原有取值照常映射。`public = {no}` 仍然归入 Other，但构建日志提示可改用 `hidden`。
- [ ] 配置新增 `publications.categories?: string[]`，决定分组顺序，默认 Publication / Working Paper / Work in Progress / Other；分类的显示名使用 B5 的 `labels`。
- [ ] 更新 README 中英文的论文字段表和 `docs/content-authoring.md`。
- [ ] 测试覆盖：自定义分类、隐藏条目、分组顺序配置、`public` 的兼容映射。

### C5 BibTeX 中的 LaTeX 写法

- [ ] 现状：`src/lib/bibtex.ts:36` 的 `displayText` 只去掉花括号，`M{\"u}ller` 显示为 `M\"uller`，`\textit{Drosophila}` 显示为 `\textitDrosophila`。论文页、首页和三种格式化引用都受影响，而 Google Scholar 导出的 BibTeX 默认就是这种写法。上次审查排除的是完整的 LaTeX/CSL 排版，这里只解决页面显示。
- [ ] 转换常见写法：
  - 重音宏 ``\" \' \` \^ \~ \= \. \u \v \H \c \k \r``，带或不带花括号（`{\"u}`、`\"{u}`、`\"u`）；
  - 特殊字符 `\ss \o \O \ae \AE \oe \OE \aa \AA \l \L \i \j`；
  - `\textit`、`\emph`、`\textbf`、`\textsc` 保留内容、去掉命令；
  - `---`、`--` 分别转成 —、–，`~` 转成不换行空格。
- [ ] 不处理 `url`、`doi`，网址中的 `~` 等字符要原样保留；BibTeX 导出继续使用原文；数学公式等其余 LaTeX 仍不在范围内。
- [ ] 测试：上述写法各有单元测试；内容变体加一条含重音作者名和斜体标题的条目，断言页面上不出现反斜杠。

### C6 非数字年份

- [ ] 现状：`year = {forthcoming}`、`{in press}`、`{2025a}`、`{n.d.}` 都会让构建失败（`Invalid BibTeX year`，`src/lib/bibtex.ts:253`），而已录用待刊的论文很常见。
- [ ] 改为：以四位年份开头的（如 `2025a`）按该年份排序并显示原文；其他文本原样显示，排序时视为最新；APA、Chicago、Harvard 中用原文代替年份。
- [ ] 测试：几种写法的解析与排序；首页精选（C3）包含这类条目时的顺序。

### C 批验收

- [ ] 在不修改现有 `publications.bib` 的前提下，对比改动前后的论文列表 HTML，只允许出现预期内的差异。
- [ ] 演示 bib 增加一条多作者、带 DOI 和 code 链接的虚构论文，用来展示新能力。

---

## 批次 D · About、项目、教学与首页（0.11.0）

### D1 About 简介与联系入口

- [ ] 支持可选的 `src/data/about.md`：存在时作为个人简介渲染在 About 顶部（Markdown，支持多段文字和链接），通过 `import.meta.glob` 按需加载。`about.yml` 的严格校验不变。
- [ ] About 页头显示与首页相同的链接行（来自 `socialLinks`）。这样 CV（如 `/cv.pdf`）和 Email（`mailto:`）只需在 `socialLinks` 里配置一次。
- [ ] 演示数据调整：
  - `socialLinks` 改为 Email、CV、Google Scholar、ORCID、GitHub，使用 academicons 图标；
  - `profile` 改为不与其他区块重复的“快速信息”（如 Lab、Office、Advising）；
  - 新增一份演示用的 `about.md`。
- [ ] 首页的 meta 描述改用 `siteConfig.description`（`src/pages/index.astro:67`）。它的默认值仍然等于 subheadline，所以没有单独配置的站点不受影响。
- [ ] 测试：有 / 无 `about.md` 两种变体都能构建；产物断言首页 meta 描述来自 `description`。

### D2 项目关联论文与文章

- [ ] 项目 frontmatter 新增：
  - `publications: [bibkey]`：填写不存在的 bib 键时构建报错；
  - `posts: [post-id]`：用内容集合的 `reference("posts")` 校验文章存在。
- [ ] 项目详情页在正文之后显示 "Related publications"（复用 `PublicationList`）和 "Related posts"。
- [ ] 测试：内容变体加入带关联的项目；断言详情页出现相关论文列表，且引用弹窗的名称唯一。

### D3 简化排序与状态

- [ ] 项目和教学的 `order` 改为可选。填了 `order` 的条目按数值排序；没填的排在后面，其中项目按状态（active → past → 未指定）排序，教学按学期排序。
- [ ] 教学新增可选的 `startDate`。没填时从 `term` 解析常见格式（Spring / Summer / Fall / Autumn / Winter 加年份）；解析不了就保持文件顺序。学期分组按时间倒序排列。
- [ ] 项目的 `status` 改为可选，不填等同于 `unspecified`；旧值继续有效。
- [ ] 在 Recent 区为 `current` 的课程显示 "Current" 标签。`status` 仍由作者自己维护，不按日期自动推断，避免站点长期不重建时显示错误。
- [ ] 测试：排序的单元测试覆盖有 / 无 order、两者混合、学期无法解析等情况；把内容变体里的 `order` 去掉后仍能构建。

### D4 教学字段补齐

- [ ] 新增可选字段：`role`（Instructor、Teaching Assistant 等）、`institution`，以及与项目结构相同的 `metadata`。
- [ ] 列表中每门课的元信息行显示 role 和 institution；在详情页中放进 Details。
- [ ] 测试：覆盖 schema 校验和渲染。

### D5 首页区块排序与 News（按 D4 推荐写）

- [ ] 新增 `homeBlocks.order?: ("showcase" | "publications" | "posts" | "news")[]`。默认保持现有顺序；演示配置改为论文在前。
- [ ] News：
  - 数据来自可选的 `src/data/news.yml`，每条包含 `date`、`text`，可选 `link`；
  - 对应区块 `homeBlocks.news` 默认关闭，`limit` 默认 5；
  - 按日期倒序显示，日期格式复用 A1 的工具。
- [ ] 测试：自定义顺序生效；有 / 无 News 数据两种情况。

### D6 RSS（按 D4 推荐写）

- [ ] 用官方 `@astrojs/rss` 新建 `src/pages/rss.xml.ts`，输出所有非草稿文章。
- [ ] Layout 加 `<link rel="alternate" type="application/rss+xml">`，博客页头放一个订阅链接。
- [ ] 实施前核对与 Astro 7.3 兼容的版本，并满足 `pnpm-workspace.yaml` 的发布时间限制。`sections.posts = false` 时不生成 RSS。
- [ ] 产物断言：feed 条目数等于已发布文章数，所有链接都是绝对地址。

### D 批验收

- [ ] 每个新字段都有最小的内容变体并通过构建。不填写任何新字段的旧站点，构建结果与 0.10.x 一致。
- [ ] 更新 `docs/content-authoring.md`、README 中英文，写 CHANGELOG 0.11.0。

---

## 批次 E · 视觉一致性（0.11.0，按 D2-a 写）

### E1 页头与区块标题

- [ ] 新建 `src/components/PageHeader.astro`，提供两种变体 `variant: "section" | "editorial"`：About、论文、教学、项目页用 section，博客列表页用 editorial。
- [ ] 新建 `src/components/SectionHeader.astro`，首页所有区块都使用它。这样可以修正 "Latest Posts" 标题偏大、缺分隔线的问题（`src/pages/index.astro:325`）。
- [ ] 详情页也用同样的两种变体：项目和课程详情（`DetailShell`）用 section，文章详情用 editorial。返回链接统一为 "← All …" 的样式；面包屑只保留在结构化数据中。
- [ ] 宽屏下顶栏是 `max-w-6xl` 宽的玻璃条，`body` 右上角的径向渐变只在条外可见，条的右端（1280px 视口下约 1216px 处）因此出现一道色阶（`src/layouts/Layout.astro:303,664`）。统一页头时一并决定：顶栏改为通栏，或调整这道渐变。
- [ ] 验收：桌面和手机、浅色和深色截图对比；`astro check` 没有新增问题。

### E2 课程详情的其他学期

- [ ] 把 "Other offerings" 从正文开头（`src/pages/teaching/[...slug].astro:62`）移到侧栏 Details；为此让 `DetailShell` 的 fact 支持带链接的值。
- [ ] 同步更新 `scripts/assert-built-site.mjs:215-217` 中对这一块的检查。

### E3 手机端详情页顺序

- [ ] 小屏上：Details 改成两列紧凑排列、放在正文前；Resources 和 Topics 移到正文后。桌面端的侧栏保持不变。改动位置 `src/components/DetailShell.astro:86,114`。
- [ ] 验收：在 375px 视口下记录正文起点（目前约 1474px），目标是正文出现在封面之后的第一屏内。

### E4 About 自定义小节统一

- [ ] 抽出 `src/components/AboutItem.astro`，两处自定义小节（`src/pages/about.astro:242` 和 `:349`）都用它渲染。第一个自定义小节与 Service 并排的布局保留。
- [ ] 自定义小节的图标按标题字号等比缩放；内置小节是否也加图标，随 D2 一起决定。
- [ ] 验收：调换自定义小节的顺序后，单条记录的外观不变；重复的约 100 行标记被删掉。

### E5 演示素材

- [ ] 用当前的演示首页重新截取 `src/assets/projects/scholars-portal.png`，并核对 `docs/screenshots/*` 与 README 中的预览图是否为当前版本。这个目录在下游受保护，所以只影响模板本身和新建的站点。

### E6 网页字体（按决策 D6-a 写）

- [ ] 去掉 `src/layouts/Layout.astro:233-238` 对 `fonts.googleapis.com` 的预连接和阻塞渲染的样式表，改为随站点发布的字体文件。实施前核对 Astro 7.3 可用的字体方案，以及新依赖是否满足 `pnpm-workspace.yaml` 的发布时间限制。
- [ ] 只打包实际用到的字重：Atkinson Hyperlegible 400/700；Crimson Pro 500/600/700 及 500 斜体。
- [ ] 验收：构建产物不再引用 Google 域名；字体请求失败时页面仍能正常显示；记录改动前后的 LCP / CLS。

---

## 随批处理与不做的项

- **混用缩进**：`Layout.astro`、`index.astro`、`researches.astro`（B1 后改名为 `publications.astro`）、`teaching.astro`、`FilterBar.astro` 混用了 Tab 和空格，在各批修改这些文件时顺手统一，或单独做一次只改格式的提交。
- **不删除** `uno.config.ts` 中未使用的兼容别名、`gray` 色板、`sketch` 阴影和 fade 动画：下游的自定义页面可能还在用，删掉会让样式静默丢失，收益不抵风险。
- **不去掉**生产 HTML 中的 `content-source` 标记：`scripts/assert-built-site.mjs:207` 依靠它核对内容与页面一一对应，它暴露的只是公开仓库里的相对路径。
- **暂不做**界面文案的全面国际化：先用 B5 让标题可配置；按钮等文案等出现明确需求再做，这与上一轮审查的结论一致。
- **noindex 页面的元数据**：404 页仍输出指向 `/404/` 的 canonical、`og:url` 和 BreadcrumbList（`src/layouts/Layout.astro:58,83`）。`noindex` 时不输出这三项；B 批修改 Layout 时处理。
- **`<time>` 只用于日期**：项目的 `period`（如 "2022 – Present"）被包在不带 `datetime` 的 `<time>` 里，HTML 校验不通过（`src/pages/index.astro:207,268`、`src/pages/projects.astro:98`）。改为 `<span>`，随 B2 修改这些文件时处理。
- **favicon 类型**：`src/layouts/Layout.astro:188` 写死 `type="image/svg+xml"`，但 `favicon` 可以配置成 `.ico` 或 `.png`。按扩展名推断类型，扩展名无法识别时不写 `type`；B 批处理。
- **位图头像的分享图尺寸**：头像是位图且未配置 `ogImage` 时，`og:image:width/height` 取的是首页头像的显示尺寸（`hero.profileImageWidth/Height`，默认 160），不是图片文件的实际尺寸（`src/config/site.ts`）。改为只在用户配置了 `ogImageWidth/Height` 时声明尺寸，或在构建时读取实际尺寸；D1 调整个人资料时处理。
- **出版物信息行的分隔符**：venue 较长、整行换行时，分隔符 "/" 会落到下一行行首（"/ 2024 Publication"），手机端首页和论文页都会出现（`src/components/PublicationList.astro:61-63`）。让分隔符跟在 venue 后面，不出现在行首；C 批修改 `PublicationList` 时处理。

## 每批通用流程

1. 从 `main` 新建分支 `fix/<批次>`，先写失败用例，再改代码。
2. 运行 `pnpm verify` 和 `pnpm test:browser --project=chromium --project=webkit`。
3. 截图核对受影响的页面：桌面浅色 1280px，手机深色 375px。
4. 更新 CHANGELOG、README 中英文和 `docs/content-authoring.md`，然后运行 `node scripts/check-release.mjs --tag vX.Y.Z`。
5. 开 PR，等 CI 三种浏览器引擎全部通过后合并，再打标签发版。

## 风险

- **网址改名**：依赖重定向，以及用 `remove` 清理旧页面文件。下游如果改过 `researches.astro`，更新 PR 会把它删掉，需要在 CHANGELOG 里提醒。
- **同步保护取并集**：下游将无法取消模板设定的保护路径。确实有需要时，再加一个显式的 `unprotect` 列表。
- **排序规则变化（D3）**：只影响没填 `order` 的条目。现有条目都填了 `order`，顺序不会变。

## 审查发现与任务对照

| 审查发现 | 任务 |
| --- | --- |
| 日期偏移、404、SVG 分享图、`dd` 缩进、中文阅读时长 | A1–A5 |
| 文章封面未受保护、保护规则传不到下游、内部文档被同步、README 被覆盖 | A6 |
| 日期断言只认 ASCII 数字、站点自备的分享图被判失败、单元测试收集到 worktree 里的文件、首页精选卡片的标签被挤断、隐藏的跳转链接漏出阴影 | A7 |
| 一个页面三个名字 | B1 |
| 同一事物多种叫法、论文分组的标题与标签、About 导航与小节标题不一致 | B2 |
| 无法关闭栏目、缺少空状态 | B3 |
| 状态标签显示原始值 | B4、D3 |
| 可配置范围不统一、演示口吻的兜底文案 | B5 |
| 本人署名、链接字段、手动精选、`public` 的语义 | C1–C4 |
| BibTeX 的 LaTeX 写法原样显示、非数字年份导致构建失败 | C5、C6 |
| About 缺简介 / CV / 联系方式、同一信息多处维护、首页 meta 描述 | D1 |
| 项目无法关联论文和文章 | D2 |
| `order` 必填、`status` 需手动维护 | D3 |
| 教学缺少 `institution` / `role` | D4 |
| 首页区块顺序固定、缺少 News | D5 |
| 缺少 RSS | D6 |
| 页头有三套体系、首页区块标题不一致、宽屏顶栏右端的色阶 | E1 |
| "Other offerings" 位置、手机端详情页顺序、About 两套模板、演示封面 | E2–E5 |
| 字体依赖 Google Fonts 且阻塞渲染 | 决策 D6、E6 |
| 404 页的 canonical 与面包屑、`<time>` 包着非日期文本、favicon 类型写死、位图头像的分享图尺寸、出版物信息行的分隔符落到行首 | 随批处理 |
