package expo.modules.braingain

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Build
import android.provider.Settings
import android.telecom.TelecomManager
import android.util.Base64
import java.io.ByteArrayOutputStream
import java.util.Locale
import kotlin.math.roundToInt

internal object AppCatalog {
  private const val ICON_SIZE = 128

  private val protectedPackages = setOf(
    "android",
    "com.android.dialer",
    "com.android.emergency",
    "com.android.incallui",
    "com.android.phone",
    "com.android.settings",
    "com.android.systemui",
    "com.android.permissioncontroller",
    "com.google.android.dialer",
    "com.google.android.permissioncontroller",
    "com.google.android.apps.safetyhub"
  )

  fun dialerPackages(context: Context): Set<String> {
    val telecom = context.getSystemService(TelecomManager::class.java) ?: return emptySet()
    val default = runCatching { telecom.defaultDialerPackage }.getOrNull()
    val system = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      runCatching { telecom.systemDialerPackage }.getOrNull()
    } else null
    return setOfNotNull(default, system)
  }

  @Suppress("DEPRECATION")
  fun selectableLabels(context: Context): Map<String, String> {
    val manager = context.packageManager
    val excluded = protectedPackages + context.packageName + dialerPackages(context) +
      handlerPackages(manager, Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)) +
      handlerPackages(manager, Intent(Settings.ACTION_SETTINGS))
    return manager.queryIntentActivities(launcherIntent(), 0).asSequence().mapNotNull { result ->
      val packageName = result.activityInfo?.packageName ?: return@mapNotNull null
      if (packageName in excluded) return@mapNotNull null
      val label = result.loadLabel(manager).toString().trim().ifEmpty { packageName }
      packageName to label
    }.distinctBy { it.first }
      .sortedBy { it.second.lowercase(Locale.getDefault()) }
      .toMap()
  }

  @Suppress("DEPRECATION")
  fun icon(context: Context, packageName: String): String? {
    val manager = context.packageManager
    val activity = manager.queryIntentActivities(launcherIntent().setPackage(packageName), 0).firstOrNull()
      ?: return null
    val drawable = activity.loadIcon(manager) ?: return null
    val bitmap = Bitmap.createBitmap(ICON_SIZE, ICON_SIZE, Bitmap.Config.ARGB_8888)
    try {
      val width = drawable.intrinsicWidth.takeIf { it > 0 } ?: ICON_SIZE
      val height = drawable.intrinsicHeight.takeIf { it > 0 } ?: ICON_SIZE
      val scale = ICON_SIZE.toFloat() / maxOf(width, height)
      val scaledWidth = (width * scale).roundToInt().coerceAtLeast(1)
      val scaledHeight = (height * scale).roundToInt().coerceAtLeast(1)
      val left = (ICON_SIZE - scaledWidth) / 2
      val top = (ICON_SIZE - scaledHeight) / 2
      drawable.setBounds(left, top, left + scaledWidth, top + scaledHeight)
      drawable.draw(Canvas(bitmap))
      val bytes = ByteArrayOutputStream()
      if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, bytes)) return null
      return "data:image/png;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
    } finally {
      bitmap.recycle()
    }
  }

  private fun launcherIntent(): Intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)

  @Suppress("DEPRECATION")
  private fun handlerPackages(manager: PackageManager, intent: Intent): Set<String> =
    manager.queryIntentActivities(intent, 0).mapNotNull { it.activityInfo?.packageName }.toSet()
}
