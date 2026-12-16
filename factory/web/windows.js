// Dragging windows and panels: with the mouse, from anywhere that isn't a control; with a finger, from the title (the rest is for scrolling).
const CONTROL = "button, a, input, select, textarea, label, summary, pre, [role=button]", TITLE = ".head, .title, h2";
const offsets = new WeakMap(); // how far each one moved from its original place, in screen pixels

// Leaves it in that place, without losing the title off the screen.
function place(v, x, y) {
  const r = v.getBoundingClientRect(); if (!r.width) return;
  const before = offsets.get(v) ?? { x: 0, y: 0 }, z = Number(document.body.style.getPropertyValue("--z")) || 1;
  const m = v.matches("dialog") ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : v.offsetParent.getBoundingClientRect();
  const bar = v.matches("dialog") ? 0 : parseFloat(getComputedStyle(v).getPropertyValue("--bottom-bar")) || 0; // the bottom bar would cover the title
  const baseLeft = r.left - before.x, baseTop = r.top - before.y, clamp = (n, a, b) => Math.max(a, Math.min(n, b));
  if (x) x = clamp(x, m.left + 90 - r.width - baseLeft, m.right - 90 - baseLeft);
  if (y) y = clamp(y, Math.min(0, m.top - baseTop), Math.max(0, m.bottom - bar - 50 - baseTop));
  offsets.set(v, { x, y }); v.style.translate = `${x / z}px ${y / z}px`;
}

export function makeDraggable(windows) {
  const settle = (v) => { const l = offsets.get(v); if (l) place(v, l.x, l.y); };
  const watcher = new ResizeObserver((changes) => changes.forEach((c) => settle(c.target))); // when it opens or changes size
  addEventListener("resize", () => windows.forEach(settle));
  for (const v of windows) {
    watcher.observe(v);
    let from = null, moved = false;
    v.addEventListener("pointerdown", (e) => {
      const r = v.getBoundingClientRect(), z = r.width / v.offsetWidth;
      const within = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; // outside is the dark backdrop
      const bar = e.target.clientWidth && e.target.scrollHeight > e.target.clientHeight && e.clientX > e.target.getBoundingClientRect().left + e.target.clientWidth * z;
      if (e.button || !within || bar || e.target.closest(CONTROL) || (e.pointerType !== "mouse" && !e.target.closest(TITLE))) return;
      const l = offsets.get(v) ?? { x: 0, y: 0 }; from = { x: e.clientX - l.x, y: e.clientY - l.y, px: e.clientX, py: e.clientY }; moved = false;
    });
    // Listened to on the whole page: a fast move leaves the window before it starts following.
    addEventListener("pointermove", (e) => {
      if (!from) return;
      if (!moved && Math.hypot(e.clientX - from.px, e.clientY - from.py) < 4) return;
      if (!moved) { moved = true; v.setPointerCapture(e.pointerId); v.classList.add("dragging"); }
      place(v, e.clientX - from.x, e.clientY - from.y);
    });
    const release = () => {
      if (!from) return;
      from = null; v.classList.remove("dragging"); if (!moved) return;
      // Releasing after a drag isn't a click: without this, the window would close.
      const swallow = (e) => { e.stopPropagation(); e.preventDefault(); };
      addEventListener("click", swallow, { capture: true, once: true }); setTimeout(() => removeEventListener("click", swallow, true));
    };
    addEventListener("pointerup", release); addEventListener("pointercancel", release);
    v.addEventListener("close", () => { offsets.delete(v); v.style.translate = ""; }); // the ones that cover the game go back to the center; panels stay where you left them
  }
}
