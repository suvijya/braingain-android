package expo.modules.braingain

import android.content.Context
import android.content.SharedPreferences
import android.os.SystemClock
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject

internal data class FocusLock(
  val id: String,
  val startedAt: Long,
  val endsAt: Long,
  val packages: Set<String>,
  val startElapsed: Long,
  val endElapsed: Long,
  val bootCount: Int
) {
  fun remainingMs(): Long = minOf(
    endsAt - System.currentTimeMillis(),
    endElapsed - SystemClock.elapsedRealtime()
  )

  fun toMap(): Map<String, Any> = mapOf(
    "id" to id,
    "startedAt" to startedAt.toDouble(),
    "endsAt" to endsAt.toDouble(),
    "packages" to packages.toList()
  )
}

internal object FocusStore {
  private const val PLAN = "active_focus_lock"
  private const val PREFS = "brain_gain_native"
  private const val MAX_SESSION_MS = 3 * 60 * 60 * 1000L
  private var loaded = false
  private var active: FocusLock? = null
  private var bootCount = -1

  fun preferences(context: Context): SharedPreferences =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  @Synchronized
  fun current(context: Context): FocusLock? {
    if (!loaded) {
      loaded = true
      bootCount = runCatching {
        Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, -1)
      }.getOrDefault(-1)
      val saved = preferences(context).getString(PLAN, null)
      active = saved?.let(::decode)?.takeIf { bootCount >= 0 && it.bootCount == bootCount }
      if (saved != null && active == null) clear(context, durable = false)
    }
    val plan = active ?: return null
    if (SystemClock.elapsedRealtime() < plan.startElapsed || plan.remainingMs() <= 0) {
      clear(context, durable = false)
      return null
    }
    return plan
  }

  @Synchronized
  fun start(
    context: Context,
    id: String,
    startedAt: Long,
    endsAt: Long,
    packages: Set<String>
  ): Boolean {
    val now = System.currentTimeMillis()
    if (id.isBlank() || id.length > 128 || packages.isEmpty() ||
      startedAt !in (now - MAX_SESSION_MS)..(now + 2000) ||
      endsAt <= now || endsAt <= startedAt || endsAt - startedAt > MAX_SESSION_MS
    ) return false

    val existing = current(context)
    if (existing != null) {
      return existing.id == id && existing.startedAt == startedAt &&
        existing.endsAt == endsAt && existing.packages == packages
    }

    val elapsed = SystemClock.elapsedRealtime()
    val plan = FocusLock(id, startedAt, endsAt, packages, elapsed, elapsed + endsAt - now, bootCount)
    val saved = preferences(context).edit().putString(PLAN, encode(plan)).commit()
    if (!saved) {
      clear(context, durable = false)
      return false
    }
    active = plan
    return true
  }

  @Synchronized
  fun end(context: Context, id: String): Boolean {
    val plan = current(context) ?: return false
    if (plan.id != id) return false
    return clear(context, durable = true)
  }

  @Synchronized
  fun revoke(context: Context) {
    clear(context, durable = false)
  }

  private fun clear(context: Context, durable: Boolean): Boolean {
    active = null
    val editor = preferences(context).edit().remove(PLAN)
    if (durable) return editor.commit()
    editor.apply()
    return true
  }

  private fun encode(plan: FocusLock): String = JSONObject()
    .put("id", plan.id)
    .put("startedAt", plan.startedAt)
    .put("endsAt", plan.endsAt)
    .put("packages", JSONArray(plan.packages))
    .put("startElapsed", plan.startElapsed)
    .put("endElapsed", plan.endElapsed)
    .put("bootCount", plan.bootCount)
    .toString()

  private fun decode(value: String): FocusLock? = runCatching {
    val json = JSONObject(value)
    val packages = json.getJSONArray("packages")
    FocusLock(
      json.getString("id"),
      json.getLong("startedAt"),
      json.getLong("endsAt"),
      (0 until packages.length()).map(packages::getString).toSet(),
      json.getLong("startElapsed"),
      json.getLong("endElapsed"),
      json.getInt("bootCount")
    )
  }.getOrNull()
}
