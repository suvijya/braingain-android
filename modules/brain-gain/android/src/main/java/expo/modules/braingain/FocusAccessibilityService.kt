package expo.modules.braingain

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.app.KeyguardManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityManager
import android.widget.Toast

class FocusAccessibilityService : AccessibilityService() {
  internal companion object {
    @Volatile
    private var connected: FocusAccessibilityService? = null

    val isReady: Boolean get() = connected != null

    fun isEnabled(context: Context): Boolean {
      val component = ComponentName(context, FocusAccessibilityService::class.java)
      val configured = runCatching {
        Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
      }.getOrNull()
      if (configured != null) {
        return configured.split(':').any { ComponentName.unflattenFromString(it) == component }
      }
      val manager = context.getSystemService(AccessibilityManager::class.java) ?: return false
      return manager.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK).any {
        val service = it.resolveInfo.serviceInfo
        ComponentName(service.packageName, service.name) == component
      }
    }

    fun refresh(resetDetector: Boolean = false) {
      val service = connected ?: return
      service.handler.post {
        if (connected === service) service.refreshConfiguration(resetDetector)
      }
    }
  }

  private val handler = Handler(Looper.getMainLooper())
  private val detector = ShortFormDetector(this, handler)
  private val expire = Runnable { refreshConfiguration() }
  private var tracking = false
  private var planId: String? = null
  private var lastGuardAt = -1_000L

  override fun onServiceConnected() {
    super.onServiceConnected()
    connected = this
    refreshConfiguration()
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    val signal = event ?: return
    val packageName = signal.packageName?.toString() ?: return
    val plan = FocusStore.current(this)
    if (plan == null && planId != null) refreshConfiguration()

    if (plan != null && packageName in plan.packages) {
      if (signal.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
        val windowId = signal.windowId
        if (!blockIfForeground(plan.id, packageName, windowId)) {
          // A window transition can be dispatched before the active root is updated.
          handler.postDelayed({ blockIfForeground(plan.id, packageName, windowId) }, 180)
        }
      }
      return
    }

    if (tracking && ShortFormStore.enabled(this) && ShortFormDetector.supports(packageName)) {
      detector.onEvent(signal, packageName)
    }
  }

  override fun onInterrupt() = Unit

  override fun onUnbind(intent: Intent?): Boolean {
    if (connected === this) {
      connected = null
      if (!isEnabled(this)) FocusStore.revoke(this)
    }
    releaseCallbacks()
    return super.onUnbind(intent)
  }

  override fun onDestroy() {
    if (connected === this) connected = null
    releaseCallbacks()
    super.onDestroy()
  }

  private fun releaseCallbacks() {
    detector.reset()
    handler.removeCallbacksAndMessages(null)
  }

  private fun refreshConfiguration(resetDetector: Boolean = false) {
    val plan = FocusStore.current(this)
    val nextTracking = ShortFormStore.enabled(this)
    if (resetDetector || tracking != nextTracking || planId != plan?.id) detector.reset()
    tracking = nextTracking
    planId = plan?.id

    val packages = plan?.packages.orEmpty() + if (tracking) ShortFormDetector.packages else emptySet()
    serviceInfo?.let { info ->
      info.packageNames = packages.ifEmpty { setOf(packageName) }.toTypedArray()
      info.eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
      if (tracking) {
        info.eventTypes = info.eventTypes or AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED or
          AccessibilityEvent.TYPE_VIEW_SCROLLED
        info.flags = info.flags or AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS
      } else {
        info.flags = info.flags and AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS.inv()
      }
      serviceInfo = info
    }

    handler.removeCallbacks(expire)
    if (plan != null) {
      handler.postDelayed(expire, plan.remainingMs().coerceAtLeast(1))
      val foreground = foregroundWindow()
      if (foreground != null && foreground.first in plan.packages) {
        blockIfForeground(plan.id, foreground.first, foreground.second)
      }
    }
  }

  private fun blockIfForeground(id: String, targetPackage: String, windowId: Int): Boolean {
    if (connected !== this) return true
    val plan = FocusStore.current(this) ?: return true
    if (plan.id != id || targetPackage !in plan.packages || targetPackage in AppCatalog.dialerPackages(this)) {
      return true
    }
    if (SystemClock.elapsedRealtime() - lastGuardAt < 180) return false
    if (getSystemService(KeyguardManager::class.java)?.isKeyguardLocked != false ||
      getSystemService(PowerManager::class.java)?.isInteractive != true
    ) return true
    if (foregroundWindow() != (targetPackage to windowId)) return false
    if (FocusStore.current(this)?.id != id) return true
    if (!performGlobalAction(GLOBAL_ACTION_HOME)) return false

    lastGuardAt = SystemClock.elapsedRealtime()
    val remaining = plan.remainingMs()
    val minutes = ((remaining + 59_999L) / 60_000L).toInt()
    val feedback = if (remaining < 60_000L) getString(R.string.braingain_guard_less_than_minute)
    else resources.getQuantityString(R.plurals.braingain_guard_minutes, minutes, minutes)
    Toast.makeText(this, feedback, Toast.LENGTH_SHORT).show()
    return true
  }

  @Suppress("DEPRECATION")
  private fun foregroundWindow(): Pair<String, Int>? {
    val root = rootInActiveWindow ?: return null
    return try {
      root.packageName?.toString()?.let { it to root.windowId }
    } finally {
      root.recycle()
    }
  }
}
