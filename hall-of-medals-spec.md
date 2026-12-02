# The Hall of Medals — Build Spec

A single-page, scroll-driven exhibition of 100 medals, staged like a classic theatre performance.

**Structure:** Curtain (Act 1) → Medal Gallery (Act 2) → Finale (Act 3) → Curtain closes

**Mood:** Classic red-and-gold theatre — deep velvet reds, warm gold accents, spotlight lighting, elegant serif type.

**Stack:** Plain HTML / CSS / JavaScript + GSAP (ScrollTrigger). No framework, no build step required.

---

## 1. Project Structure

```
hall-of-medals/
├── index.html
├── css/
│   ├── base.css          # variables, reset, typography
│   ├── curtain.css       # Act 1 + closing curtain
│   ├── gallery.css       # Act 2 grid + medal flip
│   └── finale.css        # Act 3 carousels + rope divider
├── js/
│   ├── main.js           # loads medals.json, boots each section
│   ├── curtain.js        # opening + closing curtain timelines
│   ├── gallery.js        # grid render, flip, sheen, counter, sound
│   ├── finale.js         # carousels, hover pause, click-to-filter
│   └── utils.js          # helpers (debounce, isTouch, reducedMotion)
├── data/
│   └── medals.json
├── assets/
│   ├── medals/           # 001-front.webp, 001-back.webp, ...
│   ├── icons/sports/     # one SVG per sport (football.svg, ...)
│   ├── textures/         # velvet.webp, rope.webp (optional)
│   └── sounds/clink.mp3
└── README.md
```

GSAP + ScrollTrigger via CDN:

```html
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/ScrollTrigger.min.js"></script>
```

---

## 2. Data — `medals.json`

The grid and both carousels are generated from this file. Adding a new medal = adding one entry + its two images.

```json
[
  {
    "id": 1,
    "name": "Inter-College Athletics Gold",
    "sport": "Athletics",
    "year": 2019,
    "front": "assets/medals/001-front.webp",
    "back": "assets/medals/001-back.webp"
  }
]
```

| Field   | Type   | Notes                                                                 |
|---------|--------|-----------------------------------------------------------------------|
| `id`    | number | 1–100, sets grid order and counter number                             |
| `name`  | string | Shown on the caption / back-side label                                |
| `sport` | string | **Must be spelled consistently** — it groups medals for the carousel and filter |
| `year`  | number | Optional; omit or `null` if unknown                                   |
| `front` | string | Path to front image                                                   |
| `back`  | string | Path to back image                                                    |

**Sport list** is derived automatically: `[...new Set(medals.map(m => m.sport))]`, sorted alphabetically.
**Sport icons** are looked up as `assets/icons/sports/<sport-slug>.svg` (e.g. "Table Tennis" → `table-tennis.svg`); a generic medal icon is used if one is missing.

---

## 3. Design Tokens (`base.css`)

```css
:root {
  /* Theatre palette */
  --velvet-deep:   #4a0a0f;
  --velvet:        #7a1018;
  --velvet-light:  #a3202a;
  --stage-black:   #0d0a08;
  --gold:          #c9a24a;
  --gold-bright:   #f1d27a;
  --gold-dim:      #8a6d2c;
  --brass:         #b08d3c;
  --cream:         #f3e9d2;

  /* Type */
  --font-display: "Playfair Display", "Cormorant Garamond", serif;
  --font-body:    "Cormorant Garamond", Georgia, serif;
  --font-ui:      "Inter", system-ui, sans-serif;  /* counter, small labels */

  /* Medal sizing */
  --cols: 10;
  --gap: clamp(8px, 1.2vw, 20px);
  --medal-edge: #9c7a30;
}

@media (max-width: 1024px) { :root { --cols: 5; } }
@media (max-width: 600px)  { :root { --cols: 3; } }
```

- Page background: `--stage-black` with a subtle radial warm glow at the centre (stage floor light).
- Headings: `--font-display`, gold, generous letter-spacing on small caps.
- Fonts via Google Fonts with `display=swap`.

---

## 4. Act 1 — The Curtain Opening

### Look
- Two curtain panels (left + right), each 50vw × 100vh, filling the screen.
- Velvet look: vertical repeating gradient for folds + a velvet texture overlay, darker at the edges, a gold fringe/tassel trim along the bottom edge, and a gold valance (the horizontal pelmet) across the top.
- Behind the curtains: a soft spotlight (radial gradient) with floating dust particles (≈40–60 small, low-opacity dots drifting slowly upward, canvas or absolutely positioned divs).
- Title stitched across the centre of the curtain:
  - **"The Hall of Medals"** (large, gold, display serif)
  - Subtitle: *"A Collection of 100 Medals"*
