# BrainGain progress

Last updated December 4, 2026 (India time).

This log records completed work, verification results, and open release gates. Update it when a milestone lands or a verification result changes.

## F-Droid release preparation

- Selected Apache 2.0 for the separate public source release. Added the license and included the bundled font notices in Android assets.
- Prepared Fastlane listing copy, the Pip icon, screenshots of all four tabs on an Android 15 emulator, and a candidate F-Droid recipe for `com.braingain.focus` version `0.1.0`.
- Passed TypeScript and all six model tests. Verified that Expo can generate Android from a clean Ubuntu source copy with a pinned template and production dependencies. Release signing is opt-in for device previews.
- Configured the Android release to build Expo modules from source. F-Droid’s source scanner reported zero errors with the recipe. It discarded unused npm binaries and recorded the official Linux Hermes compiler and local Gradle references as exceptions.
- Published the source snapshot to [the public Android repository](https://github.com/suvijya/braingain-android) and verified that the original repository remains private.
- Passed F-Droid metadata lint with the current catalog categories. Stopped local APK compilation and the Android emulator to free workstation memory. The remaining Android build and APK checks moved to a hosted Linux runner.
- The hosted build passed the F-Droid source and APK scans, produced the unsigned ARM64 and x86-64 APK, and verified `com.braingain.focus` version `0.1.0`, version code `1`. Published [v0.1.0](https://github.com/suvijya/braingain-android/releases/tag/v0.1.0) at the verified commit and pinned the packaging recipe to that commit. [Hosted build](https://github.com/suvijya/braingain-android/actions/runs/47263606270)
- Filed [F-Droid Request for Packaging #4937](https://gitlab.com/fdroid/rfp/-/work_items/4937) with the release, build recipe, scanner results, and store listing. The request is open for F-Droid review.

## Streamlined everyday screens

- Centered Focus on the countdown, duration picker, and session action. Simplified mobile navigation and placed the daily goal and streak in Progress.
- Grouped backup, permission, refresh, and history actions in Apps. Simplified the app-time list and grouped tracking controls under Activity settings.
- Passed TypeScript and all six model tests. Chromium verified the grouped settings, timer and rewards, manual logging, history clearing, and a 180-minute timer on a 320-pixel screen. Captured all four tabs and signature-verified the rebuilt Android APK.

## Minimal onboarding and app screens

- Rebuilt onboarding around the question, simple choice rows, a thin progress line, and a fixed primary action. Pip appears on the welcome screen and the scrolling estimate gets a brief fade with reduced-motion support.
- Flattened the timer, app picker, insights, progress, header, and navigation. Used subtle dividers and a softer yellow accent across the cocoa theme.
- Passed TypeScript, all six model tests, the six-step browser flow at phone widths, and the core app browser checks at mobile and desktop sizes. Rebuilt and signature-verified the Android APK.

## Onboarding particle choreography

- Built separate entrance effects for all six onboarding screens. The scenes use a gold flare, an hourglass vortex, crossing comets, a clock sweep, rising sparks, and a confetti finale.
- Added an expanding ring and particle burst when a person answers a question. The main artwork responds to their selection while the form stays in place.
- Passed TypeScript and all six model tests. Chromium verified that entrance particles and answer bursts travel, reduced motion has no active particles, and onboarding settings persist. Recorded the six scenes and signature-verified the rebuilt Android APK.
- Installed the APK on the isolated Android emulator, captured different vortex frames and a visible answer burst, and confirmed the two-hour answer still shows 14 hours a week. The device logged no native animation errors.

## Cocoa theme and animated onboarding

- Recolored the four tabs and shared controls with cocoa surfaces, warm text, and yellow primary actions.
- Added first-launch setup with animated Pip scenes, four questions, editable timer and goal suggestions, a summary, skip, and Android backup entry. Setup saves into the existing on-device record.
- Added a scrolling reflection that turns a user’s own daily estimate into a weekly time cost. The estimate animates on selection and stays in onboarding.
- Passed TypeScript, six model tests, and browser checks for the weekly calculation, unsure answer, animation, reduced motion, Back, Skip, saved setup, and existing user settings. Captured the onboarding walkthrough and the four app tabs.
- Signature-verified the Android APK and installed it on an isolated Android 15 emulator. Confirmed the two-hour estimate yields 14 hours per week, the chosen 15-minute session and 30-minute goal survive a relaunch, and the picker shows Android’s installed app icons.
- Verified that the first-launch backup shortcut opens Android Documents and returns to Apps when cancelled.

## Playful focus and rewards

- Reviewed Duolingo’s published guidance on simpler tabs, approachable daily goals, and feedback after a win. Applied those ideas to the timer, app picker, video log, and Progress using BrainGain’s palette and mascot.
- Added raised primary controls, clear selected app rows, color-coded progress cards, and a dismissible completion card that displays the minutes and XP earned.
- Passed TypeScript and all six model tests. Browser checks covered layouts from 320 to 1440 pixels, completion after reload, early cancellation, XP, goals, logging, and settings disclosures. Captured all four phone layouts with example data and the completion card after a test session. Rebuilt and signature-verified the Android APK.

## Installed app names and icons

- The picker reports the number of detected launchable apps and shows loading, refresh, and error states. Apps and Insights load launcher icons directly from Android for visible rows.
- Passed TypeScript, all six model tests, and the browser workflow checks. Built and signature-verified the Android APK and confirmed its scoped launcher queries. Live icon verification remains pending because the isolated emulator could not start with the available host disk space.

## Simpler everyday controls

- Kept primary actions visible and moved secondary controls into labeled expandable rows.
- Shortened the Focus app list to a one-line status, limited the Apps picker and time rankings to a few rows at first, moved backup and feed estimate actions into details, and put today’s goal first in Progress.
- Passed TypeScript and all six model tests. Verified the timer, goals, video logging, and history controls in Chromium. Checked the expanded states, captured all four phone layouts with example data, and signature-verified the rebuilt Android APK.

## Visual refinement

- Started simplifying the shared screens with a warm neutral palette, fewer separate card surfaces, and more direct copy. Pip and the focus activity remain prominent.
- Redrew the focus dial, removed repeated banners and tinted metric cards, grouped secondary content with dividers, and reduced the navigation to one selected-state accent.
- Checked the visual hierarchy on mobile and desktop and passed the shared workflow smoke tests for timer restoration, earned XP, video logging, goal settings, and clearing history.
- Captured the final phone and desktop previews, passed TypeScript and all six automated tests, and rebuilt and signature-verified the Android APK.
- Captured an overview and full-length images of all four screens using the Android layout with example data.

## Reinstall-safe backups

- Started an opt-in Android backup in a user-selected shared device folder. The design covers history, settings, and finished progress, with explicit restore after reinstall.
- Added the folder chooser, automatic and manual backup updates, restore preview, and two checksum-verified backup slots. Added a regression test for round-tripping saved progress and settings without resuming an old timer. All six TypeScript tests passed.
- Built and signature-verified the Android APK. The shared timer, progress, manual logging, and clear-history browser smoke checks still pass.
- Verified a real reinstall on isolated Android 15. Linked `Documents/BrainGain`, logged seven Reels, and confirmed the new count reached a shared backup without tapping Back up now. Uninstalled the test app, confirmed the files survived, reinstalled, reselected the same folder, and restored the count in Insights.

## Logo refresh

- Replaced the reticle concept with a simplified Pip face, coral gills, and a small gold star. The header, favicon, and launcher share the same mark.
- Verified the header and favicon in Chromium, checked adaptive icon padding, and passed TypeScript and all five automated tests. The rebuilt Android APK contains the new header and launcher assets and passed signature verification.

## Color and usability refresh

- Started a brighter shared interface with Pip, an original axolotl mascot. The refresh covers the timer, progress, app permission setup, and insights.
- Added color-coded navigation and rewards, a five-minute focus preset, clearer next-level progress, and quicker access to blocking setup and manual video logging. TypeScript and all five domain tests passed.
- Checked the updated interface in Chromium at 320, 390, 820, and 1440 pixels. Verified the mascot loaded, desktop tabs had separate click targets, the short preset worked, session completion produced the first badge and updated XP, video logging was reachable near the top, and history clearing preserved goal settings.
- Checked the primary button and body text against the tinted surfaces. The sampled combinations ranged from 5.31:1 to 7.02:1.
- Exported the updated web preview and assembled the final ARM64 and x86-64 Android APK. Android package signature verification passed. The refreshed UI flows were verified in Chromium.

| Workstream | Status | Latest update |
| --- | --- | --- |
| Product and implementation docs | Complete | Wrote the PRD and engineering plan before application code, then reconciled the platform scope, API, permission disclosures, storage, and reward rules with the source. |
| React Native app | Implemented | Four responsive screens cover sessions, eligible app selection, activity insights, and rewards. Added local fonts and an original launcher icon. |
| Android integration | Built | Expo autolinking and Gradle Kotlin compilation passed. A standalone QA APK built for ARM64 and x86-64 with the JavaScript bundle embedded. |
| Verification | MVP smoke checks passed | TypeScript, five domain tests, a static web export, Chromium mobile and desktop flows, and Android 15 blocking and usage reporting passed. Live feed-estimate calibration remains open. |

## December 2, 2026

- Confirmed the workspace contains a Git repository with no application scaffold.
- Started three Sol workstreams for documentation, Android integration, and the React Native interface.
- Chose a local-first Expo app with a custom Android build for device features and a timer experience on iOS and web.
- Drafted the required product and engineering documents before scaffolding the application. Separated manual counts from opt-in estimates and limited the Android app picker to eligible launcher apps.
- Added a deadline-driven timer, persisted selections and settings, reward calculations, and manual entries to the TypeScript application layer.
- Passed browser checks for a timer surviving reload, deadline completion, XP credit, early cancellation without XP, goal changes, logging Reels, and clearing activity while preserving the goal.
- Restricted automatic feed estimates to opt-in Android sensing. Retained totals remain visible while sensing is paused and can be cleared independently of Android's usage records.
- The first Android assembly reached React Native C++ compilation and hit Windows Ninja's 260-character path limit. Added a Windows-only CMake setting through Expo prebuild and started a rebuild.
- Confirmed the Windows fix shortens generated C++ paths. The merged manifest contains the focus service and Usage Access permission, disables backup, and omits external storage and overlay permissions.
- Built and verified the signed preview APK for ARM64 phones and x86-64 emulators. Installed it on a fresh Android 15 emulator and confirmed timer-only startup and installed app discovery.
- Confirmed the app-blocking disclosure opens Android Accessibility settings. Enabled the service on the test emulator, selected Chrome, and started a protected session. Chrome was redirected to Android Home, YouTube could open, and Chrome opened again after early cancellation.
- Granted Usage Access on the test emulator and confirmed Android recorded YouTube and Chrome foreground time in Insights.
- Inspected the Android feed-estimate disclosure. The emulator had unstable Android system services during live playback checks, so this run does not establish estimate accuracy. Instagram was absent from the test image.
- Shortened the mobile metric label and kept the original session mode in UI state so loss of Android protection can be shown during the running timer.
- Rebuilt both the web export and Android preview APK after the UI refinements. The final web smoke suite and APK signature check passed. The final APK launch retry was blocked by Android system services in the emulator restarting. The previous preview APK supplied the successful device smoke results for the unchanged native implementation.

## Remaining release verification

- Measure observed Reels and Shorts on supported live app versions and compare against a hand-counted sample. Repeat with ordinary app scrolling, rapid swipes, and layout variations. Keep estimates labeled experimental until these checks pass.
- Repeat blocking and timing checks on physical Android devices and across manufacturer battery settings. Cover deadline release, permission revocation, reboot, multi-window use, and launcher, notification, and deep-link entry points.
- Run the shared timer, manual log, and rewards flows on iOS hardware. Native iOS Screen Time integration and store review are follow-up phases described in the implementation plan.
