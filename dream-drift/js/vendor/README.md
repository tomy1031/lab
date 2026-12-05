# js/vendor — third-party files served from this folder (no CDN at run time)

| folder | what | version / source | licence |
| --- | --- | --- | --- |
| `three/` | three.js `build/three.module.js` + `three.core.js` and the `examples/jsm` addons the game imports (with their own imports) | three@0.186.1 (npm), unmodified | MIT — `three/LICENSE` |
| `mediapipe/` | `vision_bundle.mjs`, `wasm/vision_wasm_internal.*` (SIMD) and `wasm/vision_wasm_nosimd_internal.*` | @mediapipe/tasks-vision@0.10.35 (npm), unmodified | Apache-2.0 — `mediapipe/LICENSE` |
| `mediapipe/models/hand_landmarker.task` | MediaPipe Hand Landmarker model | storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1 | Apache-2.0 — `mediapipe/LICENSE` |
| `webxr-input-profiles/` | VR controller models (Meta Quest Touch Plus / Plus v2 / Pro, Oculus Touch v3, generic-trigger as the fallback) and a `profilesList.json` trimmed to those | @webxr-input-profiles/assets@1.0.20 (npm) | MIT — `webxr-input-profiles/LICENSE.md` |
| `fonts/` | M PLUS Rounded 1c 500 / 800 / 900 as woff2, subset (fontTools) to the characters in index.html + js/ plus ASCII, kana and CJK punctuation | the Google Fonts files (v22) the page used to load | SIL OFL 1.1 — `fonts/OFL.txt` |

Other VR controllers fall back to the generic-trigger model. After adding new on-screen text with new kanji, re-subset
the fonts (missing glyphs fall back to the system font stack in `--font`).
