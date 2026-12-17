# Marp スライド工房

Codex と相談しながら、Marp のスライドを作成・改訂するスキルです。**何のために作るか**と**どこで確認したいか**を別々に選べます。

## 最初の依頼例

> $marp-slide-creator 論文紹介を12分で行います。大学院生向けに、見本から相談したいです。添付論文の図2を中心にしてください。

この例では研究発表の観点で図と根拠を読み、同じ内容の見本を2案提示します。選んだ後で全体構成を相談します。

| 対話モード | 確認する順番 |
|---|---|
| 1 構成から相談 | ページ構成 → 代表ページ → 全体 |
| 2 見本から相談 | 見本2案 → ページ構成 → 全体 |
| 3 章ごとに確認 | 章立て → 第1章 → 次の章へ順次 |
| 4 既存資料を添削 | 修正範囲 → 変更前後 → 確定 |

番号でも自然な言葉でも指定できます。迷ったら「進め方を選びたい」と伝えてください。「ここから章ごとに確認したい」と途中で変更できます。確認のタイミングは Codex への指示で制御します。

| 用途 | 重視する点 |
|---|---|
| [研究](references/research.md) | 比較条件、結果と限界、原図の出典 |
| [業務](references/business.md) | 判断事項、計画との差、次の対応 |
| [教育](references/education.md) | 到達目標、具体例、理解度の確認 |
| [技術](references/technical.md) | 処理の流れ、実行条件、失敗例 |

## 導入

Git、Node.js 22以上、npm、Chrome または Chromium 系ブラウザ、日本語フォントを用意します。下の例では個人用のスキルフォルダーに配置します。CODEX_HOME を変更している場合はその配下の skills を使います。

```sh
git clone https://github.com/yu1503mo-dot/slide_support_skill.git "$HOME/.codex/skills/marp-slide-creator"
cd "$HOME/.codex/skills/marp-slide-creator"
npm ci --ignore-scripts
```

Codex で新しいチャットを開き、`$marp-slide-creator` と入力します。認識されない場合は Codex を再起動してください。

## 描画を試す

スキルのルートで次を実行すると、[授業用サンプル](examples/demo.md)から3枚のPDF、HTML、各ページのPNG、検査結果のJSONを build に生成します。ブラウザを自動検出できない場合は CHROME_PATH に実行ファイルの絶対パスを指定します。

```sh
npm run render -- examples/demo.md build 3
npm test
```

原稿を作るのは Codex です。コマンドは作成済みの信頼できるMarkdownを描画します。HTMLを有効にするため、未確認の外部原稿は実行しないでください。画像を含む資料では出力先にも同じ相対パスで素材を配置してください。

スクリプトは枚数、テーマ名、画像の読み込み、領域外にはみ出す要素の一部を検査します。通常ページの複数行見出し、見出しと本文の重なり、表のセルやコード欄などの横幅超過も確認します。警告があると終了値2を返します。意図的な改行でも警告が出ることがあります。画像内の文字、任意の要素同士の重なり、読みやすさ、事実関係は別途確認してください。

[対話の例と途中変更の扱い](references/dialogue.md) · [描画と検査の詳細](references/render.md)

## ライセンス

本体は[MIT](LICENSE)です。[Tsuboi-coder/marp-styles](https://github.com/Tsuboi-coder/marp-styles) の Base、Lin、継承元のCSSを同梱しています。配布時は[テーマの著作権表示とMITライセンス](assets/themes/LICENSE)を保持してください。
