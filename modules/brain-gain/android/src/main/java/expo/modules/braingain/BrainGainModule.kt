package expo.modules.braingain

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BrainGainModule : Module() {
  private val context: Context
    get() = checkNotNull(appContext.reactContext).applicationContext

  override fun definition() = ModuleDefinition {
    Name("BrainGain")

    lateinit var backupFolderLauncher: AppContextActivityResultLauncher<String, Pair<Uri, Int>?>
    RegisterActivityContracts {
      backupFolderLauncher = registerForActivityResult(BackupFolderContract())
    }

    AsyncFunction("pickBackupFolder") Coroutine { ->
      backupFolderLauncher.launch("brain-gain-backup")?.let { (tree, flags) -> PhoneBackup.choose(context, tree, flags) }
    }

    AsyncFunction("getBackupStatus") { PhoneBackup.status(context) }
    AsyncFunction("initializeBackup") { uri: String, data: String -> PhoneBackup.initialize(context, uri, data) }
    AsyncFunction("restoreBackup") { uri: String, token: String ->
      PhoneBackup.restore(context, uri, token).also { FocusAccessibilityService.refresh(resetDetector = true) }
    }
    AsyncFunction("cancelBackupFolder") { uri: String -> PhoneBackup.cancel(context, uri) }
    AsyncFunction("writeBackup") { data: String -> PhoneBackup.sync(context, data) }
    AsyncFunction("disconnectBackup") { PhoneBackup.disconnect(context) }

    AsyncFunction("getStatus") {
      val app = context
      ShortFormStore.pruneOnForeground(app)
      val enabled = FocusAccessibilityService.isEnabled(app)
      val ready = enabled && FocusAccessibilityService.isReady
      if (!enabled) FocusStore.revoke(app)
      mapOf(
        "usageAccess" to AppUsage.hasAccess(app),
        "accessibilityEnabled" to enabled,
        "accessibilityReady" to ready,
        "shortFormTracking" to ShortFormStore.enabled(app),
        "activeSession" to if (ready) FocusStore.current(app)?.toMap() else null
      )
    }

    AsyncFunction("openUsageAccessSettings") {
      openSettings(Settings.ACTION_USAGE_ACCESS_SETTINGS)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("openAccessibilitySettings") {
      openSettings(Settings.ACTION_ACCESSIBILITY_SETTINGS)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("listApps") {
      AppCatalog.selectableLabels(context).map { (packageName, label) ->
        mapOf("packageName" to packageName, "label" to label)
      }
    }

    AsyncFunction("getAppIcon") { packageName: String ->
      AppCatalog.icon(context, packageName)
    }

    AsyncFunction("getUsage") { startAt: Double, endAt: Double ->
      AppUsage.totals(context, startAt.toLong(), endAt.toLong())
    }

    AsyncFunction("getShortForm") { startAt: Double, endAt: Double ->
      ShortFormStore.totals(context, startAt.toLong(), endAt.toLong())
    }

    AsyncFunction("setShortFormTracking") { enabled: Boolean ->
      ShortFormStore.setEnabled(context, enabled)
      FocusAccessibilityService.refresh(resetDetector = true)
    }

    AsyncFunction("clearShortFormHistory") {
      PhoneBackup.markHistoryCleared(context)
      ShortFormStore.clear(context)
      FocusAccessibilityService.refresh(resetDetector = true)
    }

    AsyncFunction("startSession") { id: String, startedAt: Double, endsAt: Double, packages: List<String> ->
      val app = context
      val requested = packages.toSet()
      val started = FocusAccessibilityService.isReady && FocusAccessibilityService.isEnabled(app) &&
        requested.size in 1..200 && AppCatalog.selectableLabels(app).keys.containsAll(requested) &&
        FocusStore.start(app, id, startedAt.toLong(), endsAt.toLong(), requested)
      if (started) {
        if (!FocusAccessibilityService.isReady || !FocusAccessibilityService.isEnabled(app)) {
          FocusStore.end(app, id)
          false
        } else {
          FocusAccessibilityService.refresh()
          true
        }
      } else false
    }

    AsyncFunction("endSession") { id: String ->
      val ended = FocusStore.end(context, id)
      FocusAccessibilityService.refresh()
      ended
    }
  }

  private fun openSettings(action: String) {
    context.startActivity(Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }
}
