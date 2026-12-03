# Spokn

**Speak naturally. Write effortlessly.**

Spokn is a Windows desktop dictation app. Hold a shortcut in any app, speak, and release: Spokn transcribes your speech with Groq, formats it in your chosen writing style (Polished, Casual or Raw) and types it where your cursor is.

## Install

Run `release\Spokn-Setup-1.0.0.exe` (build it with `npm run dist`, see below). The installer:

- installs for your Windows account only, with no administrator rights needed;
- lets you choose the install folder;
- adds **Spokn** to the Start menu and the desktop;
- can be removed from **Settings > Apps > Installed apps**. Your history, dictionary, settings and API key are kept in `%APPDATA%\Spokn` unless you delete that folder.

The installer isn't code-signed, so Windows SmartScreen may say "Windows protected your PC". Click **More info**, then **Run anyway**.

After installing, open Spokn, add your Groq API key in **Settings > Groq API**, and hold your shortcut to dictate. Turn on **Settings > General > Start with Windows** to have Spokn start automatically in the tray.

## Development

Requirements: Windows 10/11 and Node.js 20.19+ or 22.12+ (tested with Node 24). In PowerShell, use `npm.cmd` if script execution is disabled.

```powershell
npm install        # install dependencies (downloads Electron)
npm run dev        # run with hot reload for the interface
```

```powershell
npm run build      # type-check + production build into out/
npm start          # launch the production build
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the Vite dev server and launches Electron. Interface changes hot-reload. Restart it after editing `src/main` or `src/preload`. |
| `npm run typecheck` | Runs TypeScript on the main/preload code and on the renderer. |
| `npm run build` | Type-checks, then bundles main, preloads and renderer into `out/`. |
| `npm start` | Runs the built app from `out/`. |
| `npm run dist` | Builds everything and creates the Windows installer `release/Spokn-Setup-<version>.exe` with electron-builder. `release/win-unpacked/Spokn.exe` is the same app without installing. |
| `node scripts/generate-icons.mjs` | Regenerates `resources/icon.png`, `icon.ico` and the tray icons from the logo geometry. |

Normal use never needs administrator rights.

## Tech stack

Electron 45 · React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · Motion · Lucide icons · Geist (bundled locally through `@fontsource-variable/geist`).

## What works in this phase

- **Window:** frameless window with a custom title bar (minimize, maximize/restore, close, double-click to maximize). The window can be resized down to 880×580.
- **Tray:** tray icon with Open, History, Settings and Quit. With *Minimize to system tray* on, closing the window hides it to the tray. Launching the app a second time brings the existing window back (single instance).
- **Navigation:** Overview, History, Dictionary and Settings, with animated transitions. Keyboard shortcuts: `Ctrl+1` to `Ctrl+4` switch pages and `Ctrl+,` opens Settings.
- **Overview:** microphone control with a live waveform fed by real microphone amplitude. Statistics (words, time saved, sessions) are calculated from saved history and start at zero. When there are no dictations yet, a getting-started checklist is shown.
- **Recording (microphone check):** *Start recording* opens the selected microphone, shows the overlay and streams real levels to it. When you stop, Spokn tells you how much audio it captured. **The audio is discarded. Nothing is transcribed, uploaded or saved.**
- **History:** search, grouping by day, word count, duration, copy, delete, and clear all (with a confirmation dialog). Stored in `history.json`. No sample entries are included.
- **Dictionary:** add, edit inline, delete, search and filter words, names and technical terms. Duplicates are rejected. Stored in `dictionary.json`.
- **Settings:** settings are saved as soon as you change them and checked in the main process.
  - General: start with Windows (Windows login item), minimize to tray, Dark/Light/System appearance, reset.
  - Audio: choose a microphone, see the Windows permission status (with a link to Windows privacy settings), view a live input level and run a microphone test.
  - Dictation: shortcut recorder, language and the formatting toggles. These preferences are saved now and labeled **Next phase**. A *Preview overlay* button plays the overlay states with simulated audio and is labeled as a preview.
  - API: save, replace and remove the Groq key and see it masked. *Test connection* sends one real read-only request to `GET https://api.groq.com/openai/v1/models` and reports whether the key is connected, invalid or unreachable. A link opens console.groq.com/keys.
  - Privacy: turn history saving on or off, clear all local data, and read how data is handled.
- **Floating overlay:** a separate 240×52 window shaped like a pill. It is transparent, always on top, does not take focus, ignores the mouse, has no taskbar entry, and appears at the bottom center of the display the cursor is on. It has recording, processing, success and error states.

