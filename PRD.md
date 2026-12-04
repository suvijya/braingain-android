# BrainGain product requirements

**Status** — MVP specification

**Last updated** — 2026-12-04

**Related documents** — [Implementation plan](IMPLEMENTATION.md) and [progress log](PROGRESS.md)

## 1. Product purpose

BrainGain helps people protect time for a task and understand when scrolling is taking more time than they intended. A person picks the apps they want to avoid, starts a timed focus session, and receives an intervention if they try to open one of those apps on a supported Android device. Afterwards, BrainGain reports completed focus time, available app usage, and short-form activity with its measurement source.

Use neutral language such as “Time in YouTube,” “Estimated Shorts viewed,” and “Your focus streak.” The app should never infer that all time in a selected app was wasted. A device can observe app time or certain feed transitions. The owner knows whether those minutes served their goals.

## 2. Audience and jobs

| Audience | Situation | Desired outcome |
| --- | --- | --- |
| Student | Repeatedly opens social apps while studying | Block selected distractions for one study interval while keeping essential apps accessible |
| Knowledge worker | Switches between work and entertainment during a task | Start protection quickly, confirm that it is active, and finish with an honest record |
| Habit tracker | Wants evidence about short-form video use | See app time and available Reels and Shorts totals, including where measurements are incomplete |
| Permission-conscious user | Prefers to keep activity private or uses a platform without native integration | Use an offline timer, manual logs, and rewards without enabling monitoring |

The MVP is a self-directed consumer tool for the device owner. Remote administration, workplace monitoring, parental supervision, shared reports, and public leaderboards are outside its scope.

## 3. Outcomes and success criteria

| Outcome | Acceptance evidence | Proposed pilot target |
| --- | --- | --- |
| Start a planned focus session quickly | Tester can choose a duration, select apps where supported, and find the start control unaided | A first session in under two minutes, a repeat session in under 15 seconds |
| Intervene on selected distractions | Real Android test opens each opted-in app from a launcher, deep link or notification while a supported lock is active | At least 90% of validated attempts return to Home within two seconds on reference devices |
| Explain app-use data | Tester distinguishes Android app time, detected feed impressions, and manual entries | At least four of five usability participants categorize all three correctly |
| Reward useful behavior | A completed session grants its reward exactly once and an early exit never grants the completion reward | All completion, retry and resume scenarios pass |
| Respect consent | Fresh install collects no opted-in device activity. Revocation stops the corresponding live feature. Clear history deletes BrainGain's focus and feed records | All supported permission and deletion scenarios pass |

Pilot targets are release validation goals. The MVP does not need a telemetry backend to measure them. Use consented usability testing and explicitly documented device runs.

## 4. MVP scope and platform availability

F-Droid is the planned public Android distribution channel. The catalog listing must explain why Usage Access and the optional Accessibility service are requested, how the user can stop automatic counting, and why counts for Reels and Shorts are estimates. The timer and manual logging remain usable before enabling either Android permission. The release keeps package ID `com.braingain.focus`, and the migration instructions explain how to restore a local backup when switching from a development-signed preview.

| Feature | Android development build | Expo Go, web preview and initial iOS build |
| --- | --- | --- |
| Focus timer, history, XP and streak | Available | Available, subject to the host's storage and lifecycle behavior |
| Select installed apps for blocking | Available when the Android module can enumerate eligible apps | System blocking unavailable. Use the timer without a lock |
| Timed app lock | Available when the user has enabled the Android focus service, with operating-system limits | Unavailable |
| Foreground time by app | Available with Android Usage Access | Unavailable |
| Automatic Reels and Shorts estimates | Experimental when explicitly enabled and a compatible feed is detectable | Unavailable |
| Manual Reels and Shorts log | Available without device monitoring | Available without device monitoring |

