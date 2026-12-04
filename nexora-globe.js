/*
  Nexora globe: a dotted, slowly turning globe. Arcs carry students from cities
  around the world to Munich, then the camera turns to Munich and zooms in to
  show the local groups they can join, before easing back out. Canvas only, no libraries.
  Runs only while visible; with reduced motion it shows a single still frame.
*/
(() => {
  const stage = document.getElementById("nxGlobe");
  if (!stage) return;
  const canvas = stage.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const hud = stage.querySelector(".nx-hud b");
  const cards = stage.querySelectorAll(".nx-card");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const RAD = Math.PI / 180;
  const HOME = { name: "Munich", lat: 48.14, lon: 11.58 };
  const CITIES = [
    { lat: 28.61, lon: 77.21 },  // Delhi
    { lat: 51.51, lon: -0.13 },  // London
    { lat: 40.71, lon: -74.0 },  // New York
    { lat: -23.55, lon: -46.63 }, // São Paulo
    { lat: 6.52, lon: 3.38 },    // Lagos
    { lat: 41.01, lon: 28.98 },  // Istanbul
    { lat: 35.68, lon: 139.69 }, // Tokyo
    { lat: 19.08, lon: 72.88 },  // Mumbai
    { lat: 30.04, lon: 31.24 },  // Cairo
  ];
  const GROUPS = [
    { label: "TUM", dx: -0.62, dy: -0.38 },
    { label: "LMU", dx: 0.58, dy: -0.5 },
    { label: "Hiking club", dx: 0.7, dy: 0.18 },
    { label: "Indian students", dx: -0.66, dy: 0.3 },
    { label: "Study group", dx: 0.02, dy: 0.66 },
  ];

  // Evenly spread dots on the sphere (Fibonacci lattice).
  const N = 900;
  const DOTS = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    DOTS.push({ lat: Math.asin(y), lon: ((i * golden) % (Math.PI * 2)) - Math.PI });
  }

  // Timeline (seconds)
  const SPIN = 4.6, IN = 2.2, HOLD = 4.2, OUT = 1.8;
  const CYCLE = SPIN + IN + HOLD + OUT;

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const shortest = (from, to) => from + ((((to - from) % 360) + 540) % 360) - 180;

  let W = 0, H = 0, dpr = 1, colors = {};
  const readColors = () => {
    const cs = getComputedStyle(stage);
    colors = {
      dot: cs.getPropertyValue("--nx-dot").trim() || "#bd929a",
      line: cs.getPropertyValue("--nx-line").trim() || "#493a2d",
      gold: cs.getPropertyValue("--nx-gold").trim() || "#dcad5f",
      ink: cs.getPropertyValue("--nx-ink").trim() || "#f4e8d6",
      chip: cs.getPropertyValue("--nx-chip").trim() || "rgba(42, 34, 27, 0.94)",
    };
  };
  const resize = () => {
    const r = stage.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  // Orthographic projection around (lat0, lon0) in degrees.
  const project = (lat, lon, lat0, lon0) => {
    const dl = lon - lon0 * RAD, p0 = lat0 * RAD;
    const cl = Math.cos(lat);
    return {
      x: cl * Math.sin(dl),
      y: Math.cos(p0) * Math.sin(lat) - Math.sin(p0) * cl * Math.cos(dl),
      z: Math.sin(p0) * Math.sin(lat) + Math.cos(p0) * cl * Math.cos(dl),
    };
  };
  const toVec = (lat, lon) => [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  const toLatLon = ([x, y, z]) => [Math.asin(clamp(z, -1, 1)), Math.atan2(y, x)];

  // Points along a great circle, lifted off the surface in the middle.
  const arcPath = (a, b, steps = 40) => {
    const va = toVec(a.lat * RAD, a.lon * RAD), vb = toVec(b.lat * RAD, b.lon * RAD);
    const dot = clamp(va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2], -1, 1);
    const om = Math.acos(dot), so = Math.sin(om) || 1;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so;
      const v = [va[0] * k1 + vb[0] * k2, va[1] * k1 + vb[1] * k2, va[2] * k1 + vb[2] * k2];
      const [lat, lon] = toLatLon(v);
      pts.push({ lat, lon, lift: 1 + 0.22 * om / Math.PI * Math.sin(Math.PI * t) * 1.6 });
    }
    return pts;
  };
  const ARCS = CITIES.map((c) => ({ city: c, pts: arcPath(c, HOME) }));

  let spinLon = -20;
  const state = (t, dt) => {
    const c = t % CYCLE;
    let zoom = 0, phase = "spin";
    if (c < SPIN) spinLon += dt * 14;
    else if (c < SPIN + IN) { zoom = ease((c - SPIN) / IN); phase = "in"; }
    else if (c < SPIN + IN + HOLD) { zoom = 1; phase = "hold"; }
    else { zoom = 1 - ease((c - SPIN - IN - HOLD) / OUT); phase = "out"; }
    const lon0 = spinLon + (shortest(spinLon, HOME.lon) - spinLon) * zoom;
    const lat0 = 18 + (HOME.lat - 18) * zoom;
    if (phase === "hold" || (phase === "out" && zoom > 0.98)) spinLon = HOME.lon;
    return { c, zoom, lat0, lon0, phase };
  };

  const draw = (t, s) => {
    ctx.clearRect(0, 0, W, H);
    const base = Math.min(W, H) * 0.36;
    const R = base * (1 + 2.6 * s.zoom * s.zoom);
    const cx = W / 2, cy = H / 2 + base * 0.04;

    // Atmosphere glow
    const g = ctx.createRadialGradient(cx, cy, R * 0.82, cx, cy, R * 1.22);
    g.addColorStop(0, "rgba(189, 146, 154, 0)");
    g.addColorStop(0.45, "rgba(189, 146, 154, 0.12)");
    g.addColorStop(1, "rgba(189, 146, 154, 0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.22, 0, Math.PI * 2); ctx.fill();

    // Globe body + rim
    const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    body.addColorStop(0, "rgba(189, 146, 154, 0.13)");
    body.addColorStop(1, "rgba(27, 23, 19, 0.0)");
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = colors.line; ctx.globalAlpha = 0.9; ctx.lineWidth = 1;
    ctx.stroke(); ctx.globalAlpha = 1;

    // Graticule
    ctx.strokeStyle = colors.line; ctx.lineWidth = 0.8;
    const drawLine = (pts) => {
      ctx.beginPath(); let on = false;
      for (const [lat, lon] of pts) {
        const p = project(lat, lon, s.lat0, s.lon0);
        if (p.z < 0) { on = false; continue; }
        const X = cx + R * p.x, Y = cy - R * p.y;
        on ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); on = true;
      }
      ctx.stroke();
    };
    ctx.globalAlpha = 0.55;
    for (let la = -60; la <= 60; la += 30) {
      const pts = []; for (let lo = -180; lo <= 180; lo += 6) pts.push([la * RAD, lo * RAD]); drawLine(pts);
    }
    for (let lo = -180; lo < 180; lo += 30) {
      const pts = []; for (let la = -90; la <= 90; la += 6) pts.push([la * RAD, lo * RAD]); drawLine(pts);
    }
    ctx.globalAlpha = 1;

    // Dots
    ctx.fillStyle = colors.dot;
    const dotR = 1.05 + s.zoom * 1.1;
    for (const d of DOTS) {
      const p = project(d.lat, d.lon, s.lat0, s.lon0);
      if (p.z <= 0.02) continue;
      const X = cx + R * p.x, Y = cy - R * p.y;
      if (X < -4 || X > W + 4 || Y < -4 || Y > H + 4) continue;
      ctx.globalAlpha = 0.18 + 0.62 * p.z;
      ctx.beginPath(); ctx.arc(X, Y, dotR * (0.55 + 0.45 * p.z), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Arcs (fade out while zooming in)
    const arcAlpha = s.phase === "out" ? 0 : 1 - clamp(s.zoom * 1.6);
    if (arcAlpha > 0.01) {
      ARCS.forEach((a, i) => {
        const start = 0.35 + i * 0.32;               // staggered draw-in during the spin
        const grow = reduce ? 1 : clamp((s.c - start) / 1.1);
        if (grow <= 0) return;
        const last = Math.max(1, Math.floor(grow * (a.pts.length - 1)));
        ctx.strokeStyle = colors.gold; ctx.lineWidth = 1.3;
        ctx.beginPath(); let on = false; let head = null;
        for (let k = 0; k <= last; k++) {
          const q = a.pts[k];
          const p = project(q.lat, q.lon, s.lat0, s.lon0);
          if (p.z < -0.05) { on = false; continue; }
          const X = cx + R * q.lift * p.x, Y = cy - R * q.lift * p.y;
          on ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); on = true; head = { X, Y };
        }
        ctx.globalAlpha = 0.75 * arcAlpha; ctx.stroke();
        // Origin city
        const o = project(a.city.lat * RAD, a.city.lon * RAD, s.lat0, s.lon0);
        if (o.z > 0) {
          ctx.globalAlpha = arcAlpha;
          ctx.fillStyle = colors.gold;
          ctx.beginPath(); ctx.arc(cx + R * o.x, cy - R * o.y, 2.4, 0, Math.PI * 2); ctx.fill();
        }
        // Travelling spark
        if (head && grow < 1) {
          ctx.globalAlpha = arcAlpha;
          ctx.fillStyle = colors.ink;
          ctx.beginPath(); ctx.arc(head.X, head.Y, 2.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      });
    }

    // Home pin
    const h = project(HOME.lat * RAD, HOME.lon * RAD, s.lat0, s.lon0);
    if (h.z > 0) {
      const X = cx + R * h.x, Y = cy - R * h.y;
      const pulse = reduce ? 0.4 : (t * 0.8) % 1;
      ctx.strokeStyle = colors.gold; ctx.lineWidth = 1.4;
      ctx.globalAlpha = 1 - pulse;
      ctx.beginPath(); ctx.arc(X, Y, 5 + pulse * (16 + 18 * s.zoom), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = colors.gold;
      ctx.beginPath(); ctx.arc(X, Y, 4 + 3 * s.zoom, 0, Math.PI * 2); ctx.fill();

      // Local groups around Munich, once zoomed in
      const local = s.phase === "hold" ? 1 : s.phase === "in" ? clamp((s.zoom - 0.75) / 0.25) : s.phase === "out" ? clamp((s.zoom - 0.6) / 0.4) : 0;
      if (local > 0) drawGroups(X, Y, local, t);
    }
  };

  const roundRect = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };

  const drawGroups = (X, Y, k, t) => {
    const spanX = Math.min(W * 0.42, 190), spanY = Math.min(H * 0.36, 130);
    ctx.font = "700 11px Inter, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    GROUPS.forEach((g, i) => {
      const local = ease(clamp(k * 1.6 - i * 0.12));
      if (local <= 0) return;
      const bob = reduce ? 0 : Math.sin(t * 1.4 + i) * 2.5;
      const nx = X + g.dx * spanX * (0.6 + 0.4 * local), ny = Y + g.dy * spanY * (0.6 + 0.4 * local) + bob;
      // link
      ctx.strokeStyle = colors.gold; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
      ctx.globalAlpha = 0.6 * local;
      ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(nx, ny); ctx.stroke(); ctx.setLineDash([]);
      // chip
      const tw = ctx.measureText(g.label).width;
      const w = tw + 30, hgt = 26;
      let bx = nx - w / 2;
      bx = Math.max(8, Math.min(W - w - 8, bx));
      ctx.globalAlpha = local;
      ctx.fillStyle = colors.chip; roundRect(bx, ny - hgt / 2, w, hgt, 13); ctx.fill();
      ctx.strokeStyle = colors.line; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = colors.dot;
      ctx.beginPath(); ctx.arc(bx + 13, ny, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = colors.ink; ctx.fillText(g.label, bx + 22, ny + 0.5);
    });
    ctx.globalAlpha = 1;
  };

  // HUD + DOM cards follow the phase
  let lastHud = "";
  const syncDom = (s) => {
    const near = s.zoom > 0.85;
    const text = near ? "Munich · 5 groups near you" : "Students from 9 cities";
    if (text !== lastHud) {
      lastHud = text;
      hud.classList.add("is-swap");
      setTimeout(() => { hud.textContent = text; hud.classList.remove("is-swap"); }, 180);
    }
    cards.forEach((c) => c.classList.toggle("is-on", near));
  };

  let running = false, start = 0, prev = 0, raf = 0;
  const frame = (now) => {
    if (!running) return;
    const t = (now - start) / 1000;
    const dt = Math.min(0.05, (now - prev) / 1000 || 0);
    prev = now;
    const s = state(t, dt);
    draw(t, s);
    syncDom(s);
    raf = requestAnimationFrame(frame);
  };
  const play = () => {
    if (running) return;
    running = true; prev = performance.now();
    if (!start) start = prev;
    else start = prev - pausedAt * 1000;
    raf = requestAnimationFrame(frame);
  };
  let pausedAt = 0, inView = false;
  const pause = () => {
    if (!running) return;
    running = false; cancelAnimationFrame(raf);
    pausedAt = (performance.now() - start) / 1000;
  };

  const still = () => {
    const s = { c: 99, zoom: 0, lat0: 22, lon0: 40, phase: "spin" };
    draw(0, s);
    hud.textContent = "Students from 9 cities";
  };

  readColors();
  resize();
  new ResizeObserver(() => { resize(); if (reduce || !running) still(); }).observe(stage);

  if (reduce) { still(); return; }
  still();
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((e) => { inView = e.isIntersecting; inView && !document.hidden ? play() : pause(); });
    }, { threshold: 0.15 }).observe(stage);
  } else { inView = true; play(); }
  document.addEventListener("visibilitychange", () => (document.hidden ? pause() : inView && play()));
})();
