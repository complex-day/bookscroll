# Bookscroll — Agent Rules (`AGENTS.md`)

These rules govern every AI agent and developer working on **Bookscroll**. Follow them strictly before writing or committing any code.

---

## 1. Product North Star
- **Goal:** Replace mindless Instagram/Shorts doom-scrolling during short waits (e.g., while waiting on coding agents) with addictive, bite-sized, interactive book reading.
- **Zero Friction:** Opening the app must drop the user directly into their current reading card in **< 1 second**. No login wall, no cluttered dashboard on launch.
- **Smart Chunker Resilience (No Awkward Cuts):**
  - Target **40–80 words** per card as a **soft target**, never a hard clamp.
  - **Never break a single sentence mid-way**, even if that sentence exceeds 95 words.
  - **Group rapid dialogue exchanges** (short 1-line conversations/utterances) onto a single card instead of rendering 3-word fragments on an empty full screen.
- **Mobile-First, Light App:** Designed primarily for one-handed thumb scrolling on a phone (`100dvh`, safe-area padding, `44px+` touch targets) while remaining usable on desktop via keyboard arrows/wheel.

---

## 2. Tech Stack & Performance Rules
- **Stack:** React + TypeScript + Vite + Tailwind CSS + `lucide-react`.
- **Bundle & Worker Discipline:** Keep the initial JS bundle lightweight for fast mobile loads.
  - Heavy file parsers (`pdfjs-dist` for PDF, `jszip` for EPUB) **must be dynamically imported (`import(...)`)** only when the user actually uploads a `.pdf` or `.epub` file — never bundled into the initial page load.
  - **Mobile-Safe Extraction:** Offload heavy PDF parsing (`pdfjs-dist`) to a **Web Worker** so the phone UI thread never freezes on 200+ page books. Strip common PDF extraction artifacts (standalone page numbers, repeating headers, and footers) before chunking.
- **Infinite Virtualization (DOM Protection):**
  - A full book can produce **3,000–10,000+ cards**. **Never render all cards in the DOM at once.**
  - Implement lightweight windowing/virtualization (render only **current card ± 2 neighboring cards** in the DOM, preserving scroll geometry) while maintaining native CSS vertical snap feel to prevent mobile browser OOM crashes.
- **Offline Persistence & Cross-Device Portability:**
  - Store books, cards, reading positions, highlights, and sprint stats locally in `IndexedDB` (with small UI preferences like theme, font size, and reading mode in `localStorage`). Never upload user books to external servers.
  - Call `navigator.storage.persist()` on app launch (when supported) to prevent iOS Safari/WebKit from auto-clearing `IndexedDB` after inactivity.
  - Provide a **1-tap "Export / Import Library & Progress (JSON)"** backup flow in Settings/Library so users can transfer reading state between phone and PC without a login backend.
- **PWA Ready:** Include a valid Web App Manifest and service-worker/offline caching strategy for app shell assets once M6 is reached.

---

## 3. Code & Architecture Standards
- **Modular Structure:** Keep concerns strictly separated under `src/`:
  - `src/types/` — Shared TypeScript interfaces (`Book`, `ScrollCard`, `Highlight`, `ReadingStats`, `UserPrefs`)
  - `src/engine/` — Pure functions for PDF/text artifact cleanup, sentence- & dialogue-aware chunking, and interactive card generation (easy to unit test)
  - `src/parsers/` — Format-specific extractors (`txt`, `md`, `epub`, `pdf` + Web Worker wrapper) returning normalized chapter/paragraph data
  - `src/storage/` — `IndexedDB` persistence layer, JSON export/import backup, `navigator.storage.persist()` helper, and `localStorage` preferences wrapper
  - `src/components/` — Focused, small UI components (virtualized snap feed, card types, upload sheet, library, sprint timer)
  - `src/data/` — Built-in starter micro-book for instant first-run experience
- **Type Safety:** Strict TypeScript (`strict: true`). No `any` unless wrapping untyped third-party parser output, and narrow immediately at the boundary.
- **No Duplicated Logic:** Extract shared card-formatting, progress math, and theme tokens into reusable utilities.

---

## 4. UI / UX & Accessibility Rules
- **Reels-Style Snap Feed:** Use native CSS vertical scroll snapping (`scroll-snap-type: y mandatory`, `scroll-snap-align: start`) on a `100dvh` container paired with DOM windowing (`current ± 2`) for buttery 60fps mobile feel without memory bloat.
- **Comfortable Reading Themes:** Support at least **Midnight Dark** (OLED-friendly) and **Warm Paper** (low-eyestrain sepia/cream), plus adjustable font size (`S`, `M`, `L`).
- **Safe Areas & Motion:** Respect `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` and `@media (prefers-reduced-motion: reduce)`.
- **Non-Intrusive Interactive Cards:**
  - Reflection and milestone cards must be **non-blocking** (1-swipe to skip, never a mandatory modal).
  - Support a reading mode toggle in Settings: **"Flow Mode"** (pure reading, milestones only) vs. **"Active Study Mode"** (reflections enabled).

---

## 5. Verification & Git / GitHub Workflow Rules
- **Developer Velocity Gate:**
  - **Intermediate micro-commits:** Run TypeScript check (`npx tsc --noEmit`) and relevant module unit tests.
  - **Major milestone completion (M1, M2, M3, etc.):** Run TypeScript check (`npx tsc --noEmit`), unit tests, **and** full production build (`npm run build`) before committing.
  - Never commit broken builds or failing type checks.
- **Milestone-Based Atomic Commits:** Every completed feature or milestone must be committed separately using Conventional Commits:
  - `chore:` setup, config, docs
  - `feat:` new user-facing capability
  - `fix:` bug fix
  - `perf:` bundle/scroll optimization
  - `refactor:` internal cleanup
- **GitHub Sync:** Whenever a remote (`origin`) is configured, push each verified milestone commit to GitHub immediately after committing and report the commit hash + summary to the user.
- **No Secrets:** Never commit `.env` files, API keys, or personal book files.
