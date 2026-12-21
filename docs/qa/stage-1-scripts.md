# Stage 1 device checks: Scripts

**Build:** development build (Stage 0 instructions). **Phones:** low-end Android first, then the others if time allows.

## 1. Long-script typing (required)

1. Open the app → **Open device lab** → "Test data" → tap **5,000-word script**, then **20,000-word script**.
2. Back to Scripts. Open "Perf 5,000 words".
3. Tap at the end of the text and type a full sentence at normal speed. Then tap in the middle and type another.
4. Scroll from top to bottom with a fast fling.
5. Repeat with "Perf 20,000 words".

| Phone | Script | Typing lag? (none / slight / bad) | Letters dropped or out of order? | Scroll smooth? | Time to open (s, rough) | "Saved" appears after you stop? |
|---|---|---|---|---|---|---|
| | 5,000 | | | | | |
| | 20,000 | | | | | |

## 2. 2,000 scripts

1. Lab → **Seed 2,000 scripts**. Copy the timing line it shows.
2. Back to Scripts. Fling the list top to bottom. Type "seed 1999" in Search.

| Phone | Timing line | List scroll smooth? | Search feels instant? |
|---|---|---|---|
| | | | |

## 3. Languages (quick look)

Create a script and paste each line. Check it displays correctly and that search finds it **without** typing the accents (e.g. search `oja` for Ọjà).

- Yoruba: `Ẹ kú àárọ̀, ọ̀rẹ́ mi. Ọjà Ìbàdàn kún.` → search `oja`
- Igbo: `Ụmụ nwanyị na-azụ ahịa.` → search `umu`
- Hausa: `Ɗan kasuwa ya ƙara farashi.` → search `kara`
- Arabic (should align right): `مرحبا بكم في البرنامج`
- Chinese: `我们今天去学校。` (word count should be about 5)
- Emoji and a long URL: `Hello 👋🏽 https://example.com/a/very/long/path/that/keeps/going`

| Phone | Displays OK? | Search OK? | Arabic aligns right? | Notes |
|---|---|---|---|---|
| | | | | |

## 4. Maestro (optional, on an emulator or a USB-connected Android)

```bash
curl -fsSL "https://get.maestro.mobile.dev" | bash
maestro test .maestro
```
Report which flows pass.
