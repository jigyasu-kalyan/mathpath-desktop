# MathPath Desktop — Community-Driven Personalized Mathematics Learning Roadmap

Built with **Electron**, **React**, **Vite**, and **Firebase** for Problem Statement #354.

## Desktop Features
- **Personalized Roadmap Generator**: Customize domains (`Linear Algebra`, `Probability`, `Statistics`, `Calculus`, `Number Theory`, `Discrete Mathematics`), knowledge level, and learning goal.
- **Split-Pane Roadmap & Topic Inspector**: Track progress node-by-node, inspect core mathematical ideas, take persistent personal study notes per topic, and open multi-format resources in your default browser.
- **Native Desktop Integration (`electron/main.cjs` + `electron/preload.cjs`)**:
  - Persistent JSON storage in Electron's `userData` directory (`mathpath-store.json`)
  - Native OS file picker for attaching math diagrams/images (`dialog.showOpenDialog`)
  - Native desktop notifications with click-to-focus deep linking (`Notification`)
  - Keyboard shortcut `Cmd+K` / `Ctrl+K` for instant search
- **Community & Real-Time Study Rooms**: Contribute resources/problems and chat in domain rooms with optimistic UI (`Sending` → `Sent` → `Delivered` / `Failed` + `Retry`) and optional Firebase live sync.

## Run in Development
```bash
npm install
npm run dev
```

## Build Production Bundle & Lightweight macOS Executable (< 1 MB)
```bash
npm run build
npm run dist:lite   # Builds native WKWebView MathPath.app, .dmg (416 KB), and .zip (233 KB)
```
*(Or run `npm run dist:mac` if you specifically want the ~128 MB Electron Chromium bundle.)*
Packaged output is created inside `release/`.
