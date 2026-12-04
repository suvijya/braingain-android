# BrainGain implementation plan

**Status** — MVP architecture and verification plan

**Last updated** — 2026-12-04

**Related documents** — [Product requirements](PRD.md) and [progress log](PROGRESS.md)

## 1. Delivery architecture

Build one Expo SDK 58 React Native application in TypeScript with a local Kotlin Expo module for Android. The Focus, Apps, Insights and Progress tabs share the same application state. Android's system services provide installed-app discovery, access state, app usage, and app interruption. iOS and web support the shared timer, manual logging and rewards experience. Exact Expo and React Native versions and the supported Node version come from `package.json` and its lockfile.

The shared interface uses theme tokens in `src/ui/theme.ts` and bundles the original Pip illustration at `assets/pip.png`. Cocoa defines the main surfaces. Muted yellow marks primary buttons, active tabs, selected values, and progress. Focus centers the countdown, duration presets, and session action. On compact displays each tab starts with its own heading and navigation sits at the bottom. On wide displays the header holds the brand and navigation. Apps groups backup and maintenance controls together. Insights holds permissions and automatic estimates under Activity settings. Progress holds the goal, streak, and rewards.

When a new completed session is saved, the state hook derives its focus minutes and XP from the same calculation as Progress. The UI presents this result in a dismissible card with Pip. Early cancellation shows a plain status message. The shorter preset, direct labels, and visible completion feedback draw on Duolingo’s guidance on simplifying its core tabs, lowering the effort to start, and celebrating milestones. [Core tabs design](https://blog.duolingo.com/core-tabs-redesign/) · [Daily quests](https://blog.duolingo.com/time-spent-learning-well/) · [Milestone feedback](https://blog.duolingo.com/streak-milestone-design-animation/)

### First-launch setup

After a successful local storage read, an absent state record opens the six-step flow in `src/ui/Onboarding.tsx`. A returning user with a saved record goes directly to Focus. The scrolling question uses a self-reported daily estimate to calculate a weekly projection and asks what the user put off. That answer is transient. The purpose answer supplies suggested timer and goal values. Only the final timer and goal values are stored. Skip persists default settings through the same transaction, and the backup action opens the existing Android folder chooser. A failed save leaves setup open with a retry message.

Onboarding uses a narrow column, a thin progress line, and a fixed footer for Back and the primary action. The content scrolls on small displays. The weekly estimate fades in briefly using an opacity animation and is announced through a polite live region. Reduced motion shows the estimate immediately. [React Native Animated](https://reactnative.dev/docs/animated) · [Reduced motion events](https://reactnative.dev/docs/accessibilityinfo)

### Reinstall-safe Android backups

Apps → Backup and settings → Local backup → Choose backup folder launches Android’s Storage Access Framework tree picker. The folder must belong to Android’s local storage provider. The app saves a persistent read/write grant for the selected folder and needs a new grant after reinstalling. The folder and backup files are outside the private app directory. Choose or create `Documents/BrainGain` and select that same folder to restore. [Android shared documents](https://developer.android.com/training/data-storage/shared/documents-files)

BrainGain writes portable app state after a saved change and refreshes the archive on foreground and on request. The archive includes completed sessions, manual Reels and Shorts counts, goals, duration settings, app choices, and the remaining on-device automatic estimate buckets. XP and badges are recalculated from completed sessions. Active sessions, Android usage events, Android permissions, and the feed estimate opt-in are outside the archive. New automatic estimates recorded in other apps are included when BrainGain next opens or when Back up now runs. Restore drops estimate buckets outside their existing 30-day window.

The app alternates between `BrainGain-backup-a.json` and `BrainGain-backup-b.json`. Each file includes a version, save time, sequence, and SHA-256 integrity checksum. It verifies the new file after writing and can recover from one damaged copy. The files are human-readable through the local folder. Folder selection reads an existing backup before writing anything. Restore validates the payload, previews the time and session count, and replaces the app’s current records only after confirmation. A restore failure keeps the selected archive available for retry. Clearing history refreshes a linked archive and removes its previous copy. Disconnecting leaves the files in place. A failed archive write leaves the app's working data intact and shows a retry state.

The header and web favicon use `assets/favicon.png`. The companion launcher exports in `assets/icon.png` and `assets/adaptive-icon.png` use the same simplified Pip mark. The adaptive foreground keeps the face, gills, and star inside the area visible under round masks.

The built-in ImageGen request that produced Pip used the following wording.

> Use case: illustration-story. Create one original mascot cutout for the BrainGain focus app, named Pip. A friendly small lavender axolotl with three clearly visible coral-pink external gill fronds on each side, sleepy happy eyes and a confident smile, rounded compact silhouette, cream belly, wearing a sunny orange wrist sweatband and holding a single small four-point yellow star like a game reward. Pose lively and upright, full body centered, clear at thumbnail scale. Premium modern editorial sticker illustration, thick deep plum contours, flatter saturated lavender and coral fills, subtle print-like shading, warm and tactile. Genuine transparent background, centered single isolated character generous breathing room, no ground shadow, no white sticker border, no words, no logo, no extra panels. Distinct from existing game or language-app mascots.

| Layer | Owns | Boundary |
| --- | --- | --- |
| React Native interface | Focus countdown, app selection, Insights, progression, disclosures, confirmation and errors | Calls feature-specific adapters, synchronizes on foreground, leaves unsupported controls clearly labeled |
| TypeScript domain and persistence | Immutable session history, reward calculations, settings, deadlines, manual short-form entries | Stores a versioned app document in AsyncStorage. Replays records deterministically |
| Android Expo bridge | Module registration, typed method contract, query/command execution, mapping between Kotlin and JavaScript | Exposes minimum aggregate results and permission state |
| Android focus service | Observe eligible package transitions and redirect selected launches while a valid lock is active | Operates independently of React Native background execution |
| Android usage reader | Bounded, permission-gated foreground usage query | Returns native data on demand without persisting raw event timelines |
| Android short-form classifier | Optional structural event classification, duplicate suppression, local aggregate counts | Operates only for supported apps with affirmative opt-in. Never persists source events or reads screen content text |

Expo autolinking discovers the local module under `modules/brain-gain/`. Its `expo-module.config.json` declares the Android module entry point. A native Android build is required to exercise it. The platform-neutral timer uses the same TypeScript entry point in web and native builds. [Expo autolinking](https://docs.expo.dev/modules/autolinking/), [Expo development build FAQ](https://docs.expo.dev/develop/development-builds/faq/)

The root Expo entry registers the application. `src/model/useFocusApp.ts` coordinates persistence, Android capabilities and UI state, with pure session and reward calculations in `src/model/focus.ts`. `src/model/device.ts` is the bridge adapter. `src/ui/FocusApp.tsx` owns navigation and disclosures and composes the tab screens. Kotlin services, stores and classifiers live under the local Android module.

### F-Droid distribution

Generate Android from a clean checkout with the lockfile and a pinned Expo bare template. Build with production dependencies and produce an unsigned APK for F-Droid to sign. The development-signed preview can be built separately for device testing. Keep the listing text and screenshots in the versioned Fastlane metadata directory. The [build guide](fdroid/README.md) covers tool versions, package and manifest checks, and the migration from previews. Record scanner and build results in `PROGRESS.md` before requesting inclusion.

## 2. TypeScript–Android contract

The local module is registered as `BrainGain`. Use an optional module lookup so iOS, web, and Expo Go enter the capability fallback when the module is absent. All native timestamps are integer Unix epoch milliseconds. Range queries use half-open intervals. Label functions and permission actions should remain safe if no Android activity is attached.

| Method | Result | Invariants |
| --- | --- | --- |
| `getStatus()` | `{usageAccess, accessibilityEnabled, accessibilityReady, shortFormTracking, activeSession}` | Permission enabled and service ready are separate. `activeSession` is null or `{id, startedAt, endsAt, packages}` |
| `listApps()` | Array of `{packageName, label}` | Returns visible, eligible launchable apps for the current personal device/profile. Package is the stable key |
| `getAppIcon(packageName)` | PNG data URI or null | Loads the resolved Android launcher icon for a rendered package on demand |
| `openUsageAccessSettings()` | Opens Android permission settings where available | Re-read status after settings returns. Completion of this call does not grant access |
| `openAccessibilitySettings()` | Opens Android accessibility settings where available | Gate the call behind the matching disclosure |
| `getUsage(startAt, endAt)` | Array of `{packageName, label, durationMs}` | Require Usage Access and a bounded interval. Never return raw Android usage events across the bridge |
| `getShortForm(startAt, endAt)` | Array of `{packageName, estimatedCount}` | Return local impression aggregates without clip identity |
| `startSession(id, startedAt, endsAt, packages)` | Boolean activation acknowledgment | Confirm service readiness, deadline validity and package eligibility. Treat false as unprotected |
| `endSession(id)` | Boolean stop acknowledgment | End the matching lock. A stale ID cannot stop a newer session |
| `setShortFormTracking(enabled)` | Updates the persisted opt-in | Disable observation promptly on false. Before true require the in-app disclosure and affirmative action |
| `clearShortFormHistory()` | Deletes native short-form aggregates | Preserve OS-owned usage history. Ensure queued or later callbacks cannot recreate pre-reset data |

Validate native arguments independently of JavaScript. Limit durations, trim duplicate packages and intersect with the eligibility set. Catch and surface command failures at the adapter boundary so an underlying OS failure cannot leave the UI asserting protection. Corresponding build tests should verify module name, presence, and the full native method surface.

| Reported state | Timer behavior | Android UI behavior |
| --- | --- | --- |
| Module missing | Timer and local history available | Hide system setup actions. Describe device reporting and protection as unavailable |
| Service disabled | Timer available | Offer disclosure and system setup before any selected app can be interrupted |
| Service enabled and disconnected | Timer available. If already running, mark it unprotected | Explain that protection is still unavailable |
| Service ready, no packages selected | Timer available | Show the app picker when the user wants protection |
| Service ready, native activation acknowledged | Timer and native lock share the same session ID and deadline | Show protection active |
| Usage Access denied or revoked | Timer and service state are independent | Display setup or unavailable for usage figures |
| Feed estimation disabled | Timer and app usage unaffected | Keep new manual entries available and stop processing feed events |

## 3. Session lifecycle and race handling

1. On hydration, load and validate the app document. Derive the current timer from the persisted deadline, and reconcile the native active session when the bridge is present.
2. On start, create one stable ID, a validated intended duration, the start and end timestamps, and a durable active record. Snapshot selected packages. Show protection only if the bound native session matches the saved ID. If activation fails, explain the failure and offer an explicit timer-only session.
3. Update visible remaining time from `max(0, endsAt - now)`. Tick only while useful to the interface and refresh on application foreground. Do not increment elapsed seconds from callback count.
4. On explicit early exit, stop the matching active lock and clear the persisted active timer. On expiry, persist completion using the deadline as its logical completion time. Do not grant a second reward if foreground reconciliation and the live tick both run.
5. On process restart, compare the native active ID with the stored timer ID before displaying protection. Native protections must independently expire if JavaScript never resumes. Exercise orphaned-native-state recovery in device testing before distribution.
6. If settings are revoked or the service disconnects mid-session, show the loss of protection and keep the timer working. Re-enabling service should not silently revive a previously ended lock.

For native enforcement, use a monotonic elapsed-clock deadline during the original boot and a bounded wall-clock expiry for reconciliation. Fail open if reboot or unreliable state is detected. Expired or invalid session state must stop subsequent redirects. [Android SystemClock](https://developer.android.com/reference/android/os/SystemClock)

| Failure | Expected behavior |
| --- | --- |
| Two start taps | First accepted transition owns the active ID |
| Stop races expiry | One terminal outcome, with deadline used to decide an already completed timer |
| App goes to background | React Native rendering can suspend. The Android service still checks a bounded active session |
| App process dies | Restore local timer state or safely close it. The native side treats any invalid record as inactive |
| Device reboots | Native protection fails open. App can reconcile timer history with its own record |
| System time changes | Native enforcement remains bounded by equivalent monotonic expiry on the same boot where supported |
| Permission revoked | Existing timer continues. Missing capability and loss of protection are visible |
| Partial history deletion | Clear history between sessions. Report failure if clearing native estimates or app history fails. Preserve preferences and package selections |

## 4. Android selection and interruption

### Discovery

Declare scoped package visibility for launcher activities. Query launchable apps for the current user and filter the results. Exclude BrainGain, launcher, device settings, system surfaces and essential calling apps from native eligibility even if a JavaScript client passes them explicitly. Use the package ID for enforcement. Recheck target eligibility on activation and retain the active session's package snapshot so any selection edits apply to later starts. Existing selections that no longer resolve remain removable. [Android package visibility](https://developer.android.com/training/package-visibility/declaring)

Refresh the catalog on startup and when returning to the app. The picker also offers a manual refresh and distinguishes loading, failure, and an empty catalog. Load icons for rendered app rows through Android's package manager, rasterizing them into small transparent PNGs in memory. Missing icons use the existing fallback. App names and icons are read on the phone. [Android icon API](https://developer.android.com/reference/android/content/pm/ResolveInfo#loadIcon(android.content.pm.PackageManager))

### Permissions and binding

Use Usage Access for usage statistics and a user-enabled Android accessibility service for timely intervention. Android owns the settings switches. `accessibilityEnabled` reports the setting, while `accessibilityReady` indicates a bound service that can perform the action. Classify a true setting with a disconnected service separately, and use a narrow dynamic package filter and event set consistent with enabled features. [Android AccessibilityService reference](https://developer.android.com/reference/android/accessibilityservice/AccessibilityService)

### Interruption behavior

When a confirmed foreground window belongs to an eligible selected package and its lock is active, call the accessibility service's Home action and show a short BrainGain message with rounded remaining minutes. Preserve system navigation and permission controls. Rate-limit successive events from one observed open and discard unrelated package transitions. [Android AccessibilityService reference](https://developer.android.com/reference/android/accessibilityservice/AccessibilityService#GLOBAL_ACTION_HOME)

## 5. App usage and local reporting

Call Android's `UsageStatsManager` only after permission verification. Reconstruct foreground intervals from ordered resume, pause and device state boundaries, using an additional 24-hour lookback to identify an app already open when the requested period starts. Clamp credited intervals to the report bounds and close the foreground interval when the display becomes noninteractive or the keyguard is shown. Android history is short-lived and can be null until the active user is unlocked. [UsageStatsManager](https://developer.android.com/reference/android/app/usage/UsageStatsManager), [UsageEvents.Event](https://developer.android.com/reference/android/app/usage/UsageEvents.Event)

The UI requests today or a seven-calendar-day range including today. Construct calendar boundaries with local date arithmetic so daylight saving shifts do not change which days appear. Add up durations from the same query and scope. Android reporting follows the most recently resumed activity and filters results to launchable apps eligible for selection. Use permission state and caught errors as separate controls, and describe empty authorized results as no data observed for this period.

Keep native and manual sources independent in the report model. For example, a result of 42 foreground minutes for YouTube, eight detected Shorts impressions and 12 manually logged Shorts yields three values. The estimated and manually entered numbers can describe the same views, so the UI presents them individually.

Compare known-duration real-device scenarios to a stopwatch. Record error tolerance and discrepancies by Android version. Split screen and picture-in-picture can produce distinct lifecycle signals and should be covered in validation before claiming device-wide “screen time.”

## 6. Experimental short-form sensing

The classifier estimates video impressions for supported Instagram and YouTube layouts. It is a separate preference, off initially. It can observe transient structural identifiers and event indices exposed by supported feeds. It does not receive a platform's playback history or a proof that a clip was watched.

1. Listen only when the native opt-in is active and the foreground package matches a supported feed source.
2. Require conservative structural confirmation of the actual vertical feed surface before counting. Never turn whole-app time or an arbitrary scroll into a count.
3. Map a confirmed feed entry and subsequent stable item transition to observation candidates. Require a visible matching pager after a 900 ms dwell before crediting the candidate.
4. Ignore repeated callbacks for the same item within a feed entry, unrelated app surfaces, comments, and ordinary scroll updates that lack a confirmed transition.
5. Aggregate package counts into minute buckets in a private SQLite database. Retain up to 30 days and discard queued pre-clear writes. Keep the last confirmed structural state in memory, and clear it when leaving or disabling the feature.
6. Display “Estimated Reels” or “Estimated Shorts” with coverage copy. If an unsupported version emits no qualifying marker, render a coverage explanation and keep manual logging available.

If per-platform layouts change, stop counting until a supported signature is known. A supported-structure allowlist is preferable to broad matching. Guard against content or accessibility tree changes when navigating filtered nodes. Never inspect text, descriptions containing user content, usernames, messages, captions, clip IDs, screenshots, credentials, audio, video, or network traffic for this use case. Do not log raw nodes locally or in diagnostics. Inspecting the accessibility hierarchy requires declaration even when code handles structure alone. [Android accessibility service guide](https://developer.android.com/guide/topics/ui/accessibility/service)

## 7. Local state and rewards

Persist one versioned TypeScript app document through AsyncStorage at `@braingain/focus/v1`. Schema version 1 contains validated settings including duration, selected package identifiers and daily focus goal, the current timer where applicable, and completed session records. Manual short-form totals use local dates and platform and remain independent of automatic data. The Android service keeps the active lock and feed opt-in in private preferences, with impressions in a separate SQLite database.

Calculate level, badges, focus minutes and streak from completed records. Deduplicate by session ID. Award two XP per completed focus minute and advance a level every 100 XP. Credit all session minutes to the local day of the session deadline. Calculate streaks from consecutive completed days up to today or yesterday. Initial badges recognize the first completed session, 60 completed focus minutes, five completed sessions, and three consecutive focus days. Reward and goal logic must function without native permissions.

On decode, validate schema version and relevant fields. Failed storage reads are an explicit state. Avoid destroying a readable older snapshot until a migration succeeds. Fresh install starts with no activity. Validate numeric input used for a configurable goal, duration or manual count.

## 8. Privacy and abuse boundaries

| Data or surface | Minimum retained state | Control | Abuse or exposure mitigation |
| --- | --- | --- | --- |
| App candidate picker | Selected package identifiers | User chooses or removes targets | Filter native eligibility so modifying client state cannot select Android or BrainGain controls |
| OS usage events | No raw-event retention in BrainGain | Android Usage Access | Query only a bounded window for the local Insights screen |
| Native focus lock | ID, deadline, eligible packages, lifecycle markers | In-app stop and Android service switch | Fail open on invalid state, preserve essential apps and system controls |
| Short-form activity | Counts and minimal coarse time keys per supported source | Separate in-app opt-in and history deletion | Structural-only processing, narrow package scope, no observer on unrelated apps beyond what enforcement requires |
| App rewards | Focus history and derived display values | Clear history | No remote synchronization, advertising or external user identifier |
| Device backup | Review actual generated build rules | OS settings and package configuration | Exclude sensitive app-owned records or explicitly describe transfer behavior before release |

Activity processing is local. Keep Expo development transport and production activity telemetry as separate concerns. Inspect release build dependencies and startup behavior before making any assertion about production network traffic. The Expo config disables Android cloud backup. Review device-to-device transfer in the actual build because Android behavior can vary by API and manufacturer. [Android Auto Backup](https://developer.android.com/identity/data/autobackup)

A voluntary focus control cannot promise tamper resistance against the device owner. Cover uninstall, revocation, permission loss, expired or damaged session state, stale package data, reboot, multi-window, app update, profile switching, and service disconnect. Confirm a branded intervention cannot present as an operating-system dialog. Never configure the service as a disability support tool. Google Play distribution requires review of the actual data access, declarations, product listing, written disclosure, affirmative consent and demonstration flow. [Google Play Accessibility API policy](https://support.google.com/googleplay/android-developer/answer/16558241?hl=en)

## 9. Verification

| Layer | Acceptance work |
| --- | --- |
| Dependency and build | Reproduce dependency install from the lockfile, run TypeScript checks, export a supported preview, resolve Expo autolinking, and build Android with the pinned SDK/Gradle toolchain |
| Domain | Check timer expiry, early stop, duplicate completion, corrupted persistence, leap/daylight-time boundaries, local midnight, long background resume, no empty-history streak, and XP consistency |
| Interface | Exercise app selection, correct permission states, Insights empty/error/loading states, expiry, early exit, reset, and the fallback on a 360-pixel viewport and a larger device |
| Accessibility | Check screen-reader calls, minimum hit areas, text scale, contrast, reduced motion if relevant, permission controls, and system back gesture during a block |
| Android lock | Fresh install, disabled and bound service, one/multiple selected packages, hot launch and deep link, unselected app, service revocation while active, deadline, reboot, and emergency access |
| Android usage | Controlled foreground durations, screen off/on, midnight, revoked access, no data observed, and split-screen behavior |
| Short-form | Exercise known supported device/app versions, real feed entry, distinct clip transitions, repeated callbacks, revisit, long-form, comments, ordinary scrolling, app update, disabled tracking, and history reset |
| Privacy | Inspect bridge data, storage, backups, network traces, release logs, consent click path, and reset results |

Install with `npm ci`, run the TypeScript and domain checks with `npm run check`, launch the web preview with `npm run web`, and produce a static web bundle with `npm run export:web`. Configure the Android SDK and Java toolchain, connect a device or start an emulator, and run `npm run android` for native validation. On macOS with Xcode, run `npm run ios` to exercise the iOS fallback. Record independent evidence for dependency installation, static checks, preview bundling, Android compilation, and live device behavior in [PROGRESS.md](PROGRESS.md).

For Windows Android builds, prebuild applies a local config plugin that keeps CMake object paths short enough for Ninja to compile React Native's nested code generation output. It applies the setting to Windows builds only. Generated native projects and their build outputs stay out of source control.

To reproduce the standalone QA APK on Windows, run `npx expo prebuild --platform android`, then run `./gradlew.bat :app:assembleRelease "-PreactNativeArchitectures=arm64-v8a,x86_64"` from the generated `android` directory. The output is `android/app/build/outputs/apk/release/app-release.apk`. The generated project uses the local debug signing configuration for this preview. Store builds require the project's release signing configuration and applicable policy approvals.

For a live Android walkthrough, record the OS version, device model, installed test app versions, locale, permissions, and selected packages before testing. Start with no permissions and complete a timer-only session. Enable protection, choose a test distraction, and try a launcher open, a deep link, and a notification. Open an unselected package, stop the session, and reopen the distraction. Then grant Usage Access and compare test app durations to time recorded outside BrainGain. Finally, test ordinary scrolling and feed transitions with automatic sensing disabled, then enabled. Record actual counts and distinguish a failed test from a test the device could not exercise.

## 10. Rollout and release gates

1. **Foundation** — Complete docs and shared UI. Verify a permission-free focus session, persistence, manual feed reporting, and progression.
2. **Android implementation** — Build the local module, confirm native autolinking, and record a device rehearsal for permission behavior, interruption and aggregate measurements.
3. **Android beta** — Resolve device deltas, audit data and backup behavior, prepare listing and disclosures, and complete Play review for the actual accessibility use. Remove any experimental tracking capability from public builds where the evidence or policy outcome is incomplete.
4. **iOS follow-up** — Implement individual authorization and system activity picker using Family Controls, shields using Managed Settings, and expiry/monitoring through Device Activity and appropriate extensions. Preserve opaque selection tokens. Apply for an approved distribution entitlement for the host and all participating extensions. Do not assume an entitlement or native usage permission yields app-level feed events. [Apple Screen Time technology](https://developer.apple.com/documentation/ScreenTimeAPIDocumentation), [Individual authorization](https://developer.apple.com/videos/play/wwdc2022/110336/), [Distribution entitlement](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement)

For every work batch, append concrete changes, verification and open issues to [PROGRESS.md](PROGRESS.md). Update this plan and the PRD when a platform decision, API contract, release scope or product requirement changes.

## 11. Maintenance and failure response

| Change or fault | Evidence to collect | Product response |
| --- | --- | --- |
| New YouTube or Instagram layout | App version, locale, aggregate fixture observations, false positive scenario | Count only confirmed variants. Keep manual logging available during compatibility work |
| New Android release or OEM behavior | Launch types, service binding, system UI access, blocked package eligibility, reboot and idle traces | Maintain tested scope and adjust native behavior or mark protection degraded |
| Usage report drift | Controlled durations, reporting boundaries, visible time, lifecycle events and display rounding | Correct the source calculation or narrow the UI description |
| Storage schema update | Existing data fixture, interrupted writes, duplicate IDs, date and version behavior | Preserve readable local history through migration and document any unsupported prior schema |
| Accessibility policy change | Current official policy and the exact distribution configuration | Review scope, disclosures and declarations before submission. Keep timer and manual mode usable if a native feature must be removed |
