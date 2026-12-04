package expo.modules.braingain

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import java.io.ByteArrayOutputStream
import java.security.MessageDigest
import org.json.JSONArray
import org.json.JSONObject

private const val LOCAL_DOCUMENTS = "com.android.externalstorage.documents"
private const val ACCESS_FLAGS = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION

internal class BackupFolderContract : AppContextActivityResultContract<String, Pair<Uri, Int>?> {
  override fun createIntent(context: Context, input: String): Intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
    addFlags(ACCESS_FLAGS or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION or Intent.FLAG_GRANT_PREFIX_URI_PERMISSION)
    putExtra(Intent.EXTRA_LOCAL_ONLY, true)
    putExtra(DocumentsContract.EXTRA_INITIAL_URI, DocumentsContract.buildDocumentUri(LOCAL_DOCUMENTS, "primary:Documents"))
  }

  override fun parseResult(input: String, resultCode: Int, intent: Intent?): Pair<Uri, Int>? {
    if (resultCode != Activity.RESULT_OK) return null
    return intent?.data?.let { it to (intent.flags and ACCESS_FLAGS) }
  }
}

internal object PhoneBackup {
  private const val MAX_BYTES = 8 * 1024 * 1024
  private const val FORMAT = 1
  private const val FOLDER = "folder"
  private const val SAVED_AT = "saved_at"
  private const val PURGE = "purge_previous"
  private val slotNames = listOf("BrainGain-backup-a.json", "BrainGain-backup-b.json")

  private data class Snapshot(
    val generation: Long,
    val savedAt: Long,
    val data: String,
    val estimates: JSONArray,
    val token: String,
    val slot: String
  )

  @Synchronized
  fun status(context: Context): Map<String, Any?> {
    val uri = linkedFolder(context)
    val savedAt = prefs(context).getLong(SAVED_AT, 0L)
    return mapOf(
      "folder" to uri?.let(::folderName),
      "available" to (uri != null && hasGrant(context, uri)),
      "savedAt" to savedAt.takeIf { it > 0L }?.toDouble()
    )
  }

  @Synchronized
  fun choose(context: Context, tree: Uri, flags: Int): Map<String, Any?> {
    require(tree.authority == LOCAL_DOCUMENTS && DocumentsContract.isTreeUri(tree)) {
      "Choose an on-device folder such as Documents/BrainGain."
    }
    require(flags == ACCESS_FLAGS) { "Allow read and write access to the backup folder." }
    context.contentResolver.takePersistableUriPermission(tree, flags)
    try {
      val slots = listSlots(context, tree)
      val existing = latest(context, slots)
      check(slots.isEmpty() || existing != null) { "No readable BrainGain backup was found in this folder." }
      return mapOf(
        "uri" to tree.toString(), "folder" to folderName(tree),
        "savedAt" to existing?.savedAt?.toDouble(), "data" to existing?.data, "token" to existing?.token
      )
    } catch (error: Exception) {
      releaseCandidate(context, tree)
      throw error
    }
  }

  @Synchronized
  fun cancel(context: Context, uri: String) {
    releaseCandidate(context, Uri.parse(uri))
  }

  @Synchronized
  fun initialize(context: Context, uri: String, data: String): Map<String, Any?> {
    val tree = requireFolder(context, Uri.parse(uri))
    val slots = listSlots(context, tree)
    check(slots.isEmpty()) { "The backup folder changed. Choose it again to review its contents." }
    val new = write(context, tree, slots, null, data, ShortFormStore.backup(context))
    link(context, tree, new.savedAt)
    return status(context)
  }

  @Synchronized
  fun restore(context: Context, uri: String, expectedToken: String): Map<String, Any?> {
    val tree = requireFolder(context, Uri.parse(uri))
    val selected = checkNotNull(latest(context, listSlots(context, tree))) { "The backup could not be read." }
    check(selected.token == expectedToken) { "The backup changed. Choose the folder again." }
    ShortFormStore.restoreBackup(context, selected.estimates)
    link(context, tree, selected.savedAt)
    return status(context)
  }

  @Synchronized
  fun sync(context: Context, data: String): Map<String, Any?> {
    val tree = requireFolder(context, checkNotNull(linkedFolder(context)) { "Choose a backup folder first." })
    val slots = listSlots(context, tree)
    val existing = latest(context, slots)
    val estimates = ShortFormStore.backup(context)
    val purge = prefs(context).getBoolean(PURGE, false)
    val result = if (!purge && existing != null && existing.data == data && existing.estimates.toString() == estimates.toString()) {
      existing
    } else {
      write(context, tree, slots, existing, data, estimates)
    }
    if (purge) {
      for ((slot, document) in slots) {
        if (slot != result.slot) check(DocumentsContract.deleteDocument(context.contentResolver, document)) {
          "Could not remove the previous backup copy."
        }
      }
    }
    check(prefs(context).edit().putLong(SAVED_AT, result.savedAt).remove(PURGE).commit())
    return status(context)
  }

  @Synchronized
  fun markHistoryCleared(context: Context) {
    if (linkedFolder(context) != null) check(prefs(context).edit().putBoolean(PURGE, true).commit())
  }

