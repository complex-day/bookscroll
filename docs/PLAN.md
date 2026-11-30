# Bookscroll — Product & Technical Build Plan

## 1. Vision
Turn waiting time (e.g., waiting for an AI agent to finish a task) from mindless Instagram Reels doom-scrolling into focused, swipeable **micro-reading**. Upload any book from your phone (`.pdf`, `.epub`, `.txt`, `.md`) or paste text, and Bookscroll converts it into an engaging, vertical snap-scrolling feed of bite-sized paragraphs and interactive reflection cards.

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
  - `promptOptions?: string[]` (for interactive reflection cards)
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

---

## 3. Smart Card Chunking Engine (`src/engine/`)
Raw book chapters have long paragraphs (150–400+ words) that feel exhausting on a phone screen. The chunker solves this deterministically:
1. **Normalize:** Clean weird PDF line-breaks, hyphenated line wraps, and extra whitespace while preserving paragraph intent.
2. **Sentence-Boundary Split:** Split paragraphs exceeding ~70 words into **2–4 sentence cards** (target 35–75 words) so each card reads in ~15–25 seconds — matching the pacing of a short Reel.
3. **Interactive Injection:**
   - Insert a **`milestone` card** at chapter transitions or every 25% of a book (*"25% Complete • 18 cards read — keep going!"*).
   - Insert a lightweight **`reflection` card** every ~10–12 paragraph cards with a quick 1-tap prompt (*"Key takeaway worth remembering?"* / *"Agree / Disagree / Save Idea"*) to break passive scrolling.

---

## 4. Implementation Milestones (1 Commit per Milestone)

### Milestone 0 — Planning, Rules & Flow (Current)
- Add `AGENTS.md`, `docs/PLAN.md`, and `docs/FLOW.md`.
- Initialize Git repository and connect GitHub remote.
- **Commit:** `chore: add project plan, agent rules, and user/data flows`

### Milestone 1 — Mobile-First Light App Shell
- Scaffold Vite + React + TypeScript + Tailwind CSS.
- Configure mobile viewport (`100dvh`), safe-area insets, Midnight Dark & Warm Paper CSS theme tokens, and Web App Manifest basics.
- **Commit:** `chore: scaffold lightweight mobile-first React + Vite + Tailwind app`

### Milestone 2 — Local-First Storage (`IndexedDB`) & Smart Chunker
- Implement `IndexedDB` wrapper for books, cards, highlights, and reading stats.
- Build sentence-aware text chunker (`src/engine/chunker.ts`) + unit tests.
- Add 1 short built-in starter book so first open is immediately playable.
- **Commit:** `feat: add IndexedDB storage, smart card chunker, and starter book`

### Milestone 3 — Reels-Style Vertical Snap Feed & Interactive Cards
- Build full-screen vertical snap-scroll feed (`scroll-snap-type: y mandatory`) with IntersectionObserver progress tracking (auto-saves exact card index).
- Build Paragraph, Milestone, and Interactive Reflection card views.
- Add floating right-rail actions (Aha!/Save Highlight, Quick Note, Theme toggle, Font Size toggle) and sleek top progress bar.
- **Commit:** `feat: build vertical snap-scroll reading feed and interactive cards`

### Milestone 4 — Phone Book Upload Pipeline (`.txt`, `.md`, `.epub`, `.pdf`, Paste)
- Build mobile-friendly bottom-sheet uploader supporting phone file picker (`<input type="file">`) and text paste.
- Implement lightweight `.txt`/`.md` parser + **lazy-loaded** `.epub` (`jszip`) and `.pdf` (`pdfjs-dist`) extractors so initial app load stays ultra-light.
- Show clean parsing progress & instant "Start Scrolling" transition.
- **Commit:** `feat: add phone book upload with lazy PDF, EPUB, and TXT parsing`

### Milestone 5 — Library, Highlights Vault & Agent-Wait Sprint Mode
- Build Library sheet (switch books, see % progress, delete book, export highlights as Markdown).
- Add **"Agent-Wait Sprint"** pill (2 min / 5 min / 10 min countdown timer + subtle completion celebration when your agent is likely done + daily cards/minutes-saved tracker).
- **Commit:** `feat: add library drawer, highlights vault, and agent-wait sprint timer`

### Milestone 6 — PWA Offline Polish & Performance Verification
- Add service worker / offline caching for app shell, keyboard navigation (`ArrowUp`/`ArrowDown`/`Space`), and haptic-friendly touch polish.
- Run Lighthouse/bundle check to verify fast mobile load and clean build.
- **Commit:** `perf: add PWA offline support, keyboard shortcuts, and mobile polish`
