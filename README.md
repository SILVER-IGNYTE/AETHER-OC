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

The offline generator uses contours, color samples and creator notes to assemble articulated parts. The optional online mode sends prompts and selected images to the configured provider for a structured character description. Both paths use procedural geometry and supported spell behaviors. They cannot reproduce every detail of an arbitrary drawing. Use only images you have permission to share with your selected provider.

## Cloud runtime and offline library

Open **Settings** and select **Gemini** or **OpenAI** to enable script generation in both Imagine and AI OC Summon. Gemini tries `gemini-3.8-flash` and then `gemini-3.5-flash-lite` on model, quota or temporary server errors. Availability depends on the provider and account. Set a different model explicitly if needed. Use an HTTPS chat-completions endpoint with image and JSON support for OpenAI. The API key lives in memory for this session. Each generation, fallback or repair request can incur provider charges.

Try “Make me a giant mech that I can ride and control.” Use **Dismount** to leave a rideable actor and **Pilot** to take control again. For a world script, try “Pulse gravity from zero to double and back every 15 seconds.” The Local setting retains procedural generation and applies a sky tint to otherwise unrecognized text. Cloud generation requires a configured key.

The runtime compiles generated JavaScript statements through Acorn into bounded commands. A builder creates a hierarchy of Three.js bones with geometry batched by joint. Paint operations edit the relief atlas before normal map generation. Six hook programs can emit particles, sounds, impulses, shields, summons and hit effects. The particle shader accepts bounded scalar expressions. No generated code receives network, DOM, storage, API keys or unrestricted Three.js access. Invalid output triggers one regeneration attempt. A failed cast clears its effects and releases the controls. The script contract and operation limits live in `capacitor/src/runtime.ts`.

Identical requests use an IndexedDB entry keyed by provider, model, endpoint, operation, trimmed prompt and four ordered image slots. Open **Offline library** inside the corresponding modal to reuse a saved result after restarting, even in Local mode. The cache can retain prompt text, actor data and a reference thumbnail. Delete entries using their trash icons. OC roster entries are separate. Storage is specific to the app or browser origin and can be lost when app data is cleared. **Settings → Title artwork** saves a custom image on this device.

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

The city test uses offline touch emulation and SwiftShader, checks WebGL errors, and saves screenshots in `scratch/`. The engine tests mock remote providers. For device performance checks, enable the FPS display in Settings on the target tablet and compare plaza, flight and combat frame rates after adaptive resolution settles.
