# chatbox-afk

A zero-dependency, themeable idle animation overlay for chatbot inputs.  
When a user leaves an empty chatbox idle, it smoothly transitions into an interactive seasonal scene (e.g., an inward-creeping frost effect with randomized pixel-art winter vignettes), partially clears on hover for readability, and dismisses when clicked or typed into.

Works out of the box in **JavaScript, TypeScript, JSX, TSX, React, Next.js, Vite, Vue, and plain HTML**.

---

## Features

- **Empty-Input Guard:** Automatically detects `<textarea>`, `<input>`, and `[contenteditable]` elements—never activates while the user has typed text.
- **3-State Interaction Model:**
  - `active`: Normal chatbox.
  - `freezing` → `frozen`: Organic transition effect followed by continuous ambient particles and looping mini-scenes.
  - `hover-thawed`: Hovering clears the center so buttons/placeholders remain readable while keeping subtle corner effects.
  - Clicking or focusing immediately restores `active`.
- **Responsive & Resizable:** Uses `ResizeObserver` to dynamically adapt to any chatbox dimensions.
- **Randomized Scene Director:** Shuffle-bag sequencing with per-scene randomization (entry sides, speeds, colors).
- **Theme-Agnostic Plugin System:** Ships with a built-in `winter` theme (Ice Skaters, Ice Hockey, Ice Fishing, Kiting, Snowball Fight) and supports registering custom seasonal themes (`halloween`, `christmas`, etc.).
- **Zero Dependencies & TypeScript Ready:** Includes `.d.ts` declarations with no build step required.

---

## Installation

### From GitHub (via `npm`, `pnpm`, or `yarn`)
```bash
# Latest main branch
npm install github:Rahat47313/chatbox-afk

# Or pinned to a release tag (recommended)
npm install github:Rahat47313/chatbox-afk#v1.0.0