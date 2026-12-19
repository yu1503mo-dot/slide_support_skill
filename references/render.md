# Marpの描画手順

スキルのルートで初回のみ `npm ci --ignore-scripts` を実行する。Node.js 22以上とChrome系ブラウザが必要。自動検出できない場合は環境変数 CHROME_PATH に実行ファイルの絶対パスを設定する。

## テーマの一覧・見本

スキルのルートで node scripts/themes.mjs を実行し、返った番号と名前を使う。見本が必要なら node scripts/themes.mjs "新規の見本出力先" を実行する。末尾に theme1_base theme2_lin のようにIDを並べると対象を絞れる。対応する ID-1.png と ID-2.png などを同じ番号と名前で提示する。個人の原稿をテーマ比較に使わない。

## 案件の一括出力

新規制作は [v2制作手順](v2.md) の設計データから生成する。以下の手書き原稿と --reviewed は旧形式専用。

1. [入力・検査の手順](production.md) で input/、slides/slides.md、.work/plan.json と、発表原稿がある場合は .work/speech.txt を用意する。自分で生成し内容を確認したMarp原稿だけを使う。HTMLを有効にするため、不明なスクリプト・イベント属性・埋め込み・リモート通信は除く。
2. スキルのルートで node scripts/build.mjs "案件の絶対パス" を実行する。出力前に行割当・時間・テーマを確認し、必要なCSSを slides/themes/ に保存する。同名の保存済みテーマを優先する。依存先も含めた組を維持する。共有CSSを書き換えない。
3. 終了値0でも全ページを検査する。コンソールに表示された今回の .preview-*/ にPNG・JSON・HTML・PDFがある。成功時の .work/latest.json は確認用。終了値2は警告あり。意図した改行など、全警告を画像と照合し無害と確認した場合だけ同じコマンドに --reviewed を追加して納品用に再生成する。警告は残る。失敗した回は前回の完成品と混同しない。
4. 単体のMarp原稿だけの確認には従来通り node scripts/render.mjs "原稿の絶対パス" "出力先" 3 を使える。末尾は予定枚数で省略可。先頭YAMLに theme を明記し、相対素材は出力先からも参照できるようにする。

## WindowsでHTMLだけ生成されたとき

終了値3はブラウザの起動失敗。ログの実行ファイルとエラーを確認する。実行ファイルが見つからない場合は CHROME_PATH を確認する。以前のPDF・PNG・JSONは今回の結果に含めない。

Codexの制限内で起動時にアクセス拒否やコード2147483651が出た場合、原稿と素材が信頼できることを確認し、承認申請が可能なら同じ描画コマンドだけを通常環境で1回再試行する。Chromeの保護機能を維持し、`--no-sandbox` は付けない。全体の権限設定は変更しない。申請が拒否された場合や再失敗時はHTMLと未確認の範囲を伝える。終了値2のレイアウト警告は原稿側で確認する。

## 使い分け

Baseは定例報告や比較表に向く。通常ページは見出し直前に `<div class="slide-kicker">章名</div>` を置く。注意点は palette-red、結論は summary。Linは章の切替が多い発表に向く。lin-band-title と lin-summary を使える。描画スクリプトは Lin の前に base-design を登録する。

両方で cover、section-title、lt-cols、lt-process、lt-takeaway が利用できる。ページ単位で `<!-- _class: section-title -->` のように指定する。2案比較では本文を固定し、固有クラスだけ調整する。

```html
<div class="lt-process">
<div class="lt-step"><h3>収集</h3>対象期間をそろえる</div>
<div class="lt-step"><h3>集計</h3>項目ごとに合計する</div>
<div class="lt-step"><h3>検証</h3>原票と照合する</div>
</div>
```

新しいCSSが必要なら原稿側に限定する。文字が収まらない場合は冗長な語を削り、表の列を絞る。図表の単位や注記を消さない。
