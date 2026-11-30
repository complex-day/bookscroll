# Bookscroll — Agent Rules (`AGENTS.md`)

These rules govern every AI agent and developer working on **Bookscroll**. Follow them strictly before writing or committing any code.

---

## 1. Product North Star
- **Goal:** Replace mindless Instagram/Shorts doom-scrolling during short waits (e.g., while waiting on coding agents) with addictive, bite-sized, interactive book reading.
- **Zero Friction:** Opening the app must drop the user directly into their current reading card in **< 1 second**. No login wall, no cluttered dashboard on launch.
- **Never Show a Wall of Text:** Every scroll card must stay concise (target **35–75 words**, max ~95 words). Long book paragraphs must be cleanly split at sentence boundaries.
- **Mobile-First, Light App:** Designed primarily for one-handed thumb scrolling on a phone (`100dvh`, safe-area padding, `44px+` touch targets) while remaining usable on desktop via keyboard arrows/wheel.

---

## 2. Tech Stack & Performance Rules
- **Stack:** React + TypeScript + Vite + Tailwind CSS + `lucide-react`.
- **Bundle Discipline:** Keep the initial JS bundle lightweight for fast mobile loads.
  - Heavy file parsers (e.g., `pdfjs-dist` for PDF, `jszip` for EPUB) **must be dynamically imported (`import(...)`)** only when the user actually uploads a `.pdf` or `.epub` file — never bundled into the initial page load.
- **Local-First Storage:** Store books, cards, reading positions, highlights, and sprint stats locally in `IndexedDB` (with small UI preferences like theme/font size in `localStorage`). Never upload user books to external servers.
- **PWA Ready:** Include a valid Web App Manifest and service-worker/offline caching strategy for app shell assets once M6 is reached.

---

## 3. Code & Architecture Standards
- **Modular Structure:** Keep concerns strictly separated under `src/`:
  - `src/types/` — Shared TypeScript interfaces (`Book`, `Card`, `Highlight`, `ReadingStats`, `UserPrefs`)
  - `src/engine/` — Pure functions for text cleanup, sentence-aware chunking, and interactive card generation (easy to unit test)
  - `src/parsers/` — Format-specific extractors (`txt`, `md`, `epub`, `pdf`) returning normalized chapter/paragraph data
  - `src/storage/` — `IndexedDB` persistence layer & `localStorage` preferences wrapper
  - `src/components/` — Focused, small UI components (feed, card types, upload sheet, library, sprint timer)
  - `src/data/` — Built-in starter micro-book for instant first-run experience
- **Type Safety:** Strict TypeScript (`strict: true`). No `any` unless wrapping untyped third-party parser output, and narrow immediately at the boundary.
- **No Duplicated Logic:** Extract shared card-formatting, progress math, and theme tokens into reusable utilities.

---

## 4. UI / UX & Accessibility Rules
- **Reels-Style Snap Feed:** Use native CSS vertical scroll snapping (`scroll-snap-type: y mandatory`, `scroll-snap-align: start`) on a `100dvh` container for buttery 60fps mobile feel without heavy animation libraries.
- **Comfortable Reading Themes:** Support at least **Midnight Dark** (OLED-friendly) and **Warm Paper** (low-eyestrain sepia/cream), plus adjustable font size (`S`, `M`, `L`).
- **Safe Areas & Motion:** Respect `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` and `@media (prefers-reduced-motion: reduce)`.
- **Active Engagement:** Break passive scrolling by injecting lightweight interactive cards (chapter milestones, 1-tap takeaways/reflections) without breaking reading flow.

---

## 5. Verification & Git / GitHub Workflow Rules
- **Pre-Commit Gate:** Before **every** commit, run:
  1. TypeScript check (`npx tsc --noEmit`)
  2. Production build (`npm run build`)
  3. Unit/smoke tests if present for the touched module
  Never commit broken builds or failing type checks.
- **Milestone-Based Atomic Commits:** Every completed feature or milestone must be committed separately using Conventional Commits:
  - `chore:` setup, config, docs
  - `feat:` new user-facing capability
  - `fix:` bug fix
  - `perf:` bundle/scroll optimization
  - `refactor:` internal cleanup
- **GitHub Sync:** Whenever a remote (`origin`) is configured, push each verified milestone commit to GitHub immediately after committing and report the commit hash + summary to the user.
- **No Secrets:** Never commit `.env` files, API keys, or personal book files.
