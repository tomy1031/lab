# js/vendor — third-party files served from this folder (no CDN at run time)

| folder | what | version / source | licence |
| --- | --- | --- | --- |
| `three/` | three.js `build/three.module.js` + `three.core.js` and the `examples/jsm` addons the game imports (with their own imports) | three@0.186.1 (npm), unmodified | MIT — `three/LICENSE` |
| `mediapipe/` | `vision_bundle.mjs`, `wasm/vision_wasm_internal.*` (SIMD) and `wasm/vision_wasm_nosimd_internal.*` | @mediapipe/tasks-vision@0.10.35 (npm), unmodified | Apache-2.0 — `mediapipe/LICENSE` |
| `mediapipe/models/hand_landmarker.task` | MediaPipe Hand Landmarker model | storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1 | Apache-2.0 — `mediapipe/LICENSE` |
| `webxr-input-profiles/` | VR controller models (Meta Quest Touch Plus / Plus v2 / Pro, Oculus Touch v3, generic-trigger as the fallback) and a `profilesList.json` trimmed to those | @webxr-input-profiles/assets@1.0.20 (npm) | MIT — `webxr-input-profiles/LICENSE.md` |
| `fonts/m-plus-rounded-1c-*.woff2` | M PLUS Rounded 1c 500 / 800 / 900 (all text), subset by `tools/ui/fonts.py` | github.com/google/fonts `ofl/mplusrounded1c` | SIL OFL 1.1 — `fonts/OFL.txt` |
| `fonts/dela-gothic-one.woff2` | Dela Gothic One (headings, buttons, numbers; also the outlines the lettering of `tools/ui/letters.py` is drawn from), subset by `tools/ui/fonts.py` | github.com/google/fonts `ofl/delagothicone` | SIL OFL 1.1 — `fonts/dela-gothic-one/OFL.txt` |

Other VR controllers fall back to the generic-trigger model. After adding on-screen text with new characters, run
`python tools/ui/fonts.py <folder with the originals>` (`--check` only says what is missing; a missing glyph falls back to
the system font stack in `assets/ui/ui.css`).
