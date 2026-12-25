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
