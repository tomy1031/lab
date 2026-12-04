# AI ステム分離（ボーカル / ドラム / ベース / その他）フィージビリティ調査

## 結論と推奨（要約）

1. **推奨は (A)：PC で「高精度解析」ファイル（.wfa.json）を作り、Quest には音声と一緒に取り込む。** Quest 上で AI は動かさない。
2. 道具はもうある：`node tools/stems/make-wfa.mjs 曲.mp3` → `曲.wfa.json`（数十 KB）。手順は tools/stems/README.md（Windows / macOS 1 ページ）。
3. 使うモデルは **HT-Demucs v4**（Meta AI、コードも重みも MIT。再配布・商用可、表記だけ必要）。1 ファイル 180 MB。
4. PC での時間：2〜2.5 分の曲で **80〜145 秒**（4 コア CPU、GPU 不要）。メモリは 5.6 GB（`--lowmem` で 3.1 GB）。
5. 効果（合成 5 曲の正解付きベンチ、平均）：ハイハット F **0.58 → 0.73**、スネア F **0.76 → 0.81**、打点再現率 0.71 → 0.76（適合率 0.957 → 0.952 でほぼ維持）、
   メロディ打点 F **0.55 → 0.63**（ボーカル主体の 2 曲は 0.47→0.68、0.52→0.69）。拍・テンポ・セクションは変わらない（変える必要なし）。
6. 効く使い方は「置き換え」ではなく **足し算**：ドラム音はミックスの検出＋ドラム stem で新たに見つかった音、メロディはボーカル stem 優先＋空白をミックスで補う。
   ドラム stem だけ・ボーカル stem だけに置き換えると逆に悪くなる（再現率が下がる）ことを測定で確認。
7. **Quest 上での分離（B）は今は不可**：ブラウザ内 WASM で実時間の 0.3〜0.8 倍（PC でも 3 分の曲に 4〜10 分）、メモリ約 3 GB、モデル 180 MB。
   Quest 3S では推定 **1 曲 15〜25 分（GitHub Pages ではスレッド不可のため 1 スレッド）**、発熱・電池消費大、タブが落ちる危険が高い。
8. GitHub Pages は COOP/COEP ヘッダを出せない → WASM スレッドには sw.js でヘッダを付け直す細工が必要（可能だが初回は再読み込みが要る）。
   Quest Browser の WebGPU は 2026 年時点で「WebXR 向け実験的」扱い。どちらも実機で未確認（下の 10 分テスト参照）。
9. モデルを GitHub に置くなら 100 MB/ファイル制限で分割が必要。置かずに Hugging Face から取得する方が簡単（CORS 可）。
10. 合成曲は分離が「易しい」反面、Demucs は実録音で学習しているので **市販曲ではボーカル分離の効果はむしろ大きい** 見込み（実曲 2 本で妥当な変化を確認、正解なし）。
11. 小さな専用モデル（D）は候補あり（Spotify Basic Pitch：Apache-2.0、数 MB、ブラウザ可）だが未測定。将来の Quest 単体改善の本命。
12. DSP 改善（C）は並行して続ける価値あり：ハイハット再現率 0.42 が最大の弱点で、stem なしでも閾値で伸びる余地がある。

**やること（A の計画）**
- 配布：tools/stems/make-wfa.mjs（済）。ゲーム側は「音声＋解析ファイル」取り込み（別担当）で `analyzer.name = waveforge-stems-htdemucs` を表示。
- UX：取り込み画面に「高精度解析ファイル（.wfa.json）も選ぶ」→ 有れば端末内解析を省略、無ければ従来の解析（フォールバック）。PC 側は README の 4 手順。
- 表示するライセンス表記：「Separation by HT-Demucs (Défossez et al., Meta AI, MIT License) via ONNX Runtime (MIT) and demucs-web (MIT)」。
- 期待値：上の 5. の数字（ハイハット +0.15、スネア +0.05、メロディ +0.08 F）。ゲーム内の分離は入れない。

---

## 1. Options (state as of 2026-12)

