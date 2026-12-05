# The Hall of Medals

A scroll-driven theatre exhibition of 100 medals — plain HTML / CSS / JS + GSAP ScrollTrigger. No build step.

## Run it

`fetch()` can't read `data/medals.json` from a double-clicked file, so serve the folder:

```bash
cd hall-of-medals
python -m http.server 8000     # then open http://localhost:8000
# or: npx serve   ·   or VS Code "Live Server"
```

GSAP loads from the jsDelivr CDN; if that fails (offline), the copies in `js/vendor/` are used automatically.

## What's placeholder right now

| Thing | Status | How to replace |
|---|---|---|
| `data/medals.json` | 100 dummy entries ("Placeholder Medal 001", 8 made-up sports) | Replace with real names / sports / years. Keep `sport` spelled identically across entries — the console warns if it spots "Table tennis" vs "Table Tennis". |
| Medal images | Gold/silver/bronze SVG discs drawn in the browser | Drop `001-front.webp`, `001-back.webp`, … into `assets/medals/`. Any medal whose file exists shows the real image; missing ones keep the placeholder, so you can add them in batches. |
| Sport icons | Every sport uses `assets/icons/sports/medal.svg` | Add `assets/icons/sports/<sport-slug>.svg` (e.g. `table-tennis.svg`). |
| Clink sound | Synthesized with Web Audio | Add `assets/sounds/clink.mp3` and it's used instead. |
| Text | Title/subtitle and the Curtain Call wording ("Every medal, a story.", thank-you line) in `index.html`; medallion text in `index.html` (numbers are filled in by `js/finale.js`, `initRibbon`) | Edit directly. Medal, sport and year counts are computed from the data. |

### Optional small images (srcset)
Add `"frontSmall"` / `"backSmall"` (300px WebP paths) to any entry and the grid gets a `srcset` automatically.

### Image conversion (one-time)
```bash
for f in raw/*.png; do
  name=$(basename "$f" .png)            # e.g. 001-front
  magick "$f" -resize 600x600 -quality 82 "assets/medals/${name}.webp"
done
```

### Images in the framed carousel
The carousel shows the same `front`/`back` files inside gilded 16:9 landscape frames, cropped to fill (`object-fit: cover`). If you want different, wider photos for the carousel (e.g. the medal with its ribbon laid out), add `"frontWide"` / `"backWide"` paths to an entry and they fill the frame; otherwise the square medal photo sits centred on the velvet mat so nothing gets cropped. Placeholders are shown un-cropped on the velvet mat.

## Tuning knobs
- Grid columns / breakpoints: `--cols` in `css/base.css`
- Curtain scroll length: `js/curtain.js` (`+=100%` / `90%` / `75%`); fold count and how tightly they gather: `DRAPES_PER_SIDE`, `GATHER`
- Marquee directions & speeds: top of `js/finale.js`
- Velvet texture: uncomment the `velvet.webp` rule in `css/curtain.css` and add the file

## How the curtain reveal works
`gallery.js` renders all medals, measures how many rows fit on the stage (1–3), and moves those into `#stage-grid` inside the pinned curtain section. The rest of the grid sits underneath the stage and slides up to meet them as the curtains part. Each curtain is made of ~13 individual folds (generated in `curtain.js`) that sway slightly at rest and bunch toward the sides when drawn, with the hem trailing behind.

## The ending — Curtain Call
`js/curtain-call.js`: the last section is a dark stage and the cursor is a follow-spot (on phones you drag, or the spot wanders on its own). Hidden in the dark, all 100 medals are laid out to spell **100**. Every medal the spotlight passes over stays faintly lit and the "medals found" counter goes up. Find all of them, or press **Bring up the house lights**, and the stage lights up with gold confetti. **Encore** scrolls back to the top. The "100" shape is defined in `GLYPHS` at the top of the file.
