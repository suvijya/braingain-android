# BrainGain

BrainGain is an offline focus timer for Android. Start a session, block the apps you choose, and earn XP as you work toward a daily goal. Insights shows app time alongside your manual Reels and Shorts log and optional experimental feed estimates.

The timer, manual logs, and rewards work without an account or special permissions. Usage Access lets BrainGain show Android app time. Accessibility is optional and lets BrainGain interrupt selected apps during a session. A separate opt-in enables automatic feed estimates. Turn it off in **Insights → Activity settings**.

## Build

Install Node.js 22 and run `npm ci` and `npm run check`. With the Android SDK and an emulator or test device set up, `npm run android` builds a development version with the local Kotlin module. See the [F-Droid build guide](fdroid/README.md) for the standalone release build.

## Keep your progress

In **Apps → Backup and settings → Local backup**, choose a shared device folder and wait for the backup confirmation. Keep that folder when reinstalling. On first launch, tap **Restore a backup**, select the same folder, and confirm the restore. Android permissions can then be granted again as needed.

## License

BrainGain’s source, Pip artwork, and app icons are available under the [Apache License 2.0](LICENSE). Bricolage Grotesque and Instrument Sans are under the SIL Open Font License 1.1. Their notices and the Expo font package license are [included in the Android app](modules/brain-gain/android/src/main/assets/licenses/).
