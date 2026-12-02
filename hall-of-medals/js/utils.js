/* ==========================================================
   utils.js — small helpers shared by every act
   ========================================================== */
window.HOM = window.HOM || {};

(function (HOM) {
  "use strict";

  const mq = (q) => window.matchMedia(q);

  HOM.utils = {
    debounce(fn, wait = 150) {
      let t;
      return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
    },

    throttle(fn, wait = 120) {
      let last = 0;
      return (...args) => {
        const now = performance.now();
        if (now - last >= wait) { last = now; fn(...args); }
      };
    },

    /** true on phones/tablets where there is no real hover */
    isTouch: () => mq("(hover: none)").matches,
    reducedMotion: () => mq("(prefers-reduced-motion: reduce)").matches,

    /** current number of grid columns (mirrors the CSS breakpoints) */
    columns() {
      const v = parseInt(getComputedStyle(document.documentElement).getPropertyValue("--cols"), 10);
      return Number.isFinite(v) && v > 0 ? v : 10;
    },

    /** "Table Tennis" -> "table-tennis" */
    slug: (s) => String(s).toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),

    pad: (n, len = 3) => String(n).padStart(len, "0"),

    storage: {
      get(key, fallback = null) {
        try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch (e) { return fallback; }
      },
      set(key, value) {
        try { localStorage.setItem(key, value); } catch (e) { /* private mode etc. */ }
      },
    },

    sportIcon: (sport) => `assets/icons/sports/${HOM.utils.slug(sport)}.svg`,
    FALLBACK_ICON: "assets/icons/sports/medal.svg",

    /**
     * PLACEHOLDER ART — used automatically whenever a medal image is missing.
     * Once the real WebP files are in assets/medals/, this is never shown.
     */
    placeholderMedal(medal, side = "front") {
      const tones = [
        { hi: "#fff1b8", mid: "#d8ad45", lo: "#7a5a17", ink: "#5a4210" }, // gold
        { hi: "#ffffff", mid: "#b9bec6", lo: "#5f646c", ink: "#3c4048" }, // silver
        { hi: "#ffd9b0", mid: "#c07a3c", lo: "#5e3414", ink: "#4a2a10" }, // bronze
      ];
      const t = tones[(medal.id - 1) % 3];
      const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      const sport = esc(medal.sport).toUpperCase();
      const num = HOM.utils.pad(medal.id);
      const year = medal.year ? esc(medal.year) : "";

      // laurel-ish ring of small leaves
      let leaves = "";
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * 360;
        leaves += `<ellipse cx="100" cy="27" rx="3.2" ry="7" transform="rotate(${a} 100 100) rotate(25 100 27)" fill="${t.lo}" opacity=".55"/>`;
      }

      const face = side === "front"
        ? `${leaves}
           <text x="100" y="92" text-anchor="middle" font-family="Georgia, serif" font-size="13" letter-spacing="3" fill="${t.ink}">${sport}</text>
           <text x="100" y="128" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="40" fill="${t.ink}">${num}</text>
           <text x="100" y="150" text-anchor="middle" font-family="Arial, sans-serif" font-size="8" letter-spacing="2" fill="${t.ink}" opacity=".7">PLACEHOLDER</text>`
        : `<circle cx="100" cy="100" r="58" fill="none" stroke="${t.lo}" stroke-width="1.5" stroke-dasharray="2 4" opacity=".7"/>
           <path d="M100 66l9 18 20 3-14.5 14 3.4 20L100 112l-17.9 9.4 3.4-20L71 87l20-3z" fill="${t.hi}" stroke="${t.ink}" stroke-width="1.5" opacity=".9"/>
           <text x="100" y="146" text-anchor="middle" font-family="Georgia, serif" font-size="14" fill="${t.ink}">${year}</text>
           <text x="100" y="56" text-anchor="middle" font-family="Georgia, serif" font-size="10" letter-spacing="2" fill="${t.ink}" opacity=".8">BACK · ${num}</text>`;

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
        <defs>
          <radialGradient id="g" cx=".38" cy=".32" r=".8">
            <stop offset="0" stop-color="${t.hi}"/><stop offset=".45" stop-color="${t.mid}"/><stop offset="1" stop-color="${t.lo}"/>
          </radialGradient>
          <linearGradient id="r" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="${t.hi}"/><stop offset=".5" stop-color="${t.lo}"/><stop offset="1" stop-color="${t.mid}"/>
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="99" fill="url(#r)"/>
        <circle cx="100" cy="100" r="90" fill="url(#g)"/>
        <circle cx="100" cy="100" r="84" fill="none" stroke="${t.lo}" stroke-width="1.2" opacity=".6"/>
        ${face}
      </svg>`;
      return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    },

    /** Point an <img> at its real file, falling back to placeholder art if the file is missing. */
    setMedalImage(img, medal, side) {
      const real = medal[side];
      img.onerror = () => {
        img.onerror = null;
        img.removeAttribute("srcset");
        img.classList.add("is-placeholder");
        img.src = HOM.utils.placeholderMedal(medal, side);
      };
      const small = medal[side + "Small"]; // optional 300px variant, e.g. "frontSmall"
      if (real && small) {
        img.srcset = `${small} 300w, ${real} 600w`;
        img.sizes = img.dataset.sizes || "(max-width: 600px) 30vw, (max-width: 1024px) 18vw, 9vw";
      }
      if (real) img.src = real;
      else img.onerror();
    },
  };
})(window.HOM);
