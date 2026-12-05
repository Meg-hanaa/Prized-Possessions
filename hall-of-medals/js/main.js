/* ==========================================================
   main.js — loads medals.json and boots each act in page order
   ========================================================== */
(function (HOM) {
  "use strict";
  const U = HOM.utils;

  /* ---------- remember where the visitor was ----------
     The browser's own scroll restore fires before the grid and the curtain's
     pinned scroll space exist, so it lands in the wrong place. We do it ourselves
     once the page is fully built. */
  const SCROLL_KEY = "hom-scroll";
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const saveScroll = () => { try { sessionStorage.setItem(SCROLL_KEY, String(Math.round(window.scrollY))); } catch (e) {} };
  window.addEventListener("scroll", U.debounce(saveScroll, 150), { passive: true });
  window.addEventListener("pagehide", saveScroll);

  let userMoved = false;
  ["wheel", "touchstart", "keydown", "mousedown"].forEach((ev) =>
    window.addEventListener(ev, () => (userMoved = true), { once: true, passive: true }));

  function restoreScroll() {
    let y = 0;
    try { y = parseInt(sessionStorage.getItem(SCROLL_KEY), 10) || 0; } catch (e) {}
    if (y <= 0 || userMoved) return;
    window.scrollTo(0, Math.min(y, document.documentElement.scrollHeight - window.innerHeight));
  }

  function showLoadError(err) {
    console.error("[Hall of Medals] could not load data/medals.json", err);
    const box = document.createElement("div");
    box.className = "load-error";
    const fromDisk = location.protocol === "file:";
    box.innerHTML = `<div>
      <h2>The stage isn't ready yet</h2>
      <p>${fromDisk
        ? "Browsers block loading <code>data/medals.json</code> when the page is opened straight from a folder."
        : "<code>data/medals.json</code> could not be loaded. Check that it exists and is valid JSON."}</p>
      ${fromDisk ? `<p>Run a tiny local server in the <code>hall-of-medals</code> folder, then open the address it prints:</p>
      <p><code>python -m http.server 8000</code> &nbsp;or&nbsp; <code>npx serve</code></p>
      <p>(VS Code's “Live Server” extension works too.)</p>` : ""}
    </div>`;
    document.body.appendChild(box);
  }

  function validate(data) {
    if (!Array.isArray(data)) throw new Error("medals.json must be an array");
    const seen = new Set();
    data.forEach((m, i) => {
      if (typeof m.id !== "number") console.warn(`[Hall of Medals] entry ${i} has no numeric id`, m);
      if (seen.has(m.id)) console.warn(`[Hall of Medals] duplicate id ${m.id}`);
      seen.add(m.id);
      if (!m.sport) console.warn(`[Hall of Medals] medal ${m.id} has no sport`);
    });
    // catch near-duplicate sport spellings ("Table tennis" vs "Table Tennis")
    const bySlug = new Map();
    data.forEach((m) => {
      const s = U.slug(m.sport || "");
      if (!bySlug.has(s)) bySlug.set(s, new Set());
      bySlug.get(s).add(m.sport);
    });
    bySlug.forEach((names) => {
      if (names.size > 1) console.warn("[Hall of Medals] inconsistent sport spelling:", [...names].join(" / "));
    });
    return data;
  }

  async function boot() {
    if (U.reducedMotion()) document.documentElement.classList.add("reduced-motion");
    gsap.registerPlugin(ScrollTrigger);

    let data;
    try {
      const res = await fetch("data/medals.json", { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = validate(await res.json());
    } catch (err) {
      showLoadError(err);
      return;
    }

    document.querySelectorAll("[data-total]").forEach((n) => (n.textContent = data.length));
    document.querySelector('meta[name="description"]').content = `A Collection of ${data.length} Medals, staged like a classic theatre performance.`;

    // order matters: ScrollTriggers are created top-to-bottom so pin spacing is right
    HOM.gallery.init(data);      // renders the grid and moves the first rows on stage
    HOM.curtain.initOpening();   // Act 1 (pinned)
    HOM.gallery.initCounter();
    HOM.finale.init();           // Act 3
    HOM.curtainCall.init();      // the ending

    // go back to where the visitor was, now that the layout (incl. pin spacing) exists
    ScrollTrigger.refresh();
    restoreScroll();

    // fonts / images can shift the layout slightly → recalc, and re-apply the
    // saved position unless the visitor has already started scrolling
    const settle = () => { ScrollTrigger.refresh(); restoreScroll(); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(settle);
    if (document.readyState === "complete") setTimeout(settle, 0);
    else window.addEventListener("load", settle);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window.HOM);
