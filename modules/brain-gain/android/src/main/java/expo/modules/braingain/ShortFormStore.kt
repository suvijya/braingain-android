package expo.modules.braingain

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.util.concurrent.Executors
import org.json.JSONArray

internal object ShortFormStore {
  private const val DATABASE = "brain_gain_short_form.db"
  private const val ENABLED = "short_form_tracking"
  private const val MINUTE_MS = 60_000L
  private const val KEEP_MS = 30 * 24 * 60 * MINUTE_MS
  private val writer = Executors.newSingleThreadExecutor()
  @Volatile
  private var generation = 0L
  private var database: BucketDatabase? = null
  private var lastPrunedHour = -1L

  fun enabled(context: Context): Boolean = FocusStore.preferences(context).getBoolean(ENABLED, false)

  fun version(): Long = generation

  @Synchronized
  fun setEnabled(context: Context, enabled: Boolean) {
    if (enabled(context) == enabled) return
    generation += 1
    check(FocusStore.preferences(context).edit().putBoolean(ENABLED, enabled).commit()) {
      "Could not save short-form tracking preference."
    }
  }

  fun record(context: Context, packageName: String, observationVersion: Long) {
    if (observationVersion != generation || !enabled(context) || !ShortFormDetector.supports(packageName)) return
    val app = context.applicationContext
    val timestamp = System.currentTimeMillis()
    writer.execute {
      synchronized(this) {
        if (observationVersion == generation && enabled(app)) {
          // A database failure must leave the optional estimate silent and the focus service usable.
          runCatching { increment(app, packageName, timestamp) }
        }
      }
    }
  }

  private fun increment(context: Context, packageName: String, timestamp: Long) {
    val db = open(context).writableDatabase
    val minute = timestamp - timestamp % MINUTE_MS
    prune(db, timestamp)
    db.execSQL(
      """INSERT OR REPLACE INTO buckets (minute_ms, package_name, estimated_count)
        VALUES (?, ?, COALESCE((SELECT estimated_count FROM buckets
          WHERE minute_ms = ? AND package_name = ?), 0) + 1)""",
      arrayOf<Any>(minute, packageName, minute, packageName)
    )
  }

  @Synchronized
  fun pruneOnForeground(context: Context) {
    val now = System.currentTimeMillis()
    if (lastPrunedHour == now / (60 * MINUTE_MS) || !context.getDatabasePath(DATABASE).exists()) return
    runCatching { prune(open(context).writableDatabase, now) }
  }

  @Synchronized
  fun totals(context: Context, startAt: Long, endAt: Long): List<Map<String, Any>> {
    val now = System.currentTimeMillis()
    val minBucket = maxOf(startAt, now - KEEP_MS)
    val maxBucket = minOf(endAt, now)
    if (startAt < 0 || maxBucket <= minBucket || !context.getDatabasePath(DATABASE).exists()) {
      return emptyList()
    }
    val db = open(context).writableDatabase
    prune(db, now)
    return db.rawQuery(
      """SELECT package_name, SUM(estimated_count) FROM buckets
        WHERE minute_ms >= ? AND minute_ms < ? GROUP BY package_name ORDER BY package_name""",
      arrayOf("$minBucket", "$maxBucket")
    ).use { rows ->
      buildList {
        while (rows.moveToNext()) {
          add(mapOf("packageName" to rows.getString(0), "estimatedCount" to rows.getLong(1).toDouble()))
        }
      }
    }
  }

  @Synchronized
  fun backup(context: Context): JSONArray {
    val result = JSONArray()
    if (!context.getDatabasePath(DATABASE).exists()) return result
    val db = open(context).writableDatabase
    prune(db, System.currentTimeMillis())
    db.rawQuery("SELECT minute_ms, package_name, estimated_count FROM buckets ORDER BY minute_ms, package_name", null).use { rows ->
      while (rows.moveToNext()) result.put(JSONArray().put(rows.getLong(0)).put(rows.getString(1)).put(rows.getLong(2)))
    }
    return result
  }

  @Synchronized
  fun restoreBackup(context: Context, entries: JSONArray) {
    require(entries.length() <= 2 * (KEEP_MS / MINUTE_MS + 1)) { "Too many feed estimates in the backup." }
    if (entries.length() == 0 && !context.getDatabasePath(DATABASE).exists()) return
    val now = System.currentTimeMillis()
    val db = open(context).writableDatabase
    db.beginTransaction()
    try {
      db.delete("buckets", null, null)
      db.compileStatement("INSERT INTO buckets (minute_ms, package_name, estimated_count) VALUES (?, ?, ?)").use { insert ->
        for (index in 0 until entries.length()) {
          val row = entries.getJSONArray(index)
          require(row.length() == 3)
          val minute = row.getLong(0)
          val packageName = row.getString(1)
          val count = row.getLong(2)
          require(minute >= 0 && minute % MINUTE_MS == 0L && ShortFormDetector.supports(packageName) && count in 1..1_000_000)
          if (minute in (now - KEEP_MS)..now) {
            insert.bindLong(1, minute)
            insert.bindString(2, packageName)
            insert.bindLong(3, count)
            insert.executeInsert()
          }
        }
      }
      db.setTransactionSuccessful()
      generation += 1
    } finally {
      db.endTransaction()
    }
  }

  @Synchronized
  fun clear(context: Context) {
    // Drop writes queued before clearing so a previous observation cannot reappear later.
    generation += 1
    database?.close()
    database = null
    if (context.getDatabasePath(DATABASE).exists()) {
      check(context.deleteDatabase(DATABASE)) { "Could not clear short-form history." }
    }
  }

  private fun open(context: Context): BucketDatabase = database ?: BucketDatabase(context.applicationContext)
    .also { database = it }

  private fun prune(db: SQLiteDatabase, now: Long) {
    db.delete("buckets", "minute_ms <= ? OR minute_ms > ?", arrayOf("${now - KEEP_MS}", "$now"))
    lastPrunedHour = now / (60 * MINUTE_MS)
  }

  private class BucketDatabase(context: Context) : SQLiteOpenHelper(context, DATABASE, null, 1) {
    override fun onCreate(db: SQLiteDatabase) {
      db.execSQL(
        """CREATE TABLE buckets (
          minute_ms INTEGER NOT NULL,
          package_name TEXT NOT NULL,
          estimated_count INTEGER NOT NULL,
          PRIMARY KEY (minute_ms, package_name)
        )"""
      )
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) = Unit
  }
}
