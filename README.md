# LemAtlas

LemAtlas 是一个以教材为来源的个人知识工作台。知识点保存在 Markdown 中，来源、章节和知识关系使用 YAML frontmatter。公开站点与本地私人知识使用独立入口。

## 启动

项目使用 Node.js 22.12+ 或 24、npm 和 Python 3.10+。

```sh
npm ci
npm run dev:local
```

在浏览器打开 [本地 LemAtlas](http://127.0.0.1:5173/lema-atlas/)。本地模式显示私人课程以及公开知识，服务默认只监听本机。浏览课程时可按章节进入知识点，也可以用 `Ctrl+K` 或 `⌘K` 搜索标题、正文和标签。图谱支持关系筛选、缩放和展开相邻知识。知识详情提供教材位置，复习桌按掌握度筛选主动回忆和自测。

掌握度与答题记录使用 IndexedDB，按本地或公开模式分开保存。进度只在当前浏览器配置和站点地址下可见。使用固定本机端口可保留进度访问。当前实现和验证见 [开发记录](docs/DEVELOPMENT.md)。

## 导入教材

先运行 `npm ci`。把资料放入 `materials/inbox/`，在以此仓库为工作区的 Codex 聊天中调用 `$lematlas-ingest`。脚本也可单独运行。

```sh
python scripts/ingest.py scan
python scripts/ingest.py extract "教材.pdf" --start 10 --end 22 --output chapter.json
python scripts/ingest.py apply chapter-candidates.json
npm run validate -- local
```

PDF 提取使用 Poppler 的 `pdfinfo`、`pdftotext`。遇到扫描版可安装 Tesseract 和所需语言包并加 `--ocr`，随后用图像核对公式及页码。PPTX、DOCX 使用正文中的文本，图片、嵌入公式和图表需要另外核对。Markdown 和 TXT 使用 UTF-8。

候选 JSON 放在 `materials/processed/`，包含 `extraction`（提取 JSON 文件名）、`source_id`（跨版本固定）、`version`（提取结果中的 SHA-256）、`title`、`scope`（章节名）、可选 `chapters`（目录）与 `notes`。每个候选声明 `id`、`title`、`course`、`type`、`prerequisites`、`related`、`tags`、`updated_at`、`body` 和 `source: {units, locator}`。`units` 是一基索引，`locator` 写教材印刷页码、段落或节号。章节和审核状态由导入器补齐。字段及关系类型见 [知识结构](schemas/knowledge.schema.json)。

继续同一章节时重复使用来源、章节和知识 ID。已有人为修改的条目会保留，候选差异写入 `materials/processed/conflicts/`。每次导入在 `materials/processed/reports/` 留下记录。中断时重跑同一个候选文件。改版时先重新提取并检查新页码。

## 私人与公开资料

原始文件、处理中间产物、私人知识和私人来源索引分别放在 `materials/inbox/`、`materials/processed/`、`content/private/`、`sources/private/`。这些目录仅跟踪占位文件。可将四个目录私下备份，与 Git 项目一起迁移到本机使用。

要发布某个已获许可的知识点，核对正文、来源和引用后将公开副本放入 `content/public/`，使用 `status: verified` 和 `publication: approved`。公开关系仅指向已公开条目。公开副本保留相同 ID 时，本地模式优先使用私人原稿。

新增学科或调整其扩展字段可编辑 `schemas/courses.json`。标准字段及状态遵循知识结构。正文用 Markdown，行内公式用 `$…$`，独立公式用前后两行 `$$`。自测题和答案放在 frontmatter 的 `quiz`，主动回忆放在 `recall`。两者会随知识的可见范围一起生效。

## 构建和部署

```sh
npm run build
npm run preview
```

`dist/` 只使用 `content/public/` 中通过构建校验的条目。预览和 GitHub Pages 使用 `/lema-atlas/` 路径。课程、知识和图谱链接使用 URL 中的 `#`，可直接分享与刷新。

[独立仓库](https://github.com/LemCAE/lema-atlas) 的 Pages 发布源设为 **GitHub Actions**。推送 `main` 时，部署流程执行 `npm ci` 和 `npm run build`，将 `dist/` 发布到 [LemAtlas Pages](https://lemcae.github.io/lema-atlas/)。首次配置路径为 **Settings → Pages → Build and deployment → Source → GitHub Actions**。如果配置晚于首次推送，可以在 **Actions → Deploy LemAtlas to GitHub Pages → Run workflow** 触发一次。[GitHub Pages 配置说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 验证

```sh
python -X utf8 -m unittest discover -s tests -p '*_test.py'
npx playwright install chromium
npm test
```

浏览器测试覆盖部署前缀、资源加载、路由刷新和搜索入口。已安装 Edge 时，可设置 `LEMATLAS_TEST_BROWSER=msedge` 运行 `npm test`。`npm run validate -- local` 可单独核验私人知识、来源字段和关系。
