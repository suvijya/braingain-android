# Building BrainGain for F-Droid

The Android package is `com.braingain.focus`. Release `0.1.0` uses version code `1` and targets Android API 36. The release APK includes `arm64-v8a` and `x86_64`. The recipe points to the tagged source commit that passed the hosted Linux build and both F-Droid scanner checks. [Build recipe](com.braingain.focus.yml) · [Source release](https://github.com/suvijya/braingain-android/releases/tag/v0.1.0) · [Build results](https://github.com/suvijya/braingain-android/actions/runs/47263606270)

## Linux build

Use Node.js 22.23.5, OpenJDK 21, and an Android SDK with platform `android-37.0`, Build Tools `36.0.0` and `37.0.0`, NDK `27.1.12297006`, and CMake `3.22.1`. Point `JAVA_HOME` and `ANDROID_HOME` at the installed tools. Run these commands at the root of a fresh checkout.

```sh
npm ci --omit=dev --no-audit --no-fund
CI=1 EXPO_NO_TELEMETRY=1 npm run android:prebuild:release
cd android
./gradlew :app:assembleRelease -Pexpo.core.buildFromSource=true -PreactNativeArchitectures=arm64-v8a,x86_64
```

Expo generates `android/` using the pinned bare template. It autolinks the Kotlin module in `modules/brain-gain/android` and compiles Expo Android modules from source. The F-Droid scanner can discard the unused precompiled artifacts listed in the recipe. The Linux Hermes compiler is covered by F-Droid’s [prebuilt exceptions](https://f-droid.org/docs/Inclusion_Policy/). The build uses Gradle 9.4.1 and bundles the JavaScript and fonts into `android/app/build/outputs/apk/release/app-release-unsigned.apk`. F-Droid signs that output. For an isolated device test, adding `-Pbraingain.previewSigning=true` builds a debug-signed release under `app-release.apk`.

Use `aapt dump badging` to verify the package, version, and ABIs. `apksigner verify` should report a missing signature on the unsigned APK and succeed on a signed preview. Review the merged manifest for the focus Accessibility service and Usage Access. Verify that the dev launcher is absent, the timer can start offline, and the app can save and restore from a chosen folder.

## Submission

For each release, increment the Android `versionCode`, update the app version and changelog, and tag the matching source commit. Copy the recipe to `fdroiddata/metadata/com.braingain.focus.yml` and use the full tagged commit SHA in `Builds.commit`. Run F-Droid’s lint, scanner, and build checks before opening a merge request. BrainGain’s listing assets are in `fastlane/metadata/android/en-US/`.

- [F-Droid submission guide](https://f-droid.org/docs/Submitting_to_F-Droid_Quick_Start_Guide/)
- [F-Droid build metadata reference](https://f-droid.org/docs/Build_Metadata_Reference/)
- [Requests for Packaging](https://gitlab.com/fdroid/rfp/-/issues)

### Request for Packaging

**Title** — BrainGain

BrainGain is an offline Android focus timer with app blocking, app-usage insights, manual Reels and Shorts logs, and focus goals. The Accessibility service is optional. A separate opt-in enables approximate feed counts on supported screens. Usage Access enables per-app foreground time. Activity is stored on the device, and users can export a backup to a folder they choose.

- Package ID `com.braingain.focus`
- License `Apache-2.0`
- Public source and issue tracker. [GitHub repository](https://github.com/suvijya/braingain-android)
- Release tag `v0.1.0`, commit `7a7875ac21c93e9f279f91c86d198396864a5ad3`. [Tagged release](https://github.com/suvijya/braingain-android/releases/tag/v0.1.0)
- Linux produced the expected unsigned APK for `arm64-v8a` and `x86_64`. The F-Droid source and APK scans passed. [Build results](https://github.com/suvijya/braingain-android/actions/runs/47263606270)
- Build instructions and package recipe. [Build instructions](https://github.com/suvijya/braingain-android/blob/v0.1.0/fdroid/README.md) · [Package recipe](https://github.com/suvijya/braingain-android/blob/main/fdroid/com.braingain.focus.yml)
- Store copy, Android screenshots, app icon, and changelog. [Listing metadata](https://github.com/suvijya/braingain-android/tree/v0.1.0/fastlane/metadata/android/en-US)