- "Scroll to begin" cue at the bottom: small gold text + a gently bobbing chevron.

### Scroll behaviour (GSAP ScrollTrigger)
- The curtain section is **pinned** for roughly 150–200vh of scroll.
- Timeline scrubbed to scroll (`scrub: 1` for a soft follow):
  1. Title + scroll cue fade out and drift up (0 → 15%).
  2. Left panel moves `xPercent: -100`, right panel `xPercent: 100` (15% → 85%).
  3. While parting, each panel also lifts slightly (`y: -4%`) and skews/bunches at the inner edge (`scaleX` slightly reduced on the leading fold), like a drape being drawn.
  4. Spotlight radius grows from small/tight to wide, brightness increases (20% → 100%).
- **Reversible:** scrolling back up closes the curtains again (scrub handles this automatically).

### The reveal
- The gallery's **first 2–3 rows** sit directly behind the curtains inside the stage, so as the curtains part the medals are literally revealed on stage, lit by the widening spotlight.
- Once the pin releases, the user scrolls naturally into the rest of the grid.

```js
gsap.timeline({
  scrollTrigger: {
    trigger: "#curtain-stage",
    start: "top top",
    end: "+=180%",
    scrub: 1,
    pin: true
  }
})
.to(".curtain-title, .scroll-cue", { opacity: 0, y: -40, duration: 0.15 })
.to(".curtain-left",  { xPercent: -100, y: "-4%", duration: 0.7 }, 0.15)
.to(".curtain-right", { xPercent:  100, y: "-4%", duration: 0.7 }, 0.15)
.to(".spotlight", { "--spot-size": "120vmax", opacity: 1, duration: 0.8 }, 0.2);
```

---

## 5. Act 2 — The 10×10 Medal Grid

### Layout
- CSS Grid: `grid-template-columns: repeat(var(--cols), 1fr)`.
  - Desktop (>1024px): **10 columns** → 10 rows
  - Tablet (601–1024px): **5 columns** → 20 rows
  - Mobile (≤600px): **3 columns** → 34 rows
- Medals are square cells, circular image with transparent background.
- Optional section heading above the grid in small gold caps: *"The Collection"*.

### Medal markup

```html
<figure class="medal" data-id="37" data-sport="Football" tabindex="0">
  <div class="medal-inner">
    <div class="medal-face medal-front">
      <img src="..." alt="Front of Inter-College Football Gold, 2021" loading="lazy" decoding="async">
      <span class="sheen"></span>
    </div>
    <div class="medal-edge"></div>
    <div class="medal-face medal-back">
      <img src="..." alt="Back of Inter-College Football Gold, 2021" loading="lazy" decoding="async">
      <span class="sheen"></span>
    </div>
  </div>
  <figcaption class="medal-caption">
    <span class="medal-name">Inter-College Football Gold</span>
    <span class="medal-meta">Football · 2021</span>
  </figcaption>
</figure>
```

### The flip
- `perspective: 1000px` on `.medal`, `transform-style: preserve-3d` on `.medal-inner`.
- Horizontal flip: `.medal-inner` rotates `rotateY(180deg)` on hover / focus / `.is-flipped`.
- Back face pre-rotated `rotateY(180deg)`, both faces `backface-visibility: hidden`.
- Transition: ~0.7s, `cubic-bezier(0.4, 0.2, 0.2, 1)`.

### Making it feel physical
- **Metallic edge (coin thickness):** a ring of ~8–12 thin stacked layers between the two faces, each offset slightly in `translateZ`, coloured `--medal-edge` with gold gradients. They only show while the medal is mid-turn, so it reads as a coin rather than a flat card. (Simpler fallback: a single `.medal-edge` disc with a conic gold gradient at `translateZ(-2px)`.)
- **Sheen:** a diagonal light gradient (`.sheen`) whose position follows the cursor via CSS variables (`--mx`, `--my`) updated on `pointermove`. Blend mode `overlay` / `soft-light`, clipped to the circle.
- **Lift + shadow:** on hover the medal rises (`translateY(-6px) scale(1.04)`) with a soft warm shadow beneath it (`drop-shadow` that grows and blurs).

### Labels
- **Caption under each medal:** name (gold, small serif) + "Sport · Year" (cream, smaller).
- On the 10-column desktop grid, captions may be cramped → show the caption **only on hover/focus** (fade in) on desktop; always visible on tablet/mobile.

### Entrance animation
- Rows after the on-stage rows animate in as they scroll into view: medals fade + rise in, staggered left to right within each row (`ScrollTrigger.batch`, `stagger: 0.05`).

