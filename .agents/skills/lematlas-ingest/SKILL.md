---
name: lematlas-ingest
description: 将 LemAtlas 的 materials/inbox 教材和课件增量整理为本地知识点。用于新增或更新 PDF、PPTX、DOCX、Markdown、TXT，按章提取、核对来源、建立关系与处理冲突。
---

# 导入 LemAtlas 教材

1. 在项目根目录运行 `python scripts/ingest.py scan`。按文件内容指纹识别已有版本，在 `sources/private/` 查找已有来源 ID 和章节。改版时沿用来源 ID 与仍然对应的知识 ID。
2. 按需运行 `python scripts/ingest.py extract "文件名" --start 10 --end 22 --output chapter.json`。在目录和页眉核对章、节和印刷页码。扫描 PDF 可加 `--ocr`，需要 Tesseract 和对应语言包。没有可用 OCR 时渲染相关页并直接核对图像。OCR 的公式、专有词和表格需和原页对照。课件用幻灯片序号，DOCX 用段落序号，纯文本用行号。
3. 按 README 的候选格式整理概念、公式、定理、例题和方法。每个知识点独立列出，保存到 `materials/processed/`。阅读已有知识，使用稳定 ID 补充真实的前置关系和来源关系。用自己的语言转述，主动回忆和自测作为单独学习辅助。证据不足的内容记入报告，等核实后再补；保留教材术语和符号。
4. 运行 `python scripts/ingest.py apply 候选.json`，再运行 `npm run validate -- local`。脚本只写私人知识和来源索引，将生成条目标为 `review`。重复执行同一候选可恢复中断。检查 `materials/processed/reports/` 以及 `conflicts/` 的候选，与人工修改比对后再合并。未重新提到的旧条目由报告提示。
5. 汇报处理的教材、章节、定位范围和生成数量，以及 OCR、重复、冲突和待核对项。保留原教材。任何教材摘要要进入 `content/public/`，先取得用户对具体条目的发布许可并核验。
