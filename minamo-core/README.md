# minamo-core — Minamo の 5 つのアプリの共通部分

| アプリ | 場所 |
|---|---|
| [みなもヨガ](../minamo-yoga/) | 朝もやの湖 |
| [雲の上の気功](../minamo-qigong/) | 雲の上の石の舞台 |
| [竹林の太極拳](../minamo-taichi/) | 朝の竹林 |
| [潮風のピラティス](../minamo-pilates/) | 海のそばのスタジオ |
| [星の水面で瞑想](../minamo-calm/) | 星空をうつす水面 |

どれも別のアプリ（PWA）です。ここには、5 つが使う先生・場所・音・レッスンの組み立てがあります。

**ここを直したら `node tools/build_apps.mjs`** を動かしてください。5 つのフォルダの `index.html`・`manifest`・`sw.js` が書き直されます。忘れると、オフラインの準備が終わらなくなります（`site/build.mjs` が警告を出します）。

| ファイル | 内容 |
|---|---|
| `js/world.js` | 湖・空・柳・睡蓮・灯籠。5 つの時間帯をゆっくりまぜる |
| `js/teacher.js` `js/rig.js` `js/data/poses.js` | 先生の動き、IK、ポーズ |
| `js/data/blocks.js` `js/data/programs.js` | ポーズの部品と姿勢のつなぎ、時間に合わせた組み立て、アプリごとの中身（`GENRES`） |
| `js/data/qigong.js` `taichi.js` `pilates.js` `calm.js` | 気功・太極拳・ピラティス・瞑想の部品とパターン（ポーズは `poses_*.js`、ことばは `lines_*.js`） |
| `js/places.js` `js/places/` | アプリごとの場所（雲の上・竹林・海のそば・星の水面） |
| `js/session.js` `js/data/lines.js` | レッスンの進行、台本 |
| `js/audio.js` | 声、音楽、自然の音、りん、呼吸の音 |
| `js/ui.js` `js/main.js` `js/guide.js` | パネル、VR と画面、手の灯り |
| `js/pwa.js` | ホーム画面に入れる、オフラインの準備 |
| `apps.mjs` `tools/build_apps.mjs` `tools/*.template.*` | 5 つのアプリの名前・ことば・色と、それを書き出す道具 |
| `tools/` | 着せかえ、音の準備、声の取り込み、フォント、ポーズの一覧表示、長さの確認（`check_programs.mjs`） |


設計の理由は [docs/DESIGN.md](docs/DESIGN.md)、音楽とモデルのクレジットは [CREDITS.txt](CREDITS.txt)。
