# SideLens AI v1.0.0

**See, Understand, Translate & Polish Anything on the Web.**

SideLens AI is a Chrome Extension (Manifest V3) built with **WXT**, **React**, **TypeScript**, **Tailwind CSS**, **Lucide React**, and the **Google Gemini API**.

## What's Inside

1. **Chat & Page Context AI**
   - One-click **Analyze Current Page** with word count & reading time pill.
   - 6 quick actions: *Summarize*, *Key Takeaways*, *Explain Simply*, *→ සිංහල*, *Action Items*, *Quiz Me*.
   - **6-Action Right-Click Context Menu (`SideLens AI`)**: *Explain Selection*, *Translate to Sinhala (සිංහල)*, *Translate to Singlish*, *Polish to English*, *Summarize Selection*, *Fix Grammar & Spelling*.
   - Persistent chat history, Markdown export (`.md`), syntax-framed code blocks with Copy buttons, Text-to-Speech listen, regenerate, and send-to-Studio.

2. **Snap Vision (Screenshot AI)**
   - **Snap Area (Crop)** (DPR & browser-zoom accurate), **Full Tab**, plus **Upload / Drag-and-Drop / `Ctrl+V` Paste** (works directly with `Win+Shift+S`).
   - Lightbox zoom preview, Download PNG, Copy Image, and 6 Vision chips (*Extract Text / OCR*, *Debug Code*, *Explain Diagram*, *→ සිංහල*, *→ English*, *UI/UX Critique*).
   - **Continue Follow-up in Chat** button to keep asking questions about any screenshot.

3. **Writing Studio (Bidirectional Translator, Polisher & Smart Reply)**
   - **Translate (`⇄`)**: Full bidirectional **English ↔ Sinhala (සිංහල) ↔ Singlish** with Auto-Detect, one-click swap, quick pair chips, and *Natural / Formal / Casual* styles.
   - **Polish EN**: Sri Lankan Singlish, Sinhala, or rough English → idiomatic English across 6 tones (*Professional*, *Friendly/Casual*, *Formal Email*, *Short & Punchy*, *Confident*, *Grammar Fix Only*).
   - **Smart Reply**: Paste any received message, pick an intent (*Accept*, *Polite Decline*, *Ask for Details*, *Follow Up*, etc.), tone, and reply language (*English / සිංහල / Singlish*).
   - Text-to-Speech playback, one-click Copy, and collapsible **Recent History** drawer.

4. **Settings & Themes**
   - Local-only Gemini API key storage (`chrome.storage.local`) with show/hide toggle & connection test.
   - **Gemini Model Selector**: `gemini-2.5-flash` (default), `gemini-2.5-flash-lite`, `gemini-2.5-pro`.
   - **Dynamic Theme Accents** (*Neon Cyan*, *Cyber Mint*, *Aurora*), reading text size (*Compact / Normal / Large*), 1-click header language toggle (`EN` / `සිං` / `SL`), local usage stats, and keyboard shortcut **`Alt+Shift+S`**.

## Build & Load in Chrome

```bash
npm install
npm run compile   # TypeScript strict check
npm run build     # Production bundle -> .output/chrome-mv3/
npm run dev       # Live development mode
```

1. Open `chrome://extensions/` and enable **Developer mode**.
2. Click **Load unpacked** and select `.output/chrome-mv3` (or click **Reload** on the existing card).
3. Press **`Alt+Shift+S`** or click the toolbar icon, open **Settings**, and add your Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey).
