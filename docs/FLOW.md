# Bookscroll — User Flow & System Architecture Flow

## 1. Anti-Doomscroll User Loop (First-Open & Daily Use)

```mermaid
flowchart TD
    A["Open Bookscroll (Home Screen PWA / Mobile Browser)"] --> B{"Has saved book in IndexedDB?"}
    B -- "No (First Open)" --> C["Auto-load Starter Micro-Book"]
    B -- "Yes" --> D["Jump directly to last read card (< 1s)"]
    C --> E["Full-Screen Vertical Snap Feed"]
    D --> E

    E --> F["Swipe Up / Scroll Down to next bite-sized card"]
    F --> G{"Card Type?"}
    G -- "Paragraph Card" --> H["Read 35-75 word chunk -> Optional Highlight / Aha!"]
    G -- "Reflection Card" --> I["1-Tap Prompt (Agree / Key Idea / Skip)"]
    G -- "Milestone Card" --> J["Chapter / % Celebration + Streak Update"]

    H --> K["Auto-save currentCardIndex & ReadingStats"]
    I --> K
    J --> K
    K --> F
```

---

## 2. Phone Book Upload & Chunking Data Flow

```mermaid
flowchart LR
    U["Tap '+ Add Book' on Phone"] --> S["Select .pdf / .epub / .txt / .md or Paste Text"]
    S --> D{"File Type?"}
    D -- ".txt / .md / Paste" --> P1["Lightweight Text Parser"]
    D -- ".epub" --> P2["Lazy-load JSZip -> Extract Spine XHTML"]
    D -- ".pdf" --> P3["Lazy-load pdfjs-dist -> Extract Page Text"]

    P1 --> N["Normalize & Clean Line Breaks"]
    P2 --> N
    P3 --> N

    N --> C["Smart Chunker (35-75 words/card + Milestone & Reflection injection)"]
    C --> DB[("IndexedDB: books + cards")]
    DB --> F["Open Feed at Card #0 immediately"]
```

---

## 3. Agent-Wait Sprint Mode Flow

```mermaid
sequenceDiagram
    participant User
    participant Feed as Scroll Feed
    participant Timer as Sprint Pill (2m / 5m / 10m)
    participant DB as IndexedDB Stats

    User->>Feed: Starts AI agent task, opens Bookscroll
    User->>Timer: Taps "3m Sprint" pill in top bar
    Timer->>Feed: Starts subtle countdown without blocking text
    loop While Agent Runs
        User->>Feed: Swipes through 6-12 bite-sized book cards
        Feed->>DB: Saves card index & increments cardsRead
    end
    Timer-->>User: Subtle completion banner ("Sprint complete • 9 cards read • ~3m doomscroll avoided")
    User->>Feed: Keeps reading or returns to coding agent
```

---

## 4. Mobile UI Surface Map (Minimalist 2-Surface Architecture)

To keep the app ultra-light and distraction-free, there are only **two primary surfaces**:

1. **Primary Surface — Full-Screen Scroll Feed (`100dvh`)**
   - **Top slim bar:** Book title + Chapter pill + `Sprint Timer` pill + thin progress line.
   - **Center canvas:** Clean, centered card typography (max 65ch / mobile-padded) with generous breathing room.
   - **Bottom-right minimal action rail (thumb-reachable):**
     - `Aha! / Highlight` (heart/sparkle toggle)
     - `Library / + Add Book`
     - `Theme & Font (Aa)`
   - **No bottom tab bar clutter:** Maximum reading space, exact Reels focus.

2. **Slide-Up Bottom Sheet — Library, Upload & Highlights**
   - **Upload tab/button:** Pick file from phone or paste text.
   - **My Books list:** Cover-free clean list with `% complete`, card count, tap to switch, swipe/button to delete.
   - **Highlights Vault:** Saved cards across books + 1-tap "Copy / Export Markdown".
