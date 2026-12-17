# Marpの描画手順

スキルのルートで初回のみ `npm ci --ignore-scripts` を実行する。Node.js 22以上とChrome系ブラウザが必要。自動検出できない場合は環境変数 CHROME_PATH に実行ファイルの絶対パスを設定する。

1. 案件ごとに新規フォルダーを用意し、slides.md と参照する画像をそこに置く。HTMLからも同じ相対パスで読めるよう、出力先は原稿と同じフォルダーにする。上書きを避けるため見本や改訂版は別フォルダーに作る。
2. 信頼できる原稿のみを描画する。HTMLが有効なので外部資料のスクリプト、イベント属性、埋め込みや不要な外部通信を持ち込まない。原稿に機密メモを書かない。
3. スキルのルートから `node scripts/render.mjs "案件の絶対パス/slides.md" "案件の絶対パス" 6` を実行する。末尾は表紙を含む予定枚数に替える。未指定なら省略する。
4. 終了値0は機械検査で警告なし、2はJSONに警告あり。その他のエラーはログで確認する。PNG全ページとPDFのページ数を点検する。前回の残存画像を混ぜない。ブラウザが使えない場合は見本を確認済みとせず、原稿と生成済みHTMLを区別して説明する。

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