  @Synchronized
  fun disconnect(context: Context) {
    val folder = linkedFolder(context)
    check(prefs(context).edit().clear().commit())
    folder?.let { releaseCandidate(context, it) }
  }

  private fun write(
    context: Context, tree: Uri, slots: Map<String, Uri>, existing: Snapshot?, data: String, estimates: JSONArray
  ): Snapshot {
    val slot = slotNames.first { it != existing?.slot }
    val body = JSONObject()
      .put("version", FORMAT)
      .put("generation", (existing?.generation ?: 0L) + 1L)
      .put("savedAt", System.currentTimeMillis())
      .put("data", data)
      .put("estimates", estimates)
      .toString()
    val token = checksum(body)
    val bytes = JSONObject().put("body", body).put("sha256", token).toString().toByteArray(Charsets.UTF_8)
    check(bytes.size <= MAX_BYTES) { "The backup is too large for this version of BrainGain." }
    val document = slots[slot] ?: checkNotNull(DocumentsContract.createDocument(
      context.contentResolver, root(tree), "application/json", slot
    )) { "Could not create a backup file." }
    val descriptor = checkNotNull(context.contentResolver.openFileDescriptor(document, "rwt"))
    ParcelFileDescriptor.AutoCloseOutputStream(descriptor).use { output ->
      output.write(bytes)
      output.fd.sync()
    }
    val verified = read(context, slot, document)
    check(verified?.token == token) { "The backup could not be verified after writing." }
    return checkNotNull(verified)
  }

  private fun latest(context: Context, slots: Map<String, Uri>): Snapshot? = slots.mapNotNull { (slot, document) ->
    read(context, slot, document)
  }.maxByOrNull { it.generation }

  private fun read(context: Context, slot: String, document: Uri): Snapshot? = runCatching {
    val input = checkNotNull(context.contentResolver.openInputStream(document))
    val bytes = input.use { stream ->
      val buffer = ByteArray(8192)
      val accumulator = ByteArrayOutputStream()
      while (true) {
        val count = stream.read(buffer)
        if (count < 0) break
        check(accumulator.size() + count <= MAX_BYTES)
        accumulator.write(buffer, 0, count)
      }
      accumulator.toByteArray()
    }
    val envelope = JSONObject(String(bytes, Charsets.UTF_8))
    val body = envelope.getString("body")
    val token = envelope.getString("sha256")
    check(checksum(body) == token)
    val snapshot = JSONObject(body)
    val generation = snapshot.getLong("generation")
    val savedAt = snapshot.getLong("savedAt")
    check(snapshot.getInt("version") == FORMAT && generation in 1L until Long.MAX_VALUE && savedAt > 0L)
    Snapshot(generation, savedAt, snapshot.getString("data"), snapshot.getJSONArray("estimates"), token, slot)
  }.getOrNull()

  private fun listSlots(context: Context, tree: Uri): Map<String, Uri> {
    val children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))
    val columns = arrayOf(Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE)
    val cursor = checkNotNull(context.contentResolver.query(children, columns, null, null, null)) { "Could not open the backup folder." }
    return cursor.use { records ->
      buildMap {
        while (records.moveToNext()) {
          val name = records.getString(1)
          if (records.getString(2) != Document.MIME_TYPE_DIR && name in slotNames) {
            put(name, DocumentsContract.buildDocumentUriUsingTree(tree, records.getString(0)))
          }
        }
      }
    }
  }

  private fun checksum(body: String): String = MessageDigest.getInstance("SHA-256")
    .digest(body.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it.toInt() and 0xff) }

  private fun root(tree: Uri): Uri = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))
  private fun folderName(tree: Uri): String = DocumentsContract.getTreeDocumentId(tree).substringAfter(':').trimEnd('/').substringAfterLast('/')
    .ifBlank { "Device storage" }
  private fun prefs(context: Context) = context.getSharedPreferences("braingain_phone_backup", Context.MODE_PRIVATE)
  private fun linkedFolder(context: Context): Uri? = prefs(context).getString(FOLDER, null)?.let(Uri::parse)

  private fun requireFolder(context: Context, tree: Uri): Uri {
    check(tree.authority == LOCAL_DOCUMENTS && DocumentsContract.isTreeUri(tree) && hasGrant(context, tree)) {
      "Reconnect the backup folder in Apps to allow access."
    }
    return tree
  }

  private fun hasGrant(context: Context, tree: Uri): Boolean = context.contentResolver.persistedUriPermissions.any {
    it.uri == tree && it.isReadPermission && it.isWritePermission
  }

  private fun link(context: Context, tree: Uri, savedAt: Long) {
    val previous = linkedFolder(context)
    check(prefs(context).edit().putString(FOLDER, tree.toString()).putLong(SAVED_AT, savedAt).remove(PURGE).commit())
    previous?.let { if (it != tree) releaseCandidate(context, it) }
  }

  private fun releaseCandidate(context: Context, tree: Uri) {
    if (tree != linkedFolder(context) && hasGrant(context, tree)) {
      runCatching { context.contentResolver.releasePersistableUriPermission(tree, ACCESS_FLAGS) }
    }
  }
}
