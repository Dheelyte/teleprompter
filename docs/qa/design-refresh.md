# Design refresh: device checks

Use a **development build** (Lab on): `npx eas-cli build --profile development --platform android`. Write each result next to its line and send this file back. I'll fix anything that fails before starting new work.

Phones: the low-end Android (2–3 GB RAM) and any mid-range phone. Use the iPhone too if a Mac is available.

## 1. Smoothness on the low-end Android (frame budget, Stage 2)

1. Settings → About → Lab. Under "Design", leave **Text area fade** on **Masked fade**.
2. Open the sample script → **Record** (front camera). With the frame counter showing, start a take at 140 wpm and let it scroll for 60 seconds. Note the dropped-frame % shown in the counter.
3. Back to the Lab, switch to **Gradient band**, and repeat step 2.
4. Repeat steps 2–3 with the back camera (flip before recording).
5. In **Prompt only**, scroll the sample for 60 seconds and note the dropped %.

| Screen         | Masked fade: dropped % | Gradient band: dropped % |
| -------------- | ---------------------- | ------------------------ |
| Recorder front |                        |                          |
| Recorder back  |                        |                          |
| Prompt only    | (no mask used)         | —                        |

Stage 2's budget: under 1% dropped in prompt-only and under 3% while recording. If the mask exceeds it, I'll make the band the default.

## 2. Recorder outdoors, both cameras

In daylight, outdoors:

- [ ] Front camera: the script is readable over the dimmer, and the fade at the bottom of the text area looks smooth (no hard edge or banding).
- [ ] The top and bottom scrims keep the icons readable over a bright sky.
- [ ] Back camera: the strip text, with its soft shadow, is readable over a bright scene. Dragging the handle moves the strip to the top and back.
- [ ] Recording shows the red line at the top, the red pulsing dot with the time, and the record button as a rounded red square.
- [ ] The countdown numbers are large, shrink in, and each gives a light buzz.

## 3. Glyph test on a real phone

Lab → **Open UI gallery** → "Type scale" and "Glyph test":

- [ ] Every line of `Ẹ ẹ Ẹ̀ ẹ́ Ọ ọ Ọ̀ ọ́ Ṣ ṣ Ị ị Ụ ụ Ṅ ṅ Ń ń Ǹ ǹ Ɓ ɓ Ɗ ɗ Ƙ ƙ Ƴ ƴ à á è é ì í ò ó ù ú` shows every letter, with no boxes (tofu). The dots sit under the letters, and the tones sit above the dots (Ẹ̀, ọ́).
- [ ] Each line is in one font. Expect the system font, because the brand fonts miss some of these letters (ADR 0005).
- [ ] Write a Yoruba script and open it in Prompt only and the recorder: all letters show.

## 4. Large text

System font size at maximum (Android: Settings → Display → Font size; iOS: Larger Text):

- [ ] Scripts, Recordings and Settings: nothing is cut off or overlaps, the large titles wrap, and tab labels stay readable.
- [ ] Sheets (New script, ⋯, Display) scroll when they don't fit.
- [ ] The prompter text keeps its own size (it ignores the system setting by design).
- [ ] Lab → UI gallery → **200%** looks right in both themes.

## 5. Themes and the rest

- [ ] Light and dark system themes: Scripts, editor, Settings and Recordings follow the system. The recorder and prompt-only stay dark.
- [ ] Status bar icons match the theme, and there are no white bars at the top or bottom.
- [ ] Reduce Motion on (Android: Remove animations): the countdown and sheets fade instead of moving, and the recording dot doesn't pulse.
- [ ] TalkBack/VoiceOver: every button has a spoken name, including the countdown ("Countdown: 3 seconds") and the speed pill.
- [ ] A brand-new script left empty (no title, no text) is discarded when you go back, and doesn't appear in Recently deleted.