### Fixed counter
- Bottom-right corner, small elegant plaque: gold border, dark background, serif numerals.
- Shows **"Medal 37 / 100"** for the medal last hovered/tapped.
- Before any interaction it reads **"100 Medals"**.
- Number animates (quick roll/fade) when it changes.
- Hidden during the curtain intro; fades in once the grid is reached; hides again at the finale.

### "Clink" sound
- A soft, short metallic clink (`clink.mp3`, <30KB) plays on each flip.
- Browsers block audio until the user interacts, so: **sound is OFF by default**, with a small speaker toggle next to the counter. Preference saved in `localStorage` (wrapped in try/catch).
- Volume ~0.25; throttle so rapidly sweeping across many medals doesn't machine-gun clicks (max one clink per ~120ms).
- Preload with the Web Audio API (or a small pool of `<audio>` elements) for instant playback.

### Touch devices
- Detect with `matchMedia("(hover: none)")`.
- **Tap to flip** (toggles `.is-flipped`); tapping another medal flips the previous one back.
- No cursor sheen on touch — instead a single sheen sweep animates across the face when tapped.

---

## 6. Act 3 — The Finale

Order top to bottom:

1. Section title: *"The Sports of the Collection"*
2. **Sports-name carousel** (text)
3. **The velvet rope divider**
4. **Image carousel** (medals)
5. Closing curtain

### 6.1 Sports-name carousel
- One continuous row, moving **right → left**, looping endlessly (opposite to the image carousel).
- Each item: small gold sport icon + sport name in large elegant display serif (e.g. `clamp(2rem, 5vw, 4.5rem)`), separated by a small gold ✦ ornament.
- Implementation: track contents duplicated so the loop is seamless; animated with a GSAP `x` tween using `modifiers` + wrap (or a CSS `@keyframes` translate on a doubled track).
- **On hover:** the whole row pauses (tween `.pause()` or `animation-play-state: paused`), and the hovered sport lights up in `--gold-bright` with a soft glow; other names dim slightly.
- Optional extra: each sport shows a small count badge on hover — "Football · 12 medals".

### 6.2 Click-to-filter
- Clicking a sport:
  1. Smooth-scrolls back up to the grid (GSAP ScrollToPlugin or `scrollIntoView({ behavior: "smooth" })`).
  2. Medals of that sport stay full brightness with a gentle gold glow ring; all others dim (`opacity: 0.2; filter: grayscale(0.8)`).
  3. A small floating pill appears at the top of the grid: **"Showing: Football (12) ✕"** — click ✕ (or press Esc) to clear the filter.
- The counter reads e.g. "Football · 12 Medals" while a filter is active.

### 6.3 The velvet rope divider (the space between)
To set the two carousels apart, place a **museum velvet rope** between them:
- Two **brass stanchions** (posts), one at each edge of the content width, with polished brass caps.
- A thick **red velvet rope** hung between them in a gentle catenary curve (SVG path with a velvet gradient + a subtle twisted-rope pattern).
- Hanging from the centre of the rope: a small **brass plaque** engraved *"The Collection"* or *"100 Medals · N Sports"* (N computed from the data).
- Micro-interaction: the rope sways slightly as it scrolls into view, and the plaque swings gently on hover.

This reads as "stop and admire" — it separates the text marquee from the image marquee, fits the red-and-gold theatre/museum mood, and gives the eye a resting point between two moving rows.

### 6.4 Image carousel
- One continuous row of medal images (fronts by default), moving **left → right**, looping endlessly (opposite to the sports-name carousel).
- Medals ~140–200px, circular, each with a slow, subtle rotation wobble for life.
- The two rows move in opposite directions (text right → left, images left → right) with the velvet rope between them, so they read as two separate bands. They also run at slightly different speeds (e.g. text 40s per loop, images 60s per loop).
- Hover pauses the row and flips the hovered medal to its back (same flip as the grid).
- Uses the same lazy-loaded WebP images as the grid (cached, so no extra download cost).

> Directions are set by config values in `finale.js`: `TEXT_DIRECTION = "rtl"`, `IMAGE_DIRECTION = "ltr"`.

