// Todo el dibujo de la fábrica. Unidades: 1 casilla = 32 píxeles de mundo.
export const T = 32;
const TAU = Math.PI * 2;

/* ---------- Suelo ---------- */
export function suelo(w, h) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#7a6542"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 5200; i++) {
    const x = r() * w, y = r() * h, d = 40 + r() * 150, q = g.createRadialGradient(x, y, 0, x, y, d);
    const tono = ["96,78,48", "143,120,80", "88,92,48", "120,97,62"][Math.floor(r() * 4)];
    q.addColorStop(0, `rgba(${tono},.42)`); q.addColorStop(1, `rgba(${tono},0)`);
    g.fillStyle = q; g.fillRect(x - d, y - d, d * 2, d * 2);
  }
  for (let i = 0; i < (w * h) / 130; i++) {
    g.fillStyle = r() > .5 ? "rgba(50,38,20,.16)" : "rgba(214,188,138,.13)";
    g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
  }
  for (let i = 0; i < (w * h) / 15000; i++) {
    const x = r() * w, y = r() * h;
    if (r() > .6) { // piedra
      const k = 3 + r() * 6;
      g.fillStyle = "rgba(30,22,12,.35)"; g.beginPath(); g.ellipse(x + 2, y + 3, k * 1.2, k * .8, 0, 0, TAU); g.fill();
      g.fillStyle = "#8d8371"; g.beginPath(); g.ellipse(x, y, k * 1.1, k * .8, r(), 0, TAU); g.fill();
      g.fillStyle = "#aaa08c"; g.beginPath(); g.ellipse(x - k * .2, y - k * .25, k * .6, k * .35, 0, 0, TAU); g.fill();
    } else { // pasto
      g.strokeStyle = r() > .5 ? "#6f7a36" : "#59662c"; g.lineWidth = 1.4;
      for (let j = 0; j < 7; j++) { const a = (r() - .5) * 8; g.beginPath(); g.moveTo(x + a, y); g.lineTo(x + a * 1.8, y - 5 - r() * 6); g.stroke(); }
    }
  }
  return c;
}

/* ---------- Piezas ---------- */
function caja(g, x, y, w, h, color, r = 4) {
  g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.save(); g.clip();
  g.fillStyle = "rgba(255,240,210,.28)"; g.fillRect(x, y, w, 2.5); g.fillRect(x, y, 2, h);
  g.fillStyle = "rgba(0,0,0,.34)"; g.fillRect(x, y + h - 3.5, w, 3.5); g.fillRect(x + w - 2.5, y, 2.5, h);
  g.restore();
}
function disco(g, x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function engranaje(g, x, y, r, giro, color) {
  g.save(); g.translate(x, y); g.rotate(giro); g.fillStyle = color;
  for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.fillRect(-r * .2, -r, r * .4, r * .5); }
  disco(g, 0, 0, r * .74, color); disco(g, 0, 0, r * .28, "#24211f"); g.restore();
}
function base(g, color) {
  g.fillStyle = "rgba(20,12,4,.42)"; g.beginPath(); g.roundRect(7, 10, 92, 92, 8); g.fill();
  caja(g, 2, 2, 92, 92, "#4a4641", 7); caja(g, 8, 8, 80, 80, color, 5);
  for (const [a, b] of [[7, 7], [89, 7], [7, 89], [89, 89]]) disco(g, a, b, 2, "#8b857b");
}
// Tanque celeste: lo llevan solo las máquinas que usan IA.
function tanque(g, x, y, t, activa) {
  caja(g, x, y, 22, 34, "#2b3a3d", 6);
  g.fillStyle = activa ? "#4fe3e0" : "#2d8c92"; g.beginPath(); g.roundRect(x + 4, y + 8, 14, 22, 4); g.fill();
  for (let i = 0; i < 4; i++) { const f = (t * (activa ? 1.3 : .25) + i * .27) % 1; disco(g, x + 7 + (i * 5) % 9, y + 28 - f * 18, 1.6, "rgba(230,255,255,.85)"); }
  if (activa) { const q = g.createRadialGradient(x + 11, y + 18, 2, x + 11, y + 18, 34); q.addColorStop(0, "rgba(79,227,224,.4)"); q.addColorStop(1, "rgba(79,227,224,0)"); g.fillStyle = q; g.fillRect(x - 24, y - 18, 70, 72); }
}

