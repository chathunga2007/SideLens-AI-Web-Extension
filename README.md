<div align="center">

<img src="./assets/hero-banner.png" alt="SideLens AI — See, Understand, Translate & Polish Anything on the Web" width="100%" />

<br />

[![Version](https://img.shields.io/badge/version-v1.0.0-22d3ee?style=for-the-badge&logoColor=white)](./package.json)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-6366f1?style=for-the-badge&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/)
[![Gemini 2.5 Flash](https://img.shields.io/badge/Google-Gemini%202.5%20Flash-34d399?style=for-the-badge&logo=googlegemini&logoColor=white)](https://aistudio.google.com/)
[![WXT](https://img.shields.io/badge/Built%20with-WXT%20%2B%20React%2019-38bdf8?style=for-the-badge&logo=react&logoColor=white)](https://wxt.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06b6d4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

**Your all-in-one AI browser side panel for Chat, Screenshot Vision, Trilingual Translation (`EN ↔ සිංහල ↔ Singlish`), Smart Replies, and Voice.**

[✨ Features](#-features) • [🚀 Install Guide](#-installation-guide-step-by-step) • [🔑 API Setup](#-first-time-setup-gemini-api-key) • [⌨️ Shortcuts](#-shortcuts--context-menu) • [🛠️ Development](#️-development--build) • [🔒 Privacy](#-privacy--security)

</div>

---

## ✨ Features

SideLens AI lives inside a sleek **frosted glass side panel** (`360px–420px`) right beside any webpage in Chrome, Brave, Edge, or any Chromium browser.

### 💬 1. Chat & Page Context AI
- **One-Click Page Reader** — Attach the active webpage's text (up to 15,000 characters) with live word count and estimated reading time (`~words • min`).
- **6 Quick Action Chips** — *Summarize*, *Key Takeaways*, *Explain Simply*, *→ සිංහල*, *Action Items*, and *Quiz Me*.
- **Prompt Library Drawer** — Built-in reusable templates (*ELI5 in සිංහල*, *Find Bugs & Optimize*, *Explain Code Step-by-Step*, *Turn into LinkedIn Post*, *Extract Key Data as JSON*, *3-Bullet TL;DR*) plus **save your own custom prompts** locally.
- **Developer-Friendly Responses** — Syntax-framed code blocks with language badges and per-block **Copy** buttons.
- **Persistent History & Export** — Conversations persist in `chrome.storage.local`, with **Regenerate**, **Stop**, **Send to Studio**, and **Export as Markdown (`.md`)**.

### 📸 2. Snap Vision (Screenshot AI)
- **Snap Area (Crop)** — Interactive Shadow DOM crosshair overlay (`Esc` or right-click to cancel) with pixel-accurate `devicePixelRatio` & zoom cropping for **125% / 150% / 200% Windows scaling**.
- **Snap Full Tab** — Capture the entire visible viewport in one click.
- **Upload / Drag-and-Drop / `Ctrl+V` Paste** — Press `Win+Shift+S`, hit `Ctrl+V` inside the tab, and analyze instantly.
- **6 Vision Chips** — *Extract Text (OCR)*, *Debug Code*, *Explain Diagram*, *→ සිංහල*, *→ English*, and *UI/UX Critique*.
- **Pro Image Tools** — Click-to-zoom frosted lightbox, **Download PNG**, **Copy Image**, **Listen Aloud (TTS)**, and **Continue Follow-up in Chat**.

### ✍️ 3. Writing Studio — Translate, Polish & Smart Reply
- **Bidirectional Translator (`⇄`)** — Full **`English ↔ Sinhala (සිංහල) ↔ Singlish`** translation with *Auto Detect*, one-click **Swap**, quick pair chips, and *Natural / Formal / Casual* styles.
- **Polish to English** — Turn Sri Lankan Singlish (colloquialisms & idioms included), Sinhala Unicode, or rough English into crisp, natural English across **6 tones**: *Professional*, *Friendly/Casual*, *Formal Email*, *Short & Punchy*, *Confident*, and *Grammar Fix Only*.
- **Smart Reply Writer** — Paste any received email, WhatsApp, or Slack message, choose an intent (*Accept / Agree*, *Polite Decline*, *Ask for Details*, *Quick Acknowledge*, *Follow Up*, *Custom*), tone, and reply language (*English / සිංහල / Singlish*).
- **One-Click Quick Refine Chips** — Refine any result instantly with *Shorter*, *More Formal*, *More Casual*, *→ සිංහල*, or *→ Singlish*.
- **Seamless Loop & History** — Prominent **One-Click Copy**, **Send to Chat**, and a collapsible **Recent History** drawer (last 12 outputs saved locally).

### 🎙️ 4. Voice & Dictation Suite
- **Smart Text-to-Speech (TTS)** — Async Chrome voice loading with **automatic Sinhala Unicode (`සිංහල`) detection**, custom **Speaker Voice Picker**, **Playback Speed** (`0.75x` – `2.0x`), **Test Voice**, and optional **Auto-Read AI Replies**.
- **Floating Glass Voice Player Bar** — Live waveform animation with **Pause / Resume / Stop** controls.
- **Voice Input (Mic → Text)** — Real-time dictation with interim transcript preview in both **Chat** and **Writing Studio**, supporting **English (`en-US`)** and **Sinhala (`si-LK`)**.

### 🎨 5. Frosted Glass UI & `Ctrl+K` Command Palette
- **3 Live Glass Finishes** — *Frosted* (default), *Crystal* (ultra-clear prism glass), and *Obsidian* (smoked dark glass) over animated ambient aurora orbs.
- **3 Accent Themes** — *Neon Cyan*, *Cyber Mint*, and *Aurora*.
- **3 Text Sizes** — *Compact*, *Normal*, and *Large* (tuned line-height so Sinhala vowel signs never clip).
- **`Ctrl+K` Command Palette** — Jump to any tab, switch reply language, cycle accent glow or glass finish, toggle Auto-Read, or clear chat from the keyboard.
- **Model Selector** — Switch between `gemini-2.5-flash` (recommended), `gemini-2.5-flash-lite` (fastest), and `gemini-2.5-pro` (deep reasoning).

---

## 🚀 Installation Guide (Step-by-Step)

Works on **Google Chrome**, **Brave**, **Microsoft Edge**, **Arc**, and other Chromium-based browsers.

### Option A — Install from GitHub Release *(Recommended)*

1. Go to the **Releases** section of this repository and download **`sidelens-ai-1.0.0-chrome.zip`**.
2. **Extract (Unzip)** the downloaded `.zip` file to a permanent folder on your computer (for example: `Documents\SideLens-AI`).
   > ⚠️ Do **not** delete this folder after loading — your browser reads the extension files directly from it.

### Step 1 — Open Extensions & Enable Developer Mode

1. Open your browser and navigate to:
   - **Chrome:** `chrome://extensions`
   - **Brave:** `brave://extensions`
   - **Edge:** `edge://extensions`
   *(Or click the browser menu **`⋮`** → **Extensions** → **Manage Extensions**.)*
2. Turn **ON** the **Developer mode** toggle in the top-right corner.
3. Click the **Load unpacked** button in the top-left corner.

<div align="center">
  <img src="./assets/install-step-1.png" alt="Step 1: Turn ON Developer mode, click Load unpacked, and see SideLens AI 1.0.0 installed" width="100%" />
</div>

<br />

### Step 2 — Select the Unpacked Extension Folder

1. In the folder picker dialog, open your **extracted SideLens AI folder** (or `.output\chrome-mv3` if you built from source).
2. Confirm that `manifest.json` is located directly inside that folder (`chrome-mv3` or your extracted release folder).
3. Click **Select Folder**.

<div align="center">
  <img src="./assets/install-step-2.png" alt="Step 2: Navigate to the unpacked extension folder and click Select Folder" width="100%" />
</div>

<br />

### Step 3 — Pin & Launch!
1. Click the puzzle-piece **Extensions** icon in your browser toolbar and **pin SideLens AI**.
2. Click the **SideLens AI** icon or press **`Alt+Shift+S`** (`Command+Shift+S` on Mac) to open the side panel!

---

### Option B — Build from Source

If you want to run the latest code or contribute:

```bash
git clone https://github.com/chathunga2007/SideLens-AI-Web-Extension.git
cd SideLens-AI-Web-Extension
npm install
npm run build
```

Then follow **Step 1 → Step 2** above and select the generated **`.output/chrome-mv3`** folder.

---

## 🔑 First-Time Setup (Gemini API Key)

SideLens AI uses your own **free Google Gemini API key** — no third-party backend or subscription required.

1. Open [Google AI Studio](https://aistudio.google.com/app/apikey) and sign in with your Google account.
2. Click **Create API Key** and copy the key (`AIzaSy...`).
3. Open **SideLens AI** → go to the **Settings** tab.
4. Paste your key into **Gemini API Key**, click **Test** to verify connection, and click **Save Key**.
5. Pick your preferred **Default Explanation Language** (`English`, `Sinhala (සිංහල)`, or `Singlish`).

> 💡 **Tip:** You can switch reply languages anytime in 1 click using the **`EN` / `සිං` / `SL`** pill in the top-right header!

---

## ⌨️ Shortcuts & Context Menu

### Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| Toggle SideLens AI Side Panel | `Alt + Shift + S` *(Mac: `Cmd + Shift + S`)* |
| Open Quick Command Palette | `Ctrl + K` *(Mac: `Cmd + K`)* |
| Send message in Chat | `Enter` *(new line: `Shift + Enter`)* |
| Run Translate / Polish / Reply | `Ctrl + Enter` *(Mac: `Cmd + Enter`)* |
| Paste screenshot in Snap Vision | `Ctrl + V` *(works with `Win + Shift + S`)* |
| Cancel area crop overlay | `Esc` or `Right-Click` |

*(Customize the global browser shortcut anytime at `chrome://extensions/shortcuts`.)*

### Right-Click Context Menu (`SideLens AI`)

Highlight text on **any** webpage → Right-click → **SideLens AI**:

| Action | What It Does |
| :--- | :--- |
| **Explain Selection** | Explains the highlighted text clearly in your preferred language |
| **Translate to Sinhala (සිංහල)** | Instant English/Singlish → natural Sinhala Unicode translation |
| **Translate to Singlish** | Instant translation into readable Sri Lankan Singlish |
| **Polish to English** | Converts Singlish/Sinhala/rough text into polished English |
| **Summarize Selection** | Crisp bullet-point summary of the selected passage |
| **Fix Grammar & Spelling** | Corrects grammar and spelling while keeping original meaning |

---

## 🏗️ Project Architecture

```text
sidelens-ai/
├── assets/
│   ├── hero-banner.png          # README banner
│   ├── install-step-1.png       # Annotated install guide (Step 1)
│   └── install-step-2.png       # Annotated install guide (Step 2)
├── entrypoints/
│   ├── background.ts            # Service worker: sidePanel, 6-action context menu & tab capture
│   ├── content.ts               # Page text extractor & Shadow DOM crop overlay
│   └── sidepanel/
│       ├── App.tsx              # App shell, aurora backdrop, Ctrl+K palette & state sync
│       ├── style.css            # Frosted/Crystal/Obsidian glass design tokens & animations
│       ├── index.html
│       ├── main.tsx
│       └── components/
│           ├── ChatTab.tsx              # Page context chat, starter grid & prompt drawer
│           ├── SnapVisionTab.tsx        # Crop/Full/Upload/Paste Vision AI + Lightbox + TTS
│           ├── PolisherTab.tsx          # Translate ⇄, Polish EN, Smart Reply & Quick Refine
│           ├── SettingsTab.tsx          # API key, model, voice, glass finish & theme controls
│           ├── CommandPalette.tsx       # Ctrl+K frosted glass command switcher
│           ├── PromptLibraryDrawer.tsx  # Built-in + custom saved prompt templates
│           ├── VoicePlayerBar.tsx       # Global floating TTS audio player bar
│           ├── VoiceMicButton.tsx       # Real-time speech-to-text dictation button
│           ├── MarkdownContent.tsx      # Compact GFM Markdown with code-block copy headers
│           ├── CopyButton.tsx
│           ├── SkeletonCard.tsx
│           └── Toast.tsx
├── public/icon/                 # Custom SideLens AI icons (16, 32, 48, 96, 128 px)
├── utils/
│   ├── gemini.ts                # Proxy-swappable Gemini REST API wrapper
│   ├── storage.ts               # Strict chrome.storage.local persistence layer
│   ├── speech.ts                # Smart TTS engine (EN + Sinhala auto-detect)
│   ├── voiceInput.ts            # Web Speech Recognition dictation controller
│   ├── image.ts                 # DPR & zoom-accurate offscreen canvas cropper
│   ├── chrome.ts                # Safe tab messaging & restricted-page handling
│   └── types.ts                 # Strict TypeScript definitions (zero `any`)
└── wxt.config.ts                # Manifest V3 permissions, commands & Vite setup
```

---

## 🛠️ Development & Build

```bash
npm install        # Install dependencies
npm run dev        # Start WXT dev mode with live reload
npm run compile    # Run strict TypeScript check (tsc --noEmit)
npm run build      # Build production extension -> .output/chrome-mv3/
npm run zip        # Create release-ready zip -> .output/sidelens-ai-1.0.0-chrome.zip
```

> **Note:** On **Release**, upload **`.output/sidelens-ai-1.0.0-chrome.zip`** as the release asset (do not zip the full source folder with `node_modules`).

---

## 🔒 Privacy & Security

- Your **Gemini API key**, **chat history**, **studio history**, **custom prompts**, and **preferences** are stored **locally only** inside `chrome.storage.local`.
- API requests are sent directly from your browser to the official Google Gemini endpoint (`generativelanguage.googleapis.com`) using the `x-goog-api-key` header — no intermediary tracking servers.
- Restricted browser pages (`chrome://`, `edge://`, Chrome Web Store) are handled gracefully with friendly notices.
- `utils/gemini.ts` isolates the transport endpoint in `GEMINI_CONFIG.proxyUrl` so you can easily swap in your own backend proxy later without touching UI components.

---

## 👨‍💻 Architect & Credits

<div align="center">

### **Chathunga Bimsara**
*Creator, Designer & Full-Stack Extension Developer*

[![GitHub Profile](https://img.shields.io/badge/GitHub-@chathunga2007-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/chathunga2007)
[![Repository](https://img.shields.io/badge/Repo-SideLens--AI-22d3ee?style=for-the-badge&logo=googlechrome&logoColor=white)](https://github.com/chathunga2007/SideLens-AI-Web-Extension)
[![Email](https://img.shields.io/badge/Email-Contact%20Me-6366f1?style=for-the-badge&logo=gmail&logoColor=white)](mailto:wggachathungabimsara2007@gmail.com)
[![Issues](https://img.shields.io/badge/Report%20Bug-Issues-34d399?style=for-the-badge&logo=github&logoColor=white)](https://github.com/chathunga2007/SideLens-AI-Web-Extension/issues)

</div>

### Powered By
- **[WXT](https://wxt.dev/)** — Next-gen Web Extension framework (Manifest V3)
- **[React 19](https://react.dev/)** & **[TypeScript](https://www.typescriptlang.org/)** — Strict, component-driven UI
- **[Tailwind CSS v4](https://tailwindcss.com/)** — Custom frosted glass & aurora design system
- **[Lucide React](https://lucide.dev/)** & **[react-markdown](https://github.com/remarkjs/react-markdown)** — Crisp icons & Markdown rendering
- **[Google Gemini API](https://aistudio.google.com/)** — `gemini-2.5-flash`, `gemini-2.5-flash-lite` & `gemini-2.5-pro`

---

<div align="center">

**SideLens AI v1.0.0** — Crafted with ❤️ by [**Chathunga Bimsara**](https://github.com/chathunga2007)

If SideLens AI helps your daily workflow, consider giving this repo a ⭐ **Star**!

</div>
