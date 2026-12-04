package expo.modules.braingain

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Process

internal object AppUsage {
  private const val DAY_MS = 24 * 60 * 60 * 1000L
  private data class Foreground(val packageName: String, val className: String?, val since: Long)

  @Suppress("DEPRECATION")
  fun hasAccess(context: Context): Boolean {
    val operations = context.getSystemService(AppOpsManager::class.java) ?: return false
    return runCatching {
      operations.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    }.getOrNull() == AppOpsManager.MODE_ALLOWED
  }

  @Suppress("DEPRECATION")
  fun totals(context: Context, startAt: Long, endAt: Long): List<Map<String, Any>> {
    val end = minOf(endAt, System.currentTimeMillis())
    if (!hasAccess(context) || startAt < 0 || end <= startAt || end - startAt > 31 * DAY_MS) {
      return emptyList()
    }

    val manager = context.getSystemService(UsageStatsManager::class.java) ?: return emptyList()
    // Android retains detailed events for a limited period. The lookback can close a session
    // which began before the query boundary without assigning unseen time to an app.
    val stream = try {
      manager.queryEvents(maxOf(0, startAt - DAY_MS), end)
    } catch (_: SecurityException) {
      null
    } ?: return emptyList()

    val elapsedByPackage = mutableMapOf<String, Long>()
    var foreground: Foreground? = null
    var screenInteractive = true
    var keyguardVisible = false

    fun closeForeground(at: Long) {
      val open = foreground ?: return
      val elapsed = minOf(at, end) - maxOf(open.since, startAt)
      if (elapsed > 0) {
        elapsedByPackage[open.packageName] = (elapsedByPackage[open.packageName] ?: 0) + elapsed
      }
      foreground = null
    }

    val event = UsageEvents.Event()
    while (stream.hasNextEvent() && stream.getNextEvent(event)) {
      when (event.eventType) {
        UsageEvents.Event.ACTIVITY_RESUMED -> {
          closeForeground(event.timeStamp)
          val packageName = event.packageName
          if (screenInteractive && !keyguardVisible && packageName != null) {
            foreground = Foreground(packageName, event.className, event.timeStamp)
          }
        }
        UsageEvents.Event.ACTIVITY_PAUSED, UsageEvents.Event.ACTIVITY_STOPPED -> {
          if (event.packageName == foreground?.packageName &&
            (event.className == null || event.className == foreground?.className)
          ) {
            closeForeground(event.timeStamp)
          }
        }
        UsageEvents.Event.SCREEN_NON_INTERACTIVE -> {
          screenInteractive = false
          closeForeground(event.timeStamp)
        }
        UsageEvents.Event.SCREEN_INTERACTIVE -> screenInteractive = true
        UsageEvents.Event.KEYGUARD_SHOWN -> {
          keyguardVisible = true
          closeForeground(event.timeStamp)
        }
        UsageEvents.Event.KEYGUARD_HIDDEN -> keyguardVisible = false
        UsageEvents.Event.DEVICE_SHUTDOWN, UsageEvents.Event.DEVICE_STARTUP -> {
          closeForeground(event.timeStamp)
          screenInteractive = true
          keyguardVisible = false
        }
      }
    }
    closeForeground(end)

    val labels = AppCatalog.selectableLabels(context)
    return elapsedByPackage.entries.sortedByDescending { it.value }.mapNotNull { (packageName, elapsed) ->
      val label = labels[packageName] ?: return@mapNotNull null
      mapOf("packageName" to packageName, "label" to label, "durationMs" to elapsed.toDouble())
    }
  }
}