| candidate | runtime in JS | size | code licence | weights licence | notes |
|---|---|---|---|---|---|
| **HT-Demucs v4** (`htdemucs`, 4 stems) | ONNX export `timcsy/demucs-web-onnx` + npm `demucs-web` 1.0.2 (STFT/iSTFT in JS, onnxruntime-web WebGPU→WASM) | **180.5 MB** fp32, one file | MIT | MIT (released with the repo; facebookresearch/demucs archived 2025-01, fork adefossez/demucs) | **measured here**. MUSDB SDR ≈ 9 dB. Other exports: `monteslu/htdemucs-web-onnx` (mixed fp16/fp32, 126 MB, 21 pieces, WebGPU only, ≈22× real time on a desktop RX 7600), `StemSplitio/htdemucs-onnx`, `webnn/stem-separator`, drums-only `htdemucs-ft-drums-onnx`; `sevagh/demucs.cpp` / freemusicdemixer (WASM build, same weights) |
| Spleeter 2/4 stems | TF SavedModel → TF.js / ONNX conversion (community, no maintained web build) | ≈ 75 MB (2 stems) / ≈ 150 MB (4 stems) | MIT | MIT (models published by Deezer with the repo) | older U-Net, ≈ 2–3 dB SDR below HT-Demucs; not measured |
| Open-Unmix (`umxl`, `umxhq`) | PyTorch → ONNX possible (LSTM) | ≈ 30–100 MB | MIT | **umxl: CC BY-NC-SA 4.0 (non-commercial)**; umxhq: trained on MUSDB18 (licence not stated) | excluded for licence reasons |
| MDX-Net ONNX (UVR models) | onnxruntime-web, STFT outside the model | 25–65 MB per stem | MIT (UVR) | unclear / community-trained, no clear redistribution terms | excluded (licence unclear) |
| Small purpose-built: Spotify **Basic Pitch** | TF.js (official npm `@spotify/basic-pitch`) | ≈ 1–3 MB | Apache-2.0 | Apache-2.0 | polyphonic note transcription — a lead-melody helper, not a separator; not measured (next step for an on-device improvement) |

Platform facts (from primary sources; **not verified on a Quest**):
- Quest Browser (Chromium ≈ 150s): WebGPU listed in Meta release notes only as *experimental* WebGPU-in-WebXR (v146, 2026-04); forum reports of the WebGPU samples failing on Quest 3S. Feature-detect `navigator.gpu`.
- WASM threads need `SharedArrayBuffer` → `crossOriginIsolated` → COOP `same-origin` + COEP `require-corp`/`credentialless`. GitHub Pages cannot set headers. The service-worker trick (coi-serviceworker, MIT) works by re-serving the navigation response with those headers; WaveForge already has `sw.js`, so the header injection would have to be merged into it (one SW per scope), and the first visit needs one reload. All game assets are same-origin, so COEP would not break them; a model fetched from Hugging Face is CORS-enabled and passes under `credentialless`.
- GitHub: hard limit 100 MB per file (the 180 MB model must be split or hosted elsewhere); Pages site ≤ 1 GB, soft 100 GB/month bandwidth.
- Storage: Chromium gives an origin up to ≈ 60 % of free disk (Cache Storage / IndexedDB share it); a 180 MB model fits on a 128 GB Quest but can be evicted unless `navigator.storage.persist()` is granted.
- WASM32 heap ≤ 4 GB; the separation needs ≈ 3 GB in the browser (below), close to what a mobile tab may get.

## 2. Measurements (this container: 4 shared Xeon cores, 15 GB RAM, no GPU)

Pipeline: ffmpeg decode → 44.1 kHz stereo → demucs normalisation (mean/std, which `demucs-web` omits — added in `demucs.mjs`) → HT-Demucs ONNX per 7.8 s segment, 25 % overlap → stems.
onnxruntime-node and onnxruntime-web (WASM) outputs are identical (stem SNR between the two 57–69 dB).

