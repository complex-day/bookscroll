# Bookscroll — Product & Technical Build Plan

## 1. Vision
Turn waiting time (e.g., waiting for an AI agent to finish a task) from mindless Instagram Reels doom-scrolling into focused, swipeable **micro-reading**. Upload any book from your phone (`.pdf`, `.epub`, `.txt`, `.md`) or paste text, and Bookscroll converts it into an engaging, vertical snap-scrolling feed of bite-sized paragraphs and non-intrusive interactive cards.

---

## 2. Core Data Model (`src/types/`)

- **`Book`**
  - `id: string` (UUID)
  - `title: string`
  - `author: string`
  - `sourceType: 'demo' | 'txt' | 'md' | 'epub' | 'pdf' | 'paste'`
  - `totalCards: number`
  - `currentCardIndex: number`
  - `createdAt: number`
  - `lastReadAt: number`
- **`ScrollCard`**
  - `id: string`
  - `bookId: string`
  - `index: number`
  - `type: 'paragraph' | 'milestone' | 'reflection'`
  - `chapterTitle: string`
  - `text: string`
  - `promptOptions?: string[]` (for non-blocking interactive reflection cards)
  - `selectedOption?: string`
  - `wordCount: number`
- **`Highlight`**
  - `id: string`
  - `bookId: string`
  - `cardId: string`
  - `text: string`
  - `note?: string`
  - `createdAt: number`
- **`ReadingStats`**
  - `totalCardsRead: number`
  - `sprintsCompleted: number`
  - `currentStreakDays: number`
  - `lastActiveDate: string` (YYYY-MM-DD)
  - `estimatedMinutesSaved: number`
- **`UserPrefs`**
  - `theme: 'dark' | 'paper'`
  - `fontSize: 'sm' | 'md' | 'lg'`
  - `readingMode: 'flow' | 'study'` (`flow` = milestones only; `study` = reflections + milestones)
  - `activeBookId: string | null`

---

## 3. Smart Card Chunking Engine (`src/engine/`)
Raw book chapters have long paragraphs (150–400+ words) or rapid short dialogue lines that break reading flow on a phone screen. The chunker handles both deterministically:
1. **Artifact Cleanup:** Strip standalone page numbers, repeating running headers/footers (especially from PDF extractions), hyphenated line wraps, and extra whitespace.
2. **Resilient Sentence-Boundary Split:**
   - Treat **40–80 words** as a **soft target**.
   - **Never split a single sentence mid-way**, even if one long sentence exceeds 95 words.
3. **Dialogue Grouping:** Group consecutive rapid dialogue exchanges (short 1-line quoted/dashed utterances) onto a single card until reaching the soft word target rather than rendering 3-word lines on an empty screen.
4. **Non-Intrusive Interactive Injection:**
   - Insert a **`milestone` card** at chapter transitions or 25% intervals (*"25% Complete • 18 cards read — keep going!"*).
   - Insert a lightweight, 1-swipe-skippable **`reflection` card** every ~10–12 paragraph cards (shown when `readingMode === 'study'`, hidden/skipped in `'flow'` mode).

---

## 4. Implementation Milestones (1 Commit per Major Milestone)

### Milestone 0 — Planning, Rules & Flow (Completed + Refined)
- Add `AGENTS.md`, `docs/PLAN.md`, and `docs/FLOW.md`.
- Initialize Git repository and align rules with mobile performance & resilience constraints.

### Milestone 1 — Mobile-First Light App Shell
- Scaffold Vite + React + TypeScript + Tailwind CSS.
- Configure mobile viewport (`100dvh`), safe-area insets, Midnight Dark & Warm Paper CSS theme tokens, `UserPrefs` (`flow` vs `study` mode), and Web App Manifest basics.
- **Gate:** `tsc --noEmit` + `npm run build`
- **Commit:** `chore: scaffold lightweight mobile-first React + Vite + Tailwind app`

### Milestone 2 — Local-First Storage (`IndexedDB`), Persistence & Smart Chunker
- Implement `IndexedDB` wrapper for books, cards, highlights, and reading stats.
- Call `navigator.storage.persist()` on launch to protect iOS Safari/WebKit storage from 7-day eviction.
- Build resilient sentence- & dialogue-aware chunker + PDF artifact cleaner (`src/engine/`) with unit tests.
- Add 1-tap JSON Export / Import Library & Progress backup helper + built-in starter micro-book.
- **Gate:** `tsc --noEmit` + unit tests + `npm run build`
- **Commit:** `feat: add IndexedDB storage, smart card chunker, and starter book`

### Milestone 3 — Virtualized Reels-Style Snap Feed & Interactive Cards
- Build windowed/virtualized vertical snap-scroll feed (rendering only **current card ± 2 neighboring cards** in the DOM while preserving native CSS snap physics for 3,000–10,000+ card books).
- Build Paragraph, Milestone, and non-blocking Reflection card views (respecting `Flow Mode` vs `Active Study Mode`).
- Add floating right-rail actions (Aha!/Save Highlight, Theme toggle, Font Size toggle, Flow/Study mode toggle) and sleek top progress bar.
- **Gate:** `tsc --noEmit` + unit tests + `npm run build`
- **Commit:** `feat: build virtualized snap-scroll feed and interactive cards`

### Milestone 4 — Mobile-Safe Phone Book Upload Pipeline (`.txt`, `.md`, `.epub`, `.pdf`, Paste)
- Build mobile-friendly bottom-sheet uploader supporting phone file picker (`<input type="file">`) and text paste.
- Implement lightweight `.txt`/`.md` parser + lazy-loaded `.epub` (`jszip`) and **Web Worker-offloaded** `.pdf` (`pdfjs-dist`) extractors with artifact cleanup so the phone UI never freezes on 200+ page books.
- **Gate:** `tsc --noEmit` + unit tests + `npm run build`
- **Commit:** `feat: add phone book upload with Web Worker PDF, EPUB, and TXT parsing`

### Milestone 5 — Library, Highlights Vault, Backup & Agent-Wait Sprint Mode
- Build Library & Settings sheet (switch books, see % progress, delete book, 1-tap JSON Export/Import backup, export highlights as Markdown).
- Add **"Agent-Wait Sprint"** pill (2 min / 5 min / 10 min countdown timer + subtle completion celebration + daily cards/minutes-saved tracker).
- **Gate:** `tsc --noEmit` + unit tests + `npm run build`
- **Commit:** `feat: add library, JSON backup, highlights vault, and sprint timer`

### Milestone 6 — PWA Offline Polish & Performance Verification
- Add service worker / offline caching for app shell, keyboard navigation (`ArrowUp`/`ArrowDown`/`Space`), and haptic-friendly touch polish.
- Verify production bundle size and mobile responsiveness.
- **Gate:** `tsc --noEmit` + unit tests + `npm run build`
- **Commit:** `perf: add PWA offline support, keyboard shortcuts, and mobile polish`
