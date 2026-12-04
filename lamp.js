/*
  Pull-cord lamp for the SpeakUp page: drag the cord down and let go (or click /
  press Enter) to switch between dark (lamp off) and light (lamp on). The new
  theme spreads out of the bulb, or the light retreats back into it, using the
  View Transitions API where available. The choice is kept in localStorage.
*/
(() => {
  const lamp = document.getElementById("suLamp");
  const cord = document.getElementById("suLampCord");
  if (!lamp || !cord) return;

  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isLight = () => root.getAttribute("data-su-theme") === "light";
  const PULL_TO_SWITCH = 26;
  const MAX_PULL = 70;

  const sync = () => {
    const on = isLight();
    cord.setAttribute("aria-pressed", String(on));
    cord.setAttribute("aria-label", on ? "Pull the cord to turn the lights off" : "Pull the cord to turn the lights on");
    if (meta) meta.setAttribute("content", on ? "#faf3e7" : "#16100b");
  };

  const apply = (light) => {
    if (light) root.setAttribute("data-su-theme", "light");
    else root.removeAttribute("data-su-theme");
    try { localStorage.setItem("suTheme", light ? "light" : "dark"); } catch (e) {}
    sync();
  };

  const toggle = () => {
    const turningOn = !isLight();
    if (turningOn && !reduced()) {
      lamp.classList.remove("is-flicker");
      void lamp.offsetWidth;
      lamp.classList.add("is-flicker");
    }
    if (!document.startViewTransition || reduced()) {
      apply(turningOn);
      return;
    }
    const bulb = lamp.querySelector(".su-bulb").getBoundingClientRect();
    const x = bulb.left + bulb.width / 2;
    const y = bulb.top + bulb.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.toggle("su-lights-off", !turningOn);
    const vt = document.startViewTransition(() => apply(turningOn));
    vt.ready.then(() => {
      const frames = [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`];
      root.animate(
        { clipPath: turningOn ? frames : frames.slice().reverse() },
        {
          duration: turningOn ? 1300 : 1100,
          easing: turningOn ? "cubic-bezier(.45,.05,.25,1)" : "cubic-bezier(.6,0,.4,1)",
          pseudoElement: turningOn ? "::view-transition-new(root)" : "::view-transition-old(root)",
        }
      );
    });
    vt.finished.finally(() => root.classList.remove("su-lights-off"));
  };

  // Spring the cord back after a pull, with a little sway of the whole lamp.
  const release = (from) => {
    cord.style.setProperty("--pull", "0px");
    if (reduced()) return;
    cord.animate(
      [
        { height: `calc(58px + ${from}px)` },
        { height: "calc(58px - 8px)", offset: 0.35 },
        { height: "calc(58px + 4px)", offset: 0.6 },
        { height: "calc(58px - 2px)", offset: 0.8 },
        { height: "58px" },
      ],
      { duration: 650, easing: "ease-out" }
    );
    lamp.animate(
      [{ transform: "rotate(0deg)" }, { transform: "rotate(-4deg)" }, { transform: "rotate(2.5deg)" }, { transform: "rotate(-1deg)" }, { transform: "rotate(0deg)" }],
      { duration: 1100, easing: "ease-out", composite: "add" }
    );
  };

  // Track the drag on the window, so a release anywhere (or a lost pointer
  // capture) still finishes the pull.
  let drag = null;
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.pull = Math.min(MAX_PULL, Math.max(0, e.clientY - drag.y) * 0.85);
    cord.style.setProperty("--pull", `${drag.pull}px`);
  };
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { pull } = drag;
    drag = null;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    if (pull >= PULL_TO_SWITCH || (pull < 4 && e.type === "pointerup")) {
      // A real pull, or a plain click (which plays a short pull).
      release(Math.max(pull, 30));
      toggle();
    } else {
      release(pull);
    }
  };
  cord.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || drag) return;
    drag = { y: e.clientY, pull: 0, id: e.pointerId };
    try { cord.setPointerCapture(e.pointerId); } catch (err) {}
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    e.preventDefault();
  });
  cord.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      release(30);
      toggle();
    }
  });
  // Pointer users are handled above; this stops the button's default click from double-firing.
  cord.addEventListener("click", (e) => e.preventDefault());

  sync();
})();
