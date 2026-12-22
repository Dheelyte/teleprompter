# Device checks: floating prompter over other apps

**Build:** preview or development build. **Phones:** any Android phone. A low-end one and one on Android 14 or newer are the most useful.

## 1. Permission

1. Fresh install. Open a script → **⋯** → **Show over other apps**.
2. You should see "Allow the prompter over other apps?". Tap **Open settings**.
3. Turn on **Display over other apps** (also called "Appear on top") for the app, then go back.
4. The floating prompter should open on its own, and the app should go to the background.

Report: did the prompter open on its own after step 3? If not, did it open when you tapped **Show over other apps** again?

## 2. Over a camera app

1. Open your phone's camera app (or Instagram, TikTok or WhatsApp video) with the front camera.
2. The panel sits near the top of the screen. Drag the empty part of its top bar to move it. Drag **⤡** (bottom-right) to resize it.
3. Tap **▶**, or tap the text, to start scrolling. Tap again to pause. Use **−** and **+** to change the speed.
4. While it's paused, drag the text up and down by hand.
5. Record a 30-second video in the camera app while it scrolls.

Report:
- Is the scrolling smooth? Does it stutter while the other app records?
- Can you still tap the other app's buttons outside the panel?
- Does the screen stay on while the prompter is showing?
- Is the panel missing from the recorded video? It should be, because overlays aren't part of the camera feed.

## 3. Closing and speed

1. Change the speed with **+**, then tap **✕**.
2. Reopen the app and the same script → **Prompt only**. The speed should be the one you set in the overlay.

## 4. Languages

Try a Yoruba script (with ẹ ọ ṣ) and an Arabic one. Yoruba should show in the system font (no mixed fonts). Arabic should be right-aligned and read right to left.

## 5. Long sessions

Leave it scrolling over another app for 10 minutes. Does it keep going, or does the system close it?

## Report back

Phone model, Android version, the answers above, and screenshots of anything wrong.

## iPhone (Picture in Picture)

Needs an iPhone build (W3). Check that Settings › General › Picture in Picture › Start PiP Automatically is on.

1. Open a script → **⋯** → **Show over other apps**. A small window with the script should appear.
2. Swipe up to the home screen. The window should stay. Open Camera (or Instagram or TikTok) on the front camera.
3. Tap the window to show its controls. ▶ starts scrolling and ⏸ pauses. The skip buttons jump back or forward by about 15 seconds of reading.
4. Pinch the window to make it bigger. Drag it near the top, close to the camera.
5. Record a 30-second video while it scrolls.

Report:
- Does the window appear?
- Is the text readable at the default size and at the largest window size?
- Is the scrolling smooth?
- Does it keep scrolling while Camera records?
- Does music you're playing keep playing?
- Does closing the window (✕) bring nothing up, or does it reopen the app?
