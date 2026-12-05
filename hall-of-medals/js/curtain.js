/* ==========================================================
   curtain.js — Act 1: velvet drapes that gather to the sides
   ========================================================== */
(function (HOM) {
  "use strict";
  const U = HOM.utils;

  const DRAPES_PER_SIDE = 13;   // folds per curtain panel
  const GATHER = 0.3;           // how tightly folds compress when drawn back (0–1)

  /* ---------- build the folds (runs immediately so there is no flash) ---------- */
  function buildDrapes(panel, side) {
    panel.innerHTML = "";
    // slightly irregular fold widths read as real fabric, not a stripe pattern
    const raw = Array.from({ length: DRAPES_PER_SIDE }, () => 0.75 + Math.random() * 0.5);
    const total = raw.reduce((a, b) => a + b, 0);
    let left = 0;
    const drapes = [];
    raw.forEach((r, i) => {
      const w = (r / total) * 100;
      const d = document.createElement("div");
      d.className = "drape";
      // i = 0 is the outer edge for both panels
      const pos = side === "left" ? left : 100 - left - w;
      d.style.left = `${pos - 0.4}%`;
      d.style.width = `${w + 0.9}%`;  // slight overlap hides seams
      const f = document.createElement("div");
      f.className = "fold";
      f.style.setProperty("--hl", `${30 + Math.random() * 26}%`);
      f.style.setProperty("--b", (0.88 + Math.random() * 0.22).toFixed(2));
      f.style.setProperty("--sway", `${(0.2 + Math.random() * 0.35).toFixed(2)}deg`);
      f.style.setProperty("--sway-dur", `${(5.5 + Math.random() * 3).toFixed(2)}s`);
      f.style.setProperty("--sway-delay", `${(-Math.random() * 8).toFixed(2)}s`);
      d.appendChild(f);
      panel.appendChild(d);
      drapes.push({ el: d, leftPct: pos, widthPct: w });
      left += w;
    });
    // inner folds overlap outer ones
    drapes.forEach((d, i) => (d.el.style.zIndex = side === "left" ? i + 1 : i + 1));
    return drapes;
  }

  const stageEl = document.querySelector("#curtain-stage");   // curtain layer (first screen)
  const showEl = document.querySelector("#gallery");          // pinned: curtain + grid together
  const leftPanel = stageEl.querySelector(".curtain-left");
  const rightPanel = stageEl.querySelector(".curtain-right");
  const drapes = {
    left: buildDrapes(leftPanel, "left"),
    right: buildDrapes(rightPanel, "right"),
  };

  /* ---------- dust particles drifting through the spotlight ---------- */
  function createDust(canvas, count = 50) {
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, raf = 0, running = false;
    const parts = [];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function spawn(p, anywhere) {
      p.x = w * (0.5 + (Math.random() - 0.5) * 0.7);
      p.y = anywhere ? Math.random() * h : h + 10;
      p.r = 0.6 + Math.random() * 1.8;
      p.vy = 0.12 + Math.random() * 0.35;
      p.vx = (Math.random() - 0.5) * 0.15;
      p.a = 0.08 + Math.random() * 0.3;
      p.phase = Math.random() * Math.PI * 2;
      return p;
    }
    function frame(t) {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.y -= p.vy;
        p.x += p.vx + Math.sin(t / 1800 + p.phase) * 0.12;
        if (p.y < -10) spawn(p, false);
        const twinkle = 0.65 + 0.35 * Math.sin(t / 700 + p.phase);
        ctx.beginPath();
        ctx.fillStyle = `rgba(255, 236, 190, ${p.a * twinkle})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }

    resize();
    for (let i = 0; i < Math.min(count, 60); i++) parts.push(spawn({}, true));
    window.addEventListener("resize", U.debounce(resize, 200));
    return {
      play() { if (!running) { running = true; raf = requestAnimationFrame(frame); } },
      pause() { running = false; cancelAnimationFrame(raf); },
    };
  }

  /**
   * Where each fold ends up once the curtain is drawn: all folds bunch into a
   * narrow, compressed bundle at the outer edge, mostly tucked off-screen so it
   * frames the stage without covering the medals.
   */
  function gatheredX(side, list, i) {
    const stageW = stageEl.clientWidth;
    const panelW = leftPanel.clientWidth;
    const grid = document.getElementById("main-grid");
    const gutter = Math.max(0, (stageW - grid.clientWidth) / 2);
    const visible = Math.max(10, Math.min(gutter - 16, stageW * 0.07)); // px of bundle left on screen

    const step = (w) => (w / 100) * panelW * GATHER * 0.62;            // compressed fold spacing
    const bundleW = list.reduce((a, d) => a + step(d.widthPct), 0) + (list[list.length - 1].widthPct / 100) * panelW * GATHER * 0.38;
    let offset = 0;
    for (let j = 0; j < i; j++) offset += step(list[j].widthPct);

    const startPx = (list[i].leftPct / 100) * panelW;
    const foldW = (list[i].widthPct / 100) * panelW * GATHER;
    if (side === "left") {
      const target = visible - bundleW + offset;          // left edge of this fold when gathered
      return target - startPx;
    }
    const targetRight = panelW - visible + bundleW - offset; // right edge of this fold when gathered
    return targetRight - foldW - startPx;
  }

  /* ---------- Act 1 — opening ---------- */
  function initOpening() {
    const title = stageEl.querySelectorAll(".curtain-title, .scroll-cue");
    const spot = document.querySelector(".stage-light .spotlight");

    if (U.reducedMotion()) {
      gsap.to([leftPanel, rightPanel, ...title], { autoAlpha: 0, duration: 1.2, delay: 0.6, ease: "power1.out" });
      gsap.set(spot, { "--spot-size": "120vmax", opacity: 1 });
      HOM.curtain.openEnd = () => 0;
      return;
    }

    const dust = createDust(stageEl.querySelector(".dust"), 50);
    new IntersectionObserver(([e]) => {
      e.isIntersecting ? dust.play() : dust.pause();
      document.documentElement.classList.toggle("curtains-still", !e.isIntersecting);
    }).observe(stageEl.querySelector(".curtain-front"));

    const mm = gsap.matchMedia();
    mm.add(
      { desktop: "(min-width: 1025px)", tablet: "(min-width: 601px) and (max-width: 1024px)", mobile: "(max-width: 600px)" },
      (ctx) => {
        const { desktop, tablet } = ctx.conditions;
        const pinLength = desktop ? "+=100%" : tablet ? "+=90%" : "+=75%";

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            id: "curtain-open",
            trigger: showEl,
            start: "top top",
            end: pinLength,
            scrub: 0.6,
            pin: true,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });

        tl.to(title, { opacity: 0, y: -50, duration: 0.12 }, 0);

        ["left", "right"].forEach((side) => {
          const list = drapes[side];
          const dir = side === "left" ? 1 : -1;
          const n = list.length;
          list.forEach((d, i) => {
            // the inner folds are pulled first; outer folds follow, so the fabric bunches
            const start = 0.06 + ((n - 1 - i) / n) * 0.16;
            const dur = 0.62;
            tl.to(d.el, {
              x: () => gatheredX(side, list, i),
              scaleX: GATHER,
              duration: dur,
              ease: "power2.inOut",
            }, start);
            // the hem trails behind the rail, then swings back under it
            tl.to(d.el, { skewX: 7 * dir, duration: dur * 0.45, ease: "sine.out" }, start)
              .to(d.el, { skewX: -1.5 * dir, duration: dur * 0.35, ease: "sine.inOut" }, start + dur * 0.45)
              .to(d.el, { skewX: 0, duration: dur * 0.2, ease: "sine.out" }, start + dur * 0.8);
            // drawn fabric lifts a little at the hem
            tl.to(d.el, { scaleY: 0.97, duration: dur, ease: "power1.inOut" }, start);
          });
        });

        tl.to(spot, { "--spot-size": "120vmax", opacity: 1, duration: 0.75, ease: "power1.out" }, 0.1);
        HOM.curtain.openTimeline = tl;
      }
    );

    HOM.curtain.openEnd = () => {
      const st = ScrollTrigger.getById("curtain-open");
      return st ? st.end : 0;
    };
  }

  HOM.curtain = { initOpening, openEnd: () => 0 };
})(window.HOM);
