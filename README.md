# Bookscroll

**Instagram Reels-style bite-sized book reading** — turn coding-agent wait time into calm, focused reading instead of mindless doom-scrolling.

**Live App:** https://complex-day.github.io/bookscroll/

## Features
- **Zero-Friction Launch:** Opens straight into your current reading card in `< 1s` with no login wall.
- **Reels-Style Virtualized Snap Feed:** Smooth native `100dvh` vertical scroll-snap paired with `current ± 2` DOM windowing so 3,000–10,000+ card books never crash mobile browsers.
- **Smart Chunker:** Soft 40–80 word cards that never split a single sentence mid-way, group rapid dialogue exchanges together, and strip PDF headers/footers/page numbers.
- **Phone Upload & Paste:** Supports `.pdf` (offloaded to a Web Worker), `.epub` (lazy-loaded `JSZip`), `.txt`, `.md`, and pasted articles — 100% offline inside `IndexedDB`.
- **Non-Intrusive Interactive Cards:** Switch anytime between **Flow Mode** (milestones only) and **Active Study Mode** (skippable reflection prompts).
- **Agent-Wait Sprint Mode & Backup:** Built-in `2m / 5m / 10m` wait timer, Markdown highlights export, and 1-tap JSON Library & Progress Export/Import for moving between phone and PC.

## Development
```bash
npm install
npm run dev      # Start Vite dev server
npm test         # Run unit tests (Vitest)
npm run typecheck
npm run build    # Typecheck + production build
```

## Install on Phone (PWA)
Open the deployed app in Safari (iOS) or Chrome (Android) and tap **Add to Home Screen** for a full-screen offline reading experience.
