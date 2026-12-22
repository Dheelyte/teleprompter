import AVKit
import ExpoModulesCore

struct OverlayLabels: Record {
  @Field var play: String = "Play"
  @Field var pause: String = "Pause"
  @Field var slower: String = "Slower"
  @Field var faster: String = "Faster"
  @Field var close: String = "Close"
  @Field var move: String = "Move"
  @Field var resize: String = "Resize"
  @Field var wpmUnit: String = "wpm"
}

struct OverlayOptions: Record {
  @Field var text: String = ""
  @Field var wordCount: Int = 0
  /// Registered font family, or nil for the system font (script not covered by the app font).
  @Field var fontFamily: String? = nil
  @Field var fontSize: Double = 32
  @Field var lineHeight: Double = 1.4
  @Field var wpm: Int = 140
  @Field var minWpm: Int = 60
  @Field var maxWpm: Int = 300
  @Field var rtl: Bool = false
  @Field var opacity: Double = 0.85
  @Field var labels: OverlayLabels = OverlayLabels()
}

/// iOS can't draw over other apps, so the floating prompter is a
/// Picture-in-Picture window showing the script as a live video (ADR 0007).
public class PromptOverlayModule: Module {
  private var prompter: PipPrompter?

  public func definition() -> ModuleDefinition {
    Name("PromptOverlay")
    Events("onClose")

    Function("canDrawOverlays") { AVPictureInPictureController.isPictureInPictureSupported() }

    Function("isShowing") { self.prompter != nil }

    // Picture in Picture needs no permission on iOS.
    Function("openPermissionSettings") {}

    Function("show") { (options: OverlayOptions, leaveApp: Bool) -> Bool in
      // iOS can't send the app to the background; the user swipes home and the window stays.
      _ = leaveApp
      guard AVPictureInPictureController.isPictureInPictureSupported() else { return false }
      DispatchQueue.main.async {
        self.prompter?.dismiss(notify: false)
        let prompter = PipPrompter(options: options) { [weak self] wpm, failed in
          self?.prompter = nil
          self?.sendEvent("onClose", ["wpm": wpm, "failed": failed])
        }
        self.prompter = prompter
        prompter.start()
      }
      return true
    }

    Function("hide") {
      DispatchQueue.main.async { self.prompter?.stop() }
    }

    OnDestroy {
      DispatchQueue.main.async {
        self.prompter?.dismiss(notify: false)
        self.prompter = nil
      }
    }
  }
}