| run | audio | separation | × real time | peak memory |
|---|---|---|---|---|
| onnxruntime-node CPU, 4 threads, 5 bench songs | 123–150 s each | 85 / 144 / 126 / 126 / 109 s | 0.98–1.56 (CPU shared with other jobs) | 5.6 GB RSS (default arena) |
| same, `--lowmem` (no arena / mem pattern) | 132 s | 80 s | 1.65 | **3.1 GB** |
| onnxruntime-node, real recordings invest_bgm / ido_score | 100 s each | 81 / 94 s (66 s in make-wfa) | 1.1–1.5 | 5.5 GB |
| onnxruntime-web **WASM in Node**, 4 threads | 132 s | 187 s | 0.71 | 3.1 GB |
| onnxruntime-web WASM in Node, **1 thread** (= GitHub Pages without the SW trick) | 30 s clip | 101 s | **0.30** | 2.9 GB |
| onnxruntime-web WASM in Node, 4 threads | 30 s clip | 37 s | 0.81 | 3.0 GB |
| **headless Chromium 158**, ort-web WASM, 4 threads, crossOriginIsolated (tools/stems/quest-probe.html) | one 7.8 s segment | 13.8 s (+2.6 s session) | 0.43 | 0.5 GB JS heap (+WASM heap) |
| make-wfa.mjs end to end (ido_score, `--lowmem`) | 100 s | 66 s sep, 71 s total | — | ≈ 3 GB |

Model download 180.5 MB (fetched in 4 s here). WebGPU could not be measured (SwiftShader only).

### Effect on OUR analyser (tools/stems/eval.mjs; js/analysis unmodified; metrics of tests/analysis-bench.mjs)

Beats / tempo / sections always come from the mix (unchanged: beat F20 0.97–1.00). Variants, mean of the 5 songs:

| variant | anyP | anyR | kick F | snare F (R) | hat F (P / R) | melody F50 | pitch acc |
|---|---|---|---|---|---|---|---|
| baseline (mix only) | 0.957 | 0.706 | 0.969 | 0.759 (0.683) | 0.580 (0.945 / 0.423) | 0.548 | 0.918 |
| onsets from drums stem only | 0.992 | 0.652 | 0.940 | 0.735 (0.606) | 0.602 (0.974 / 0.442) | — | — |
| **onsets: mix ∪ drums-stem extras** | 0.952 | **0.759** | 0.973 | **0.810** (0.775) | **0.733** (0.948 / 0.602) | — | — |
| melody from vocals stem only | — | — | — | — | — | 0.416 | 0.897 |
| melody from other stem | — | — | — | — | — | 0.425 | 0.720 |
| melody from vocals+other | — | — | — | — | — | 0.572 | 0.920 |
| **melody: vocals stem, gaps filled from mix** | — | — | — | — | — | **0.626** | 0.918 |

Per song, baseline → best combination (union onsets + vocals-first melody):

| song | anyP | anyR | kick F | snare F | hat F | mel n/true | mel F50 | pitch |
|---|---|---|---|---|---|---|---|---|
| wf-abyss | 0.95→0.96 | 0.61→0.66 | 0.92→0.94 | 0.66→0.67 | 0.58→0.66 | 196→222/165 | 0.47→**0.68** | 0.94→0.99 |
| wf-aurora | 0.96→0.96 | 0.72→0.75 | 0.99→1.00 | 0.81→0.85 | 0.56→0.70 | 240→267/237 | 0.58→0.57 | 0.94→0.84 |
| wf-crystal | 0.98→0.98 | 0.69→0.78 | 0.99→1.00 | 0.80→0.87 | 0.50→0.76 | 292→294/278 | 0.63→0.61 | 0.86→0.86 |
| wf-ignition | 0.96→0.94 | 0.71→0.76 | 0.98→0.97 | 0.82→0.87 | 0.57→0.75 | 242→257/255 | 0.54→0.58 | 0.93→0.92 |
| wf-lantern | 0.93→0.92 | 0.80→0.85 | 0.96→0.97 | 0.71→0.79 | 0.68→0.79 | 275→281/194 | 0.52→**0.69** | 0.92→0.98 |

All pass the bench's hard limits (any-onset precision ≥ 0.9). The melody gain is concentrated in the songs whose lead is the (synthetic) voice; where the lead is an instrument the vocals stem is nearly empty (31–117 notes) and the gap fill falls back to the mix.
Note: the analyser was being changed by another agent during this study; baseline and stem variants of each table were computed in the same run with the same analyser.