A development build enables custom native code. Expo Go is useful for inspecting the interface and manual mode. [Expo development builds](https://docs.expo.dev/develop/development-builds/faq/)

Android's public usage API reports package/activity events and time data. Those events do not identify individual videos. Reels and Shorts estimates require an independently consented feed signal. Unsupported layouts, app updates, language differences, and monitoring gaps reduce coverage. [Android UsageStatsManager](https://developer.android.com/reference/android/app/usage/UsageStatsManager)

iOS native shielding is a future increment using individual Family Controls authorization, Managed Settings, and Device Activity. The Apple Developer Account Holder must obtain the distribution entitlement for the app and any participating Screen Time extensions. No iOS cross-app feed counting is committed. [Individual authorization](https://developer.apple.com/videos/play/wwdc2022/110336/), [Apple distribution entitlement](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement)

## 5. Primary user journeys

### First focus session

1. On first launch, estimate how much scrolling time you wish you’d spent differently and see what that adds up to over a week. Support a low-use or unsure answer. Ask why the user came to BrainGain, then suggest a first session length and daily goal they can adjust. Show a summary before saving. Offer Skip setup and, on compatible Android builds, Restore a backup.
2. Open the timer at the saved session length. Permission setup is available from the relevant feature.
3. On Android, choose from visible launchable apps. Common distractions should be easy to find. BrainGain and essential system surfaces remain reachable.
4. Review selected apps and whether protection is available before starting.
5. Start one session. A visible countdown, end time and stop action communicate what will happen.
6. When a selected app is opened during a supported session, Android returns to Home and BrainGain briefly explains the interruption.
7. Finish the interval and see reward and focus history update once.

### Understand browsing habits

1. Open Insights and see the current local reporting period and data availability.
2. If desired, enable Android Usage Access after reading what package activity BrainGain reads and how it is used.
3. Review per-app foreground time and identify where attention goes. When a historical comparison is unavailable, show the data state.
4. Optionally enable experimental short-form counting on supported Android builds. The disclosure explains the feed signal, limitations, and how to turn it off.
5. Add a manual count for a specific platform independently of detection. Show its source and avoid combining it silently with overlapping estimates.
6. Use the time breakdown to decide which apps to select for the next session.

### Return the next day

1. Reopen the previously saved configuration and today’s focus progress.
2. Verify whether device-level permission changed while BrainGain was closed.
3. Start again with the saved selection and preferred duration.
4. See streak or level progress when a session qualifies, with a clear rule describing what earns credit.

## 6. Functional requirements

### FR-01 — Onboarding and permissions

- Start in a fully usable timer mode. Request Android settings access only when the user enables a related feature.
- Explain Usage Access and the Android focus service independently. If optional feed sensing shares the same Android service, give it a separate in-app control and disclose the capability before Android settings opens.
- Each disclosure identifies observed signals, purposes, local storage, whether a network is involved, and how to revoke consent. A positive action opens Android Settings.
- Recheck system state on foreground return. Declining permissions, dismissing the prompt, and unavailable settings are valid states.
- Show status as enabled, setup needed, disabled, unavailable, or temporarily unreadable as appropriate. Do not present session protection as active while native activation failed.

### FR-02 — App selection

- Android displays a scoped list of installed launchable apps the device exposes to BrainGain. Support selecting and deselecting multiple packages before a session.
- Identify apps by package identifier. Display their installed launcher names and icons in Apps, with a generic icon when Android cannot supply one. Use the installed icons in Insights when available.
- Detect installed apps on startup and on return to BrainGain. Show the number of eligible apps and offer a refresh control in Apps settings. App discovery works before the user grants blocking or Usage Access permissions.
- Keep the selection across launches and let the user remove an app that is no longer installed or eligible. An active session uses a snapshot of its package list. Changes to the editable selection apply when the next session starts.
- Exclude BrainGain, launcher, system settings, system UI, and essential calling/emergency surfaces from the blocking set. The user must retain access to Android permission settings, system navigation and service removal.
- A selection of zero apps is valid for a timer-only session. Provide a clear treatment for platforms without app selection or locking.

### FR-03 — Focus timer

- Provide reasonable duration presets, including a short interval, a standard 25-minute interval and a longer interval. Validate durations at the application boundary.
- Allow one active session. Persist its ID, timestamps, planned duration and, where applicable, the app snapshot used to activate a lock.
- Derive the countdown from the session deadline. Reconcile on foreground and restore the session after app reload. Expired sessions no longer enforce a lock.
- Require an explicit stop action for early exit. Store completed sessions for history and rewards. Ending early clears the timer without a completed session.
- A paused timer, recurring schedules, daily app limits, and remote controls are future scope.

### FR-04 — Android app interruption

- When the user deliberately enables protection, opening a verified selected app within the interval returns to Android Home. Show a brief BrainGain message explaining that the focus session caused the interruption.
- Preserve Android navigation and the ability to disable the service. Missing permission, a disconnected service, or a failed redirect leaves the device usable.
- Unselected apps remain available. Interruption stops with the lock deadline or when the owner ends the session.
- “App lock” describes a reversible self-control mechanism. It is not a device-owner policy, parental control, or security boundary. Split screen, picture-in-picture, profiles, vendor behavior, app force stop, and changes to accessibility state can limit it.

### FR-05 — App usage and Insights

- With Android Usage Access, report supported package foreground time for a bounded reporting window, with app names and durations. Display usage units consistently and use the person’s local day boundary.
- Show a total or ranking for the exact scope represented, such as “Tracked apps” if package visibility filters the result.
- A true measured zero, unavailable data, a loading state, and an error are distinct. Avoid presenting an empty graph as zero usage when permission was denied or the OS had no data.
- Use per-app observed foreground time to rank apps. If multiple visible apps can accrue time concurrently, the sum of per-app times represents the combined measured time from those apps.
- Keep time in an entire app distinct from time in a particular short-form feed. Do not estimate a per-feed count by dividing app time by an assumed clip duration.
- Give context using observed behavior rather than assigning a moral score. If reliable prior-period denominators are missing, omit comparisons.

### FR-06 — Short-form counts

- Support manual logging of Instagram Reels and YouTube Shorts by positive whole count. Entries add to the platform's user-reported total for the current local day.
- Only count automatic feed impressions on supported Android surfaces using affirmative opt-in and a conservative structural indicator. A counter measures impressions observed by the app. It cannot establish that a video was fully watched.
- Keep manual and automatic numbers labeled. Exclude long-form video, home feed scroll, messages, search and comments. Never default unknown coverage to zero.
- Opening a confirmed feed can register its first impression. Repeated callbacks must not inflate it. When the user revisits a clip, the product may count another view impression and should document that behavior.
- Encountering an unsupported layout should suppress new estimates from that layout. Never read captions, usernames, messages, screenshots, audio, video or network traffic for counting.

### FR-07 — Gamification

- Give two XP per completed focus minute and advance a level every 100 XP. Show progress towards the next level.
- Completion rewards are earned by finishing a planned session, independent of optional permissions. Never award XP for viewing content, granting access, attempting a blocked app, or ending early.
- Update a daily streak using distinct local calendar dates with a completed session. Include a streak through yesterday when the user has yet to finish a session today. Show zero for a fresh install and allow a streak to lapse without shame language or punishment.
- Expose accumulated focus minutes, completed sessions, level progress and earned badges. Persist records across normal restarts and avoid double-crediting the same session during reconciliation.
- Show progress towards a configurable daily focus goal, which defaults to 50 minutes.
- Avoid social pressure, random rewards and artificial friction to retain use.

### FR-08 — Privacy and settings

- Provide settings that explain current data sources and open revocation controls where available.
- Clear history is available between sessions. It deletes completed focus records and their derived rewards, manual entries, and native short-form estimates. Explain that it preserves preferences and app selections and leaves Android's system-owned usage history under Android control.
- Android users can link a local folder to keep a backup through an uninstall. Update the backup after history or settings change and when BrainGain returns to the foreground. After reinstall, reconnect the same folder and confirm restore. Keep permissions and live sessions out of the backup and explain that clearing a linked history also updates its backup.
- Avoid asking for an account, installing ad or tracking SDKs, or sending collected activity to a server. Device-level backup and Android app transfer require explicit implementation review before production privacy claims.
- Turning off feed estimates stops new counting. Revoking Usage Access stops new device queries. Stopping a lock or losing service capability stops its app interruption.
- Confirm before deleting history and explain which records will be cleared.

## 7. UX and accessibility

- Use Focus, Apps, Insights and Progress tabs. Keep permissions close to their features and the primary focus action within reach. Use native interactions, safe-area-aware layout and scrolling for small devices and large text.
- Center the countdown, presets, and session action on Focus. On mobile, use the screen’s own heading and the bottom tabs for navigation. Show the goal and streak in Progress.
- Keep app selection, video logging, and today’s goal visible on their respective tabs. Let people open backup, tracking settings, weekly history, and badges when they need them. Show backup and tracking status in the collapsed rows.
- Give each tab one primary task. Make a short session easy to start and show the focus minutes and XP earned when a session completes. Use Pip and color to recognize progress while keeping the next action visible.
- Use a warm brown background and reserve yellow for primary actions, selections, and progress. Give each onboarding screen one prompt and a fixed primary action. Use Pip on the welcome screen and simple rows for the questions and plan. Highlight the weekly scrolling estimate in text with a brief fade. Respect reduced motion and keep Skip setup available throughout.
- Verify color contrast, screen-reader labels and states, platform back navigation, minimum hit targets, and meaningful focus order.
- Progress visuals need values and labels so the same information is available without color or animation. Respect reduced motion where motion is present.
- Use an original mascot, Pip the axolotl, to encourage focus and celebrate progress. Show the daily quest, XP remaining to the next level, and each badge's earned state. Offer a five-minute preset, keep Android permission setup near the top of the app picker until ready, and place manual video logging above the detailed insights.
- Provide empty states tied to real actions. Synthetic preview data, if supplied for internal testing, must be overtly labeled and isolated from user history.
- Attribute the Home interruption to BrainGain. Show the selection count and the end of the interval on the focus screen. The Apps tab shows which apps are selected.

## 8. Release acceptance matrix

| ID | Acceptance scenario |
| --- | --- |
| A01 | Fresh install starts a permission-free timer, completes it, and shows one credited session after restart |
| A02 | Opening a selected app during an active Android lock returns to Home and shows a brief BrainGain message |
| A03 | Opening an unselected app, system Settings, dialer, or the launcher remains possible |
| A04 | Ending or expiring a session permits the selected app to open normally |
| A05 | Revoking the Android service during a session leaves a working timer and reflects protection loss on return |
| A06 | Android Usage Access off shows an unavailable state. After access is enabled, controlled app switching produces plausible ranked durations |
| A07 | Logging 12 Shorts and 7 Reels creates platform-specific manual totals and clearly identifies them |
| A08 | While automatic estimation is opted out, activity in supported apps adds no automatic counts |
| A09 | Experimental detection passes device fixtures for real feed entry and distinct impressions, ordinary feed scrolling, comments, and duplicate callbacks |
| A10 | No capability claims or fabricated activity appear when using Expo Go, initial iOS or web |
| A11 | Completing across midnight credits the session exactly once using the documented completion day |
| A12 | Clear history removes stored focus and short-form records, retains preferences and selections, and leaves system usage intact |

Native blocking and observed short-form support require device evidence. A JavaScript bundle or Kotlin compile is useful build evidence on its own and cannot substitute for those cases.

## 9. Reporting language

| Data displayed | What a person can conclude | Example |
| --- | --- | --- |
| Focus minutes | The timer completed according to BrainGain's session history | “25 minutes of focus today” |
| Foreground app time | Android reported roughly that much foreground activity within the displayed app and period | “YouTube · 42 min” |
| Estimated impressions | BrainGain counted eligible feed transitions while automatic counting was enabled and the layout was observable | “Estimated Shorts · 8” |
| Manual count | The person entered that many clips for the platform and reporting day | “Manually logged Shorts · 12” |
| Unavailable reporting | The platform, permission, layout or current query cannot produce a reliable value | “Enable Android Usage Access to see app time” |

When both short-form sources are present, show both names and values. The reports can overlap. The same day can contain an Android YouTube duration, an estimated Shorts count, and a separate manually logged Shorts count.

## 10. Rollout sequence

1. **Application foundation** — React Native shell, session persistence, manual logs, progression, and platform-aware states.
2. **Android integration** — Installed app selection, local intervention, app foreground time, and optional experimental estimates. Run on supported phones and verify consent and recovery.
3. **Public Android beta** — Satisfy current Play policy declarations, check device behavior and battery, and publish a privacy policy that reflects the final build. Disable or remove automatic estimation from the distribution build if its evidence or policy review is insufficient.
4. **iOS shielding** — Apply for Family Controls distribution approval and validate self-authorization, opaque app tokens, shield lifecycle, extension provisioning, and applicable usage surfaces on real devices.
5. **Habit features** — Consider recurring schedules, a weekly review, retention settings and personal goals after the core use cases work reliably.

## 11. Open product decisions

| Topic | MVP decision | Revisit when |
| --- | --- | --- |
| Platform parity | Android is the native-device priority. Manual focus and progression are cross-platform | iOS entitlement and on-device design are verified |
| Exact clips watched | Report manual totals and eligible automatic impressions with source labels | A legitimate, supported source with stronger measurement becomes available |
| Monetization | No paywall, ads or external analytics in the MVP | Pilot users demonstrate repeat value |
| User data retention | Store only local records necessary for the interface. Bound automatic history and offer a visible clear-history action | Pilot clarifies which lookback periods people use |
| Distribution | Local build and testing first, followed by policy and device release gates | Signing, declarations, review and release channel are ready |

## 12. External dependencies

- Google Play requires accurate accessibility declarations for the use case, prominent disclosure and affirmative consent for apps outside disability support, and narrower APIs where possible. Keep the application eligible to be disabled or uninstalled by the owner. [Google Play Accessibility API policy](https://support.google.com/googleplay/android-developer/answer/16558241?hl=en)
- Android package visibility filters installed apps. Use scoped declarations corresponding to actual picker needs. [Android package visibility](https://developer.android.com/training/package-visibility/declaring)
- Apple reviews the Family Controls entitlement request independently of app implementation. [Apple Developer documentation](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement)
