/* ==========================================================
   gallery.js — Act 2: grid render, flip, sheen, counter, sound, filter
   ========================================================== */
(function (HOM) {
  "use strict";
  const U = HOM.utils;
  const root = document.documentElement;

  let medals = [];
  let byId = new Map();
  let mainGrid, counter, counterLabel;
  let currentFilter = null;
  let lastTapped = null;

  /* =========================================================
     Sound — soft metallic clink, off by default
     ========================================================= */
  const sound = (() => {
    const KEY = "hom-sound";
    let enabled = U.storage.get(KEY) === "on";
    let ctx = null, buffer = null, loading = false;

    function ensureContext() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === "suspended") ctx.resume();
      if (!buffer && !loading) {
        loading = true;
        // use the real file if present; otherwise fall back to a synthesized clink
        fetch("assets/sounds/clink.mp3")
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
          .then((ab) => ctx.decodeAudioData(ab))
          .then((b) => { buffer = b; })
          .catch(() => { buffer = null; });
      }
      return ctx;
    }

    function synthClink(c) {
      const now = c.currentTime;
      const out = c.createGain();
      out.gain.value = 0.25;
      out.connect(c.destination);
      const base = 1900 + Math.random() * 300;
      [1, 1.51, 2.27, 2.94].forEach((ratio, i) => {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "sine";
        o.frequency.value = base * ratio;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.5 / (i + 1), now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35 - i * 0.05);
        o.connect(g).connect(out);
        o.start(now);
        o.stop(now + 0.4);
      });
    }

    const play = U.throttle(() => {
      if (!enabled) return;
      const c = ensureContext();
      if (!c || c.state !== "running") return;
      if (buffer) {
        const src = c.createBufferSource();
        const g = c.createGain();
        g.gain.value = 0.25;
        src.buffer = buffer;
        src.playbackRate.value = 0.95 + Math.random() * 0.1;
        src.connect(g).connect(c.destination);
        src.start();
      } else {
        synthClink(c);
      }
    }, 120);

    function bindToggle(btn) {
      const sync = () => {
        btn.setAttribute("aria-pressed", String(enabled));
        btn.setAttribute("aria-label", enabled ? "Turn medal sound off" : "Turn medal sound on");
        const label = btn.querySelector(".sound-label");
        if (label) label.textContent = enabled ? "Sound on" : "Sound off";
      };
      sync();
      btn.addEventListener("click", () => {
        enabled = !enabled;
        U.storage.set(KEY, enabled ? "on" : "off");
        if (enabled) { ensureContext(); setTimeout(play, 60); }
        sync();
      });
      // browsers only allow audio after a gesture: wake the context on the first one
      const wake = () => { if (enabled) ensureContext(); };
      window.addEventListener("pointerdown", wake, { once: true });
      window.addEventListener("keydown", wake, { once: true });
    }

    return { play, bindToggle };
  })();

  /* =========================================================
     Medal element factory (shared with the finale carousel)
     ========================================================= */
  function createMedal(m, opts = {}) {
    const { edgeLayers = 8, eager = false, tag = "figure" } = opts;
    const el = document.createElement(tag);
    el.className = "medal";
    el.dataset.id = m.id;
    el.dataset.sport = m.sport;
    el.tabIndex = opts.focusable === false ? -1 : 0;
    el.setAttribute("role", opts.role || "listitem");

    const yearTxt = m.year ? `, ${m.year}` : "";
    const meta = m.year ? `${m.sport} · ${m.year}` : m.sport;
    el.setAttribute("aria-label", `${m.name}, ${meta}. Press Enter to turn over.`);

    let edges = "";
    const n = Math.max(0, edgeLayers);
    for (let i = 0; i < n; i++) {
      const z = n === 1 ? 0 : (-2.6 + (5.2 * i) / (n - 1)).toFixed(2);
      edges += `<span class="edge-layer" style="--z:${z}px"></span>`;
    }

    el.innerHTML = `
      <div class="medal-tile">
        <div class="medal-disc">
          <span class="medal-shadow"></span>
          <div class="medal-inner">
            <div class="medal-face medal-front">
              <img alt="Front of ${escapeAttr(m.name)}${yearTxt}" ${eager ? 'fetchpriority="high"' : ""} decoding="async" width="600" height="600">
              <span class="sheen"></span>
            </div>
            <div class="medal-edge">${edges}</div>
            <div class="medal-face medal-back">
              <img alt="Back of ${escapeAttr(m.name)}${yearTxt}" decoding="async" width="600" height="600">
              <span class="sheen"></span>
            </div>
          </div>
        </div>
      </div>
      <figcaption class="medal-caption">
        <span class="medal-name"></span>
        <span class="medal-meta"></span>
      </figcaption>`;
    el.querySelector(".medal-name").textContent = m.name;
    el.querySelector(".medal-meta").textContent = meta;

    const front = el.querySelector(".medal-front img");
    if (opts.sizes) front.dataset.sizes = opts.sizes;
    U.setMedalImage(front, m, "front");
    // back image is deferred until the medal is near the viewport or hovered
    return el;
  }

  function escapeAttr(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function loadBack(el) {
    if (el.dataset.backLoaded) return;
    el.dataset.backLoaded = "1";
    const m = byId.get(Number(el.dataset.id));
    if (m) U.setMedalImage(el.querySelector(".medal-back img"), m, "back");
  }

  const backObserver = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) { loadBack(e.target); backObserver.unobserve(e.target); }
    }),
    { rootMargin: "200px 0px" }
  );

  /* =========================================================
     Render — the whole grid is on stage from the start
     ========================================================= */
  function render(data) {
    medals = data.slice().sort((a, b) => a.id - b.id);
    byId = new Map(medals.map((m) => [m.id, m]));
    mainGrid = document.getElementById("main-grid");

    const frag = document.createDocumentFragment();
    medals.forEach((m, i) => {
      const el = createMedal(m, { eager: i < 40 });
      // shimmer travels across the grid as a diagonal wave
      const cols = U.columns();
      el.querySelector(".medal-tile").style.setProperty("--sd", `${(((i % cols) + Math.floor(i / cols)) * 0.18).toFixed(2)}s`);
      frag.appendChild(el);
      backObserver.observe(el);
    });
    mainGrid.appendChild(frag);

    window.addEventListener("resize", U.debounce(() => ScrollTrigger.refresh(), 200));
  }

  /* =========================================================
     Interactions
     ========================================================= */
  function bindInteractions() {
    const canHover = () => !U.isTouch();
    let hovered = null;
    let lastPointerType = "mouse";

    document.addEventListener("pointerdown", (e) => { lastPointerType = e.pointerType || "mouse"; }, true);

    // hover = flip (CSS); here: sound, counter, lazy back, sheen tracking
    document.addEventListener("pointerover", (e) => {
      if (e.pointerType === "touch" || !canHover()) return;
      const el = e.target.closest(".medal");
      if (!el || el === hovered) return;
      hovered = el;
      onFlip(el);
    });
    document.addEventListener("pointerout", (e) => {
      const el = e.target.closest(".medal");
      if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return;
      if (el === hovered) {
        hovered = null;
        markAnimating(el);
        if (currentFilter) setCounter(filterLabel());
      }
    });

    if (!U.reducedMotion()) {
      document.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;
        const el = e.target.closest(".medal");
        if (!el) return;
        const r = el.querySelector(".medal-disc").getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 100;
        const y = ((e.clientY - r.top) / r.height) * 100;
        el.style.setProperty("--mx", x.toFixed(1) + "%");
        el.style.setProperty("--mxb", (100 - x).toFixed(1) + "%");
        el.style.setProperty("--my", y.toFixed(1) + "%");
      }, { passive: true });
    }

    // tap to flip on touch screens
    document.addEventListener("click", (e) => {
      const el = e.target.closest(".medal");
      if (!el) return;
      if (lastPointerType !== "touch" && canHover()) return;
      toggleFlip(el, true);
    });

    // keyboard: Enter / Space turns the medal over
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && currentFilter) { clearFilter(); return; }
      const el = e.target.closest && e.target.closest(".medal");
      if (!el || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      toggleFlip(el, false);
    });

    document.addEventListener("focusin", (e) => {
      const el = e.target.closest && e.target.closest(".medal");
      if (el) { loadBack(el); updateCounterFor(el); }
    });
  }

  function toggleFlip(el, isTap) {
    const flipping = !el.classList.contains("is-flipped");
    if (isTap && lastTapped && lastTapped !== el) lastTapped.classList.remove("is-flipped");
    el.classList.toggle("is-flipped", flipping);
    lastTapped = flipping ? el : null;
    markAnimating(el);
    if (flipping) onFlip(el);
    if (isTap && !U.reducedMotion()) {
      const face = el.querySelector(flipping ? ".medal-back .sheen" : ".medal-front .sheen");
      face.classList.remove("is-sweeping");
      void face.offsetWidth; // restart the animation
      face.classList.add("is-sweeping");
      face.addEventListener("animationend", () => face.classList.remove("is-sweeping"), { once: true });
    }
  }

  function onFlip(el) {
    loadBack(el);
    markAnimating(el);
    sound.play();
    updateCounterFor(el);
  }

  function markAnimating(el) {
    el.classList.add("is-animating");
    clearTimeout(el._animT);
    el._animT = setTimeout(() => el.classList.remove("is-animating"), 800);
  }

  /* =========================================================
     Counter plaque
     ========================================================= */
  function setCounter(text) {
    if (!counterLabel || counterLabel.textContent === text) return;
    counterLabel.textContent = text;
    if (!U.reducedMotion()) {
      gsap.fromTo(counterLabel, { yPercent: 50, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.28, ease: "power2.out", overwrite: true });
    }
  }
  function updateCounterFor(el) {
    if (!el.closest(".medal-grid")) return; // carousel medals don't drive the counter
    setCounter(`Medal ${el.dataset.id} / ${medals.length}`);
  }

  function initCounter() {
    counter = document.getElementById("counter");
    counterLabel = document.getElementById("counter-label");
    counterLabel.textContent = `${medals.length} Medals`;
    sound.bindToggle(document.getElementById("sound-toggle"));

    ScrollTrigger.create({
      trigger: "#gallery",
      start: () => Math.max(1, HOM.curtain.openEnd() - window.innerHeight * 0.15),
      endTrigger: "#finale",
      end: "top 65%",
      onToggle: (self) => counter.classList.toggle("is-visible", self.isActive),
    });
  }

  /* =========================================================
     Filter by sport (called from the finale)
     ========================================================= */
  function filterLabel() {
    const n = medals.filter((m) => m.sport === currentFilter).length;
    return `${currentFilter} · ${n} Medal${n === 1 ? "" : "s"}`;
  }

  function setFilter(sport) {
    currentFilter = sport;
    const n = medals.filter((m) => m.sport === sport).length;
    document.body.classList.add("is-filtering");
    document.querySelectorAll(".medal-grid .medal").forEach((el) => {
      el.classList.toggle("is-match", el.dataset.sport === sport);
    });
    document.getElementById("filter-text").textContent = `${sport} (${n})`;
    const pill = document.getElementById("filter-pill");
    pill.classList.add("is-visible");
    pill.setAttribute("aria-hidden", "false");
    document.getElementById("filter-clear").tabIndex = 0;
    setCounter(filterLabel());

    const target = HOM.curtain.openEnd() || 0;
    window.scrollTo({ top: target, behavior: U.reducedMotion() ? "auto" : "smooth" });
  }

  function clearFilter() {
    currentFilter = null;
    document.body.classList.remove("is-filtering");
    document.querySelectorAll(".medal.is-match").forEach((el) => el.classList.remove("is-match"));
    const pill = document.getElementById("filter-pill");
    pill.classList.remove("is-visible");
    pill.setAttribute("aria-hidden", "true");
    document.getElementById("filter-clear").tabIndex = -1;
    setCounter(`${medals.length} Medals`);
  }

  function init(data) {
    if (!U.isTouch()) root.classList.add("can-hover");
    render(data);
    bindInteractions();
    document.getElementById("filter-clear").addEventListener("click", clearFilter);
  }

  HOM.gallery = {
    init,
    initCounter,
    createMedal,
    loadBack,
    setFilter,
    clearFilter,
    sound,
    get medals() { return medals; },
  };
})(window.HOM);
