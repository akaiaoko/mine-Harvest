# CLAUDE.md

## ルール
- エンジンはPhaser 3（`vendor/phaser.min.js` 同梱、3.90.0）。CDN・npm・ビルドは使わない
- `index.html` をダブルクリックで開いて動くこと（ローカルサーバ不要）
  - ES Modules（`type="module"`）を使わない。通常の `<script>` で読み込む
  - `fetch` でデータを読まない。データは `data/*.js` に `window.GAME_DATA.xxx = {...}` の形で書く
- 調整値・作物などのデータはコードに書かず `data/` に分ける
- 入力は必ず `src/input.js` を通す（キーボードとゲームパッドの両対応を崩さない）
- マウス必須の画面を作らない
- 素材を追加したら `ASSETS.md` に出どころとライセンスを書く
- SEを追加・差し替えたら `python tools/pack_se.py` で `assets/se/se_data.js` を作り直す。音は必ず `src/sound.js` で鳴らす
- 画像ファイルを直接読まない（`file://` + WebGLで止まる）。base64にまとめて読む
- バグを直したら原因と直し方を `PITFALLS.md` に追記する
- 動作確認は `node tools/smoke.js <demo|mining|bench>` で変更に関係する項目だけ流す。`all` は大きな変更のときだけ。確認用の処理は使い捨てにせず `tools/smoke.js` に足す
- 製造（本番）はユーザーの指示があるまで始めない

## ファイル
| ファイル | 中身 |
|---|---|
| `DESIGN.md` | 遊びの仕様 |
| `ROADMAP.md` | 段階と完了条件 |
| `PITFALLS.md` | バグ・原因・直し方 |
| `ASSETS.md` | 素材の一覧・出どころ・ライセンス |
| `index.html` | 練習デモの入口 |
| `mining-test.html` | 割り心地テストの入口 |
| `assets/` | 画像（img）・効果音（se） |
| `tools/` | 素材をまとめるスクリプト・動作確認（`smoke.js`）・描画計測（`bench.html`） |
| `data/` | 作物・調整値 |
| `src/` | ゲーム本体 |