### 6.5 Closing curtain
- The final section pins and, on scroll, the two curtain panels slide back in from the sides and meet in the middle (Act 1's animation in reverse).
- The spotlight narrows and fades as they close.
- Once closed, the curtain shows a final line in gold: *"Fin."*, or *"Thank you for visiting the Hall of Medals."*
- Scrolling back up re-opens the curtain.

---

## 7. Performance

- **Images:** WebP, 600×600, transparent background, target **≤ 40–60KB each** (~200 files ≈ 8–12MB total, loaded progressively).
- Generate a smaller **300×300** variant for the image carousel and mobile grid; use `srcset`:
  ```html
  <img src="001-front-600.webp"
       srcset="001-front-300.webp 300w, 001-front-600.webp 600w"
       sizes="(max-width: 600px) 30vw, (max-width: 1024px) 18vw, 9vw"
       loading="lazy" decoding="async" width="600" height="600" alt="...">
  ```
- **Lazy loading:** native `loading="lazy"` on all medal images. **Back images** are loaded only when the medal is first hovered/near the viewport (set `src` from `data-src` via IntersectionObserver), since most backs are never seen.
- On-stage rows (first 2–3) load eagerly so the curtain reveal is never empty.
- Use `will-change: transform` only during active flips/animations, not permanently on all 100 medals.
- Dust particles: cap at ~50; pause when the curtain section is off-screen.
- Carousels: pause their tweens when off-screen (ScrollTrigger `onToggle`).

**Image conversion helper (one-time):**
```bash
# requires cwebp or ImageMagick
for f in raw/*.png; do
  name=$(basename "$f" .png)
  magick "$f" -resize 600x600 -quality 82 "assets/medals/${name}-600.webp"
  magick "$f" -resize 300x300 -quality 80 "assets/medals/${name}-300.webp"
done
```

---

## 8. Accessibility

- Each medal is focusable (`tabindex="0"`); **Enter/Space** flips it; focus shows a gold ring.
- Meaningful `alt` text on both faces: "Front of {name}, {year}" / "Back of {name}, {year}".
- Sports carousel items are real `<button>`s; keyboard focus pauses the row.
- `prefers-reduced-motion: reduce`:
  - Curtain opens with a simple fade instead of a pinned scroll sequence.
  - Flip becomes a crossfade; no dust, no sheen tracking.
  - Carousels stop auto-scrolling and become horizontally scrollable rows.
- Sound is off by default and has a visible toggle with an `aria-label`.
- Colour contrast: gold text on dark backgrounds checked to at least 4.5:1 for small text (use `--gold-bright` for small labels).

---

## 9. Responsive Summary

| Breakpoint      | Grid cols | Flip trigger | Captions        | Curtain pin length | Carousels          |
|-----------------|-----------|--------------|-----------------|--------------------|--------------------|
| > 1024px        | 10        | Hover/focus  | On hover        | ~180%              | Full size          |
| 601–1024px      | 5         | Hover or tap | Always visible  | ~150%              | Slightly smaller   |
| ≤ 600px         | 3         | Tap          | Always visible  | ~120%              | Smaller, slower    |

---

## 10. Build Checklist

**Setup**
- [ ] Create folder structure, link fonts, GSAP + ScrollTrigger
- [ ] Define design tokens in `base.css`
- [ ] Fill in `medals.json` (all 100 entries, consistent sport spellings)
- [ ] Convert + rename images (`001-front-600.webp`, etc.)
- [ ] Add sport icons (one SVG per sport)

**Act 1 — Curtain**
- [ ] Velvet curtain panels, valance, gold fringe
- [ ] Spotlight + dust particles
- [ ] Title + scroll cue
- [ ] Pinned, scrubbed open timeline (reversible)
- [ ] First 2–3 grid rows revealed on stage

**Act 2 — Gallery**
- [ ] Render grid from JSON
- [ ] 3D flip + metallic edge layers
- [ ] Cursor-tracked sheen
- [ ] Hover lift + shadow
- [ ] Captions (hover on desktop, always on smaller screens)
- [ ] Staggered row entrance
- [ ] Fixed counter plaque
- [ ] Clink sound + toggle + throttle
- [ ] Tap-to-flip on touch

**Act 3 — Finale**
- [ ] Sports-name marquee (right → left, seamless loop)
- [ ] Hover pause + gold highlight
- [ ] Click-to-filter + clear pill + Esc
- [ ] Velvet rope + brass stanchions + plaque
- [ ] Image marquee (left → right, opposite to text row)
- [ ] Closing curtain + final line

**Polish & QA**
- [ ] Reduced-motion mode
- [ ] Keyboard navigation
- [ ] Lighthouse: performance ≥ 85, accessibility ≥ 95
- [ ] Test on Chrome, Safari (iOS especially — 3D transforms + backface), Firefox
- [ ] Test at 10 / 5 / 3 column breakpoints

---

## 11. Open Inputs Needed

- [ ] Final `medals.json` with all 100 names, sports and years
- [ ] 200 medal images (front + back)
- [ ] Final wording for the curtain title, subtitle, rope plaque and closing line
- [ ] Clink sound file (or use a royalty-free one)
