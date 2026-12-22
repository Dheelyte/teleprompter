package com.primerly.promptoverlay

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class OverlayLabels : Record {
  @Field var play: String = "Play"
  @Field var pause: String = "Pause"
  @Field var slower: String = "Slower"
  @Field var faster: String = "Faster"
  @Field var close: String = "Close"
  @Field var move: String = "Move"
  @Field var resize: String = "Resize"
  @Field var wpmUnit: String = "wpm"
}

class OverlayOptions : Record {
  @Field var text: String = ""
  @Field var wordCount: Int = 0
  /** Registered font family, or null for the system font (script not covered by the app font). */
  @Field var fontFamily: String? = null
  /** Prompter text size in dp: it ignores the system font scale, like the in-app prompter. */
  @Field var fontSize: Double = 32.0
  @Field var lineHeight: Double = 1.4
  @Field var wpm: Int = 140
  @Field var minWpm: Int = 60
  @Field var maxWpm: Int = 300
  @Field var rtl: Boolean = false
  /** Panel background opacity, 0.3–1. */
  @Field var opacity: Double = 0.85
  @Field var labels: OverlayLabels = OverlayLabels()
}

/**
 * Floating prompter over other apps ("Display over other apps"). The window is
 * owned by the application context, so it stays up while the user is in
 * another app; an app with a visible overlay window counts as perceptible to
 * the system and isn't killed as a background app.
 */
class PromptOverlayModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var controller: OverlayController? = null

  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("PromptOverlay")
    Events("onClose")

    Function("canDrawOverlays") { Settings.canDrawOverlays(context) }

    Function("isShowing") { controller != null }

    Function("openPermissionSettings") {
      val intent = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${context.packageName}"),
      ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    Function("show") { options: OverlayOptions, leaveApp: Boolean ->
      if (!Settings.canDrawOverlays(context)) return@Function false
      val ctx = context
      main.post {
        controller?.dismiss()
        controller = OverlayController(ctx, options) { wpm ->
          controller = null
          sendEvent("onClose", mapOf("wpm" to wpm))
        }.also { it.show() }
        if (leaveApp) appContext.currentActivity?.moveTaskToBack(true)
      }
      true
    }

    Function("hide") {
      main.post { controller?.dismiss() }
    }

    OnDestroy {
      main.post {
        controller?.dismiss(notify = false)
        controller = null
      }
    }
  }
}