const DIBUJOS = {
  entrada(g, t) {
    base(g, "#7b6a4c"); caja(g, 16, 18, 52, 60, "#2a2622", 3);
    for (let i = 0; i < 3; i++) caja(g, 16, 18 + i * 8, 52, 8, "#a79a80", 1);
    for (let i = 0; i < 4; i++) sobre(g, 42 + (i % 2) * 5 - 3, 72 - i * 7, .95);
    g.fillStyle = "#ffa024"; g.beginPath(); g.moveTo(74, 38); g.lineTo(84, 48); g.lineTo(74, 58); g.fill();
  },
  salida(g) {
    g.fillStyle = "rgba(20,12,4,.42)"; g.beginPath(); g.roundRect(4, 20, 100, 70, 8); g.fill();
    for (const x of [20, 44, 80]) { disco(g, x, 17, 8, "#1c1a18"); disco(g, x, 79, 8, "#1c1a18"); }
    caja(g, 0, 14, 64, 68, "#d9d2c2", 4); caja(g, 5, 20, 54, 56, "#bdb5a3", 2);
    caja(g, 64, 20, 32, 56, "#c9572e", 7); caja(g, 76, 26, 12, 44, "#233238", 3);
    g.fillStyle = "#c9572e"; g.fillRect(12, 44, 40, 8);
  },
  clasificador(g, t, on, flechas = [[26, "#77b7e8"], [70, "#ef8a5a"]]) {
    base(g, "#b98a2c"); tanque(g, 12, 12, t, on);
    caja(g, 42, 14, 42, 68, "#37332f", 4);
    for (const [y, c] of flechas) { g.fillStyle = c; g.beginPath(); g.moveTo(68, y - 7); g.lineTo(80, y); g.lineTo(68, y + 7); g.fill(); }
    const a = on ? Math.sin(t * 5) * .8 : -.35;
    g.save(); g.translate(50, 48); g.rotate(a); caja(g, 0, -4, 27, 8, "#e9dcc0", 3); g.restore(); disco(g, 50, 48, 7, "#8b857b");
    engranaje(g, 24, 68, 14, on ? t * 3 : 0, "#6d5218");
  },
  clasificador3(g, t, on) { DIBUJOS.clasificador(g, t, on, [[24, "#77b7e8"], [48, "#ef8a5a"], [72, "#a9a392"]]); },
  buscador(g, t, on) {
    base(g, "#5f7a4b");
    for (let i = 0; i < 3; i++) {
      const s = on ? Math.max(0, Math.sin(t * 5 + i * 2.1)) * 9 : 0;
      caja(g, 14, 14 + i * 23, 46 + s, 20, "#9db086", 3); caja(g, 30 + s, 21 + i * 23, 14, 5, "#39432f", 2);
    }
    const y = on ? 44 + Math.sin(t * 4) * 20 : 44;
    g.strokeStyle = "#2c2a27"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(74, y + 9); g.lineTo(80, y + 21); g.stroke();
    disco(g, 70, y, 13, "#2c2a27"); disco(g, 70, y, 9, "#bfe6ee"); disco(g, 67, y - 3, 2.8, "#fff");
  },
  filtro(g, t, on) {
    base(g, "#5d5a86"); caja(g, 14, 14, 68, 68, "#423f63", 4);
    for (let i = 0; i < 3; i++) { const p = on ? (t * .9 + i / 3) % 1 : i / 3; sobre(g, 48 + (i - 1) * 16 * (1 - p), 18 + p * 14, .55); }
    g.fillStyle = "#c9c4e6"; g.beginPath(); g.moveTo(22, 32); g.lineTo(74, 32); g.lineTo(54, 54); g.lineTo(54, 74); g.lineTo(42, 68); g.lineTo(42, 54); g.fill();
    g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.moveTo(62, 32); g.lineTo(74, 32); g.lineTo(54, 54); g.lineTo(54, 74); g.lineTo(50, 72); g.lineTo(50, 50); g.fill();
    for (const [y, c] of [[24, "#8fd08a"], [72, "#ef8a5a"]]) { g.fillStyle = c; g.beginPath(); g.moveTo(74, y - 6); g.lineTo(84, y); g.lineTo(74, y + 6); g.fill(); }
  },
  // Un molinete: gira un brazo por cada mensaje que pasa.
  limite(g, t, on) {
    base(g, "#3f6c8c"); caja(g, 14, 14, 68, 68, "#2b4a60", 4); caja(g, 18, 22, 18, 54, "#8fa9ba", 3);
    for (let i = 0; i < 3; i++) disco(g, 27, 32 + i * 13, 4, on && Math.floor(t * 5) % 3 < i ? "#37332f" : "#8fd08a");
    g.save(); g.translate(48, 48); g.rotate(on ? t * 4 : .25);
    for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); caja(g, 0, -3.5, 25, 7, "#e6ddc8", 3); } g.restore();
    disco(g, 48, 48, 8, "#2c2a27"); disco(g, 48, 48, 5, "#ffa024");
    for (const [y, c] of [[24, "#8fd08a"], [72, "#ef8a5a"]]) { g.fillStyle = c; g.beginPath(); g.moveTo(74, y - 6); g.lineTo(84, y); g.lineTo(74, y + 6); g.fill(); }
  },
  // Una cartelera: las luces corren mientras agrega su texto.
  informacion(g, t, on) {
    base(g, "#566270"); caja(g, 14, 12, 68, 60, "#6b4a2c", 4); caja(g, 19, 17, 58, 50, "#c39a63", 2);
    caja(g, 24, 22, 22, 40, "#f5efe0", 1); disco(g, 35, 31, 3.4, "#3c5f86"); caja(g, 32, 37, 6, 18, "#3c5f86", 1);
    for (const [y, c] of [[22, "#f5efe0"], [43, "#ffe39a"]]) { caja(g, 50, y, 22, 17, c, 1); g.fillStyle = "#8d8578"; for (let i = 0; i < 3; i++) g.fillRect(53, y + 5 + i * 4, i === 2 ? 9 : 16, 1.8); }
    for (const [x, y] of [[35, 23], [61, 23], [61, 44]]) disco(g, x, y, 2.2, "#c1432e");
    for (let i = 0; i < 5; i++) disco(g, 24 + i * 12, 80, 3.4, on && Math.floor(t * 8) % 5 === i ? "#ffd23e" : "#37332f");
  },
  // Recibe con `on`; destruye con `on` igual a "rompe".
  papelera(g, t, on) {
    base(g, "#59635f"); const rompe = on === "rompe";
    const p = on === true ? (t * 1.1) % 1 : 1;
    sobre(g, 38, 27, .85); sobre(g, 59, 25, .85); if (p < 1) sobre(g, 48, 8 + p * 22, .9); else sobre(g, 48, 30, .9);
    const lata = (c, a, b) => { g.fillStyle = c; g.beginPath(); g.moveTo(a, 32); g.lineTo(b, 32); g.lineTo(48 + (b - 48) * .82, 66); g.lineTo(48 + (a - 48) * .82, 66); g.fill(); };
    lata("#aab4b0", 22, 74); lata("rgba(0,0,0,.22)", 60, 74); for (const x of [32, 44, 56]) lata("rgba(40,50,48,.4)", x, x + 4);
    caja(g, 19, 29, 58, 6, "#c9d1cd", 3); caja(g, 16, 66, 64, 20, "#2a2421", 3);
    for (const [x, s] of [[38, 1], [58, -1]]) engranaje(g, x, 76, 11, rompe ? t * 9 * s : s * .2, rompe ? "#e0654a" : "#8b857b");
    if (rompe) { g.fillStyle = "#f5efe0"; for (let i = 0; i < 8; i++) { const c = (t * 2 + i * .37) % 1; g.fillRect(24 + i * 6.5, 78 + c * 14, 2.5, 6); } }
  },
  persona(g, t, on) {
    base(g, "#83604a"); caja(g, 14, 54, 68, 28, "#b58a58", 4);
    const m = on ? Math.sin(t * 3) * 1.5 : 0;
    g.fillStyle = "#3d6b96"; g.beginPath(); g.roundRect(30, 38 + m, 36, 24, 10); g.fill();
    disco(g, 48, 29 + m, 13, "#e0ab80"); g.fillStyle = "#3a2618"; g.beginPath(); g.arc(48, 27 + m, 13.5, Math.PI, TAU); g.fill();
    disco(g, 43.5, 31 + m, 1.6, "#2a1a10"); disco(g, 52.5, 31 + m, 1.6, "#2a1a10");
    caja(g, 22, 62, 20, 13, "#f5efe0", 1); caja(g, 56, 61, 17, 13, "#8b2f22", 3); caja(g, 61, 54, 7, 9, "#4a2c1c", 2);
    const titila = on && Math.sin(t * 8) > -.2; disco(g, 79, 18, 7, "#2c2a27"); disco(g, 79, 18, 5, titila ? "#ffd23e" : "#6d5d26");
    if (titila) { g.fillStyle = "rgba(255,210,62,.25)"; g.beginPath(); g.arc(79, 18, 18, 0, TAU); g.fill(); }
  },
  caja(g, t, on) {
    base(g, "#4d6f67"); caja(g, 14, 14, 56, 66, "#70968c", 5); caja(g, 20, 20, 44, 54, "#5a7f76", 3);
    g.save(); g.translate(42, 47); g.rotate(on ? t * 4 : .4); disco(g, 0, 0, 14, "#d5dcd2"); disco(g, 0, 0, 10, "#8b9a92");
    g.fillStyle = "#e9efe6"; for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); g.fillRect(-2, -16, 4, 16); } g.restore();
    for (let i = 0; i < 4; i++) { const y = 70 - i * 8 - (on ? Math.abs(Math.sin(t * 6 + i)) * 3 : 0); g.fillStyle = "#a87412"; g.beginPath(); g.ellipse(80, y + 2, 8, 5, 0, 0, TAU); g.fill(); g.fillStyle = "#ffcc3d"; g.beginPath(); g.ellipse(80, y, 8, 5, 0, 0, TAU); g.fill(); }
  },
  redactor(g, t, on) {
    base(g, "#8a4f5e"); tanque(g, 12, 12, t, on);
    const s = on ? (t * 18) % 16 : 4; g.save(); g.beginPath(); g.rect(40, 8, 44, 40); g.clip();
    caja(g, 44, 14 - s * .4, 36, 46, "#f5efe0", 1); g.fillStyle = "#8d8578"; for (let i = 0; i < 5; i++) g.fillRect(49, 20 + i * 7 - s * .4, i % 2 ? 18 : 26, 2); g.restore();
    caja(g, 38, 42, 48, 12, "#2c2a27", 5); caja(g, 14, 54, 72, 28, "#41302f", 5);
    for (let f = 0; f < 2; f++) for (let i = 0; i < 7; i++) { const b = on && Math.floor(t * 14) % 14 === (i * 5 + f * 3) % 14; disco(g, 22 + i * 9.3, 63 + f * 11, 3.6, b ? "#ffa024" : "#e0d4bd"); }
    const p = on ? 42 + ((t * 40) % 38) : 42; caja(g, p, 38, 6, 8, "#ffa024", 1);
  },
};
export function maquina(g, tipo, x, y, t, activa) { g.save(); g.translate(x, y); DIBUJOS[tipo](g, t, activa); g.restore(); }

