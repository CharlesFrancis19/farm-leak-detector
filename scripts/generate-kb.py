"""Generate src/data/knowledgeBase.ts from the farm-rag-assistant guides.

The web app and the Python RAG repo share ONE knowledge base. The guides live
in ~/workspace/farm-rag-assistant/knowledge_base/*.md — edit them there, then
re-run this script and commit the regenerated file.

Usage: python3 scripts/generate-kb.py [path-to-knowledge_base]
"""
import json
import sys
from pathlib import Path

kb_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / "workspace/farm-rag-assistant/knowledge_base"
out = Path(__file__).resolve().parent.parent / "src/data/knowledgeBase.ts"

docs = []
for path in sorted(kb_dir.glob("*.md")):
    text = path.read_text(encoding="utf-8")
    title = next(
        (line.lstrip("#").strip() for line in text.splitlines() if line.strip().startswith("#")),
        path.name,
    )
    docs.append({"file": path.name, "title": title, "text": text})

body = "\n".join(
    f"  {json.dumps(d, ensure_ascii=False)},"
    for d in docs
)
out.write_text(
    "/**\n"
    " * knowledgeBase.ts — GENERATED FILE, do not edit by hand.\n"
    " *\n"
    " * The 12 farm guides, generated from the farm-rag-assistant repo\n"
    " * (knowledge_base/*.md) by scripts/generate-kb.py. The web assistant's\n"
    " * retrieval (src/lib/rag.ts) searches exactly the same text the Python\n"
    " * RAG assistant uses, so both give the same cited answers.\n"
    " */\n\n"
    "export interface GuideDoc {\n  file: string;\n  title: string;\n  text: string;\n}\n\n"
    f"export const GUIDES: GuideDoc[] = [\n{body}\n];\n",
    encoding="utf-8",
)
print(f"Wrote {out} with {len(docs)} guides")
