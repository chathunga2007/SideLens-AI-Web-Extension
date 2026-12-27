# SideLens AI

**See, Understand & Polish Anything on the Web.**

SideLens AI is a Chrome Extension (Manifest V3) built with **WXT**, **React**, **TypeScript**, **Tailwind CSS**, **Lucide React**, and the **Google Gemini API (`gemini-2.5-flash`)**.

## Features

1. **Chat & Page Context AI** — Attach the active webpage's text with one click, use quick-action chips (*Summarize Page*, *Key Takeaways*, *Explain Simply*), or right-click any highlighted text on the web and choose **Explain with SideLens AI**.
2. **Snap Vision (Screenshot AI)** — Drag to crop any region (with DPR/zoom-accurate canvas cropping for 125%/150% Windows scaling) or capture the full visible tab and analyze it with Gemini Vision.
3. **Singlish / Sinhala → English Polisher** — Convert Sri Lankan Singlish, Sinhala Unicode, or rough English into natural, idiomatic English across 4 tones (*Professional*, *Friendly/Casual*, *Formal Email*, *Grammar Fix Only*) with one-click copy.
4. **Settings** — Store your Gemini API key locally in `chrome.storage.local` (masked with show/hide toggle), test your connection, and pick your default explanation language (*English*, *Sinhala (සිංහල)*, or *Singlish*).

## Development & Build

```bash
npm install
npm run compile   # TypeScript check
npm run build     # Production build -> .output/chrome-mv3/
npm run dev       # Live development server
```

## Load in Chrome

1. Run `npm run build`.
2. Open `chrome://extensions/` and enable **Developer mode**.
3. Click **Load unpacked** and select `.output/chrome-mv3`.
4. Click the **SideLens AI** toolbar icon, open the **Settings** tab, and paste your Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey).
