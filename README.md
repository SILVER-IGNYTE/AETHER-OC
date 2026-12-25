# AETHER OC

The repository root contains the standalone game as `index.html`. The Vite source and native Android project live in `capacitor/`.

## Download a debug APK

Open the **Build debug APK** workflow in GitHub Actions, choose a successful run for `main`, and download the **app-debug** artifact. Extract `app-debug.apk` from the ZIP. The workflow runs on pushes to `main` and can also be started from the Actions tab.

## Build locally

Install Node.js 24, JDK 21, Android SDK Platform 35, and Build Tools 35.0.0. Set `ANDROID_HOME` to the SDK path. From the repository root, run:

```sh
cd capacitor
npm ci
mkdir -p dist
cp ../index.html dist/index.html
npx --no-install cap sync android
cd android
./gradlew :app:assembleDebug
```

The APK is written to `capacitor/android/app/build/outputs/apk/debug/app-debug.apk`.

To update the standalone game after changing its source, run `npm run build` and `npm run standalone` in `capacitor/`, then copy the generated `AETHER-OC.html` to the repository root as `index.html`. The Actions build checks that the APK contains an exact copy of that file.

## Touch controls and character creation

Move with the left stick and drag the world to turn. Hold a spell to charge, then swipe horizontally to aim it. Hold the dash control to streak and release for a shockwave. In Imagine, try “switch to aerial dogfight controls” to bank and pitch, “give me a hoverboard and time-slow” to ride, or “reset” to restore the starting world.

AI OC Summon accepts front, side, back and detail images. For best offline results, use a single subject on a transparent or plain background with the whole silhouette visible. Describe ambiguous details such as hidden limbs and tail count. For example, try “Akari, a winged fox with three tails, light-speed dash and ice magic. Swipe up to cast spell 4.”

## Offline AI

Blade is playable immediately. Imagine and AI OC Summon use a local scene compiler and pixel analysis on first launch. For a rideable mech, try “Summon a massive mech that I can ride and control. Make sure it can shoot and fly.” Tap the cannon reticle to fire. Use the throttle, Fly, Switch view and Dismount controls. Hold Drift while steering a hoverboard.

Select **Download Offline AI Brain** in Settings, Imagine or AI OC Summon while connected. The game downloads public model and runtime files from Hugging Face, jsDelivr and the WebLLM library host. Text and images stay on the device. There is no account, metered inference or service charge. Data transfer and storage depend on your device and connection.

- **Compact CPU download** uses quantized MiniLM text embeddings and ResNet-18 image classification via Transformers.js v4 and WebAssembly. Allow roughly 65 MB for model and runtime files.
- **Full download** tries WebGPU, with WebAssembly fallback for the compact models. On compatible GPUs with shader-f16, WebLLM also attempts Qwen3.5-2B-q4f16_1-MLC. Its weights are about 1.06 GB and WebLLM estimates about 2.25 GB of graphics memory. Model loading and inference run in a dedicated worker. Read the status in Settings to see which models loaded.
- Qwen emits schema-constrained descriptions. MiniLM supplies semantic intent, ResNet supplies visual labels, and Canvas samples silhouettes and palettes. Geometry and spell behaviors are assembled from supported components. Reference matching is approximate and some concepts will have a simpler interpretation.
- The browser caches weights and the game requests persistent storage. A browser may deny persistence. Clearing site data or uninstalling the app can remove models and creations. Players can keep using immediate synthesis if model loading fails.

Identical requests use IndexedDB entries keyed by the active engine, operation, prompt and ordered image slots. Open **Offline library** in the corresponding modal to reuse a result after restarting. The library can retain prompt text, actor data and a reference image. Its trash icons remove cached entries. OC roster saves are separate. **Settings → Title artwork** changes the backdrop locally.

## Verification

From `capacitor/`, after `npm ci`, run the following with Node.js 24 and Chromium installed. Set `CHROME_PATH` if Chromium is outside `/usr/bin/chromium`.

```sh
npm run engine
npm run build
npm run standalone
node tests/runtime.mjs
node tests/city.mjs
npm run offline
```

The city test uses offline touch emulation and SwiftShader, checks WebGL errors, and saves screenshots in `scratch/`. For the optional CPU neural test, run `bash scripts/test-models.sh` and then `node tests/neural.mjs`. It serves the real model files from ignored test storage on the initial run and blocks subsequent network requests to check offline reload, four-image inference and a paraphrased world request. For device performance checks, enable the FPS display in Settings on the target tablet and compare plaza, flight and combat frame rates after adaptive resolution settles.
