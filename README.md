# unrushed

A calm, private, single-page speaking-practice PWA. Pick a topic, speak out loud for a set time, and get back one overall score, three plain-language trackers, and one fix to try next round. Everything — voice, words, face, recordings — is processed **on this device**. Nothing leaves it.

## Run it

```bash
npm install
npm run predev     # downloads the on-device model + WASM files into public/
npm run dev        # start the dev server (http://localhost:5173)
```

`predev` / `prebuild` run `node scripts/copy-vendor.mjs`, which fetches the MediaPipe face-landmarker model, the quantized Whisper-tiny EN ASR model, and the ONNX-Runtime WASM into `public/models`, `public/mediapipe`, and `public/orwasm`. Those folders are gitignored and re-created on demand.

```bash
npm test           # vitest unit tests
npm run build      # type-check + production build (dist/)
npm run preview    # serve the production build locally
```

## What's in a round

1. **Main page** — mode (off-the-cuff / deep research), category, topic, *Spin*, *Start*, and the settings gear. Nothing else.
2. **Deep research** adds a prep timer with a `What? / So what? / Now what?` scaffold.
3. **Speaking** — a drift-tolerant countdown with pause, resume, and end-early. No ticking clock.
4. **Win screen** — how long you spoke, your streak, one optional overall score, three tracker cards (Voice / Words / Camera), one fix, and *Again* / *New topic* / *Play recording*.

## On-device trackers

| Tracker | How | When |
| --- | --- | --- |
| Voice | Web Audio (talk ratio, pauses, steadiness, pace) | live |
| Words | quantized Whisper-tiny EN (ONNX, WASM) in a Web Worker | after the round, over the recorded audio |
| Camera | MediaPipe Face Landmarker (framed, gaze toward lens, head steadiness) | live, 2–4 fps, adaptive down to 1 fps |

All capture (mic, camera) and all scoring is opt-in and local. If the ASR or face model can't run on a device, the UI says "not available on this device" instead of lagging or faking results.

## Data

- IndexedDB: `rounds` (metadata), `media` (recordings), `settings`.
- ZIP export/import from the Data tab of settings.
- Persistent-storage prompt so recordings survive browser cleanup.
- On quota failure the round metadata is still saved; only the media blob is dropped and flagged.

## Themes

`calm` (default, morning-paper), `dusk`, `night` — switchable in settings.

## Android app (Capacitor)

The same app ships as an Android APK. The Capacitor project lives in `android/`; the build bundles the web app, models, and WASM into the APK so it stays fully offline.

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
# -> android/app/build/outputs/apk/debug/app-debug.apk
```

- `npx cap sync android` copies `dist/` into the APK assets (that folder is gitignored; run it after every web build).
- Camera and microphone permissions are declared but only requested while a round runs with capture opted in. Android cloud backup and device transfer are disabled so recordings never leave the device.
- `npm run icons:android` regenerates the launcher icons and splash screens from the same mark as the PWA icons.
- GitHub Actions (`.github/workflows/android.yml`) builds the debug APK on every push to `main` and attaches it to a GitHub Release when a `v*` tag is pushed. Needs JDK 21 and Android SDK 37.

## Preview build

This build has every feature unlocked (`IS_PRO = true` in `src/brand.ts`). Payments, the watermark, and tracker freezing are intentionally **not** implemented yet; they will sit behind that single flag plus display-only gating so unlocking never re-computes anything.

## License

MIT
