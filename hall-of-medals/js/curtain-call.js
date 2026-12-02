/* ==========================================================
   curtain-call.js — the ending: a follow-spot on a dark stage.
   Hidden in the dark, every medal is placed to spell "100".
   Medals you sweep the spotlight over stay faintly lit; find
   them all (or bring up the house lights) for the finale.
   ========================================================== */
(function (HOM) {
  "use strict";
  const U = HOM.utils;

  /* "100" in medal-sized pixels: 19 columns × 10 rows = exactly 100 medals */
  const GLYPHS = {
    "1": ["..#", "###", ".##", ".##", ".##", ".##", ".##", ".##", ".##", ".##"],
    "0": [".####.", "##..##", "##..##", "##..##", "##..##", "##..##", "##..##", "##..##", "##..##", ".####."],
  };
  const GAP_COLS = 2;

  function layoutFor(text) {
    const cells = [];
    let col = 0;
    [...text].forEach((ch, i) => {
      const g = GLYPHS[ch];
      if (!g) return;
      g.forEach((row, r) => [...row].forEach((c, k) => { if (c === "#") cells.push({ col: col + k, row: r }); }));
      col += g[0].length + (i < text.length - 1 ? GAP_COLS : 0);
    });
    // reading order: row by row, left to right
    cells.sort((a, b) => a.row - b.row || a.col - b.col);
    return { cells, cols: col };
  }

  /* ---------- confetti (gold paper + a few velvet petals) ---------- */
  function createConfetti(canvas) {
    const ctx = canvas.getContext("2d");
    const COLORS = ["#f1d27a", "#c9a24a", "#e8c068", "#8a6d2c", "#fff1c4", "#a3202a", "#d81e32"];
    let w = 0, h = 0, raf = 0, running = false, spawnUntil = 0;
    const parts = [];
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const piece = (burst) => ({
      x: burst ? w * (0.15 + Math.random() * 0.7) : Math.random() * w,
      y: burst ? -20 - Math.random() * h * 0.5 : -20,
      vx: (Math.random() - 0.5) * (burst ? 2.2 : 0.8), vy: 1 + Math.random() * 1.6,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.2,
      flip: Math.random() * 6.28, vf: 0.05 + Math.random() * 0.1,
      size: 5 + Math.random() * 7, color: COLORS[(Math.random() * COLORS.length) | 0], petal: Math.random() < 0.2,
    });
    function frame(t) {
      ctx.clearRect(0, 0, w, h);
      if (t < spawnUntil && parts.length < 140 && Math.random() < 0.5) parts.push(piece(false));
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.vy = Math.min(p.vy + 0.015, 2.4); p.vx *= 0.995;
        p.x += p.vx + Math.sin(t / 600 + p.flip) * 0.35; p.y += p.vy;
        p.rot += p.vr; p.flip += p.vf;
        if (p.y > h + 30) { parts.splice(i, 1); continue; }
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(Math.cos(p.flip), 1);
        ctx.fillStyle = p.color;
        if (p.petal) { ctx.beginPath(); ctx.ellipse(0, 0, p.size * 0.55, p.size, 0, 0, 6.28); ctx.fill(); }
        else ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        ctx.restore();
      }
      if (!parts.length && t > spawnUntil) { running = false; return; }
      raf = requestAnimationFrame(frame);
    }
    resize();
    window.addEventListener("resize", U.debounce(resize, 200));
    return {
      celebrate() {
        resize();
        for (let i = 0; i < 100; i++) parts.push(piece(true));
        spawnUntil = performance.now() + 5000;
        if (!running) { running = true; raf = requestAnimationFrame(frame); }
      },
    };
  }

  function init() {
    const section = document.getElementById("curtain-call");
    const mosaic = document.getElementById("mosaic");
    const foundEl = document.getElementById("found-count");
    const medals = HOM.gallery.medals;
    const total = medals.length;

    /* ---------- build the mosaic ---------- */
    const { cells, cols } = layoutFor(String(total).replace(/[^01]/g, "") || "100");
    mosaic.style.setProperty("--mcols", cols);
    const items = [];
    medals.forEach((m, i) => {
      const cell = cells[i];
      const el = document.createElement("div");
      el.className = "mosaic-medal";
      if (cell) { el.style.gridColumn = cell.col + 1; el.style.gridRow = cell.row + 1; }
      const img = document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      U.setMedalImage(img, m, "front");
      el.appendChild(img);
      el.title = `${m.name} · ${m.sport}${m.year ? " · " + m.year : ""}`;
      mosaic.appendChild(el);
      items.push({ el, x: 0, y: 0, seen: false, lit: false });
    });
    document.getElementById("found-total").textContent = total;
    mosaic.setAttribute("aria-label", `All ${total} medals arranged to spell ${total}`);

    /* ---------- footlights ---------- */
    const row = section.querySelector(".footlights");
    const count = window.innerWidth < 600 ? 9 : 17;
    for (let i = 0; i < count; i++) {
      const b = document.createElement("span");
      b.className = "footlight";
      b.style.setProperty("--d", `${(Math.abs(i - (count - 1) / 2) * 0.07).toFixed(2)}s`);
      row.appendChild(b);
    }

    /* ---------- buttons ---------- */
    const confetti = createConfetti(section.querySelector(".confetti"));
    let houseUp = false;
    function bringUpLights() {
      if (houseUp) return;
      houseUp = true;
      section.classList.add("house-up");
      items.forEach((it) => it.el.classList.remove("is-lit"));
      section.querySelector(".found").textContent = `All ${total} medals on stage`;
      if (!U.reducedMotion()) setTimeout(confetti.celebrate, 500);
    }
    document.getElementById("house-lights").addEventListener("click", bringUpLights);
    document.getElementById("encore").addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: U.reducedMotion() ? "auto" : "smooth" });
    });

    if (U.reducedMotion()) {
      section.classList.add("house-up");
      foundEl.textContent = total;
      return;
    }

    if (U.isTouch()) document.getElementById("hint-how").textContent = "Drag across the stage — or let the spotlight wander";

    /* ---------- the follow-spot ---------- */
    let rect = section.getBoundingClientRect();
    let target = { x: rect.width / 2, y: rect.height * 0.45 };
    const cur = { ...target };
    let lastMove = -1e9, raf = 0, running = false, found = 0;

    const spotR = () => Math.min(225, Math.max(140, window.innerWidth * 0.15));

    function measure() {
      rect = section.getBoundingClientRect();
      items.forEach((it) => {
        const r = it.el.getBoundingClientRect();
        it.x = r.left - rect.left + r.width / 2;
        it.y = r.top - rect.top + r.height / 2;
      });
    }

    section.addEventListener("pointermove", (e) => {
      if (houseUp) return;
      const r = section.getBoundingClientRect();
      target = { x: e.clientX - r.left, y: e.clientY - r.top };
      lastMove = performance.now();
    });

    function roam(t) {
      // when nobody is steering, the spot wanders across the mosaic on its own
      const m = mosaic.getBoundingClientRect();
      const cx = m.left - rect.left + m.width / 2, cy = m.top - rect.top + m.height / 2;
      return {
        x: cx + Math.sin(t / 2300) * m.width * 0.48,
        y: cy + Math.sin(t / 1500 + 1) * m.height * 0.5,
      };
    }

    const clink = U.throttle(() => HOM.gallery.sound.play(), 160);

    function frame(t) {
      if (t - lastMove > 2200) target = roam(t);
      cur.x += (target.x - cur.x) * 0.14;
      cur.y += (target.y - cur.y) * 0.14;
      section.style.setProperty("--sx", `${cur.x.toFixed(1)}px`);
      section.style.setProperty("--sy", `${cur.y.toFixed(1)}px`);

      const reach = spotR() * 0.55;
      for (const it of items) {
        const lit = Math.hypot(it.x - cur.x, it.y - cur.y) < reach;
        if (lit !== it.lit) { it.lit = lit; it.el.classList.toggle("is-lit", lit); }
        if (lit && !it.seen) {
          it.seen = true;
          it.el.classList.add("is-seen");
          found++;
          foundEl.textContent = found;
          if (t - lastMove < 2200) clink();   // only when the visitor is steering
          if (found === total) setTimeout(bringUpLights, 400);
        }
      }
      if (houseUp) { running = false; return; }
      raf = requestAnimationFrame(frame);
    }

    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !houseUp) {
        measure();
        if (!running) { running = true; raf = requestAnimationFrame(frame); }
      } else { running = false; cancelAnimationFrame(raf); }
    }).observe(section);

    window.addEventListener("resize", U.debounce(measure, 200));
    window.addEventListener("scroll", U.debounce(measure, 120), { passive: true });
  }

  HOM.curtainCall = { init };
})(window.HOM);
