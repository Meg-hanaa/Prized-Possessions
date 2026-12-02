/* ==========================================================
   finale.js — sports marquee, ribbon & medallion, framed image marquee
   ========================================================== */
(function (HOM) {
  "use strict";
  const U = HOM.utils;

  /* ---- config ---- */
  const TEXT_DIRECTION  = "rtl";   // sports names move right → left
  const IMAGE_DIRECTION = "ltr";   // medal images move left → right
  const TEXT_SPEED  = 70;          // px per second
  const IMAGE_SPEED = 45;          // px per second (slightly different from the text row)
  const MOBILE_SPEED_FACTOR = 0.7; // "smaller, slower" on phones

  let sports = [];
  let counts = new Map();

  /* ---------- helpers ---------- */
  function speedFactor() { return window.matchMedia("(max-width: 600px)").matches ? MOBILE_SPEED_FACTOR : 1; }

  /**
   * Fill a marquee track: repeat the set until it is wider than the screen,
   * then append one aria-hidden copy so a translate of -50% loops seamlessly.
   */
  function buildLoop(track, makeSet, speed) {
    track.innerHTML = "";
    track.appendChild(makeSet(false));
    let sets = 1;
    while (track.scrollWidth < window.innerWidth * 1.15 && sets < 12) {
      track.appendChild(makeSet(true));
      sets++;
    }
    const half = track.scrollWidth;
    // second half: identical copies, hidden from assistive tech (built fresh so image fallbacks still work)
    for (let i = 0; i < sets; i++) track.appendChild(makeSet(true));
    track.style.setProperty("--duration", `${(half / (speed * speedFactor())).toFixed(1)}s`);
  }

  function markClone(node) {
    node.setAttribute("data-clone", "");
    node.setAttribute("aria-hidden", "true");
    node.querySelectorAll("button, [tabindex]").forEach((n) => (n.tabIndex = -1));
    if (node.matches("button, [tabindex]")) node.tabIndex = -1;
  }

  /* ---------- 6.1 sports-name marquee ---------- */
  function buildSports() {
    const track = document.getElementById("sports-track");
    track.parentElement.dataset.direction = TEXT_DIRECTION;

    const makeSet = (isRepeat) => {
      const frag = document.createDocumentFragment();
      sports.forEach((sport) => {
        const n = counts.get(sport);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sport-btn";
        btn.dataset.sport = sport;
        btn.setAttribute("aria-label", `Show ${sport} medals (${n})`);
        btn.innerHTML = `<img alt="" width="40" height="40"><span class="sport-name"></span><span class="sport-count"></span>`;
        const icon = btn.querySelector("img");
        icon.onerror = () => { icon.onerror = null; icon.src = U.FALLBACK_ICON; };
        icon.src = U.sportIcon(sport);
        btn.querySelector(".sport-name").textContent = sport;
        btn.querySelector(".sport-count").textContent = `${sport} · ${n} medal${n === 1 ? "" : "s"}`;
        if (isRepeat) markClone(btn);

        const orn = document.createElement("span");
        orn.className = "ornament";
        orn.setAttribute("aria-hidden", "true");
        orn.textContent = "✦";

        frag.append(btn, orn);
      });
      return frag;
    };

    buildLoop(track, makeSet, TEXT_SPEED);
  }

  /* ---------- 6.4 image marquee: gilded picture frames ---------- */
  function createFrame(m, isClone) {
    const item = document.createElement("figure");
    item.className = "frame-item";
    item.dataset.id = m.id;
    item.style.setProperty("--tilt", `${(Math.random() * 3 - 1.5).toFixed(2)}deg`);
    item.style.setProperty("--swing-dur", `${(6 + Math.random() * 3).toFixed(2)}s`);
    item.style.setProperty("--swing-delay", `${(-Math.random() * 8).toFixed(2)}s`);
    if (!isClone) {
      item.tabIndex = 0;
      item.setAttribute("aria-label", `${m.name}, ${m.year ? `${m.sport} · ${m.year}` : m.sport}. Press Enter to see the back.`);
    }
    const meta = m.year ? `${m.sport} · ${m.year}` : m.sport;
    item.innerHTML = `
      <div class="frame">
        <div class="frame-mat">
          <img class="frame-front" alt="" loading="lazy" decoding="async">
          <img class="frame-back" alt="" decoding="async">
        </div>
      </div>
      <figcaption class="nameplate"><span class="np-name"></span><span class="np-meta"></span></figcaption>`;
    item.querySelector(".np-name").textContent = m.name;
    item.querySelector(".np-meta").textContent = meta;
    const front = item.querySelector(".frame-front");
    front.alt = `Front of ${m.name}`;
    front.dataset.sizes = "440px";
    // a dedicated 16:9 photo fills the frame; a square medal photo sits centred on the velvet
    if (!m.frontWide) item.classList.add("fit");
    U.setMedalImage(front, wideVersion(m), "front");
    return item;
  }

  function wideVersion(m) {
    return { ...m, front: m.frontWide || m.front, back: m.backWide || m.back, frontSmall: null, backSmall: null };
  }

  function loadFrameBack(item) {
    if (item.dataset.backLoaded) return;
    item.dataset.backLoaded = "1";
    const m = HOM.gallery.medals.find((x) => x.id === Number(item.dataset.id));
    const img = item.querySelector(".frame-back");
    img.alt = `Back of ${m.name}`;
    U.setMedalImage(img, wideVersion(m), "back");
  }

  function buildImages() {
    const track = document.getElementById("images-track");
    track.parentElement.dataset.direction = IMAGE_DIRECTION;
    const medals = HOM.gallery.medals;
    const makeSet = (isRepeat) => {
      const frag = document.createDocumentFragment();
      medals.forEach((m) => {
        const item = createFrame(m, isRepeat);
        if (isRepeat) markClone(item);
        frag.appendChild(item);
      });
      return frag;
    };
    buildLoop(track, makeSet, IMAGE_SPEED);
  }

  /* ---------- 6.3 ribbon, bow and the collection's medallion ---------- */
  function initRibbon() {
    const medals = HOM.gallery.medals;
    const divider = document.querySelector(".ribbon-divider");
    const medallion = document.getElementById("collection-medallion");
    divider.querySelector('[data-m="medals"]').textContent = medals.length;
    divider.querySelector('[data-m="sports"]').textContent = `${sports.length} Sport${sports.length === 1 ? "" : "s"}`;
    medallion.setAttribute("aria-label", `${medals.length} medals across ${sports.length} sports`);

    // tap / Enter turns the medallion over
    medallion.addEventListener("click", () => { if (U.isTouch()) medallion.classList.toggle("is-flipped"); });
    medallion.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); medallion.classList.toggle("is-flipped"); }
    });
    medallion.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") HOM.gallery.sound.play(); });

    // glints scattered over the loops and tails (percent of the bow box)
    const spots = [[18,10],[30,20],[8,28],[38,8],[24,36],[82,10],[70,20],[92,28],[62,8],[76,36],
                   [50,26],[32,52],[16,78],[8,90],[68,52],[84,78],[92,90]];
    const tw = divider.querySelector(".twinkles");
    spots.forEach(([x, y]) => {
      const t = document.createElement("span");
      t.className = "twinkle";
      t.style.left = `${x}%`; t.style.top = `${y}%`;
      t.style.setProperty("--t-dur", `${(2 + Math.random() * 2.4).toFixed(2)}s`);
      t.style.setProperty("--t-delay", `${(-Math.random() * 4).toFixed(2)}s`);
      tw.appendChild(t);
    });

    if (U.reducedMotion()) return;

    const paths = divider.querySelectorAll(".ribbon-band path");
    const bow = divider.querySelector(".bow");
    const hanger = divider.querySelector(".medallion-hanger");
    gsap.set(paths, { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.set([bow, tw], { scale: 0.15, rotate: -10, opacity: 0, transformOrigin: "50% 29%" });
    gsap.set(hanger, { opacity: 0, y: -40 });

    ScrollTrigger.create({
      trigger: divider,
      start: "top 80%",
      once: true,
      onEnter: () => {
        gsap.timeline()
          // the ribbon unrolls outward from the centre…
          .to(paths, { strokeDashoffset: 0, duration: 1.2, ease: "power2.out" }, 0)
          // …the bow pops into a knot…
          .to([bow, tw], { scale: 1, rotate: 0, opacity: 1, duration: 1.1, ease: "elastic.out(1, 0.45)" }, 0.25)
          // …and the medallion drops onto its ring and swings to rest
          .to(hanger, { opacity: 1, y: 0, duration: 0.5, ease: "power2.in" }, 0.7)
          .fromTo(hanger, { rotate: 16 }, { rotate: 0, duration: 2.4, ease: "elastic.out(1, 0.22)", transformOrigin: "50% 0%" }, 1.15)
          .add(() => HOM.gallery.sound.play(), 1.15);
      },
    });
  }

  /* ---------- pause marquees while off-screen ---------- */
  function observeMarquees() {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.target.classList.toggle("is-offscreen", !e.isIntersecting));
    });
    document.querySelectorAll(".marquee").forEach((m) => io.observe(m));
  }

  function init() {
    const medals = HOM.gallery.medals;
    counts = new Map();
    medals.forEach((m) => counts.set(m.sport, (counts.get(m.sport) || 0) + 1));
    sports = [...counts.keys()].sort((a, b) => a.localeCompare(b));

    buildSports();
    buildImages();
    initRibbon();

    document.getElementById("sports-track").addEventListener("click", (e) => {
      const btn = e.target.closest(".sport-btn");
      if (btn) HOM.gallery.setFilter(btn.dataset.sport);
    });
    // frames: hover shows the back (CSS); tap or Enter toggles it
    const imgTrack = document.getElementById("images-track");
    imgTrack.addEventListener("pointerover", (e) => {
      const item = e.target.closest(".frame-item");
      if (item) { loadFrameBack(item); if (e.pointerType !== "touch") HOM.gallery.sound.play(); }
    });
    imgTrack.addEventListener("click", (e) => {
      const item = e.target.closest(".frame-item");
      if (!item || !U.isTouch()) return;
      loadFrameBack(item);
      imgTrack.querySelectorAll(".frame-item.show-back").forEach((x) => x !== item && x.classList.remove("show-back"));
      item.classList.toggle("show-back");
    });
    imgTrack.addEventListener("keydown", (e) => {
      const item = e.target.closest(".frame-item");
      if (!item || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      loadFrameBack(item);
      item.classList.toggle("show-back");
    });
    observeMarquees();

    // rebuild loops if the viewport width changes a lot (e.g. rotation)
    let lastW = window.innerWidth;
    window.addEventListener("resize", U.debounce(() => {
      if (Math.abs(window.innerWidth - lastW) < 120) return;
      lastW = window.innerWidth;
      buildSports();
      buildImages();
    }, 300));
  }

  HOM.finale = { init };
})(window.HOM);
