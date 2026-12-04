package expo.modules.braingain

import android.accessibilityservice.AccessibilityService
import android.graphics.Rect
import android.os.Build
import android.os.Handler
import android.os.SystemClock
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import kotlin.math.abs

@Suppress("DEPRECATION")
internal class ShortFormDetector(
  private val service: AccessibilityService,
  private val handler: Handler
) {
  companion object {
    private const val DWELL_MS = 900L
    private const val INSPECTION_INTERVAL_MS = 400L
    private val pagers = mapOf(
      "com.google.android.youtube" to setOf("com.google.android.youtube:id/reel_recycler"),
      "com.instagram.android" to setOf("com.instagram.android:id/clips_viewer_view_pager")
    )

    val packages: Set<String> get() = pagers.keys

    fun supports(packageName: String): Boolean = packageName in pagers
  }

  private data class Viewport(val packageName: String, val windowId: Int)
  private data class Feed(val viewport: Viewport, var counted: Boolean = false, var index: Int? = null)
  private var feed: Feed? = null
  private var pending: Runnable? = null
  private var pendingIndex: Int? = null
  private var inspectedAt = -INSPECTION_INTERVAL_MS

  fun onEvent(event: AccessibilityEvent, packageName: String) {
    if (event.windowId < 0 || !supports(packageName)) return
    val viewport = Viewport(packageName, event.windowId)
    when (event.eventType) {
      AccessibilityEvent.TYPE_VIEW_SCROLLED -> onScroll(event, viewport)
      AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED,
      AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED -> inspect(viewport)
    }
  }

  fun reset() {
    pending?.let(handler::removeCallbacks)
    pending = null
    pendingIndex = null
    inspectedAt = -INSPECTION_INTERVAL_MS
    feed = null
  }

  private fun inspect(viewport: Viewport) {
    val elapsed = SystemClock.elapsedRealtime()
    if (elapsed - inspectedAt < INSPECTION_INTERVAL_MS) return
    inspectedAt = elapsed
    when (visiblePager(viewport)) {
      true -> {
        if (feed?.viewport != viewport) {
          reset()
          inspectedAt = elapsed
          schedule(Feed(viewport).also { feed = it }, null)
        }
      }
      false -> if (feed?.viewport == viewport) reset()
      // An unrelated foreground surface or unavailable root does not establish a new clip.
      null -> Unit
    }
  }

  private fun onScroll(event: AccessibilityEvent, viewport: Viewport) {
    val ids = pagers.getValue(viewport.packageName)
    val source = event.source ?: return
    val sourceIsPager = try {
      source.viewIdResourceName in ids
    } finally {
      source.recycle()
    }
    if (!sourceIsPager) return
    val deltaY = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      if (abs(event.scrollDeltaX) > abs(event.scrollDeltaY)) return
      event.scrollDeltaY
    } else 0

    // An ambiguity such as adjacent pages both appearing during a fling never counts.
    val index = when {
      event.currentItemIndex >= 0 -> event.currentItemIndex
      event.fromIndex >= 0 && event.fromIndex == event.toIndex -> event.fromIndex
      else -> return
    }
    if (event.itemCount > 0 && index >= event.itemCount) return

    val current = feed?.takeIf { it.viewport == viewport } ?: Feed(viewport).also {
      reset()
      feed = it
    }
    if (current.counted && current.index == null && deltaY == 0) {
      // A pager may report the initial index after the entry dwell has already counted it.
      current.index = index
      return
    }
    if (index == current.index && current.counted) {
      pending?.let(handler::removeCallbacks)
      pending = null
      pendingIndex = null
      return
    }
    if (pending != null && pendingIndex == index) return
    schedule(current, index)
  }

  private fun schedule(current: Feed, index: Int?) {
    pending?.let(handler::removeCallbacks)
    pendingIndex = index
    val trackingVersion = ShortFormStore.version()
    val confirm = Runnable {
      pending = null
      pendingIndex = null
      if (feed !== current || trackingVersion != ShortFormStore.version() ||
        !ShortFormStore.enabled(service)
      ) return@Runnable
      if (visiblePager(current.viewport) != true) {
        if (!current.counted) feed = null
        return@Runnable
      }
      if (current.counted && index == current.index) return@Runnable
      current.counted = true
      current.index = index
      ShortFormStore.record(service, current.viewport.packageName, trackingVersion)
    }
    pending = confirm
    handler.postDelayed(confirm, DWELL_MS)
  }

  private fun visiblePager(viewport: Viewport): Boolean? {
    val root = service.rootInActiveWindow ?: return null
    return try {
      if (root.windowId != viewport.windowId || root.packageName?.toString() != viewport.packageName) {
        null
      } else {
        val bounds = Rect().also(root::getBoundsInScreen)
        pagers.getValue(viewport.packageName).any { id ->
          val matches = root.findAccessibilityNodeInfosByViewId(id)
          try {
            matches.any { isLargeVisibleNode(it, bounds) }
          } finally {
            matches.forEach { it.recycle() }
          }
        }
      }
    } finally {
      root.recycle()
    }
  }

  private fun isLargeVisibleNode(node: AccessibilityNodeInfo, window: Rect): Boolean {
    if (!node.isVisibleToUser || window.isEmpty) return false
    val bounds = Rect().also(node::getBoundsInScreen)
    if (!bounds.intersect(window)) return false
    return bounds.width() >= window.width() * 0.6 && bounds.height() >= window.height() * 0.6
  }
}
