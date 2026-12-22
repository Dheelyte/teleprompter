package com.primerly.promptoverlay

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Choreographer
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import com.facebook.react.common.assets.ReactFontManager
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** Panel colours: the app's dark surface and tungsten accent (src/ui/tokens.ts). */
private const val SURFACE = 0x141933
private const val TEXT = 0xFFF4EFE6.toInt()
private const val ACCENT = 0xFFF5A83A.toInt()
private const val WPM_STEP = 10

/**
 * Owns the overlay window: a draggable, resizable panel with play/pause, speed
 * and close controls above an auto-scrolling script. Scrolling runs on the
 * main thread's Choreographer, so it's independent of the JS thread.
 */
@SuppressLint("ClickableViewAccessibility", "SetTextI18n")
internal class OverlayController(
  private val context: Context,
  private val options: OverlayOptions,
  private val onClosed: (wpm: Int) -> Unit,
) {
  private val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
  private val density = context.resources.displayMetrics.density
  private val labels = options.labels

  private var wpm = options.wpm.coerceIn(options.minWpm, options.maxWpm)
  private var playing = false
  private var dragging = false
  private var position = 0f
  private var lastFrameNs = 0L
  private var attached = false

  private lateinit var root: LinearLayout
  private lateinit var scroll: ScrollView
  private lateinit var text: TextView
  private lateinit var playButton: ImageButton
  private lateinit var speedLabel: TextView
  private lateinit var params: WindowManager.LayoutParams

  private fun dp(v: Float): Int = (v * density).roundToInt()

  private val frame = object : Choreographer.FrameCallback {
    override fun doFrame(frameTimeNanos: Long) {
      if (!attached || !playing) return
      val dt = if (lastFrameNs == 0L) 0f else (frameTimeNanos - lastFrameNs) / 1e9f
      lastFrameNs = frameTimeNanos
      if (!dragging) {
        val maxScroll = max(0, text.height - scroll.height)
        position = min(maxScroll.toFloat(), position + pxPerSecond() * min(dt, 0.1f))
        scroll.scrollTo(0, position.roundToInt())
        if (position >= maxScroll) {
          setPlaying(false)
          return
        }
      }
      Choreographer.getInstance().postFrameCallback(this)
    }
  }

  /** Same rule as the in-app engine: (content height / words) × (wpm / 60). */
  private fun pxPerSecond(): Float {
    val words = options.wordCount
    val content = text.height - text.paddingBottom
    if (words <= 0 || content <= 0) return 0f
    return content.toFloat() / words * (wpm / 60f)
  }

  fun show() {
    val screen = context.resources.displayMetrics
    root = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      background = GradientDrawable().apply {
        cornerRadius = dp(16f).toFloat()
        val alpha = (options.opacity.coerceIn(0.3, 1.0) * 255).roundToInt()
        setColor((alpha shl 24) or SURFACE)
      }
      clipToOutline = true
    }
    root.addView(buildToolbar())
    root.addView(buildText(), LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
    root.addView(buildResizeHandle())

    params = WindowManager.LayoutParams(
      screen.widthPixels - dp(16f),
      (screen.heightPixels * 0.35f).roundToInt(),
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
        WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON,
      PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = dp(8f)
      // Near the top edge, close to the front camera, for eye contact.
      y = dp(40f)
      title = "Prompter"
    }
    wm.addView(root, params)
    attached = true
  }

  fun dismiss(notify: Boolean = true) {
    if (!attached) return
    attached = false
    playing = false
    Choreographer.getInstance().removeFrameCallback(frame)
    runCatching { wm.removeView(root) }
    if (notify) onClosed(wpm)
  }

  private fun setPlaying(value: Boolean) {
    if (playing == value) return
    playing = value
    playButton.setImageResource(if (value) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play)
    playButton.contentDescription = if (value) labels.pause else labels.play
    if (value) {
      val maxScroll = max(0, text.height - scroll.height)
      if (position >= maxScroll) position = 0f
      lastFrameNs = 0L
      Choreographer.getInstance().postFrameCallback(frame)
    } else {
      Choreographer.getInstance().removeFrameCallback(frame)
    }
  }

  private fun changeSpeed(delta: Int) {
    wpm = (wpm + delta).coerceIn(options.minWpm, options.maxWpm)
    speedLabel.text = "$wpm ${labels.wpmUnit}"
  }

  private fun iconButton(icon: Int, label: String, onClick: () -> Unit) = ImageButton(context).apply {
    setImageResource(icon)
    setColorFilter(TEXT)
    setBackgroundColor(Color.TRANSPARENT)
    contentDescription = label
    minimumWidth = dp(48f)
    minimumHeight = dp(48f)
    setOnClickListener { onClick() }
  }

  private fun textButton(glyph: String, label: String, onClick: () -> Unit) = TextView(context).apply {
    text = glyph
    setTextColor(TEXT)
    setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
    gravity = Gravity.CENTER
    contentDescription = label
    minWidth = dp(48f)
    minHeight = dp(48f)
    isClickable = true
    isFocusable = true
    setOnClickListener { onClick() }
  }

  private fun buildToolbar(): View {
    val bar = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(dp(4f), 0, dp(4f), 0)
      contentDescription = labels.move
    }
    playButton = iconButton(android.R.drawable.ic_media_play, labels.play) { setPlaying(!playing) }
    playButton.setColorFilter(ACCENT)
    speedLabel = TextView(context).apply {
      setTextColor(TEXT)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      gravity = Gravity.CENTER
      minWidth = dp(64f)
      text = "$wpm ${labels.wpmUnit}"
    }
    // The empty middle of the bar is the drag handle.
    val handle = View(context).apply {
      contentDescription = labels.move
      setOnTouchListener(dragListener { dx, dy ->
        params.x += dx
        params.y += dy
        wm.updateViewLayout(root, params)
      })
    }
    bar.addView(playButton)
    bar.addView(textButton("−", labels.slower) { changeSpeed(-WPM_STEP) })
    bar.addView(speedLabel)
    bar.addView(textButton("+", labels.faster) { changeSpeed(WPM_STEP) })
    bar.addView(handle, LinearLayout.LayoutParams(0, dp(48f), 1f))
    bar.addView(iconButton(android.R.drawable.ic_menu_close_clear_cancel, labels.close) { dismiss() })
    return bar
  }

  private fun buildText(): View {
    text = TextView(context).apply {
      text = options.text
      setTextColor(TEXT)
      // dp, not sp: the prompter text has its own size setting and ignores the system font scale.
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, options.fontSize.toFloat())
      setLineSpacing(0f, options.lineHeight.toFloat())
      typeface = options.fontFamily?.let {
        runCatching { ReactFontManager.getInstance().getTypeface(it, Typeface.NORMAL, context.assets) }.getOrNull()
      } ?: Typeface.DEFAULT
      if (options.rtl) {
        textDirection = View.TEXT_DIRECTION_RTL
        gravity = Gravity.END
      }
      setPadding(dp(16f), dp(4f), dp(16f), 0)
    }
    scroll = object : ScrollView(context) {
      // Manual drags shouldn't keep flinging under the auto-scroll.
      override fun fling(velocityY: Int) {}
    }.apply {
      isVerticalScrollBarEnabled = false
      overScrollMode = View.OVER_SCROLL_NEVER
      addView(text)
    }
    // Room after the last line so it can scroll up to the top of the panel.
    scroll.addOnLayoutChangeListener { _, _, top, _, bottom, _, _, _, _ ->
      val pad = bottom - top
      if (text.paddingBottom != pad) text.setPadding(text.paddingLeft, text.paddingTop, text.paddingRight, pad)
    }
    // Tap toggles play; drag scrolls by hand.
    val slop = ViewConfiguration.get(context).scaledTouchSlop
    var downY = 0f
    var moved = false
    scroll.setOnTouchListener { _, e ->
      when (e.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          downY = e.rawY
          moved = false
          dragging = true
        }
        MotionEvent.ACTION_MOVE -> if (abs(e.rawY - downY) > slop) moved = true
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          dragging = false
          position = scroll.scrollY.toFloat()
          lastFrameNs = 0L
          if (!moved && e.actionMasked == MotionEvent.ACTION_UP) setPlaying(!playing)
        }
      }
      false
    }
    return scroll
  }

  private fun buildResizeHandle(): View {
    val row = FrameLayout(context)
    val grip = TextView(context).apply {
      text = "⤡"
      setTextColor(TEXT)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
      gravity = Gravity.CENTER
      contentDescription = labels.resize
      minWidth = dp(48f)
      minHeight = dp(40f)
      val screen = context.resources.displayMetrics
      setOnTouchListener(dragListener { dx, dy ->
        params.width = (params.width + dx).coerceIn(dp(200f), screen.widthPixels)
        params.height = (params.height + dy).coerceIn(dp(140f), screen.heightPixels)
        wm.updateViewLayout(root, params)
      })
    }
    row.addView(grip, FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.END))
    return row
  }

  private fun dragListener(onMove: (dx: Int, dy: Int) -> Unit) = object : View.OnTouchListener {
    private var lastX = 0f
    private var lastY = 0f
    override fun onTouch(v: View, e: MotionEvent): Boolean {
      when (e.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          lastX = e.rawX
          lastY = e.rawY
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = (e.rawX - lastX).roundToInt()
          val dy = (e.rawY - lastY).roundToInt()
          if (dx != 0 || dy != 0) {
            onMove(dx, dy)
            lastX += dx
            lastY += dy
          }
        }
      }
      return true
    }
  }
}