/* ---------- Mensajes ---------- */
function sobre(g, x, y, k = 1, color = "#f7f0df") {
  g.save(); g.translate(x, y); g.scale(k, k);
  g.fillStyle = "rgba(20,12,4,.45)"; g.beginPath(); g.roundRect(-11, -6, 25, 18, 2); g.fill();
  g.fillStyle = color; g.beginPath(); g.roundRect(-13, -9, 26, 18, 2); g.fill();
  g.strokeStyle = "rgba(60,45,25,.75)"; g.lineWidth = 1.4; g.stroke();
  g.beginPath(); g.moveTo(-12, -8); g.lineTo(0, 2); g.lineTo(12, -8); g.stroke(); g.restore();
}
const COLOR = { negocio: "#566270", pedido: "#7fa35f", stock: "#3f7fb5", envio: "#8560b8", historial: "#2f8f86", repetido: "#b5552f", cupo: "#b8372b", revision: "#4f9c38", plata: "#e0a21b", respuesta: "#a2566a" };
// Cada máquina le pega un sello al sobre: eso es "el estado" que viaja.
export function mensaje(g, x, y, f) {
  sobre(g, x, y, 1, f.tipo === "reclamo" ? "#ffc2a3" : f.tipo === "consulta" ? "#c3e2f8" : f.tipo === "basura" ? "#a9a392" : "#f7f0df");
  const sellos = [];
  if (f.negocio) sellos.push([COLOR.negocio, (a, b) => { g.beginPath(); g.moveTo(a, b - .5); g.lineTo(a, b + 3.5); g.moveTo(a, b - 3.6); g.lineTo(a, b - 3.4); g.stroke(); }]);
  if (f.pedido) sellos.push([COLOR.pedido, (a, b) => { g.strokeRect(a - 3, b - 3, 6, 6); }]);
  if (f.stock) sellos.push([COLOR.stock, (a, b) => { g.beginPath(); for (const i of [-3, 0, 3]) { g.moveTo(a + i, b + 3.5); g.lineTo(a + i, b - i); } g.stroke(); }]);
  if (f.envio) sellos.push([COLOR.envio, (a, b) => { g.beginPath(); g.moveTo(a - 4, b); g.lineTo(a + 3.5, b); g.moveTo(a + .5, b - 3); g.lineTo(a + 3.5, b); g.lineTo(a + .5, b + 3); g.stroke(); }]);
  if (f.historial) sellos.push([COLOR.historial, (a, b) => { g.beginPath(); g.arc(a, b - 2, 1.8, 0, TAU); g.moveTo(a - 3.5, b + 4); g.quadraticCurveTo(a, b - 1.5, a + 3.5, b + 4); g.stroke(); }]);
  if (f.excedido) sellos.push([COLOR.cupo, (a, b) => { g.beginPath(); g.moveTo(a - 3.5, b); g.lineTo(a + 3.5, b); g.stroke(); }]);
  if (f.repetido || f.ya_devuelto) sellos.push([COLOR.repetido, (a, b) => { g.strokeRect(a - 4, b - 4, 5, 5); g.strokeRect(a - 1, b - 1, 5, 5); }]);
  if (f.aprobado != null) sellos.push([f.aprobado ? "#4f9c38" : "#c1432e", (a, b) => { g.beginPath(); if (f.aprobado) { g.moveTo(a - 3, b); g.lineTo(a - 1, b + 3); g.lineTo(a + 4, b - 3); } else { g.moveTo(a - 3, b - 3); g.lineTo(a + 3, b + 3); g.moveTo(a + 3, b - 3); g.lineTo(a - 3, b + 3); } g.stroke(); }]);
  if (f.reembolsado) sellos.push(["#e0a21b", (a, b) => { g.beginPath(); g.moveTo(a, b - 4); g.lineTo(a, b + 4); g.stroke(); }]);
  if (f.respuesta) sellos.push(["#a2566a", (a, b) => { g.beginPath(); g.moveTo(a - 3, b - 1.5); g.lineTo(a + 3, b - 1.5); g.moveTo(a - 3, b + 1.5); g.lineTo(a + 1, b + 1.5); g.stroke(); }]);
  sellos.forEach(([c, dibujar], i) => {
    const a = x + (i - (sellos.length - 1) / 2) * 14, b = y - 16;
    disco(g, a, b, 7.5, "#241f1a"); disco(g, a, b, 6.3, c); g.strokeStyle = "#fff"; g.lineWidth = 1.7; dibujar(a, b);
  });
}

