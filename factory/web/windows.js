// Arrastrar ventanas y paneles: con el mouse, desde cualquier parte que no sea un control; con el dedo, desde el título (el resto es para deslizar).
const CONTROL = "button, a, input, select, textarea, label, summary, pre, [role=button]", TITULO = ".cabeza, .titulo, h2";
const lugar = new WeakMap(); // cuánto se corrió cada una de su lugar original, en píxeles de pantalla

// La deja en ese lugar, sin que el título se pierda fuera de la pantalla.
function poner(v, x, y) {
  const r = v.getBoundingClientRect(); if (!r.width) return;
  const antes = lugar.get(v) ?? { x: 0, y: 0 }, z = Number(document.body.style.getPropertyValue("--z")) || 1;
  const m = v.matches("dialog") ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : v.offsetParent.getBoundingClientRect();
  const barra = v.matches("dialog") ? 0 : parseFloat(getComputedStyle(v).getPropertyValue("--abajo")) || 0; // la de abajo taparía el título
  const izq = r.left - antes.x, arriba = r.top - antes.y, entre = (n, a, b) => Math.max(a, Math.min(n, b));
  if (x) x = entre(x, m.left + 90 - r.width - izq, m.right - 90 - izq);
  if (y) y = entre(y, Math.min(0, m.top - arriba), Math.max(0, m.bottom - barra - 50 - arriba));
  lugar.set(v, { x, y }); v.style.translate = `${x / z}px ${y / z}px`;
}

export function hacerArrastrables(ventanas) {
  const acomodar = (v) => { const l = lugar.get(v); if (l) poner(v, l.x, l.y); };
  const mira = new ResizeObserver((cambios) => cambios.forEach((c) => acomodar(c.target))); // al abrirse o cambiar de tamaño
  addEventListener("resize", () => ventanas.forEach(acomodar));
  for (const v of ventanas) {
    mira.observe(v);
    let desde = null, movida = false;
    v.addEventListener("pointerdown", (e) => {
      const r = v.getBoundingClientRect(), z = r.width / v.offsetWidth;
      const adentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; // afuera es el fondo oscuro
      const barra = e.target.clientWidth && e.target.scrollHeight > e.target.clientHeight && e.clientX > e.target.getBoundingClientRect().left + e.target.clientWidth * z;
      if (e.button || !adentro || barra || e.target.closest(CONTROL) || (e.pointerType !== "mouse" && !e.target.closest(TITULO))) return;
      const l = lugar.get(v) ?? { x: 0, y: 0 }; desde = { x: e.clientX - l.x, y: e.clientY - l.y, px: e.clientX, py: e.clientY }; movida = false;
    });
    // Se escucha en toda la página: un movimiento rápido sale de la ventana antes de que empiece a seguirlo.
    addEventListener("pointermove", (e) => {
      if (!desde) return;
      if (!movida && Math.hypot(e.clientX - desde.px, e.clientY - desde.py) < 4) return;
      if (!movida) { movida = true; v.setPointerCapture(e.pointerId); v.classList.add("arrastrando"); }
      poner(v, e.clientX - desde.x, e.clientY - desde.y);
    });
    const soltar = () => {
      if (!desde) return;
      desde = null; v.classList.remove("arrastrando"); if (!movida) return;
      // Soltar después de arrastrar no es un clic: sin esto, la ventana se cerraría.
      const frenar = (e) => { e.stopPropagation(); e.preventDefault(); };
      addEventListener("click", frenar, { capture: true, once: true }); setTimeout(() => removeEventListener("click", frenar, true));
    };
    addEventListener("pointerup", soltar); addEventListener("pointercancel", soltar);
    v.addEventListener("close", () => { lugar.delete(v); v.style.translate = ""; }); // las que tapan el juego vuelven al centro; los paneles se quedan donde los dejaste
  }
}
