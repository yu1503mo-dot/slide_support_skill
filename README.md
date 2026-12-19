# Marp スライド工房

発表者が用意した原稿から、Codexがページ数・時間配分・密度・配置を設計するスキルです。

> $marp-slide-creator 研究発表の原稿と図2を使います。院生向け10分、質疑別。投影用、設計確認で進めてください。

| 進め方 | 最初に見るもの |
|---|---|
| 一括制作 | 全ページの初稿 |
| 設計確認 | ページごとの設計1案 |
| 比較選択 | 同じ条件での設計2案と違い |

新規資料では投影用・配布閲覧用・投影配布兼用のいずれかを指定します。番号での返答も可能です。原稿の改善は依頼時のみ行い、採用を待ちます。詳細は[対話と設計](references/dialogue.md)を参照してください。

## v2.0

[制作と検査](references/v2.md) ｜ [共通見本](デザイン見本集/README.md)

新規制作のPDF照合には Python と pypdfium2・Pillow が必要です。SLIDE_PYTHON で利用するPythonを指定できます。未指定時は手元のCodex用Python、次にpythonを探します。

## ローカル導入

Node.js 22以上、npm、Chrome系ブラウザ、日本語フォントを使用します。このフォルダを個人用スキルの marp-slide-creator に配置し、フォルダ内で次を実行します。既に依存パッケージがある場合の再導入は不要です。

```sh
npm ci --ignore-scripts
node scripts/themes.mjs
npm test
```

Codexの新しいチャットで $marp-slide-creator を呼び出します。Windowsで起動に失敗した場合は[描画手順](references/render.md)を参照してください。

## CSSを追加する

デザインテーマ集/学術向け/research-blue.css など、ファイル名とテーマ名をそろえて保存します。

```css
/* @theme research-blue */
@import 'base-design';
section .vtitle, section h1 { color: #18497a; }
```

設定ファイルは不要です。継承元はテーマ名で指定します。共通見本は node scripts/themes.mjs build/previews で生成できます。GitHubからの取り込みは明示的な[更新依頼](references/update.md)時のみ行います。

## 出力

[制作・品質検査](references/production.md)の設計データとMarkdownをCodexが作ります。node scripts/build.mjs "案件フォルダ" で再生成します。原稿単体の確認は npm run render -- examples/demo.md build 3 でも行えます。HTMLが有効になるため信頼できる原稿のみ使用します。

- input/ に元原稿、slides/ に再編集用Markdown・CSS・画像を保存します。
- output/ はPDF・HTMLと任意のPNGです。HTMLの相対画像は slides/images/ に保持します。
- docs/ に手元用の発表原稿と、依頼時の構成案・品質検査を保存します。作業用 .work/ と .preview-* は公開対象外です。

[MITライセンス](LICENSE)。[Tsuboi-coder/marp-styles](https://github.com/Tsuboi-coder/marp-styles) 由来のCSSは[元の著作権表示とライセンス](assets/themes/LICENSE)を保持します。

## 完成品だけを手元に残す場合

[非公開保管の手順](references/archive.md)で個人設定を作成すると、完成後に編集素材や検査用データを別の非公開リポジトリに保管できます。Git と GitHub の読み書き権限が必要です。配布時は無効です。設定ファイルや実際の案件をスキルのリポジトリに含めないでください。
