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

<!-- inventory:start -->

## 配置

[SKILL.md](SKILL.md) ｜ [references/production.md](references/production.md) ｜ [scripts/build.mjs](scripts/build.mjs) ｜ [scripts/audit.mjs](scripts/audit.mjs)

```text
slide_support_skill/
├── .github/  READMEの自動更新
├── .gitignore
├── LICENSE
├── README.md
├── SKILL.md  Codexが参照する指示
├── agents/
│   └── openai.yaml  スキルの表示設定
├── assets/
│   └── themes/  CSSとライセンス
├── examples/
│   └── demo.md  描画を試すための原稿
├── package-lock.json  依存パッケージのバージョンを固定
├── package.json  実行コマンドと依存パッケージ
├── references/  対話・設計・制作・保管の手順
├── scripts/  生成・描画・検査のプログラム
│   ├── audit.mjs  品質検査
│   ├── build.mjs  案件の再生成
│   ├── compare.py  PDFの照合
│   ├── render.mjs  Marp原稿の描画
│   └── themes.mjs  テーマの確認と見本の生成
├── tests/  自動テスト
├── スライド生成プログラム/
├── デザインテーマ集/  用途別のCSSと一覧
├── デザイン見本集/  共通原稿とテーマ別のプレビュー
├── デザイン選択基準/
├── レイアウト部品集/
├── 制作ルール/
├── 品質検査プログラム/
└── 評価・検証用データ/
    └── 判定例.json  検査の判定例
```

<details>
<summary>全95ファイルの配置を見る</summary>

`.gitkeep` は空のフォルダをGitで管理するためのファイルです。

```text
slide_support_skill/
├── .github/
│   ├── update_readme.py
│   └── workflows/
│       └── readme.yml
├── .gitignore
├── LICENSE
├── README.md
├── SKILL.md
├── agents/
│   └── openai.yaml
├── assets/
│   └── themes/
│       ├── LICENSE
│       ├── base-design.css
│       ├── theme1_base.css
│       └── theme2_lin.css
├── examples/
│   └── demo.md
├── package-lock.json
├── package.json
├── references/
│   ├── archive.md
│   ├── business.md
│   ├── dialogue.md
│   ├── education.md
│   ├── layout-choice.md
│   ├── layouts-extra.md
│   ├── layouts-study.md
│   ├── production.md
│   ├── render.md
│   ├── research.md
│   ├── technical.md
│   ├── typography.md
│   ├── update.md
│   └── v2.md
├── scripts/
│   ├── archive.mjs
│   ├── audit.mjs
│   ├── build.mjs
│   ├── compare.py
│   ├── figures.mjs
│   ├── inspect.mjs
│   ├── layout-choice.mjs
│   ├── layout.css
│   ├── layout.mjs
│   ├── layouts-extra.css
│   ├── layouts-extra.mjs
│   ├── layouts-study.css
│   ├── layouts-study.mjs
│   ├── reading-goal.mjs
│   ├── render.mjs
│   ├── samples.mjs
│   ├── themes.mjs
│   └── typography.mjs
├── tests/
│   ├── archive.test.mjs
│   ├── design.test.mjs
│   ├── layout-choice.test.mjs
│   ├── layouts-extra.test.mjs
│   ├── layouts-study.test.mjs
│   ├── render.test.mjs
│   ├── typography.test.mjs
│   └── v2.test.mjs
├── スライド生成プログラム/
│   └── .gitkeep
├── デザインテーマ集/
│   ├── カジュアル向け/
│   │   ├── .gitkeep
│   │   ├── natural.css
│   │   └── 一覧.md
│   ├── ビジネス向け/
│   │   ├── .gitkeep
│   │   ├── business.css
│   │   └── 一覧.md
│   ├── 共通基盤/
│   │   └── base-design.css
│   ├── 学術向け/
│   │   ├── .gitkeep
│   │   ├── academic.css
│   │   └── 一覧.md
│   ├── 教育向け/
│   │   ├── .gitkeep
│   │   ├── learning.css
│   │   └── 一覧.md
│   └── 標準テーマ/
│       ├── theme1_base.css
│       ├── theme2_lin.css
│       └── 一覧.md
├── デザイン見本集/
│   ├── .gitkeep
│   ├── README.md
│   ├── プレビュー/
│   │   ├── academic.png
│   │   ├── business.png
│   │   ├── learning.png
│   │   ├── natural.png
│   │   ├── theme1_base.png
│   │   └── theme2_lin.png
│   ├── 共通原稿.json
│   ├── 研究と報告.json
│   └── 追加部品.json
├── デザイン選択基準/
│   └── .gitkeep
├── レイアウト部品集/
│   ├── 写真中心/
│   │   └── .gitkeep
│   ├── 図解/
│   │   └── .gitkeep
│   ├── 引用/
│   │   └── .gitkeep
│   ├── 数値強調/
│   │   └── .gitkeep
│   └── 比較/
│       └── .gitkeep
├── 制作ルール/
│   ├── 原稿変換/
│   │   └── .gitkeep
│   ├── 対話方法/
│   │   └── .gitkeep
│   ├── 情報密度/
│   │   └── .gitkeep
│   └── 発表構成/
│       └── .gitkeep
├── 品質検査プログラム/
│   └── .gitkeep
└── 評価・検証用データ/
    ├── .gitkeep
    └── 判定例.json
```

</details>

<!-- inventory:end -->

一覧と配置図は、`main` への反映後に [GitHub Actions](.github/workflows/readme.yml) が更新します。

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
