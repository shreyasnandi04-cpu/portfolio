/*
  Cursor-following mascots for the SpeakUp page.
  Vanilla port of SpeakUp's Mascot component, itself adapted from
  page-mascot by Kamran Ahmed (MIT) — https://github.com/nilbuild/page-mascot
  Full licence text: mascots/LICENSE.txt
*/
(() => {
  const DIRECTIONS = ["up-left", "up", "up-right", "left", "center", "right", "down-left", "down", "down-right"];
  const REACTIONS = ["blink", "heart", "sparkle", "surprised", "wink", "bashful", "sleepy", "dizzy", "delighted"];
  const CLOCKWISE = ["right", "down-right", "down", "down-left", "left", "up-left", "up", "up-right"];
  const SECTOR = (Math.PI * 2) / CLOCKWISE.length;
  const HYSTERESIS = 0.12;
  const DEAD_ZONE = 70;
  const PAYOFFS = ["heart", "sparkle", "delighted"];
  const SQUASH = [
    { transform: "scale(1, 1)", easing: "ease-in" },
    { transform: "scale(1.10, 0.86)", offset: 0.18, easing: "ease-out" },
    { transform: "scale(0.95, 1.08)", offset: 0.45, easing: "ease-in-out" },
    { transform: "scale(1.03, 0.97)", offset: 0.72, easing: "ease-in-out" },
    { transform: "scale(1, 1)" },
  ];

  const pos = (i) => `${(i % 3) * 50}% ${Math.floor(i / 3) * 50}%`;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const mascots = [...document.querySelectorAll(".su-mascot[data-mascot]")].map((el) => {
    const name = el.dataset.mascot;
    const face = document.createElement("span");
    face.className = "su-face";
    const dir = document.createElement("span");
    dir.className = "su-layer su-dir";
    dir.style.backgroundImage = `url(mascots/${name}-directions.webp)`;
    dir.style.backgroundPosition = pos(DIRECTIONS.indexOf("center"));
    const react = document.createElement("span");
    react.className = "su-layer su-react";
    react.style.backgroundImage = `url(mascots/${name}-reactions.webp)`;
    react.style.backgroundPosition = pos(0);
    face.append(dir, react);
    el.append(face);

    const m = { el, face, dir, react, sector: -1, timers: [], boops: { count: 0, at: 0 } };

    const setReaction = (r) => {
      if (r) {
        react.style.backgroundPosition = pos(REACTIONS.indexOf(r));
        el.classList.add("is-reacting");
      } else {
        el.classList.remove("is-reacting");
      }
    };

    el.addEventListener("click", () => {
      m.timers.forEach(clearTimeout);
      m.timers = [];
      const later = (ms, r) => m.timers.push(setTimeout(() => setReaction(r), ms));
      const now = Date.now();
      m.boops.count = now - m.boops.at < 1600 ? m.boops.count + 1 : 1;
      m.boops.at = now;
      if (m.boops.count >= 4) {
        m.boops.count = 0;
        setReaction("dizzy");
        later(1100, null);
      } else {
        setReaction("blink");
        later(120, PAYOFFS[(m.boops.count - 1) % PAYOFFS.length]);
        later(560, null);
      }
      if (!reduced && face.animate) face.animate(SQUASH, { duration: 420, easing: "linear" });
    });
    return m;
  });

  if (!mascots.length || !finePointer) return;

  let pointer = null;
  let queued = false;

  const aim = () => {
    queued = false;
    if (!pointer) return;
    for (const m of mascots) {
      const box = m.el.getBoundingClientRect();
      if (box.bottom < -200 || box.top > window.innerHeight + 200) continue;
      const dx = pointer.x - (box.left + box.width / 2);
      const dy = pointer.y - (box.top + box.height / 2);
      let look;
      if (Math.hypot(dx, dy) < DEAD_ZONE) {
        m.sector = -1;
        look = "center";
      } else {
        const angle = Math.atan2(dy, dx);
        if (m.sector !== -1 && Math.abs(wrap(angle - m.sector * SECTOR)) < SECTOR / 2 + HYSTERESIS) continue;
        m.sector = (Math.round(angle / SECTOR) + CLOCKWISE.length) % CLOCKWISE.length;
        look = CLOCKWISE[m.sector];
      }
      m.dir.style.backgroundPosition = pos(DIRECTIONS.indexOf(look));
    }
  };
  const schedule = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(aim);
    }
  };

  window.addEventListener("pointermove", (e) => { pointer = { x: e.clientX, y: e.clientY }; schedule(); }, { passive: true });
  window.addEventListener("scroll", schedule, { passive: true });
})();
