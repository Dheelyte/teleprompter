import AVFoundation
import AVKit
import CoreMedia
import CoreVideo
import UIKit

/// The floating prompter on iOS: the script is drawn into video frames and
/// shown in a Picture-in-Picture window, which iOS keeps over other apps.
///
/// - State (offset, playing) lives on the main queue; a 30 Hz timer advances it.
///   It runs in the background because the app plays "video" (audio background mode).
/// - Frames are drawn with TextKit on a serial render queue, only the visible
///   slice, and only when something changed.
/// - The window's ▶/⏸ plays and pauses; its skip buttons jump by that many
///   seconds of reading.
final class PipPrompter: NSObject, AVPictureInPictureControllerDelegate,
  AVPictureInPictureSampleBufferPlaybackDelegate
{
  // Frame size in pixels (3:2). The window scales it down.
  private static let size = CGSize(width: 960, height: 640)
  private static let scale: CGFloat = 2
  private static let inset: CGFloat = 40
  private static let fps: Int32 = 30

  private let options: OverlayOptions
  private let onClosed: (_ wpm: Int, _ failed: Bool) -> Void
  private let hostView = UIView()
  private let displayLayer = AVSampleBufferDisplayLayer()
  private var pip: AVPictureInPictureController?
  private var possibleObservation: NSKeyValueObservation?
  private var timer: DispatchSourceTimer?
  private var timebase: CMTimebase?
  private var active = false
  /// Whether the window ever opened; closing before that counts as a failure.
  private var started = false

  // Main-queue state.
  private var offset: CGFloat = 0
  private var playing = false
  private var lastTick: CFTimeInterval = 0
  private var dirty = true

  // Render-queue state.
  private let renderQueue = DispatchQueue(label: "prompt-overlay.render", qos: .userInteractive)
  private let layoutManager = NSLayoutManager()
  private let textContainer: NSTextContainer
  private let textStorage = NSTextStorage()
  private var pool: CVPixelBufferPool?
  private let background: UIColor
  /// Laid-out text height in pixels. Set once before the first frame.
  private var contentHeight: CGFloat = 0

  init(options: OverlayOptions, onClosed: @escaping (_ wpm: Int, _ failed: Bool) -> Void) {
    self.options = options
    self.onClosed = onClosed
    let width = Self.size.width - Self.inset * 2
    textContainer = NSTextContainer(size: CGSize(width: width, height: .greatestFiniteMagnitude))
    textContainer.lineFragmentPadding = 0
    // Studio indigo (src/ui/tokens.ts), opaque: PiP has no transparency.
    background = UIColor(red: 0x14 / 255, green: 0x19 / 255, blue: 0x33 / 255, alpha: 1)
    super.init()
    layoutManager.addTextContainer(textContainer)
    textStorage.addLayoutManager(layoutManager)
  }

  // MARK: - Lifecycle

  func start() {
    active = true
    do {
      // Picture in Picture needs a playback session. Mix with others so the
      // prompter never stops the user's music or another app's audio.
      try AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback, options: [.mixWithOthers])
      try AVAudioSession.sharedInstance().setActive(true)
    } catch {
      finish()
      return
    }

    layoutText()

    guard let window = Self.keyWindow() else {
      finish()
      return
    }
    // The layer has to be in the window. It sits behind the app's views.
    hostView.frame = CGRect(x: 0, y: 0, width: Self.size.width / 8, height: Self.size.height / 8)
    hostView.isUserInteractionEnabled = false
    displayLayer.frame = hostView.bounds
    displayLayer.videoGravity = .resizeAspect
    hostView.layer.addSublayer(displayLayer)
    window.insertSubview(hostView, at: 0)

    var tb: CMTimebase?
    CMTimebaseCreateWithSourceClock(allocator: kCFAllocatorDefault, sourceClock: CMClockGetHostTimeClock(), timebaseOut: &tb)
    if let tb {
      timebase = tb
      displayLayer.controlTimebase = tb
      syncTimebase()
    }

    renderIfNeeded()

    let source = AVPictureInPictureController.ContentSource(
      sampleBufferDisplayLayer: displayLayer, playbackDelegate: self)
    let controller = AVPictureInPictureController(contentSource: source)
    controller.delegate = self
    controller.requiresLinearPlayback = false
    pip = controller
    possibleObservation = controller.observe(\.isPictureInPicturePossible, options: [.initial, .new]) {
      [weak self] c, _ in
      guard c.isPictureInPicturePossible else { return }
      DispatchQueue.main.async {
        self?.possibleObservation = nil
        c.startPictureInPicture()
      }
    }
    // Give up if the window never becomes possible.
    DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
      guard let self, self.active, self.pip?.isPictureInPictureActive != true else { return }
      self.finish()
    }
    startTimer()
  }

  func stop() {
    if pip?.isPictureInPictureActive == true {
      pip?.stopPictureInPicture()  // → didStop → finish()
    } else {
      finish()
    }
  }

  func dismiss(notify: Bool) {
    finish(notify: notify)
  }

  private func finish(notify: Bool = true) {
    guard active else { return }
    active = false
    timer?.cancel()
    timer = nil
    possibleObservation = nil
    if pip?.isPictureInPictureActive == true { pip?.stopPictureInPicture() }
    pip?.delegate = nil
    pip = nil
    hostView.removeFromSuperview()
    if notify { onClosed(options.wpm, !started) }
  }

  private static func keyWindow() -> UIWindow? {
    UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap { $0.windows }
      .first { $0.isKeyWindow }
  }

  // MARK: - Scrolling (main queue)

  private var pxPerSecond: CGFloat {
    guard options.wordCount > 0, contentHeight > 0 else { return 0 }
    return contentHeight / CGFloat(options.wordCount) * CGFloat(options.wpm) / 60
  }

  private var maxOffset: CGFloat { max(0, contentHeight - Self.inset) }

  private func startTimer() {
    let t = DispatchSource.makeTimerSource(queue: .main)
    t.schedule(deadline: .now(), repeating: .milliseconds(1000 / Int(Self.fps)))
    t.setEventHandler { [weak self] in self?.tick() }
    t.resume()
    timer = t
  }

  private func tick() {
    let now = CACurrentMediaTime()
    let dt = lastTick == 0 ? 0 : min(now - lastTick, 0.1)
    lastTick = now
    if playing {
      offset = min(maxOffset, offset + pxPerSecond * CGFloat(dt))
      dirty = true
      if offset >= maxOffset {
        playing = false
        syncTimebase()
        pip?.invalidatePlaybackState()
      }
    }
    renderIfNeeded()
  }

  private func syncTimebase() {
    guard let timebase else { return }
    let pps = pxPerSecond
    let seconds = pps > 0 ? Double(offset / pps) : 0
    CMTimebaseSetTime(timebase, time: CMTime(seconds: seconds, preferredTimescale: 600))
    CMTimebaseSetRate(timebase, rate: playing ? 1 : 0)
  }

  // MARK: - Rendering

  private func layoutText() {
    let style = NSMutableParagraphStyle()
    style.lineHeightMultiple = CGFloat(options.lineHeight)
    style.alignment = options.rtl ? .right : .natural
    style.baseWritingDirection = options.rtl ? .rightToLeft : .natural
    let size = CGFloat(options.fontSize) * Self.scale
    var font = UIFont.systemFont(ofSize: size)
    if let family = options.fontFamily {
      let descriptor = UIFontDescriptor(fontAttributes: [.family: family])
      let candidate = UIFont(descriptor: descriptor, size: size)
      if candidate.familyName == family { font = candidate }
    }
    textStorage.setAttributedString(
      NSAttributedString(
        string: options.text,
        attributes: [
          .font: font,
          // Script white (src/ui/tokens.ts).
          .foregroundColor: UIColor(red: 0xF4 / 255, green: 0xEF / 255, blue: 0xE6 / 255, alpha: 1),
          .paragraphStyle: style,
        ]))
    layoutManager.ensureLayout(for: textContainer)
    contentHeight = layoutManager.usedRect(for: textContainer).height
  }

  private func renderIfNeeded() {
    guard dirty, active else { return }
    dirty = false
    let y = offset
    renderQueue.async { [weak self] in
      guard let self, let buffer = self.draw(offset: y), let sample = Self.sampleBuffer(for: buffer) else { return }
      DispatchQueue.main.async { self.enqueue(sample) }
    }
  }

  private func enqueue(_ sample: CMSampleBuffer) {
    guard active else { return }
    if #available(iOS 17.0, *) {
      let renderer = displayLayer.sampleBufferRenderer
      if renderer.status == .failed { renderer.flush() }
      renderer.enqueue(sample)
    } else {
      if displayLayer.status == .failed { displayLayer.flush() }
      displayLayer.enqueue(sample)
    }
  }

  /// Draws the visible slice of the script. Render queue only.
  private func draw(offset: CGFloat) -> CVPixelBuffer? {
    let width = Int(Self.size.width)
    let height = Int(Self.size.height)
    if pool == nil {
      let attrs: [CFString: Any] = [
        kCVPixelBufferPixelFormatTypeKey: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey: width,
        kCVPixelBufferHeightKey: height,
        kCVPixelBufferIOSurfacePropertiesKey: [:] as CFDictionary,
        kCVPixelBufferCGBitmapContextCompatibilityKey: true,
      ]
      CVPixelBufferPoolCreate(kCFAllocatorDefault, nil, attrs as CFDictionary, &pool)
    }
    guard let pool else { return nil }
    var out: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, &out)
    guard let buffer = out else { return nil }

    CVPixelBufferLockBaseAddress(buffer, [])
    defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
    guard
      let ctx = CGContext(
        data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height, bitsPerComponent: 8,
        bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
    else { return nil }

    ctx.setFillColor(background.cgColor)
    ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))
    // UIKit coordinates (origin top-left) for TextKit.
    ctx.translateBy(x: 0, y: CGFloat(height))
    ctx.scaleBy(x: 1, y: -1)
    UIGraphicsPushContext(ctx)
    let visible = CGRect(x: 0, y: offset - Self.inset, width: Self.size.width, height: Self.size.height)
    let glyphs = layoutManager.glyphRange(forBoundingRect: visible, in: textContainer)
    let origin = CGPoint(x: Self.inset, y: Self.inset - offset)
    layoutManager.drawBackground(forGlyphRange: glyphs, at: origin)
    layoutManager.drawGlyphs(forGlyphRange: glyphs, at: origin)
    UIGraphicsPopContext()
    return buffer
  }

  private static func sampleBuffer(for buffer: CVPixelBuffer) -> CMSampleBuffer? {
    var format: CMVideoFormatDescription?
    CMVideoFormatDescriptionCreateForImageBuffer(
      allocator: kCFAllocatorDefault, imageBuffer: buffer, formatDescriptionOut: &format)
    guard let format else { return nil }
    var timing = CMSampleTimingInfo(
      duration: CMTime(value: 1, timescale: fps),
      presentationTimeStamp: CMClockGetTime(CMClockGetHostTimeClock()),
      decodeTimeStamp: .invalid)
    var sample: CMSampleBuffer?
    CMSampleBufferCreateReadyWithImageBuffer(
      allocator: kCFAllocatorDefault, imageBuffer: buffer, formatDescription: format,
      sampleTiming: &timing, sampleBufferOut: &sample)
    guard let sample else { return nil }
    if let attachments = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: true),
      CFArrayGetCount(attachments) > 0
    {
      let dict = unsafeBitCast(CFArrayGetValueAtIndex(attachments, 0), to: CFMutableDictionary.self)
      CFDictionarySetValue(
        dict, Unmanaged.passUnretained(kCMSampleAttachmentKey_DisplayImmediately).toOpaque(),
        Unmanaged.passUnretained(kCFBooleanTrue).toOpaque())
    }
    return sample
  }

  // MARK: - AVPictureInPictureSampleBufferPlaybackDelegate

  func pictureInPictureController(_ controller: AVPictureInPictureController, setPlaying playing: Bool) {
    if playing && offset >= maxOffset { offset = 0 }
    self.playing = playing
    lastTick = 0
    dirty = true
    syncTimebase()
    controller.invalidatePlaybackState()
  }

  func pictureInPictureControllerTimeRangeForPlayback(_ controller: AVPictureInPictureController) -> CMTimeRange {
    let pps = pxPerSecond
    let total = pps > 0 ? Double(maxOffset / pps) : 1
    return CMTimeRange(start: .zero, duration: CMTime(seconds: max(total, 1), preferredTimescale: 600))
  }

  func pictureInPictureControllerIsPlaybackPaused(_ controller: AVPictureInPictureController) -> Bool {
    !playing
  }

  func pictureInPictureController(
    _ controller: AVPictureInPictureController, didTransitionToRenderSize newRenderSize: CMVideoDimensions
  ) {}

  func pictureInPictureController(
    _ controller: AVPictureInPictureController, skipByInterval skipInterval: CMTime,
    completion completionHandler: @escaping () -> Void
  ) {
    offset = min(maxOffset, max(0, offset + pxPerSecond * CGFloat(skipInterval.seconds)))
    dirty = true
    syncTimebase()
    renderIfNeeded()
    completionHandler()
  }

  // MARK: - AVPictureInPictureControllerDelegate

  func pictureInPictureControllerDidStartPictureInPicture(_ controller: AVPictureInPictureController) {
    started = true
  }

  func pictureInPictureControllerDidStopPictureInPicture(_ controller: AVPictureInPictureController) {
    finish()
  }

  func pictureInPictureController(
    _ controller: AVPictureInPictureController, failedToStartPictureInPictureWithError error: Error
  ) {
    finish()
  }

  func pictureInPictureController(
    _ controller: AVPictureInPictureController,
    restoreUserInterfaceForPictureInPictureStopWithCompletionHandler completionHandler: @escaping (Bool) -> Void
  ) {
    completionHandler(true)
  }
}