## Dictation (how it works)

Hold your shortcut (default `Ctrl+Shift+Space`, configurable, single modifiers such as `Ctrl` allowed) in any app, speak, and release:

1. A low-level keyboard hook (`uiohook-napi`, `src/main/services/hotkey.ts`) detects the hold. Taps shorter than 300 ms and combos like `Ctrl+C` are ignored.
2. The main window's renderer records the microphone with `MediaRecorder` (it keeps working while hidden in the tray). The pill shows live levels on the screen your mouse is on.
3. On release the audio goes to the main process, then to Groq Whisper (`whisper-large-v3-turbo`) with your dictionary as a spelling hint, then to a Groq chat model for cleanup (punctuation, filler words, grammar).
4. The text is pasted into the focused app (clipboard + simulated `Ctrl+V`; your previous clipboard is restored) and saved to History.

Near-silent recordings are not sent, because Whisper tends to invent text from silence. The **Start recording** button on Overview does the same but copies the result to the clipboard instead of pasting.

## Not implemented yet

- Packaging into an installer (for example with electron-builder).
- Choosing which monitor the pill appears on (it follows the mouse).
## Architecture

```
src/
├─ shared/            Types and IPC channel names shared by every process (no runtime deps)
│  ├─ types.ts        Settings, HistoryEntry, DictionaryEntry, SpoknApi contract, defaults
│  └─ ipc.ts          IPC channel constants
├─ main/              Electron main process (Node)
│  ├─ index.ts        App lifecycle, single-instance lock, permission policy
│  ├─ env.ts          Dev/prod URLs, paths, trusted-origin check
│  ├─ ipc.ts          IPC handlers. Every handler checks the sender and validates input
│  ├─ tray.ts         System tray
│  ├─ windows/        mainWindow.ts (frameless app window), overlayWindow.ts (floating pill)
│  ├─ storage/        jsonStore.ts (atomic JSON files), stores.ts, validation.ts
│  └─ services/       secrets.ts (safeStorage), groq.ts (connection test), interfaces.ts
├─ preload/           Sandboxed bridges exposed with contextBridge
│  ├─ index.ts        window.spokn: narrow, typed API for the main window
│  └─ overlay.ts      window.spoknOverlay: receive-only API for the overlay
└─ renderer/          React UI (Vite, two HTML entry points)
   ├─ index.html / overlay.html
   └─ src/
      ├─ App.tsx, main.tsx, overlay.tsx
      ├─ pages/       Overview, History, Dictionary, Settings (+ settings/ sections)
      ├─ components/  TitleBar, Sidebar, Logo, Waveform, MicOrb, LevelMeter, ShortcutRecorder,
      │               ConfirmDialog, HistoryItem, ui.tsx primitives, overlay/OverlayPill
      ├─ services/    microphone.ts (getUserMedia + analyser), levels.ts (amplitude pub/sub)
      ├─ state/       AppState (mirrors main-process data), Toast
      └─ styles/      global.css (design tokens for dark and light themes)
scripts/              dev.mjs, build.mjs, config.mjs (Vite configs), generate-icons.mjs
resources/            App and tray icons
```

### Security model

- All windows use `contextIsolation: true`, `sandbox: true` and `nodeIntegration: false`. Each preload is bundled into one self-contained file, so the sandbox can load it.
- The renderer only reaches the main process through the methods in `SpoknApi`. Handlers reject senders outside Spokn's own pages and validate every argument (`storage/validation.ts`).
- The **Groq API key** is encrypted with Electron `safeStorage` (Windows DPAPI) in the main process. The renderer only ever receives a masked value such as `gsk_••••••••••3f9a`. The key is never logged.
- Only Spokn's own pages get microphone permission. All other permission requests are denied. Navigation and new windows are blocked. The production HTML includes a strict Content Security Policy.

### Data location

Everything is stored under `%APPDATA%\Spokn\data\` (`settings.json`, `history.json`, `dictionary.json`, `groq.key.enc`). Settings › Privacy shows the exact path and has a button to clear all of it. To keep test data separate, set `SPOKN_USER_DATA` to another folder before launching.

### Waveform data flow

`MicrophoneMonitor` (renderer) → `LevelEmitter` → the Overview waveform and orb
                       ↘ throttled to about 30 fps → IPC `overlay:level` → main → overlay window → `Waveform`

`Waveform` accepts any `LevelSource`, so in the next phase it needs no changes to show real dictation audio.
