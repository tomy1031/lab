# もふもふクラフトVR — MOFUMOFU CRAFT VR

雲の島をつくる、やさしいサンドボックス（Three.js / WebXR・Meta Quest 3/3S・PC・スマホ・オフライン対応）。

## ローカルで起動する

```bash
cd mofumofu-craft
npm run serve
# -> http://127.0.0.1:8080/
```

## テストとオフライン用ビルド

```bash
npm test         # シミュレーションテスト（地形・レイキャスト・建築・クラフト・農業・クエスト・保存・バンドル）
npm run bundle   # dist/ にオフライン対応 PWA 一式を出力
```
