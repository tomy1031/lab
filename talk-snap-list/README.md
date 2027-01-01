# Mimi List（ミミのリスト）

スマホの 背面カメラで ものを 映して 話すと、話した ことばが そのまま 文字に なり、写真・名前・特徴・数の リストに なります。
Show a thing, say what it is, and it goes on the list with its photo. English first, Japanese with one tap.

- ひらく: https://tomy1031.github.io/lab/talk-snap-list/
- 練習モード（キーも カメラも いらない）: https://tomy1031.github.io/lab/talk-snap-list/?demo

## できること

- 話す → Gemini Live が 聞いて、道具（`add_item` / `change_item` / `remove_item` / `take_photo`）で リストに 書く。言いかえない ように 指示して ある。「ちがう、4つ」で 数を 直す。ひと息で 2つ 言えば 2つに 分ける。
- 写真 → 話して いる 間の コマを 0.5 秒ごとに 1枚ずつ とって おき、はっきりして 動いて いない ものを 選ぶ。あとで 別の コマに 変えたり、撮りなおしたり できる。
- 書き出し → 写真が 行の 中に 入った `.xlsx`。バックアップは 1つの ファイル（`.mimilist`。中身は ZIP）。
- 画面の ことばと、話す ことばは 別々に 英語・日本語を 切りかえる。Gemini Live の バージョンも 選べる。

## どこに 何が 残るか

- リスト・写真・Gemini の キーは、その 端末の 中だけ（IndexedDB と localStorage）。バックアップに キーは 入らない。
- Google に 送るのは、「Start」から「Stop」までの 声と カメラの 絵（多くて 1秒に 1枚）、それと 新しい 12件の 名前・数・特徴。
- 無料の キーだと、Google が それを 製品の 改善に 使い、人が 見る ことも ある（https://ai.google.dev/gemini-api/terms ）。アプリの キーを 入れる 画面にも 書いて ある。

## しくみ

| ファイル | 役目 |
|---|---|
| `js/session.js` | 映して 話して いる 間の 進行。だれが いつ 何を 言ったかと、写真・リストを つなぐ |
| `js/live.js` | Gemini Live との 線。切れたら つなぎなおし、言いかけの 音を 送りなおす。約 10 分ごとの 切りかえは 話の 合間に する |
| `js/brain.js` | Gemini への 指示と 道具、ミミの 返事 |
| `js/models.js` | バージョンの 一覧（キーで 使える ものだけ 出す。「Auto」は 有料の ものを 選ばない） |
| `js/camera.js` / `js/audio.js` / `js/pcm-worklet.js` | カメラと マイク、ミミの 声 |
| `js/store.js` / `js/backup.js` / `js/xlsx.js` / `js/zip.js` | リスト、バックアップ、Excel（ライブラリなし） |
| `js/main.js` / `js/ui.js` / `js/i18n.js` / `js/art.js` / `css/app.css` | 画面、ことば、絵 |
| `js/demo.js` | 練習モードの にせの カメラと にせの Gemini |

ファイルを 変えたら `node tools/files.mjs` で `sw.js` を 書きなおす。

## テスト

```sh
cd talk-snap-list/test
npm i --no-save jsdom fake-indexeddb @napi-rs/canvas ws   # Excel の 確認に python3 + openpyxl + Pillow、LibreOffice、poppler も 使う
node --test
```

ブラウザ・本物の Gemini・本物の スマホは 使って いない（にせの サーバーと、にせの カメラで 動かす）。

文字: Fredoka、Zen Maru Gothic（どちらも SIL Open Font License、`fonts/` に 全文）。ミミと 絵は この アプリの ために 描いた もの。
