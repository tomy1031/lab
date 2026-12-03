# tools/stems — AI stem separation study + PC-side "high-accuracy analysis"

Nothing here ships with the game. Background, measurements and the recommendation: [docs/STEMS.md](../../docs/STEMS.md).

| file | what |
|---|---|
| `make-wfa.mjs` | **audio → `.wfa.json`** (waveforge-analysis v1) for the "audio + analysis file" import: ffmpeg decode → HT-Demucs stems → the game's analyser (js/analysis, unmodified) on the mix and the stems |
| `demucs.mjs` | HT-Demucs v4 separation on onnxruntime-node (CPU) or onnxruntime-web (WASM), model auto-download |
| `separate.mjs` | study: one file → 4 stems as raw `.f32` + timing / peak-memory JSON |
| `eval.mjs` | study: stems → analyser → bench metrics vs the no-stems baseline (songs/wf-*.ogg truth) |

## Make an analysis file on your PC (Windows / macOS / Linux)

Needs about 1 GB disk, 8 GB RAM (16 GB recommended), and 1–3 minutes per song on a recent 4–8-core CPU.

1. Install **Node.js 22 LTS** (https://nodejs.org → installer) and **ffmpeg**
   - Windows: `winget install Gyan.FFmpeg` (or download from https://www.gyan.dev/ffmpeg/builds/ and add its `bin` to PATH)
   - macOS: `brew install ffmpeg` (Homebrew: https://brew.sh)
   - check in a new terminal: `node -v` (≥ 22) and `ffmpeg -version`
2. Get the WaveForge repository (GitHub → Code → Download ZIP, unzip) and open a terminal in that folder.
3. One-time setup of the separation runtime **outside** the repository (≈ 250 MB incl. the model):
   ```sh
   # macOS / Linux
   mkdir -p ~/.waveforge-stems && cd ~/.waveforge-stems && npm init -y && npm install onnxruntime-node@1.31.1 onnxruntime-web@1.31.1 demucs-web@1.0.2
   # Windows (PowerShell)
   mkdir $HOME\.waveforge-stems; cd $HOME\.waveforge-stems; npm init -y; npm install onnxruntime-node@1.31.1 onnxruntime-web@1.31.1 demucs-web@1.0.2
   ```
   The model (`htdemucs_embedded.onnx`, 180 MB, MIT) is downloaded from Hugging Face on the first run into `~/.waveforge-stems/models/`. Another folder: `--lab <dir>` or env `WF_STEMS_LAB`.
4. Back in the WaveForge folder:
   ```sh
   node tools/stems/make-wfa.mjs "C:\Music\song.mp3"            # → C:\Music\song.wfa.json
   node tools/stems/make-wfa.mjs song.mp3 out.wfa.json --title "Title" --artist "Artist"
   ```
   Options: `--threads N` (default 4), `--lowmem` (less RAM, a bit slower), `--onsets mix|union|drums`, `--melody mix|vocfirst|vocals`.
5. Copy the audio **and** its `.wfa.json` to the Quest (or any device) and use the game's "audio + analysis file" import.

Measured (4 shared Xeon cores, Linux): separation 0.7–1.6× real time (≈ 80–145 s for a 2–2.5 min song), peak RAM ≈ 5.6 GB (≈ 3 GB with `--lowmem`, see docs/STEMS.md), file ≈ 50–150 KB.
Times are seconds from the first sample of ffmpeg's default decode (the project's reference); the importer can absorb a constant ±80 ms decoder offset.

Licence notice to keep with the output: *Separation by HT-Demucs (Défossez et al., Meta AI, MIT licence) via ONNX Runtime (MIT) and demucs-web (MIT).*

## Study scripts

```sh
L=<scratch dir with node_modules + models/>          # the lab directory above
node tools/stems/separate.mjs songs/wf-abyss.ogg $L/out --lab $L --ort node --threads 4   # or --ort web (WASM)
node tools/stems/eval.mjs $L/out wf- --cache $L/cache                                     # bench metrics, all 5 songs
node tools/stems/eval.mjs $L/out path/to/real.mp3                                         # no truth: event counts
```
