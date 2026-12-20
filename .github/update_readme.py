"""Run from the repository root after staging file changes."""
from pathlib import Path
import subprocess
import re
from urllib.parse import quote

paths = subprocess.check_output(["git", "ls-files", "-z"]).decode().split("\0")[:-1]


def tree(root, entries, notes):
    nodes = {}
    for entry in sorted(entries):
        node = nodes
        for part in entry.rstrip("/").split("/"):
            node = node.setdefault(part, {})

    def walk(node, prefix="", parent=""):
        for i, (name, children) in enumerate(node.items()):
            last = i == len(node) - 1
            path = parent + name
            folder = bool(children) or path + "/" in entries
            label = re.sub(r"[\x00-\x1f`]", "＿", name) + ("/" if folder else "")
            note = notes.get(path, "")
            yield prefix + ("└── " if last else "├── ") + label + ("  " + note if note else "")
            yield from walk(children, prefix + ("    " if last else "│   "), path + "/")

    return "\n".join(["```text", root + "/", *walk(nodes), "```"])


notes = {
    ".github": "READMEの自動更新",
    "SKILL.md": "Codexが参照する指示",
    "agents/openai.yaml": "スキルの表示設定",
    "references": "対話・設計・制作・保管の手順",
    "examples/demo.md": "描画を試すための原稿",
    "scripts": "生成・描画・検査のプログラム",
    "scripts/build.mjs": "案件の再生成",
    "scripts/render.mjs": "Marp原稿の描画",
    "scripts/audit.mjs": "品質検査",
    "scripts/compare.py": "PDFの照合",
    "scripts/themes.mjs": "テーマの確認と見本の生成",
    "assets/themes": "CSSとライセンス",
    "デザインテーマ集": "用途別のCSSと一覧",
    "デザイン見本集": "共通原稿とテーマ別のプレビュー",
    "評価・検証用データ/判定例.json": "検査の判定例",
    "tests": "自動テスト",
    "package.json": "実行コマンドと依存パッケージ",
    "package-lock.json": "依存パッケージのバージョンを固定",
}
main = set()
for path in paths:
    if "/" in path:
        main.add(path.split("/")[0] + "/")
    if "/" not in path or path in notes:
        main.add(path)
    elif path.startswith("assets/themes/"):
        main.add("assets/themes/")

links = [f"[{p}]({quote(p)})" for p in ("SKILL.md", "references/production.md",
         "scripts/build.mjs", "scripts/audit.mjs") if p in paths]
body = "\n\n".join(filter(None, [
    "## 配置", " ｜ ".join(links), tree("slide_support_skill", main, notes),
    f"<details>\n<summary>全{len(paths)}ファイルの配置を見る</summary>",
    "`.gitkeep` は空のフォルダをGitで管理するためのファイルです。" if any(p.endswith("/.gitkeep") for p in paths) else "",
    tree("slide_support_skill", set(paths), {}), "</details>",
]))

readme = Path("README.md")
original = readme.read_text(encoding="utf-8")
start, end = "<!-- inventory:start -->", "<!-- inventory:end -->"
if original.count(start) != 1 or original.count(end) != 1 or original.index(start) > original.index(end):
    raise ValueError("README の自動更新範囲を確認してください")
updated = original.split(start)[0] + start + "\n\n" + body + "\n\n" + end + original.split(end)[1]
if updated != original:
    readme.write_text(updated, newline=chr(10), encoding="utf-8")
