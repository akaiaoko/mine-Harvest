# CLAUDE.md

## ルール
- エンジンはPhaser 3（`vendor/phaser.min.js` 同梱、3.90.0）。CDN・npm・ビルドは使わない
- `index.html` をダブルクリックで開いて動くこと（ローカルサーバ不要）
  - ES Modules（`type="module"`）を使わない。通常の `<script>` で読み込む
  - `fetch` でデータを読まない。データは `data/*.js` に `window.GAME_DATA.xxx = {...}` の形で書く
- 調整値・作物などのデータはコードに書かず `data/` に分ける
- 入力は必ず `src/input.js` を通す（キーボードとゲームパッドの両対応を崩さない）
- マウス必須の画面を作らない
- バグを直したら原因と直し方を `PITFALLS.md` に追記する
- 製造（本番）はユーザーの指示があるまで始めない

## ファイル
| ファイル | 中身 |
|---|---|
| `DESIGN.md` | 遊びの仕様 |
| `ROADMAP.md` | 段階と完了条件 |
| `PITFALLS.md` | バグ・原因・直し方 |
| `index.html` | 入口 |
| `data/` | 作物・調整値 |
| `src/` | ゲーム本体 |
