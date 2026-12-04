/*
  MediNest card: the app's DNA helix (from its profile page) switches between
  Clinical mode (teal, study tools) and Remedy mode (candle-warm, home remedies),
  like MediNest's own day/night modes. Plus signs drift in clinical mode, leaves and
  steam rise in remedy mode. Runs only while visible; reduced motion gets a still frame.
  Click or press Enter on the card to switch modes yourself.
*/
(() => {
  const card = document.getElementById("mnCard");
  if (!card) return;
  const canvas = card.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const label = card.querySelector(".mn-mode b");
  const chips = [...card.querySelectorAll(".mn-chip")];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const MODES = {
    clinical: { label: "Clinical mode", a: [78, 205, 196], b: [26, 122, 110] },
    remedy: { label: "Remedy mode · home remedies", a: [244, 162, 97], b: [233, 196, 106] },
  };
  const LEAF = [82, 183, 136];
  const HOLD = 5200, FADE = 1100;

  const mix = (x, y, t) => x.map((v, i) => Math.round(v + (y[i] - v) * t));
  const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  let W = 0, H = 0;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  // Floating particles: plus signs (clinical) and leaves / steam (remedy)
  const P = Array.from({ length: 16 }, (_, i) => ({
    x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.8,
    v: 0.018 + Math.random() * 0.03, r: Math.random() * Math.PI * 2, w: Math.random() * Math.PI * 2, i,
  }));

  const drawPlus = (x, y, s, a, c) => {
    ctx.strokeStyle = rgba(c, a); ctx.lineWidth = 1.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x - 4 * s, y); ctx.lineTo(x + 4 * s, y); ctx.moveTo(x, y - 4 * s); ctx.lineTo(x, y + 4 * s); ctx.stroke();
  };
  const drawLeaf = (x, y, s, rot, a) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    ctx.fillStyle = rgba(LEAF, a);
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.quadraticCurveTo(6, -2, 0, 7); ctx.quadraticCurveTo(-6, -2, 0, -7); ctx.fill();
    ctx.strokeStyle = rgba([20, 60, 40], a * 0.7); ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 6); ctx.stroke();
    ctx.restore();
  };

  const draw = (time, m) => {
    ctx.clearRect(0, 0, W, H);
    const cA = mix(MODES.clinical.a, MODES.remedy.a, m);
    const cB = mix(MODES.clinical.b, MODES.remedy.b, m);
    const cx = W / 2, cy = H / 2;
    const R = Math.min(W * 0.5, H * 0.34);
    const angle = time * 0.0007;

    // Candle-light glow (warmer and larger in remedy mode)
    const pulse = 0.16 + Math.sin(time * 0.0024) * 0.05 + m * 0.08;
    const g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, Math.max(W, H) * 0.55);
    g.addColorStop(0, rgba(cA, pulse));
    g.addColorStop(1, rgba(cA, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // Particles
    for (const p of P) {
      if (!reduce) { p.y -= p.v * 0.016 * (0.6 + m * 0.6); if (p.y < -0.08) { p.y = 1.08; p.x = Math.random(); } }
      const x = p.x * W + Math.sin(time * 0.0012 + p.w) * 8 * m;
      const y = p.y * H;
      const edge = Math.min(1, Math.min(p.y, 1 - p.y) * 5);
      if (1 - m > 0.02) drawPlus(x, y, p.s, 0.38 * (1 - m) * edge, MODES.clinical.a);
      if (m > 0.02) {
        if (p.i % 3 === 0) {
          // steam wisp
          ctx.strokeStyle = rgba([255, 236, 214], 0.16 * m * edge); ctx.lineWidth = 1.4;
          ctx.beginPath();
          for (let k = 0; k <= 10; k++) { const yy = y + k * 2.4; const xx = x + Math.sin(yy * 0.12 + time * 0.002) * 3; k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
          ctx.stroke();
        } else drawLeaf(x, y, p.s * 0.9, p.r + Math.sin(time * 0.0015 + p.w) * 0.6, 0.55 * m * edge);
      }
    }

    // DNA helix (MediNest profile animation), laid across the screen
    const N = Math.max(22, Math.round(W / 13)), len = W * 0.84, amp = Math.min(H * 0.26, 52);
    const x0 = cx - len / 2;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const x = x0 + t * len;
      const a1 = angle * 2.2 + t * Math.PI * 4;
      const y1 = cy + Math.cos(a1) * amp, y2 = cy - Math.cos(a1) * amp;
      const depth = Math.sin(a1);
      const taper = Math.min(1, Math.min(t, 1 - t) * 7);
      ctx.strokeStyle = rgba([255, 244, 230], (0.1 + 0.1 * Math.abs(Math.cos(a1))) * taper); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke();
      const dots = [[y1, cA, depth], [y2, cB, -depth]].sort((p, q) => p[2] - q[2]);
      for (const [y, c, d] of dots) {
        const f = (d + 1) / 2;
        ctx.fillStyle = rgba(c, (0.45 + 0.55 * f) * taper);
        ctx.beginPath(); ctx.arc(x, y, 2.2 + 1.8 * f, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Orbiting sparks
    for (let k = 0; k < 5; k++) {
      const pa = angle * (1.4 + k * 0.3) + (k * Math.PI * 2) / 5;
      const pr = Math.min(W * 0.46, R * 2.4) * (0.9 + k * 0.03);
      ctx.fillStyle = rgba(cA, 0.35 + Math.sin(time * 0.003 + k) * 0.2);
      ctx.beginPath(); ctx.arc(cx + Math.cos(pa) * pr, cy + Math.sin(pa) * pr * 0.32, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  };

  // Mode state
  let mode = "clinical", m = 0, from = 0, target = 0, fadeStart = 0, nextSwitch = 0;
  const setMode = (next, now) => {
    mode = next;
    from = m; target = next === "remedy" ? 1 : 0; fadeStart = now;
    card.dataset.mode = next;
    card.setAttribute("aria-pressed", String(next === "remedy"));
    label.classList.add("is-swap");
    setTimeout(() => { label.textContent = MODES[next].label; label.classList.remove("is-swap"); }, 200);
    chips.forEach((c, i) => {
      c.classList.add("is-flip");
      setTimeout(() => {
        c.querySelector("span").textContent = c.dataset[next];
        c.classList.remove("is-flip");
      }, 220 + i * 70);
    });
    nextSwitch = now + HOLD + FADE;
  };

  let running = false, raf = 0, inView = false;
  const frame = (now) => {
    if (!running) return;
    if (!nextSwitch) nextSwitch = now + HOLD;
    if (now >= nextSwitch) setMode(mode === "clinical" ? "remedy" : "clinical", now);
    const k = fadeStart ? Math.min(1, (now - fadeStart) / FADE) : 1;
    m = from + (target - from) * ease(k);
    card.style.setProperty("--mn-m", m.toFixed(3));
    draw(now, m);
    raf = requestAnimationFrame(frame);
  };
  const play = () => { if (running || reduce) return; running = true; raf = requestAnimationFrame(frame); };
  const pause = () => { running = false; cancelAnimationFrame(raf); nextSwitch = 0; };

  const toggle = () => {
    const now = performance.now();
    setMode(mode === "clinical" ? "remedy" : "clinical", now);
    if (reduce) { m = target; card.style.setProperty("--mn-m", String(m)); draw(now, m); }
  };
  card.addEventListener("click", toggle);
  card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });

  resize();
  draw(0, 0);
  new ResizeObserver(() => { resize(); if (!running) draw(performance.now(), m); }).observe(canvas);
  if (reduce) return;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((es) => es.forEach((e) => { inView = e.isIntersecting; inView && !document.hidden ? play() : pause(); }), { threshold: 0.15 }).observe(card);
  } else { inView = true; play(); }
  document.addEventListener("visibilitychange", () => (document.hidden ? pause() : inView && play()));
})();
