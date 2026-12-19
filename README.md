# Black Rice Leaf Check (installable offline web app)

First version (0.1.0) of the research app from Chapter 3, built as an installable web app (PWA) so the same app works on Android and iPhone at no cost. After it is opened once over HTTPS and added to the home screen, it has its own icon, opens full screen and works with Wi-Fi and mobile data off.

**Status: 12-class trained models (v0.6.0).** The phone app has exactly two models to compare, both seed 11 MobileNetV2 in int8 (2.6 MB each), made by the pipeline in `FINAL_THESIS/03_CNN/cnn12`: the **fine-tuned** model (default, threshold 0.5) and the **frozen baseline** (threshold 0.9). They were retrained on 2026-12-19 with EXIF-upright photos and all 30 epochs (best validation-loss checkpoint). Seed 11 is deployed because its baseline + fine-tuned pair had the highest average validation macro F1 (Chapter 3 pair-selection rule). Both thresholds passed the Chapter 3 validation-only Wilson rule. Test results (int8): fine-tuned 90.5% accuracy / 88.0% macro F1, frozen baseline 69.2% / 64.5% (details in `FINAL_THESIS/03_CNN/cnn12/results/summary.md` and `exif_comparison.md`). The float32 versions stay in `03_CNN/cnn12/results/models` for the computer-side comparison only; they are not shipped in the app.

## What it does (mapped to Chapter 3, Table 1)

| Requirement | Where |
|---|---|
| Twelve categories, fixed class order | `models/models.json` (`classOrder`) |
| Capture with a square guide, matching crop | `js/camera.js` (`guideRect` maps the guide through `object-fit: cover` to camera pixels) |
| Live classification, one inference at a time, pause | `js/app.js` (`liveTick`, `stopLive`) |
| Baseline / fine-tuned switch, same preprocessing | model chooser; `js/preprocess.js` is shared by every model |
| Paired run on the same saved crop | result screen, "Run the other model on this image" |
| Recommendations linked to labels | `js/recommendations.js` (general guidance from PhilRice, RRDI Sri Lanka, TNAU Agritech and University of Arkansas Extension; each class shows its source) |
| Farmer-friendly result card in Filipino (default) and English | `js/simple_text.js` (icon, short line, 2-3 steps per class), `js/i18n.js` (main-screen labels); FIL / EN switch in the top bar and on the result card. Full sourced advice and research details sit under "Higit pang detalye / More details" |
| Uncertain message below the validation threshold | `decide()` in `js/preprocess.js`; per-model `threshold` in `models.json` |
| Offline operation | `sw.js` caches the app, models and the LiteRT.js runtime |
| Research records and export | `js/store.js` (IndexedDB), Log, Export CSV / JSON + images |

Records written: `app_start` (cold start, model load and camera times), `capture`, `file`, `paired`, `live_session` (completed predictions, processed per second, mean end-to-end and inference time, longest gap, stalls), `live_frame` (optional), `model_switch`, `mode_switch`, `camera_error`, `permission_recovery`, `export`. Every record has a unique ID, the app version, the model ID and format, the threshold, the online status, and the test phone ID from Settings.

## Running on the laptop

From WSL (no install needed, uses the existing Python):

```
cd "/mnt/c/Users/Mc Ahron/Desktop/4th Year/2nd Sem/FINAL_THESIS/04_App/rice-leaf-app"
python3 -m http.server 8765
```

Open http://localhost:8765 in Chrome or Edge. Camera access works on `localhost`. A phone needs **HTTPS** for the camera and for installing (iPhone Safari is strict about this), so phone testing needs free HTTPS hosting such as GitHub Pages, or an Android phone over USB with Chrome port forwarding (`chrome://inspect`).

Developer self-test: open `tests/selftest.html` in headless Chrome or Edge with `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`. It checks the service worker, capture, paired run, live session and CSV export.

## Adding the trained models

1. Export each model to `.tflite` with **float32 input and output tensors**. LiteRT.js accepts only float32/int32 inputs and outputs, so the int8 version must be quantized inside and keep float32 I/O.
2. Copy the files into `models/`, for example `models/mnv2_s11_baseline_int8.tflite`.
3. Add one entry per model to `models/models.json`:

```json
{ "id": "baseline-s11-int8", "label": "Frozen baseline (2.6 MB)", "condition": "baseline",
  "format": "int8", "seed": 11, "file": "models/mnv2_s11_baseline_int8.tflite",
  "accelerator": "wasm", "threshold": 0.75 }
```

   `threshold` must come from the validation-only Wilson rule in Chapter 3. Use `null` until it is chosen; labels are then withheld behind the uncertain message. The paired button looks for the model with the other `condition` and the same `format` and `seed`.
4. Make sure `classOrder` matches the training label map exactly.
5. Bump `CACHE_VERSION` in `sw.js` so phones download the new files.

## Guesses to settle during feasibility checks

- Live analysis interval of 500 ms (`config.js`, also editable in Settings).
- Frame-quality limits for brightness, contrast and blur (`config.js`), which are lenient on purpose.
- Stall definition: more than 2 s between completed live predictions.
- Saved gallery images use the largest centred square.
- The crop is resized in the browser with high-quality smoothing. The training pipeline should crop and resize test images the same way, and Chapter 3's computer-versus-phone preprocessing check should confirm it.
- The LiteRT.js runtime (v2.5.0) loads from the jsDelivr CDN the first time a real model is used, then stays cached. For a fully self-contained build, its files can be copied into the app later.
- Memory (PSS via `adb dumpsys meminfo`) applies to native Android apps. For this browser app, measure the browser process instead, and update Chapter 3 to match.