Real recordings (no truth; `eval.mjs <file>`):
- invest_bgm (instrumental BGM, 100 s): drums-stem union adds 38 snares and 191 hats (51→89, 265→456), kicks unchanged (266); vocals stem holds 63 notes (an instrumental: lead synth leaking into "vocals"), vocals-first melody 181 notes vs 197.
- ido_score (100 s): union adds 12 snares, 22 hats, 4 kicks; drums stem alone halves the hats (182→89) — the mix detector was taking tonal attacks as hats, which the union keeps; melody 153 vs 165 notes with more notes flagged vocal (67 vs 58).
- Changes are plausible (more snare/hat where the mix detector was masked) but unverified without truth.

How far it carries: the bench songs are synthesised and dry, so our DSP already does well on them and Demucs (trained on real multitracks) sees out-of-domain timbres (synthetic voice). On commercial mixes — dense, compressed, real vocals — the baseline DSP is weaker and Demucs is in its training domain, so the gain should be at least as large, especially for vocal melody; the precision of the union onsets should be re-checked on a few hand-annotated real songs.

## 3. Quest 3S estimate (Snapdragon XR2 Gen 2, 8 GB, Quest Browser)

- CPU: XR2 Gen 2 cores in WASM are roughly 1.5–2.5× slower than one Xeon core here. 1 thread (GitHub Pages as is): 0.30× → **≈ 0.12–0.2× real time ⇒ 15–25 min for a 3-min song**. 4 threads with the SW header trick: ≈ 0.2–0.4× ⇒ **8–15 min**. CPU pinned at 100 % that long ⇒ thermal throttling (slower still) and ≈ 5–10 % battery per song; the headset sleeps when taken off.
- Memory: ≈ 3 GB peak (WASM heap + JS); Quest Browser tabs are typically killed well before the 8 GB device total — high risk of an out-of-memory reload, and it must not run during play (three.js + WebXR need the headroom).
- WebGPU (Adreno 740): if `navigator.gpu` works outside WebXR it could reach ≈ 1–3× real time with the 126 MB mixed-precision export; unverified and "experimental" per Meta.
- Download 126–180 MB once (Cache Storage; fits; must request `persist()`).
- **10-minute device test**: on a PC run `node tools/stems/probe-serve.mjs`, expose it over https (e.g. `npx localtunnel --port 8787` or any https tunnel; plain http LAN is not a secure context), open it on the Quest, read the printed facts (`crossOriginIsolated`, `navigator.gpu`, adapter, `hardwareConcurrency`, storage quota), press "WASM" and "WebGPU": each prints the time of one 7.8 s segment and the extrapolated minutes per 3-min song. Watch for a tab crash (= memory).

## 4. Recommendation

**(A) PC-side analysis + "audio + analysis file" import** (now directly supported by the owner's second import path). It needs no in-browser AI, no COOP/COEP changes, no 180 MB download on the Quest, and gives the full gain measured above.
- Files: `tools/stems/make-wfa.mjs` (+ `demucs.mjs`), output `<song>.wfa.json`, 30–150 KB. Decoder: ffmpeg default decode resampled to 44.1 kHz (the project's time reference).
- Runtime on PC: ≈ 1–2.5 min per song on a 4–8-core CPU, 3–6 GB RAM, one-time install of Node 22 + ffmpeg + 250 MB (tools/stems/README.md).
- In the game: show `analyzer.name` and the licence line; fall back to on-device analysis when no file is given.
- Not recommended now: (B) on-device separation (time / memory / heat above). Revisit only if the probe shows working WebGPU on the Quest at ≥ 1× real time.
- In parallel: (C) cheap DSP gains (the hat recall gap that the stems expose), and (D) evaluate Basic Pitch (Apache-2.0, few MB) as an on-device melody helper.

Sources: github.com/facebookresearch/demucs (MIT, archived), github.com/timcsy/demucs-web, huggingface.co/timcsy/demucs-web-onnx, huggingface.co/monteslu/htdemucs-web-onnx, github.com/sigsep/open-unmix-pytorch (umxl CC BY-NC-SA 4.0), github.com/deezer/spleeter (MIT), developers.meta.com/horizon/release-notes (Quest Browser WebGPU experimental), web.dev/cross-origin-isolation-guide, github.com/gzuidhof/coi-serviceworker.
Lab (outside the repo, not committed): scratchpad `stems/` with its own package.json (onnxruntime-node/web 1.31.1, demucs-web 1.0.2), Python venv (torch 2.15 CPU + demucs 4.1.0, installed as reference but not needed: the ONNX path matched), models/, PROGRESS.md.
