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
| Words | quantized Whisper-tiny EN (ONNX, WASM) in a warm Web Worker | background after the round; the win screen appears immediately and the Words card updates when done |
| Camera | MediaPipe Face Landmarker (framed, gaze toward lens, head steadiness) | live, 2–4 fps, adaptive down to 1 fps |

All capture (mic, camera) and all scoring is opt-in and local. If the ASR or face model can't run on a device, the UI says "not available on this device" instead of lagging or faking results.

## Data

- IndexedDB: `rounds` (metadata), `media` (recordings), `settings` (including the Pro flag).
- ZIP export/import from the Data tab of settings (Pro).
- Full round history in the Data tab (Pro).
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

## Free tier and Pro

- **Free** — all topics, both modes, timers, and opt-in on-device recording. After a round, the three trackers (Voice, Words, Camera) and the overall score are shown **frozen**: the value exists but is blurred and hidden until unlock. Saved recordings play back with a watermark overlay (never burned into the file). Full round history, ZIP export/import, and per-video export/share are locked.
- **Pro** — `$4.99` one-time. Unfreezes the trackers and overall score, removes the watermark, and unlocks history, export, and backup. No subscription, no account.
- Entitlement is a single on-device flag (`settings.pro`) persisted in IndexedDB. All metrics are always computed and stored locally, so gating is display-only and unlocking reveals values instantly without recomputing anything.
- Pricing and checkout live in `src/brand.ts` (`PRICING`). With `checkoutUrl` empty (this preview build), the unlock sheet runs in **test mode**: Pay unlocks locally with no charge. Set `checkoutUrl` to a hosted one-time checkout and wire fulfilment in `src/features/pro/purchase.ts` to take real payments.

## License

MIT