/* ---------- Cintas ---------- */
export function trazar(puntos, r = 13) {
  const salida = [];
  const meter = (x, y) => { const u = salida.at(-1); if (!u || Math.hypot(u.x - x, u.y - y) > .01) salida.push({ x, y }); };
  const recta = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let i = 0; i <= n; i++) meter(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); };
  let previo = puntos[0];
  for (let i = 1; i < puntos.length - 1; i++) {
    const p = puntos[i], a = puntos[i - 1], b = puntos[i + 1];
    const hacia = (q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, k = Math.min(r, l / 2) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
    const e = hacia(a), s = hacia(b); recta(previo, e);
    for (let j = 1; j <= 8; j++) { const u = j / 8, v = 1 - u; meter(v * v * e[0] + 2 * v * u * p[0] + u * u * s[0], v * v * e[1] + 2 * v * u * p[1] + u * u * s[1]); }
    previo = s;
  }
  recta(previo, puntos.at(-1));
  let d = 0; salida.forEach((p, i) => { if (i) d += Math.hypot(p.x - salida[i - 1].x, p.y - salida[i - 1].y); p.d = d; });
  return { puntos: salida, largo: d };
}
export function en(via, d) {
  const p = via.puntos; let a = 0, b = p.length - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (p[m].d <= d) a = m; else b = m; }
  const l = p[b].d - p[a].d || 1, k = Math.min(1, Math.max(0, (d - p[a].d) / l));
  return { x: p[a].x + (p[b].x - p[a].x) * k, y: p[a].y + (p[b].y - p[a].y) * k, ang: Math.atan2(p[b].y - p[a].y, p[b].x - p[a].x) };
}
// La base de la cinta no se mueve: se dibuja una sola vez en el fondo.
export function cintaBase(g, via, modo) {
  g.lineJoin = "round"; g.lineCap = "butt"; g.beginPath();
  via.puntos.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  for (const [w, c] of [[29, "#26221e"], [26, modo === "elegida" ? "#ffa024" : "#8d867a"], [20, "#45413c"]]) { g.lineWidth = w; g.strokeStyle = c; g.stroke(); }
}
// Las flechas sí: todas las de todas las cintas van en un solo trazo.
export function flechas(g, vias, avance) {
  g.strokeStyle = "#d5a327"; g.lineWidth = 3; g.lineJoin = "miter"; g.lineCap = "butt"; g.beginPath();
  for (const via of vias) for (let d = (avance % 18) + 4; d < via.largo - 3; d += 18) {
    const p = en(via, d), c = Math.cos(p.ang), s = Math.sin(p.ang);
    g.moveTo(p.x - 3 * c + 6 * s, p.y - 3 * s - 6 * c); g.lineTo(p.x + 3 * c, p.y + 3 * s); g.lineTo(p.x - 3 * c - 6 * s, p.y - 3 * s + 6 * c);
  }
  g.stroke();
}
// Globo de diálogo, con la punta hacia arriba en (x, y). `e` agranda la letra en pantallas chicas.
export function globo(g, texto, x, y, { color, izquierda, derecha, titulo = "", e = 1 }) {
  const px = 15 * e, ancho = 250 * e, renglones = [""];
  g.font = `600 ${px}px Overpass, sans-serif`; g.textAlign = "left"; g.textBaseline = "middle";
  for (const p of texto.split(/\s+/)) { const junto = `${renglones.at(-1)} ${p}`.trim(); if (g.measureText(junto).width <= ancho || !renglones.at(-1)) renglones[renglones.length - 1] = junto; else renglones.push(p); }
  if (renglones.length > 4) { renglones.length = 4; renglones[3] += "…"; }
  if (titulo) renglones.unshift(titulo);
  const w = Math.max(60, ...renglones.map((r) => g.measureText(r).width)) + 24 * e, alto = renglones.length * px * 1.3 + 16 * e, a = Math.max(izquierda, Math.min(derecha - w, x - w / 2));
  g.fillStyle = "#171310"; g.beginPath(); g.roundRect(a - 2, y + 8, w + 4, alto + 4, 6); g.fill();
  g.fillStyle = color; g.beginPath(); g.roundRect(a, y + 10, w, alto, 5); g.moveTo(x - 9, y + 11); g.lineTo(x, y); g.lineTo(x + 9, y + 11); g.fill();
  renglones.forEach((r, i) => { g.fillStyle = titulo && !i ? "#6b5a3a" : "#241a0c"; g.fillText(r, a + 12 * e, y + 10 + 8 * e + px * 1.3 * (i + .5) + 1); });
}
export function cartel(g, texto, x, y, { color = "#f3e9d8", fondo = "rgba(30,26,22,.86)", px = 14 } = {}) {
  g.font = `700 ${px}px Overpass, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  const w = g.measureText(texto).width + 14; g.fillStyle = fondo; g.beginPath(); g.roundRect(x - w / 2, y - px * .75, w, px * 1.5, 3); g.fill();
  g.fillStyle = color; g.fillText(texto, x, y + 1);
}

/* ---------- Íconos de la enciclopedia ---------- */
// Los datos usan los mismos colores y dibujos que los sellos de los mensajes. Casilla de 40x40.
export function dato(g, cual) {
  if (cual === "mensaje") return sobre(g, 20, 20, 1.15);
  if (cual === "tipo") { sobre(g, 17, 13, .8, "#c3e2f8"); return sobre(g, 23, 27, .8, "#ffc2a3"); }
  const color = COLOR[cual];
  disco(g, 21, 22, 15, "rgba(20,12,4,.45)"); disco(g, 20, 20, 15, "#241f1a"); disco(g, 20, 20, 13, color);
  g.strokeStyle = "#fff"; g.lineWidth = 3; g.lineCap = g.lineJoin = "round"; g.beginPath();
  if (cual === "negocio") { g.lineWidth = 3.6; g.moveTo(20, 18.5); g.lineTo(20, 27); g.moveTo(20, 12.9); g.lineTo(20, 13.1); }
  if (cual === "pedido") { g.rect(13.5, 14, 13, 12); g.moveTo(13.5, 18); g.lineTo(26.5, 18); g.lineWidth = 2.2; }
  if (cual === "stock") { for (const i of [-6, 0, 6]) { g.moveTo(20 + i, 27); g.lineTo(20 + i, 20 - i); } }
  if (cual === "envio") { g.moveTo(13, 20); g.lineTo(26, 20); g.moveTo(21, 14.5); g.lineTo(26.5, 20); g.lineTo(21, 25.5); }
  if (cual === "historial") { g.lineWidth = 2.4; g.arc(20, 16, 3.6, 0, TAU); g.moveTo(13, 27.5); g.quadraticCurveTo(20, 17.5, 27, 27.5); }
  if (cual === "repetido") { g.lineWidth = 2.4; g.rect(12.5, 12.5, 10, 10); g.rect(17.5, 17.5, 10, 10); }
  if (cual === "cupo") { g.lineWidth = 4; g.moveTo(14, 20); g.lineTo(26, 20); }
  if (cual === "revision") { g.moveTo(13.5, 20.5); g.lineTo(18, 25); g.lineTo(26.5, 15.5); }
  if (cual === "plata") { g.lineWidth = 2.4; g.moveTo(24, 16); g.bezierCurveTo(22, 13.5, 16, 14, 16, 17); g.bezierCurveTo(16, 20.5, 24, 19.5, 24, 23); g.bezierCurveTo(24, 26, 18, 26.5, 16, 24); g.moveTo(20, 11.5); g.lineTo(20, 28.5); }
  if (cual === "respuesta") { g.lineWidth = 2.4; g.moveTo(14, 15.5); g.lineTo(26, 15.5); g.moveTo(14, 20); g.lineTo(26, 20); g.moveTo(14, 24.5); g.lineTo(21, 24.5); }
  g.stroke();
}
// Casilla de 100x100 con cualquier cosa de la fábrica.
export function pieza(g, tipo, t = 0, activa = false) {
  if (DIBUJOS[tipo]) return maquina(g, tipo, 2, 2, t, activa);
  if (tipo === "mensaje") return sobre(g, 50, 50, 2.7);
  g.save(); g.scale(1.5, 1.5); const via = trazar([[0, 46], [22, 46], [44, 46], [44, 22], [67, 22]]);
  cintaBase(g, via); flechas(g, [via], t * 16); g.restore();
}
