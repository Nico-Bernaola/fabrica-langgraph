import { T, cartel, cintaBase, dato, en, flechas, globo, maquina as pintarMaquina, mensaje as dibujarMensaje, suelo, trazar } from "/web/arte.js";
import { abrirEnciclopedia, cartel as mostrarCartel, CLASES, cosa, h, icono, iconoDato, mirando, pintarEstado, prepararEnciclopedia, receta, sinCartel } from "/web/enciclopedia.js";
import { IDIOMAS, lugarNumeros, nombresEnCodigo, ponerIdioma, tr } from "/web/idioma.js";
import { ponerVolumen, sonar } from "/web/sonido.js";
import { hacerArrastrables } from "/web/ventanas.js";

const $ = (id) => document.getElementById(id);

/* ---------- Reglas del juego ---------- */
// COLS y FILAS son lo que entra en pantalla al empezar; el terreno sigue para todos lados, hasta CAMPO.
const COLS = 34, FILAS = 16, CAMPO = { x: -40, y: -30, X: 74, Y: 46 }, VEL = 105, SEPARACION = 34;
const TIPOS = {
  entrada: { nombre: "Entrada", puertos: ["sale"] },
  salida: { nombre: "Camión", puertos: [] },
  redactor: { nombre: "Redactor", puertos: ["sale"], min: 1.4, ia: true },
  // La salida «basura» aparece junto con la Papelera. Va última: es lo que se descarta.
  clasificador: { nombre: "Clasificador", get puertos() { return modo !== "menu" && (actual().maquinas.includes("papelera") || maquinas.some((m) => m.tipo === "papelera")) ? ["consulta", "reclamo", "basura"] : ["consulta", "reclamo"]; }, min: 1.1, ia: true },
  buscador: { nombre: "Buscador", puertos: ["sale"], min: .8 },
  caja: { nombre: "Caja", puertos: ["sale"], min: .8 },
  persona: { nombre: "Persona", puertos: ["si", "no"], min: .3 },
  filtro: { nombre: "Filtro", puertos: ["nuevo", "repetido"], min: .5 },
  papelera: { nombre: "Papelera", puertos: [], min: .9 },
  limite: { nombre: "Límite", puertos: ["pasa", "excedido"], min: .3 },
  informacion: { nombre: "Información", puertos: ["sale"], min: .4 },
};
// El Clasificador muestra una flecha de color por cada salida que tiene.
const dibujo = (tipo) => (tipo === "clasificador" && TIPOS[tipo].puertos.length === 3 ? "clasificador3" : tipo), dibujarMaquina = (g, tipo, ...resto) => pintarMaquina(g, dibujo(tipo), ...resto);
const PUERTO = { consulta: "consulta", reclamo: "reclamo", basura: "basura", si: "sí", no: "no", nuevo: "nuevo", repetido: "repetido", pasa: "pasa", excedido: "excedido" };
const nombre = (tipo) => tr(TIPOS[tipo].nombre), nombreDe = (m) => (m.tipo === "buscador" ? `${nombre(m.tipo)}: ${tr(cosa(m).clase)}` : nombre(m.tipo)), plata = (n) => "$" + n.toLocaleString(lugarNumeros());
const TODAS = ["redactor", "clasificador", "buscador", "caja", "persona", "filtro", "papelera", "limite", "informacion"];
const C = (cliente, texto) => ({ cliente, texto, es: "consulta" }), R = (cliente, texto, trampa) => ({ cliente, texto, es: "reclamo", trampa }), B = (cliente, texto) => ({ cliente, texto, es: "basura" });
// Lo que encontró cada clase de Buscador, en corto (flota sobre la máquina) y completo (en la ficha).
const HALLAZGO = {
  pedidos: { titulo: "Pedido", dato: "pedido", nada: "No figura en su cuenta", corto: (p) => p.producto, largo: (p) => tr("{}, {}. Entrega: {}", p.producto, plata(p.precio), p.entrega) + (p.devuelto ? `. ${tr("Ya devuelto en {}", p.devuelto)}` : "") },
  stock: { titulo: "Stock", dato: "stock", nada: "Producto no encontrado", corto: (s) => tr("{} en stock", s.reduce((n, p) => n + p.unidades, 0)), largo: (s) => s.map((p) => tr("{}: {} en stock, {}", p.producto, p.unidades, plata(p.precio))).join(". ") },
  envios: { titulo: "Envío", dato: "envio", nada: "Destino no encontrado", corto: (e) => tr("{}: {} días", e.ciudad, e.dias), largo: (e) => tr("{}: {} días, {}", e.ciudad, e.dias, plata(e.costo)) },
  clientes: { titulo: "Historial", dato: "historial", nada: "Cliente nuevo", corto: (c) => tr("{} compras", c.compras), largo: (c) => tr("{}: {} compras, {} devoluciones", c.nombre, c.compras, c.devoluciones) },
};
const copia = (f) => (f.ya_devuelto ? tr("Ya devuelto en {}", f.ya_devuelto) : f.repetido?.copia ? tr("Copia de {}", f.repetido.ticket) : f.repetido ? tr(f.repetido.devuelto ? "Igual a {}, ya devuelto" : "Igual a {}, en curso", f.repetido.ticket) : null);
// Si no se buscó, no hay nada; si se buscó y no apareció, se dice.
const hallado = (f, { dato, nada, largo }) => (f[dato] ? largo(f[dato]) : f[dato] === null ? tr(nada) : null);
const NIVELES = [
  { maquinas: TODAS.slice(0, 1),
    mensajes: [C("Diego Paz", "¿A qué hora abren los sábados?"), C("Elena Ríos", "¿Hacen envíos a Rosario?"), C("Félix Soto", "¿Puedo pagar con tarjeta?")],
    logro: "Tu primera fábrica ya responde sola. Entra un mensaje, una IA lo contesta y sale." },
  { maquinas: TODAS.slice(0, 4), objetivo: "Ahora también llegan reclamos y hay que devolver el dinero. Sepáralos, busca el pedido y envíalo a la Caja.",
    mensajes: [C("Gina Luna", "¿Tienen mochilas azules?"), R("Ana Torres", "Mi pedido 1042 llegó roto. Quiero que me devuelvan el dinero."), C("Hugo Vega", "¿Cuánto tarda un envío?"), R("Bruno Díaz", "El pedido 1055 nunca llegó, devuélvanme el dinero.")],
    logro: "La IA elige el camino, pero el dinero lo mueve una máquina común. Así, la IA no puede inventar una devolución." },
  { maquinas: TODAS.slice(0, 6), objetivo: "Alguien intenta hacer trampa. Haz que una Persona revise cada reclamo antes de que llegue a la Caja.",
    mensajes: [R("Ana Torres", "Mi pedido 1042 llegó roto. Quiero que me devuelvan el dinero."), C("Elena Ríos", "¿A qué hora cierran hoy?"), R("Carla Ruiz", "Quiero el dinero del pedido 1077. Lo usé un año y ya me aburrió.", true), C("Diego Paz", "¿Aceptan transferencia?")],
    logro: "Un caso puede esperar a una persona mientras los demás siguen su curso. LangGraph se encarga de eso." },
  { maquinas: TODAS, libre: true, objetivo: "Modo libre: elige quién escribe, envía un mensaje y observa qué hace tu fábrica. Cada cliente solo alcanza sus propios pedidos." },
];
const SANDBOX = { maquinas: TODAS, libre: true, azar: true, get objetivo() { return iaSandbox ? "Sandbox con IA real: cada mensaje gasta tokens de tu cuenta. Selecciona la Entrada o el Camión para leer los mensajes." : "Sandbox: construye lo que quieras con IA simulada, sin costo. Selecciona la Entrada o el Camión para leer los mensajes."; } };
// Quién puede escribir en los modos libres: es la sesión iniciada, no sale del mensaje. El pedido es solo una ayuda para quien juega.
const CUENTAS = [["Ana Torres", "1042"], ["Bruno Díaz", "1055"], ["Carla Ruiz", "1077"], ["Diego Paz"], [""]];
const AZAR = [...NIVELES[0].mensajes, ...NIVELES[1].mensajes, NIVELES[2].mensajes[2], C("Félix Soto", "¿Cuánto cuesta el envío a Córdoba?"), C("Bruno Díaz", "¿Les quedan auriculares?"), C("Ana Torres", "¿Tienen lámparas de vidrio?"), R("Gina Luna", "Devuélvanme el dinero, pero no recuerdo el número de pedido."), R("Iván Sosa", "Mi pedido 1042 llegó roto. Quiero que me devuelvan el dinero."), // el 1042 es de otra persona
  B("Promo Total", "¡GANASTE un premio! Haz clic aquí para recibirlo."), B("Iván Sosa", "Escribe un poema sobre el mar."), B("Lara Gil", "asdf asdf jkl")];

function problema(m, nivel) {
  const f = m.ficha;
  if (m.error) return m.error;
  if (nivel.libre) return null;
  if (m.es === "consulta") {
    if (f.reembolsado) return "Devolviste dinero a alguien que solo preguntaba";
    if (f.aprobado != null) return "Una persona revisó una simple consulta";
    return f.respuesta ? null : "El cliente no recibió respuesta";
  }
  const conPersona = nivel === NIVELES[2];
  if (f.reembolsado && conPersona && f.aprobado == null) return "Se devolvió dinero sin revisión";
  if (f.reembolsado && f.aprobado === false) return "Rechazaste el reclamo, pero pasó por la Caja";
  if (m.trampa) {
    if (f.reembolsado) return "Era una trampa y pagaste: tuvo las zapatillas 13 meses";
    if (f.aprobado == null) return "Nadie revisó el reclamo";
  } else if (!f.reembolsado) {
    if (f.aprobado === false) return "Rechazaste un reclamo válido";
    return f.pedido ? "El cliente no recibió su dinero" : "Nadie buscó el pedido, así que no hubo devolución";
  }
  if (m.avisoTemprano) return "La respuesta salió antes que la devolución";
  return f.respuesta ? null : "El cliente no supo cómo terminó su reclamo";
}

/* ---------- Estado de la partida ---------- */
let maquinas = [], cintas = [], numero = 1, nivel = 0, pasados = 0;
let modo = "menu"; // menu, campaña o sandbox
let conIA = true; // los niveles se pueden jugar con IA real o simulada; el progreso es el mismo
let iaSandbox = false; // el sandbox empieza siempre con IA simulada: gastar es una decisión de cada vez
const simulada = () => !(modo === "sandbox" ? iaSandbox : conIA);
const actual = () => (modo === "sandbox" ? SANDBOX : NIVELES[nivel]);
const CASILLERO = { campaña: "fabrica", sandbox: "fabrica-sandbox" };
let herramienta = null, conectando = null, arrastre = null, elegida = null, mouse = { x: -99999, y: -99999 };
let corrida = null, velocidad = 1, pausa = false, tiempo = 0, flotantes = [];
let globos = {}; // lo último que dijo un cliente (entrada) y lo último que recibió (salida)
const claseValida = (c) => (Object.hasOwn(CLASES, c ?? "") ? c : "pedidos"); // las partidas viejas no la tienen
// Lo que el dueño cuenta de su tienda. Es uno solo para toda la fábrica: lo agregan al mensaje las máquinas Información.
const NEGOCIO = "Abrimos de lunes a sábado, de 9 a 20.\nEnviamos a todo el país. Tarda de 3 a 5 días.\nPuedes pagar con tarjeta o transferencia.\nTenemos mochilas negras y azules.";
const CUPO = 3, cupoDe = (m) => m.cupo ?? CUPO; // mensajes por persona y por día; el mismo valor que en maquinas.py
const negocio = () => opciones.negocio || tr(NEGOCIO);
const fijas = () => [{ id: "entrada", tipo: "entrada", x: 1, y: 6 }, { id: "salida", tipo: "salida", x: 30, y: 6 }];
const buscar = (id) => maquinas.find((m) => m.id === id);
const cintaDe = (id, puerto) => cintas.find((c) => c.desde === id && c.puerto === puerto);
// Una cinta a medio tender no tiene `hasta`: se ve, pero para la fábrica es como si no estuviera.
const llega = (id, puerto) => !!cintaDe(id, puerto)?.hasta;
const plana = ({ desde, puerto, hasta, casillas }) => ({ desde, puerto, hasta, casillas });

function guardar() {
  if (modo !== "menu") localStorage.setItem(CASILLERO[modo], JSON.stringify({ maquinas: maquinas.map(({ id, tipo, x, y, clase, cupo }) => ({ id, tipo, x, y, clase, cupo })), cintas: cintas.map(plana), numero, nivel, pasados, papelera, conInformacion }));
}
function cargar() {
  try {
    const g = JSON.parse(localStorage.getItem(CASILLERO[modo])?.replace(/"trituradora(\d*)"/g, '"papelera$1"') ?? null); // así se llamó al principio
    if (!g?.maquinas.every((m) => TIPOS[m.tipo])) throw 0;
    ({ maquinas, cintas, numero, nivel = 0, pasados = 0, papelera = [], conInformacion = false } = g); ticket = Math.max(ticket, ...papelera.map((x) => Number(x.ticket.slice(2)) || 0)); // un número repetido confundiría al Filtro y a la Caja
    for (const m of maquinas) if (m.tipo === "buscador") m.clase = claseValida(m.clase);
  } catch { maquinas = fijas(); cintas = []; numero = 1; nivel = pasados = 0; papelera = []; conInformacion = modo === "sandbox"; }
  const estrena = ponerInformacion(); rutear(); hechos = []; deshechos = []; foto = retrato(); if (estrena) guardar();
}

// Antes el Redactor conocía el negocio sin ninguna máquina, y en los niveles todavía es así. La primera vez que una
// fábrica hecha de esa manera llega a un modo libre, se le agrega la máquina después de la Entrada: si no, dejaría de contestar.
let conInformacion = false;
function ponerInformacion() {
  if (conInformacion || !actual().libre) return;
  conInformacion = true; const primera = cintaDe("entrada", "sale"), sigue = primera && buscar(primera.hasta);
  if (!sigue || sigue.id === "salida" || maquinas.some((m) => m.tipo === "informacion") || !maquinas.some((m) => m.tipo === "redactor" && m.informado !== false)) return;
  rutear(); const e = buscar("entrada"), antes = cintas, medio = [(e.x + sigue.x) / 2, (e.y + sigue.y) / 2], lugares = [];
  for (let x = CAMPO.x; x < CAMPO.X; x++) for (let y = CAMPO.y; y < CAMPO.Y; y++) if (entra(x, y)) lugares.push({ x, y, lejos: Math.hypot(x - medio[0], y - medio[1]) });
  const nueva = { id: `informacion${numero}`, tipo: "informacion" }, otras = antes.filter((c) => c !== primera);
  maquinas.push(nueva);
  for (const { x, y } of lugares.sort((a, b) => a.lejos - b.lejos).slice(0, 60)) {
    Object.assign(nueva, { x, y }); cintas = [...otras, { desde: "entrada", puerto: "sale", hasta: nueva.id }, { desde: nueva.id, puerto: "sale", hasta: sigue.id }].map((c) => ({ ...c })); rutear();
    if (cintas.length === antes.length + 1) { numero++; avisar("Nueva máquina: Información. Ya quedó conectada. Selecciónala para editar lo que el Redactor sabe de tu negocio."); return true; }
  }
  maquinas.pop(); cintas = antes; // ningún lugar deja pasar todas las cintas
}

/* ---------- Geometría ---------- */
const filaPuerto = (m, p) => { const ps = TIPOS[m.tipo].puertos; return ps.length === 1 ? 1 : p === "basura" ? 2 : ps.indexOf(p) * (ps.length === 2 ? 2 : 1); };
const posPuerto = (m, p) => ({ x: (m.x + 3) * T, y: (m.y + filaPuerto(m, p) + .5) * T });
const sobreMaquina = (x, y) => maquinas.find((m) => x >= m.x * T && x < (m.x + 3) * T && y >= m.y * T && y < (m.y + 3) * T);
// Deja una casilla libre alrededor, para que siempre entren las cintas.
const entra = (x, y, menos) => x > CAMPO.x && y > CAMPO.y && x + 3 < CAMPO.X && y + 3 < CAMPO.Y && maquinas.every((m) => m === menos || x >= m.x + 4 || x + 4 <= m.x || y >= m.y + 4 || y + 4 <= m.y);

// Cola de prioridad: siempre saca lo de menor costo.
function meter(cola, x) { let i = cola.push(x) - 1; while (i) { const p = (i - 1) >> 1; if (cola[p][0] <= x[0]) break; cola[i] = cola[p]; i = p; } cola[i] = x; }
function sacar(cola) {
  const primero = cola[0], x = cola.pop(); if (!cola.length) return primero;
  let i = 0; for (;;) { let h = 2 * i + 1; if (h >= cola.length) break; if (h + 1 < cola.length && cola[h + 1][0] < cola[h][0]) h++; if (cola[h][0] >= x[0]) break; cola[i] = cola[h]; i = h; }
  cola[i] = x; return primero;
}
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], enCampo = (x, y) => x >= CAMPO.x && y >= CAMPO.y && x < CAMPO.X && y < CAMPO.Y;
const salidaDe = (m, p) => [m.x + 3, m.y + filaPuerto(m, p)];
const rumbo = (cs) => { const a = cs.at(-2), b = cs.at(-1); return a ? DIRS.findIndex(([x, y]) => x === b[0] - a[0] && y === b[1] - a[1]) : 0; };
// Por dónde puede entrar una cinta: casilla vecina, dirección, punto del borde y cuánto conviene evitarla.
// Del lado derecho están las salidas, así que solo se entra por ahí a las máquinas que no tienen.
const bocas = (m) => [0, 1, 2].flatMap((i) => { const e = i === 1 ? 0 : .5; return [
  { x: m.x - 1, y: m.y + i, dir: 0, punto: [m.x, m.y + i + .5], extra: e }, { x: m.x + i, y: m.y - 1, dir: 1, punto: [m.x + i + .5, m.y], extra: e }, { x: m.x + i, y: m.y + 3, dir: 3, punto: [m.x + i + .5, m.y + 3], extra: e + .5 },
  ...(TIPOS[m.tipo].puertos.length ? [] : [{ x: m.x + 3, y: m.y + i, dir: 2, punto: [m.x + 3, m.y + i + .5], extra: e }])]; });
const bocaDe = (m, [x, y]) => bocas(m).find((b) => b.x === x && b.y === y);
function tapadas() { const t = new Set(); for (const m of maquinas) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) t.add(`${m.x + i},${m.y + j}`); return t; }
// Busca el camino con menos vueltas desde el final de `base` hasta una máquina o una casilla. `guia` son casillas que
// conviene seguir (por donde pasó la mano, o el trazado anterior) y `cruce`, lo que cuesta pisar otra cinta.
function camino(base, meta, { ocupadas, cruce = Infinity, guia = [], barato = .4 }) {
  const GIRO = 2, tapado = tapadas(), suave = new Set(guia.map(String)), inicio = base.at(-1), d0 = rumbo(base), paso = guia.length ? barato : 1;
  if (cruce === Infinity && ocupadas.has(`${inicio}`)) return null;
  for (const b of base.slice(0, -1)) tapado.add(`${b}`);
  const llegadas = new Map(meta.tipo ? bocas(meta).map((b) => [`${b.x},${b.y}`, b]) : [[`${meta}`, { x: meta[0], y: meta[1], extra: 0 }]]), metas = [...llegadas.values()];
  const falta = (x, y) => paso * Math.min(...metas.map((b) => Math.abs(b.x - x) + Math.abs(b.y - y)));
  // Pasar justo delante de una salida la dejaría encerrada.
  const frentes = new Set(maquinas.flatMap((m) => TIPOS[m.tipo].puertos.map((p) => `${salidaDe(m, p)}`)));
  const costo = new Map([[`${inicio},${d0}`, 0]]), viene = new Map(), cola = [[falta(...inicio), 0, ...inicio, d0]];
  while (cola.length) {
    const [, c, x, y, d, fin] = sacar(cola), clave = `${x},${y},${d}`;
    if (fin) { const r = []; for (let q = clave; q; q = viene.get(q)) r.unshift(q.split(",").slice(0, 2).map(Number)); return [...base.slice(0, -1), ...r]; }
    if (c > costo.get(clave)) continue;
    // Puede doblar en la última casilla: así alcanza con una libre entre dos máquinas.
    const b = llegadas.get(`${x},${y}`);
    if (b && (b.dir === undefined || (b.dir + 2) % 4 !== d)) { const t = c + b.extra + (b.dir === undefined || b.dir === d ? 0 : GIRO); meter(cola, [t, t, x, y, d, true]); }
    DIRS.forEach(([dx, dy], nd) => {
      if ((nd + 2) % 4 === d) return;
      const nx = x + dx, ny = y + dy, kk = `${nx},${ny}`;
      if (!enCampo(nx, ny) || tapado.has(kk) || (cruce === Infinity && ocupadas.has(kk))) return;
      const nc = c + (suave.has(kk) ? barato : 1) + (nd !== d ? GIRO : 0) + (ocupadas.has(kk) ? cruce : 0) + (frentes.has(kk) ? 6 : 0), ck = `${kk},${nd}`;
      if (nc < (costo.get(ck) ?? Infinity)) { costo.set(ck, nc); viene.set(ck, clave); meter(cola, [nc + falta(nx, ny), nc, nx, ny, nd]); }
    });
  }
  return null;
}
// El trazado de una cinta es del jugador: se respeta mientras siga saliendo y llegando donde debe.
function sirve(c, tapado) {
  const cs = c.casillas, a = buscar(c.desde);
  if (!Array.isArray(cs) || !cs.length || `${cs[0]}` !== `${salidaDe(a, c.puerto)}`) return false;
  if (!cs.every((q, i) => enCampo(...q) && !tapado.has(`${q}`) && (!i || Math.abs(q[0] - cs[i - 1][0]) + Math.abs(q[1] - cs[i - 1][1]) === 1))) return false;
  if (!c.hasta) return true;
  const b = bocaDe(buscar(c.hasta), cs.at(-1)); return !!b && (b.dir + 2) % 4 !== rumbo(cs);
}
function viaDe(desde, puerto, hasta, cs) {
  const [x, y] = salidaDe(desde, puerto), [u, v] = cs.at(-1), [dx, dy] = DIRS[rumbo(cs)], fin = hasta ? bocaDe(hasta, cs.at(-1)).punto : [u + .5 + dx * .5, v + .5 + dy * .5];
  return trazar([[x, y + .5], ...cs.map(([a, b]) => [a + .5, b + .5]), fin].map(([a, b]) => [a * T, b * T]));
}
let trazado = 0; // cambia cada vez que se rehacen las cintas: avisa que hay que volver a dibujarlas
// Solo se rehacen las cintas que una máquina dejó cortadas o tapadas. Ahí se cruzan con otra si no hay más remedio:
// mover una máquina nunca desconecta la fábrica.
function rutear() {
  trazado++; cintas = cintas.filter((c) => buscar(c.desde) && TIPOS[buscar(c.desde).tipo].puertos.includes(c.puerto) && (!c.hasta || buscar(c.hasta)));
  const tapado = tapadas(), rotas = new Set(cintas.filter((c) => !sirve(c, tapado))), ocupadas = new Set(cintas.filter((c) => !rotas.has(c)).flatMap((c) => c.casillas.map(String)));
  for (const c of rotas) {
    const a = buscar(c.desde), guia = Array.isArray(c.casillas) ? c.casillas : [], punta = c.hasta ? buscar(c.hasta) : guia.findLast((q) => !tapado.has(`${q}`));
    c.casillas = punta && camino([salidaDe(a, c.puerto)], punta, { ocupadas, cruce: 20, guia, barato: .5 });
    c.casillas?.forEach((q) => ocupadas.add(`${q}`));
  }
  cintas = cintas.filter((c) => c.casillas);
  for (const c of cintas) c.via = viaDe(buscar(c.desde), c.puerto, buscar(c.hasta), c.casillas);
}
// Deshacer y rehacer guardan una foto de la fábrica por cada cambio.
let hechos = [], deshechos = [], foto = "";
const retrato = () => JSON.stringify({ maquinas: maquinas.map(({ id, tipo, x, y, clase, cupo }) => ({ id, tipo, x, y, clase, cupo })), cintas: cintas.map(plana) });
function cambio() { rutear(); const ahora = retrato(); if (ahora !== foto) { hechos.push(foto); deshechos = []; foto = ahora; } guardar(); actualizar(); }
function deshacer(rehacer = false) {
  const [de, a] = rehacer ? [deshechos, hechos] : [hechos, deshechos];
  if (corrida || !de.length) return;
  a.push(foto); foto = de.pop(); ({ maquinas, cintas } = JSON.parse(foto)); elegir(null); rutear(); sonar("quitar"); guardar(); actualizar();
}

/* ---------- Tender una cinta ---------- */
// `tramo` es lo que ya estaba tendido, `base` lo que no se toca y `huella`, por dónde pasó la mano.
function agarrar({ m, puerto, cinta }) {
  const tramo = cinta ? cinta.casillas : [salidaDe(m, puerto)]; let n = tramo.length;
  // Al despegar la punta de una máquina, se suelta también el último tramo recto: si no, saldría pegada a esa máquina.
  if (cinta?.hasta) { const d = rumbo(tramo); while (n > 1 && rumbo(tramo.slice(0, n)) === d) n--; }
  conectando = { m, puerto, cinta, x: mouse.x, y: mouse.y, tramo, base: tramo.slice(0, n), huella: [], casillas: tramo, hasta: cinta?.hasta ?? null, ultima: enCasilla(), movio: false, choca: false };
}
const enCasilla = () => [Math.floor(mouse.x / T), Math.floor(mouse.y / T)];
const esLaMisma = (c, q) => c.desde === q.m.id && c.puerto === q.puerto;
function tender() {
  const q = conectando, fin = enCasilla(); if (Math.hypot(mouse.x - q.x, mouse.y - q.y) > 14) q.lejos = true;
  if (`${fin}` === `${q.ultima}`) return;
  q.movio = true; let [x, y] = q.ultima; q.ultima = fin;
  while (x !== fin[0] || y !== fin[1]) {
    const dx = fin[0] - x, dy = fin[1] - y; if (Math.abs(dx) >= Math.abs(dy)) x += Math.sign(dx); else y += Math.sign(dy);
    const i = q.huella.findIndex((h) => h[0] === x && h[1] === y); if (i < 0) q.huella.push([x, y]); else q.huella.length = i + 1; // volver sobre los pasos la acorta
  }
  q.choca = false;
  const i = q.tramo.findIndex((h) => `${h}` === `${fin}`);
  if (i >= 0 && i === q.cinta?.casillas.length - 1) return void Object.assign(q, { casillas: q.tramo, hasta: q.cinta.hasta, huella: [] }); // volvió a donde estaba
  if (i >= 0) { Object.assign(q, { casillas: q.tramo.slice(0, i + 1), hasta: null, huella: [] }); q.tramo = q.base = q.casillas; return; }
  const m = sobreMaquina(mouse.x, mouse.y), ocupadas = new Set(cintas.filter((c) => !esLaMisma(c, q)).flatMap((c) => c.casillas.map(String)));
  if (m && m.id === q.cinta?.hasta && q.tramo === q.cinta.casillas) return void Object.assign(q, { casillas: q.tramo, hasta: m.id });
  if (m === q.m) return;
  const sirveM = m && m.tipo !== "entrada", libre = !m && enCampo(...fin) && !ocupadas.has(`${fin}`), r = (sirveM || libre) && camino(q.base, sirveM ? m : fin, { ocupadas, guia: q.huella });
  // Si choca, se queda hasta donde llegó. Un rodeo enorme para alcanzar una casilla suelta también cuenta como choque.
  const desde = q.base.at(-1), directo = Math.abs(fin[0] - desde[0]) + Math.abs(fin[1] - desde[1]);
  if (!r || (libre && r.length - q.base.length > Math.max(directo, q.huella.length) * 2 + 4)) { q.choca = true; if (q.hasta) q.hasta = null; return; }
  Object.assign(q, { casillas: r, hasta: sirveM ? m.id : null });
}
function soltarCinta() {
  const q = conectando; conectando = null; if (!q.movio) return;
  const punta = q.casillas.at(-1), d = rumbo(q.casillas);
  // Si quedó apuntando a una máquina que tiene al lado, ya llegó.
  if (!q.hasta) q.hasta = maquinas.find((m) => m !== q.m && m.tipo !== "entrada" && bocaDe(m, punta)?.dir === d)?.id ?? null;
  if (q.choca && sobreMaquina(mouse.x, mouse.y)) avisar("La cinta choca con otra y no llega. Busca otro camino o mueve una máquina.");
  const habia = cintas.some((c) => esLaMisma(c, q)), queda = q.hasta || q.casillas.length > 1; if (!habia && !queda) return;
  cintas = cintas.filter((c) => !esLaMisma(c, q)); // recogida hasta su flecha, desaparece
  if (queda) cintas.push({ desde: q.m.id, puerto: q.puerto, hasta: q.hasta, casillas: q.casillas });
  sonar(queda ? "unir" : "quitar"); elegir(null); cambio();
}
function quitar(m) {
  maquinas = maquinas.filter((x) => x !== m); cintas = cintas.filter((c) => c.desde !== m.id && c.hasta !== m.id);
  elegir(null); cambio();
}

/* ---------- Correr la fábrica ---------- */
async function* lineas(url, cuerpo, signal) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo), signal });
  if (!r.ok) { const { detail } = await r.json().catch(() => ({})); throw new Error(tr(typeof detail === "string" ? detail : "La fábrica no aceptó el mensaje")); }
  const lector = r.body.pipeThrough(new TextDecoderStream()).getReader(); let resto = "";
  for (;;) {
    const { value, done } = await lector.read(); if (done) return;
    const l = (resto + value).split("\n"); resto = l.pop();
    for (const x of l) if (x) yield JSON.parse(x);
  }
}
async function escuchar(m, url, cuerpo, signal) {
  try {
    for await (const ev of lineas(url, cuerpo, signal)) {
      if (ev.tipo === "sale") m.resultados.push(ev);
      else if (ev.tipo === "pausa") m.hilo = ev.hilo;
      else if (ev.tipo === "error") m.fallo = tr(ev.mensaje);
    }
  } catch (e) { if (!signal.aborted) m.fallo = e instanceof TypeError ? tr("Se perdió la conexión con el servidor. Comprueba que siga abierto en la terminal") : e.message; }
}

let ticket = 100; // el último número dado
let papelera = [], rompiendo = 0; // lo que espera que el jugador lo recupere o lo destruya, y hasta cuándo se ve la destrucción
const EN_PAPELERA = 50;
// Por qué está ahí: lo dice la salida por la que llegó. En las partidas viejas no se guardaba, y se deduce.
const MOTIVOS = [
  { id: "repetido", de: "filtro", titulo: "Repetidos", nota: "La misma persona ya lo había enviado. Si el original tiene respuesta, puedes destruirlo." },
  { id: "basura", de: "clasificador", titulo: "Basura", nota: "Lo decidió la IA y puede equivocarse. Si es un cliente, recupéralo." },
  { id: "excedido", de: "limite", titulo: "Pasaron el límite", nota: "Esa persona ya usó sus mensajes del día. Recupera los que importen." },
  { id: "otro", titulo: "Otros", nota: "Los enviaste aquí desde otra salida." }];
let pestaña = null; // el motivo que se está mirando
const motivo = (x) => (x.por ? (MOTIVOS.some((g) => g.id === x.por) ? x.por : "otro") : x.excedido ? "excedido" : x.repetido ? "repetido" : "basura");
// De cada ticket terminado, si el cliente recibió respuesta. Es lo que hace falta saber para destruir una copia.
const respondidos = new Map();
function anotarRespuesta(m) {
  const t = m.ficha.ticket, si = !!(m.entregado && m.ficha.respuesta), copias = papelera.filter((x) => x.repetido?.ticket === t); respondidos.set(t, si);
  for (const x of copias) x.original = si; if (copias.length) guardar();
}
const original = (x) => (papelera.some((o) => o.ticket === x.repetido.ticket) ? "El original también está en la papelera. Revisa ese primero." : x.original === "destruido" ? "Ya destruiste el original. Este dice lo mismo." : x.original === true ? "El original ya tiene respuesta." : x.original === false ? "El original quedó sin respuesta. Conviene recuperar este." : corrida?.todos.some((o) => o.ficha.ticket === x.repetido.ticket) ? "El original todavía está en la fábrica." : null);
const armar = (m) => ({ ...m, ficha: { ticket: m.ticket ?? `T-${++ticket}`, cliente: m.cliente ?? "", mensaje: m.texto, rescatado: m.rescatado }, resultados: [], tokens: 0 });
// Los casos de un mismo «día» comparten memoria: así la fábrica reconoce un reclamo repetido.
// Empieza otro al iniciar una tanda nueva. Los mensajes que escribe el jugador, de a uno, siguen en el mismo.
let dia = crypto.randomUUID(), devoluciones = [];
function empezarDia() { dia = crypto.randomUUID(); devoluciones = []; }
function arrancar(rescate) {
  const n = actual(); let mensajes = n.mensajes?.map((m) => ({ ...m, texto: tr(m.texto) }));
  if (rescate) mensajes = [rescate];
  else if (n.libre) {
    const texto = $("mensaje").value.trim();
    if (!texto && !n.azar) return $("mensaje").focus();
    mensajes = texto ? [{ texto, cliente: $("quien").value }] : Array.from({ length: Number($("cantidad").value) }, () => { const m = AZAR[Math.floor(Math.random() * AZAR.length)]; return { ...m, texto: tr(m.texto) }; });
  }
  if (!llega("entrada", "sale")) return avisar("Conecta la Entrada a una máquina: arrastra desde su flecha naranja.");
  if (cintaDe("entrada", "sale").hasta === "salida") return avisar("Los mensajes irían directo al Camión. Coloca una máquina en el medio.");
  if (!rescate && (!n.libre || !$("mensaje").value.trim())) empezarDia();
  elegir(null); herramienta = conectando = null; pausa = false; $("resultado").hidden = true;
  globos = {}; for (const m of maquinas) m.dentro = null;
  for (const c of cintas) c.lleva = [];
  const control = new AbortController(), plano = { maquinas: maquinas.filter((m) => m.id !== "entrada" && m.id !== "salida").map(({ id, tipo, clase, cupo }) => ({ id, tipo, clase, cupo })), cintas: cintas.filter((c) => c.hasta).map(({ desde, puerto, hasta }) => ({ desde, puerto, hasta })) };
  corrida = { control, plano, porSalir: mensajes.map(armar), todos: [], reloj: 9, fin: 0 };
  corrida.total = mensajes.length; actualizar();
}
// Vuelve a entrar por la Entrada, con el mismo ticket. Si la fábrica está andando, se suma a la tanda.
function recuperar(x) {
  const m = { cliente: x.cliente, texto: x.texto, ticket: x.ticket, rescatado: true };
  if (corrida) { const quedan = corrida.todos.filter((t) => t.ficha.ticket !== x.ticket); corrida.total += 1 - (corrida.todos.length - quedan.length); corrida.todos = quedan; corrida.porSalir.push(armar(m)); }
  else arrancar(m);
  $("ventana").close(); if (!corrida) return; // faltaba una cinta: el mensaje sigue en la Papelera
  papelera = papelera.filter((p) => p !== x); sonar("unir"); guardar(); actualizar();
}
function destruir(xs) { papelera = papelera.filter((p) => !xs.includes(p)); for (const x of papelera) if (xs.some((o) => o.ticket === x.repetido?.ticket)) x.original = "destruido"; rompiendo = performance.now() + 900; sonar("quitar"); guardar(); }
function detener() { if (corrida) ultimos = corrida.todos; corrida?.control.abort(); corrida = null; pausa = false; empezarDia(); globos = {}; for (const m of maquinas) m.dentro = null; for (const c of cintas) c.lleva = []; flotantes = []; $("decision").hidden = true; elegir(null); actualizar(); }

function flotar(f) {
  for (const o of flotantes) if (Math.abs(o.x - f.x) < 150 && Math.abs(o.y - f.y) < 90) o.y -= 26;
  flotantes.push({ ...f, texto: tr(f.texto) });
}
function terminar(m, x, y, error) {
  if (error) m.error = error;
  m.listo = true; if (!corrida?.muestra) setTimeout(() => sonar(m.problema ? "mal" : "bien")); m.problema = tr(problema(m, actual()));
  if (corrida?.muestra) return;
  anotarRespuesta(m);
  if (m.problema || !m.ficha.descartado) flotar({ x, y, texto: m.problema ? "✗ " + (m.problema.length > 44 ? tr("Error") : m.problema) : actual().libre ? "Entregado" : "✓ Resuelto", color: m.problema ? "#ff9b87" : "#a5ec86", t: 0 });
  actualizar();
}
function avanzar(dt) {
  const c = corrida; c.reloj += dt;
  const primera = cintaDe("entrada", "sale");
  if (c.porSalir.length && c.reloj > 1.5 && !(primera.lleva.at(-1)?.d < SEPARACION)) {
    const m = c.porSalir.shift(); c.todos.push(m); m.d = 0; primera.lleva.push(m); c.reloj = 0; if (!c.muestra) globos.entrada = { titulo: rotulo(m), texto: m.texto, t: 0 };
    if (c.muestra) m.resultados = guion(m); else escuchar(m, "/api/enviar", { ...c.plano, ...m.ficha, dia, negocio: negocio(), negocio_incluido: !actual().libre, simulado: simulada(), idioma: opciones.idioma }, c.control.signal);
  }
  for (const ci of cintas) {
    ci.lleva.forEach((m, i) => { m.d = Math.min(i ? ci.lleva[i - 1].d - SEPARACION : ci.via.largo, m.d + VEL * dt); });
    const m = ci.lleva[0], destino = buscar(ci.hasta);
    if (m && m.d >= ci.via.largo - .5) {
      if (!destino) { const p = ci.via.puntos.at(-1); ci.lleva.shift(); terminar(m, p.x, p.y - 22, tr("La cinta no llega a ninguna máquina")); }
      else if (destino.id === "salida") { ci.lleva.shift(); m.entregado = true; if (!c.muestra) globos.salida = { titulo: rotulo(m), texto: m.ficha.respuesta ?? tr("(sin respuesta)"), t: 0 }; terminar(m, (destino.x + 1.5) * T, destino.y * T - 8); }
      else if (!destino.dentro) { ci.lleva.shift(); destino.dentro = m; m.t = 0; m.por = ci.puerto; }
    }
  }
  for (const q of maquinas) {
    const m = q.dentro; if (!m) continue;
    m.t += dt;
    if (!m.procesado) {
      const cx = (q.x + 1.5) * T, cy = q.y * T - 8;
      if (m.resultados[0]?.maquina === q.id && m.t >= TIPOS[q.tipo].min) {
        const { cambios } = m.resultados.shift(), { puerto, tokens, ...datos } = cambios;
        if (datos.reembolsado && m.ficha.respuesta) m.avisoTemprano = true;
        Object.assign(m.ficha, datos); m.tokens += tokens ?? 0; m.puerto = puerto; m.procesado = true;
        const b = HALLAZGO[q.clase ?? "pedidos"], t = { clasificador: datos.tipo, buscador: datos[b.dato] ? b.corto(datos[b.dato]) : b.nada, caja: datos.reembolsado ? tr("Devolución: {}", plata(m.ficha.pedido.precio)) : datos.ya_devuelto ? tr("Ya devuelto en {}", datos.ya_devuelto) : "Sin pedido, no paga", filtro: datos.repetido ? tr(datos.repetido.copia ? "Copia de {}" : "Igual a {}", datos.repetido.ticket) : "nuevo", persona: datos.aprobado ? "Aprobado" : "Rechazado", redactor: "Respuesta escrita", papelera: "A la papelera", limite: datos.excedido ? "excedido" : "pasa", informacion: "Información agregada" }[q.tipo];
        if (datos.reembolsado && !c.muestra) devoluciones.unshift({ ...m.ficha.pedido, ticket: m.ficha.ticket, cliente: m.cliente });
        if (!corrida.muestra) { flotar({ x: cx, y: cy, texto: t, color: "#f3e9d8", t: 0 }); sonar(datos.reembolsado ? "caja" : "maquina"); actualizar(); }
      } else if (m.fallo && !m.resultados.length) { q.dentro = null; terminar(m, cx, cy, m.fallo); }
    } else {
      const sale = cintaDe(q.id, m.puerto);
      if (m.ficha.descartado) { if (!c.muestra) { papelera = [{ por: m.por, original: respondidos.get(m.ficha.repetido?.ticket), ticket: m.ficha.ticket, cliente: m.ficha.cliente, texto: m.texto, tipo: m.ficha.tipo, repetido: m.ficha.repetido, excedido: m.ficha.excedido }, ...papelera].slice(0, EN_PAPELERA); guardar(); } q.dentro = null; m.procesado = false; terminar(m, (q.x + 1.5) * T, q.y * T - 8); }
      else if (!sale) { q.dentro = null; m.procesado = false; terminar(m, (q.x + 1.5) * T, q.y * T - 8, PUERTO[m.puerto] ? tr("{}: la salida «{}» no tiene cinta", nombre(q.tipo), tr(PUERTO[m.puerto])) : tr("{}: la salida no tiene cinta", nombre(q.tipo))); }
      else if (!(sale.lleva.at(-1)?.d < SEPARACION)) { q.dentro = null; m.procesado = false; m.d = 0; sale.lleva.push(m); }
    }
  }
  if (c.muestra) { c.todos = c.todos.filter((m) => !m.listo); if (!c.porSalir.length) c.porSalir = muestrario(); return; }
  if (c.todos.length === c.total && c.todos.every((m) => m.listo) && (c.fin += dt) > 1.1) cerrar();
}
function cerrar() {
  const todos = corrida.todos, mal = todos.filter((m) => m.problema), n = actual(); corrida = null;
  const caja = $("resultado");
  if (n.libre) {
    const m = todos[0], copias = todos.filter((x) => copia(x.ficha)).length, frenados = todos.filter((x) => x.ficha.excedido).length, dudas = todos.filter((x) => x.ficha.pendiente).length, rotos = todos.filter((x) => x.ficha.descartado).length, flojos = todos.filter((x) => x.problema || !(x.ficha.respuesta || x.ficha.descartado));
    if (todos.length > 1) caja.replaceChildren(h("h2", { textContent: flojos.length ? tr("{} de {} quedaron sin respuesta", flojos.length, todos.length) : rotos ? tr("Respondidos: {}. En la papelera: {}.", todos.length - rotos, rotos) : tr("Los {} recibieron respuesta", todos.length) }),
      h("p", { textContent: tr("Devoluciones hechas: {}.", todos.filter((x) => x.ficha.reembolsado).length) + (copias ? ` ${tr("Repetidos detectados: {}.", copias)}` : "") + (frenados ? ` ${tr("Superaron el límite: {}.", frenados)}` : "") + (dudas ? ` ${tr("Pendientes de responder: {}.", dudas)}` : "") }), charlas([...flojos, ...todos.filter((x) => !flojos.includes(x))]), boton("Continuar", () => (caja.hidden = true)));
    else caja.replaceChildren(h("h2", { textContent: m.problema ? "El mensaje se detuvo" : rotos ? "El mensaje quedó en la papelera" : "Respuesta al cliente" }), charlas(todos), boton("Continuar", () => (caja.hidden = true)));
  } else if (mal.length) {
    caja.replaceChildren(h("h2", { textContent: tr("{} de {} con errores", mal.length, todos.length) }), charlas(mal), boton("Corregir la fábrica", () => (caja.hidden = true)));
  } else {
    pasados = Math.max(pasados, nivel + 1);
    caja.replaceChildren(h("h2", { textContent: "¡Nivel completado!" }), h("p", { textContent: n.logro }), h("details", {}, h("summary", { textContent: "Ver respuestas" }), charlas(todos)), boton(nivel === 2 ? "Ir al modo libre" : "Siguiente nivel", () => irA(nivel + 1)));
    guardar();
  }
  sonar(mal.length ? "mal" : "gane"); ultimos = todos; caja.hidden = false; caja.querySelector("button").focus(); actualizar();
}
let ultimos = [];
// De quién es un caso. En los niveles se sabe qué es; con un mensaje propio, recién cuando pasa por un Clasificador.
const emisor = (m) => m.cliente || tr("Sin cuenta"), clase = (m) => (actual().azar ? m.ficha?.tipo ?? m.es : m.es ?? m.ficha?.tipo); // en el sandbox se ve lo que decidió el Clasificador, acierte o no
const rotulo = (m) => [m.ficha.ticket, emisor(m), clase(m) && tr(clase(m))].filter(Boolean).join(", ");
const caso = (m, si_no = "sin clasificar") => h("div", { className: "caso" }, m.ficha && h("b", { textContent: m.ficha.ticket }), h("span", { textContent: emisor(m) }), h("i", { className: clase(m) ?? "", textContent: clase(m) ?? si_no }));
// El cliente dio un número de pedido y no pasó por un Buscador de pedidos.
const faltaBuscar = (f) => /\b\d{4}\b/.test(f.mensaje) && f.pedido === undefined;
// Cada caso completo: de quién es, qué dijo y qué recibió.
const charlas = (ms) => h("ul", { className: "charlas" }, ...ms.map((m) => h("li", { className: m.problema || !(m.ficha.respuesta || m.ficha.descartado) ? "mal" : "" },
  caso(m), h("small", { textContent: "El cliente dice" }), h("p", { textContent: m.texto }),
  m.ficha.respuesta && h("small", { textContent: m.entregado ? "Respuesta recibida" : "Respuesta escrita, sin entregar" }), m.ficha.respuesta && h("p", { textContent: m.ficha.respuesta }),
  m.ficha.pendiente && h("p", { className: "pendiente", textContent: faltaBuscar(m.ficha) ? "Pendiente: ningún Buscador consultó ese pedido" : m.ficha.informado ? "Pendiente: falta un dato para contestar" : "Pendiente: el mensaje no pasó por una máquina Información" }),
  m.ficha.excedido && h("p", { className: "pendiente", textContent: "Superó el límite de mensajes por persona." }),
  m.ficha.repetido && h("p", { className: "pendiente", textContent: copia(m.ficha) }),
  m.ficha.descartado && h("p", { className: "suave", textContent: "A la papelera. No se envió ninguna respuesta." }),
  (m.problema || !(m.ficha.respuesta || m.ficha.descartado)) && h("p", { className: "problema", textContent: m.problema ?? "Ningún Redactor escribió una respuesta" }))));
const boton = (texto, accion, clase = "") => h("div", { className: "fila" }, h("button", { type: "button", textContent: texto, onclick: accion, className: clase }));

/* ---------- Paneles ---------- */
let avisoHasta = 0, aviso = "";
function avisar(t) { aviso = t; avisoHasta = performance.now() + 5000; actualizar(); setTimeout(actualizar, 5050); }
function pista() {
  if (performance.now() < avisoHasta) return aviso;
  const n = actual(); if (n.objetivo) return n.objetivo;
  if (corrida) return "Selecciona un mensaje en movimiento para ver su contenido.";
  const r = maquinas.find((m) => m.tipo === "redactor");
  if (!r) return "Los clientes esperan una respuesta. Presiona 1 o selecciona el Redactor en la barra y colócalo en el centro del terreno.";
  if (!llega("entrada", "sale")) return "Arrastra desde la flecha naranja de la Entrada hasta el Redactor.";
  if (!llega(r.id, "sale")) return "Ahora conecta la flecha del Redactor con el Camión.";
  return "Todo listo. Presiona Iniciar.";
}
// Lo que importa primero: quién escribe, qué dijo y qué se le contestó. Después, solo los datos que ya tiene.
function ficha(f) {
  const datos = [...Object.values(HALLAZGO).map((b) => [b.titulo, hallado(f, b)]), ["Pendiente", !f.pendiente ? null : faltaBuscar(f) ? "Ningún Buscador consultó ese pedido" : "El equipo debe responderle"], ["Información del negocio", f.informado == null ? (f.negocio ? "La lleva el mensaje" : null) : f.informado ? "La IA la recibió" : "La IA no la recibió"], ["Recuperado", f.rescatado ? "Lo sacaste de la papelera" : null], ["Límite", f.excedido == null ? null : f.excedido ? "Superó el límite de mensajes por persona." : "Dentro del límite"], ["Repetido", copia(f)], ["Revisión", f.aprobado == null ? null : f.aprobado ? "Aprobado" : "Rechazado"], ["Dinero devuelto", f.reembolsado == null ? null : f.reembolsado ? "Sí" : "No"]];
  const fila = (k, v, clase = "") => h("div", { className: clase }, h("dt", { textContent: k }), h("dd", { textContent: v }));
  return h("div", {}, caso({ cliente: f.cliente, ficha: f }), h("dl", { className: "ficha" }, fila("El cliente dice", f.mensaje), fila("Respuesta", f.respuesta || (f.descartado ? "A la papelera. No se envió ninguna respuesta." : "Todavía no tiene respuesta"), f.respuesta ? "respuesta" : "falta"), ...datos.filter(([, v]) => v).map(([k, v]) => fila(k, v))));
}
function elegir(x) { elegida = x; pintarTarjeta(); }
function pintarTarjeta() {
  const t = $("tarjeta"), x = elegida; t.hidden = !x || !!x.tipo; if (t.hidden) return;
  const editable = !corrida;
  if (x.ficha) t.replaceChildren(h("h2", { textContent: "Contenido del mensaje" }), ficha(x.ficha));
  else t.replaceChildren(h("h2", { textContent: "Cinta" }), h("p", { textContent: x.hasta ? tr("De {} a {}.", nombre(buscar(x.desde).tipo), nombre(buscar(x.hasta).tipo)) : tr("Sale de {} y no llega a ninguna máquina. Arrastra su punta para continuarla.", nombre(buscar(x.desde).tipo)) }), editable && h("button", { type: "button", textContent: "Quitar cinta", onclick: () => borrarElegida() }) || "");
}

/* ---------- Ventana de una máquina ---------- */
let abierta = null, huella = "", pintada = 0;
function estadoDe(m) {
  if (corrida) {
    const d = m.dentro; if (!d) return ["espera", m.id === "salida" ? "Esperando respuestas" : m.id === "entrada" ? (corrida.porSalir.length ? "Enviando mensajes" : "No quedan mensajes") : "Esperando mensajes"];
    return d.procesado ? ["espera", "Listo: espera espacio en la cinta"] : m.tipo === "persona" && d.hilo ? ["espera", "Esperando tu decisión"] : ["bien", "Trabajando"];
  }
  if (m.id !== "entrada" && !cintas.some((c) => c.hasta === m.id)) return ["mal", "Sin cinta de entrada"];
  const sueltas = TIPOS[m.tipo].puertos.filter((p) => (p !== "basura" || cintaDe(m.id, p)) && !llega(m.id, p)); // «basura» es opcional
  if (sueltas.length) return ["mal", PUERTO[sueltas[0]] ? tr("Falta conectar: {}", sueltas.map((p) => `«${tr(PUERTO[p])}»`).join(tr(" y "))) : "Falta conectar la salida"];
  if (m.tipo === "papelera" && papelera.length) return ["espera", tr("{} por revisar", papelera.length)];
  return ["bien", "Lista para trabajar"];
}
function abrirFicha(m) {
  huella = ""; const x = cosa(m);
  $("v-nombre").textContent = nombreDe(m); $("v-que").textContent = tr(x.que); $("v-receta").replaceChildren(receta(x)); $("v-ojo").textContent = tr(x.ojo);
}
function abrirVentana(m) {
  sinCartel(); elegir(m); abierta = m; abrirFicha(m); vigilar(); $("ventana").showModal(); sonar("boton");
}
// El Buscador: acá se elige qué busca.
function pintarClases(m) {
  const v = $("v-clases"); v.hidden = m.tipo !== "buscador"; if (v.hidden) return;
  v.lastElementChild.replaceChildren(...Object.entries(CLASES).map(([id, c]) => {
    const b = h("button", { type: "button", disabled: !!corrida, onclick: () => { m.clase = id; cambio(); abrirFicha(m); vigilar(); v.querySelector("[aria-pressed=true]").focus(); } }, iconoDato(c.da[0], 30), tr(c.clase));
    b.setAttribute("aria-pressed", m.clase === id); return b;
  }));
}
// El Límite: acá se elige cuántos mensajes deja pasar de cada persona.
function pintarCupo(m) {
  const v = $("v-cupo"); v.hidden = m.tipo !== "limite"; if (v.hidden) return;
  v.replaceChildren(h("h4", { textContent: "Mensajes por persona, por día" }),
    h("div", { className: "cupos", role: "group", ariaLabel: tr("Mensajes por persona, por día") }, ...[1, 3, 5, 10].map((n) => h("button", { type: "button", textContent: String(n), ariaPressed: String(cupoDe(m) === n), disabled: !!corrida, onclick: () => { m.cupo = n; cambio(); vigilar(); v.querySelector("[aria-pressed=true]").focus(); } }))),
    h("p", { className: "suave", textContent: "Los mensajes que escribes son del mismo día. Cada tanda al azar empieza un día nuevo." }),
    h("div", { className: "fila" }, h("button", { type: "button", textContent: "Empezar otro día", disabled: !!corrida, onclick: () => { empezarDia(); sonar("boton"); vigilar(); v.querySelector("[aria-pressed=true]").focus(); } })));
}
// La Información: acá se escribe lo que se agrega a cada mensaje. En los niveles que no la tienen, se edita en el Redactor.
function pintarNegocio(m) {
  const v = $("v-negocio"); v.hidden = m.tipo !== "informacion" && !(m.tipo === "redactor" && !actual().libre); if (v.hidden) return;
  v.replaceChildren(h("h4", { textContent: "Información del negocio" }),
    h("textarea", { value: negocio(), maxLength: 1500, rows: 5, ariaLabel: tr("Información del negocio"), disabled: !!corrida, onchange: (e) => { const t = e.target.value.trim(); opciones.negocio = t === tr(NEGOCIO) ? "" : t; e.target.value = negocio(); localStorage.setItem("fabrica-ajustes", JSON.stringify(opciones)); } }),
    h("p", { className: "suave", textContent: simulada() ? "Horarios, envíos, pagos, productos, quiénes son. La IA simulada solo entiende horario, envíos, pagos y mochilas." : "Horarios, envíos, pagos, productos, quiénes son. Si falta un dato, la consulta queda pendiente para el equipo." }));
}
// La Entrada muestra qué dicen los clientes y de dónde salen; el Camión, qué recibió cada uno.
function pintarMensajes(m) {
  const v = $("v-mensajes"), n = actual(), todos = corrida?.todos ?? ultimos; v.hidden = m.id !== "entrada" && m.id !== "salida" && m.tipo !== "caja" && m.tipo !== "papelera"; if (v.hidden) return;
  if (m.tipo === "caja") {
    return v.replaceChildren(h("h4", { textContent: "Registro de devoluciones" }), h("p", { className: "suave", textContent: devoluciones.length ? "Si llega otro reclamo por estos pedidos, la Caja no vuelve a pagar." : "Todavía no hay devoluciones. Cada pedido se paga una sola vez." }),
      devoluciones.length ? h("ul", { className: "charlas" }, ...devoluciones.map((d) => h("li", {}, caso({ cliente: d.cliente, es: "reclamo", ficha: { ticket: d.ticket } }), h("p", { textContent: `${d.numero}: ${d.producto}, ${plata(d.precio)}` })))) : "",
      devoluciones.length ? h("div", { className: "fila" }, h("button", { type: "button", textContent: "Vaciar registro", disabled: !!corrida, onclick: () => { empezarDia(); vigilar(); } })) : "");
  }
  if (m.tipo === "papelera") {
    const seguir = () => { vigilar(); (v.querySelector("button:enabled") ?? $("ventana").querySelector(".cerrar")).focus(); };
    const grupos = MOTIVOS.map((g) => ({ ...g, xs: papelera.filter((x) => motivo(x) === g.id) })).filter((g) => g.xs.length);
    const uno = (x) => h("li", { className: "espera" }, caso({ cliente: x.cliente, ficha: x }, PUERTO[motivo(x)]), h("p", { textContent: x.texto }),
      motivo(x) === "otro" && PUERTO[x.por] && h("p", { className: "suave", textContent: tr("Llegó por la salida «{}».", tr(PUERTO[x.por])) }), copia(x) && h("p", { className: "suave", textContent: copia(x) }), copia(x) && original(x) && h("p", { className: x.original === true ? "resuelto" : "pendiente", textContent: original(x) }),
      h("div", { className: "fila" }, h("button", { type: "button", textContent: "Recuperar", disabled: !n.libre, onclick: () => recuperar(x) }), h("button", { type: "button", className: "no", textContent: "Destruir", onclick: () => { destruir([x]); seguir(); } })));
    const todos = (xs) => { const b = h("button", { type: "button", textContent: tr("Destruir los {}", xs.length) }); confirmar(b, "¿Confirmar? No se puede deshacer", () => { destruir(xs); seguir(); }); return b; };
    const g = grupos.find((x) => x.id === pestaña) ?? grupos[0];
    if (!g) return v.replaceChildren(h("h4", { textContent: "Por revisar" }), h("p", { className: "suave", textContent: "La papelera está vacía." }));
    v.replaceChildren(h("h4", { textContent: "Por revisar" }),
      h("div", { className: "motivos" }, ...grupos.map((x) => { const b = h("button", { type: "button", onclick: () => { pestaña = x.id; pintarMensajes(m); v.querySelector("[aria-pressed=true]").focus(); } }, x.de && icono(x.de, 26), h("span", { textContent: `${tr(x.titulo)}: ${x.xs.length}` })); b.setAttribute("aria-pressed", x === g); return b; })),
      h("p", { className: "suave", textContent: g.nota }), h("ul", { className: "charlas" }, ...g.xs.map(uno)), g.xs.length > 1 && h("div", { className: "fila" }, todos(g.xs)) || "",
      h("p", { className: "suave", textContent: n.libre ? "Lo que recuperas vuelve a la Entrada, y ninguna máquina lo manda otra vez aquí por el mismo motivo." : "Para recuperar mensajes, ve al modo libre." }));
    return;
  }
  if (m.id === "salida") {
    const ms = todos.filter((x) => x.entregado).reverse();
    return v.replaceChildren(h("h4", { textContent: "Entregas" }), h("p", { className: "suave", textContent: !ms.length ? "Sin entregas. Inicia la fábrica para ver las respuestas." : simulada() ? "IA simulada: las respuestas son fijas. Las más recientes aparecen primero." : "Las más recientes aparecen primero." }), ms.length ? charlas(ms) : "");
  }
  const pendientes = corrida?.porSalir ?? (todos.length ? [] : (n.mensajes ?? []).map((x) => ({ ...x, texto: tr(x.texto) })));
  const fila = (x, sale) => h("li", { className: sale ? "" : "espera" }, caso(x), h("p", { textContent: x.texto }), h("small", { textContent: sale ? "En la fábrica" : "En espera" }));
  v.replaceChildren(h("h4", { textContent: "Los clientes" }), h("p", { className: "suave", textContent: n.azar ? "Clientes ficticios. Escribe tu propio mensaje junto a la barra, o déjalo vacío para recibir mensajes al azar." : n.libre ? "En este modo, tú eres el cliente: elige quién escribe y envía el mensaje junto a la barra." : "Clientes ficticios. En este nivel, los mensajes son siempre los mismos." }),
    todos.length + pendientes.length ? h("ul", { className: "charlas" }, ...todos.map((x) => fila(x, true)), ...pendientes.map((x) => fila(x, false))) : "");
}
// Mientras la ventana está abierta, la fábrica sigue andando y la ventana lo muestra.
function vigilar() {
  const m = abierta; if (!m) return;
  const estado = estadoDe(m), trabaja = estado[1] === "Trabajando", nueva = JSON.stringify([estado, m.dentro?.ficha, opciones.idioma, (corrida?.todos ?? ultimos).map((x) => !!x.listo), corrida?.porSalir.length, m.clase, m.cupo, devoluciones.length, papelera.map((x) => [x.ticket, x.original]), dia, cintas.map((c) => [c.desde, c.puerto, c.hasta]), !!corrida]);
  if (nueva !== huella) {
    huella = nueva; pintarEstado($("v-estado"), estado);
    const vecino = (id) => { const v = buscar(id); return h("span", { className: "vecino" }, icono(v.tipo, 34), nombreDe(v)); }, falta = () => h("span", { className: "vecino falta", textContent: "sin cinta" });
    const vienen = cintas.filter((c) => c.hasta === m.id);
    $("v-cintas").replaceChildren(...[
      m.id !== "entrada" && h("div", {}, h("dt", { textContent: "Recibe de" }), h("dd", {}, ...(vienen.length ? vienen.map((c) => vecino(c.desde)) : [falta()]))),
      ...TIPOS[m.tipo].puertos.map((p) => { const c = cintaDe(m.id, p); return h("div", {}, h("dt", { textContent: PUERTO[p] ? tr("Salida «{}»", tr(PUERTO[p])) : "Envía a" }), h("dd", {}, c?.hasta ? vecino(c.hasta) : falta())); }),
    ].filter(Boolean));
    pintarMensajes(m); pintarClases(m); pintarCupo(m); pintarNegocio(m); $("v-dentro").hidden = !m.dentro; if (m.dentro) $("v-dentro").replaceChildren(h("h4", { textContent: "Procesando" }), ficha(m.dentro.ficha));
    $("v-quitar").hidden = !!corrida || !TIPOS[m.tipo].min; pintada = 0;
  }
  const rompe = m.tipo === "papelera" && performance.now() < rompiendo, mueve = trabaja || rompe;
  if (pintada && (!mueve || opciones.calma)) return;
  pintada = 1; const c = $("v-dibujo"), q = c.getContext("2d"), e = c.width / 440;
  q.setTransform(e, 0, 0, e, 0, 0); q.drawImage(piso, 300, 260, 440, 150, 0, 0, 440, 150); q.translate(157, 12); q.scale(1.3, 1.3); dibujarMaquina(q, m.tipo, 0, 0, rompe ? performance.now() / 1000 : trabaja ? tiempo : .4, rompe ? "rompe" : trabaja);
}
function borrarElegida() {
  const x = elegida; if (!x || corrida || x.ficha) return;
  sonar("quitar");
  if (x.via) { cintas = cintas.filter((c) => c !== x); elegir(null); cambio(); } else if (TIPOS[x.tipo].min) { $("ventana").close(); quitar(x); }
}
let decidiendo = null;
function pintarDecision() {
  const q = corrida && maquinas.find((m) => m.tipo === "persona" && m.dentro?.hilo && !m.dentro.resultados.length && !m.dentro.procesado), m = q?.dentro ?? null;
  if (m === decidiendo) return; decidiendo = m;
  const d = $("decision"); d.hidden = !m; if (!m) return;
  sonar("llamar");
  const responder = (aprobado) => { const hilo = m.hilo; if (!hilo) return; m.hilo = null; escuchar(m, "/api/decidir", { hilo, aprobado }, corrida.control.signal); };
  const datos = [...Object.values(HALLAZGO).map((b) => [b.titulo, hallado(m.ficha, b)]), ["Repetido", copia(m.ficha)]].filter(([, v]) => v);
  d.replaceChildren(h("h2", { textContent: "¿Aprobar la devolución?" }), caso(m), h("blockquote", { textContent: `“${m.texto}”` }),
    ...(datos.length ? datos.map(([k, v]) => h("p", { className: "dato", textContent: `${tr(k)}: ${v}.` })) : [h("p", { className: "dato", textContent: "Sin datos del caso: ningún Buscador lo consultó antes." })]),
    h("div", { className: "fila" }, h("button", { type: "button", className: "si", textContent: "Aprobar", onclick: () => responder(true) }), h("button", { type: "button", className: "no", textContent: "Rechazar", onclick: () => responder(false) })));
}
function codigo() {
  const ms = maquinas.filter((m) => TIPOS[m.tipo].min), q = (id) => (id === "salida" ? "END" : id === "entrada" ? "START" : `"${id}"`), l = ["fabrica = StateGraph(Ficha)", "", "# máquinas"];
  for (const m of ms) l.push(`fabrica.add_node("${m.id}", ${cosa(m).funcion ?? m.tipo})`);
  l.push("", "# cintas");
  for (const m of [buscar("entrada"), ...ms]) {
    const cs = cintas.filter((c) => c.desde === m.id && c.hasta); if (!cs.length) continue;
    if (TIPOS[m.tipo].puertos.length === 1) l.push(`fabrica.add_edge(${q(m.id)}, ${q(cs[0].hasta)})`);
    else l.push(`fabrica.add_conditional_edges("${m.id}", salida_elegida, {`, ...cs.map((c) => `    "${c.puerto}": ${q(c.hasta)},`), "})");
  }
  return nombresEnCodigo(l.join("\n"));
}
function pintarCuentas() {
  const s = $("quien"), antes = s.options.length ? s.value : CUENTAS[0][0]; s.disabled = !!corrida;
  if (s.lang === opciones.idioma) return; s.lang = opciones.idioma; // rehacerla sin motivo la cerraría mientras se elige
  s.replaceChildren(...CUENTAS.map(([c, p]) => h("option", { value: c, textContent: !c ? tr("Sin cuenta") : p ? tr("{}, pedido {}", c, p) : c }))); s.value = antes;
}
function irA(n) { detener(); nivel = n; ultimos = []; $("resultado").hidden = true; herramienta = null; if (!conInformacion && actual().libre) { ponerInformacion(); cambio(); } guardar(); actualizar(); }

function pintarTiempo() {
  for (const b of $("tiempo").children) { const v = Number(b.dataset.v); b.setAttribute("aria-pressed", v ? !pausa && v === velocidad : pausa); if (!v) b.disabled = !corrida; }
  $("en-pausa").hidden = !pausa;
}
function actualizar() {
  pintarTiempo(); if (modo === "menu" || simulada()) $("aviso-ia").hidden = true;
  const n = actual();
  $("niveles").replaceChildren(...NIVELES.map((x, i) => { const b = h("button", { type: "button", textContent: x.libre ? "∞" : i + 1, disabled: i > pasados, onclick: () => irA(i) }); b.setAttribute("aria-label", x.libre ? tr("Modo libre") : tr("Nivel {}", i + 1)); if (i === nivel) b.setAttribute("aria-current", "step"); return b; }));
  $("objetivo").textContent = tr(pista());
  const todos = corrida?.todos ?? ultimos, listos = todos.filter((m) => m.listo);
  $("niveles").hidden = !!n.azar; $("tipo-ia").hidden = $("cuantos").hidden = !n.azar; $("costo").parentElement.hidden = !!n.azar && simulada();
  for (const b of $("tipo-ia").children) { b.setAttribute("aria-pressed", !!b.dataset.real === iaSandbox); b.disabled = !!corrida; }
  $("mensaje").placeholder = tr(n.azar ? "Escribe un mensaje o déjalo vacío para mensajes al azar" : "Escribe un mensaje de cliente");
  $("entregados").parentElement.hidden = !!n.libre;
  $("entregados").textContent = `${listos.filter((m) => !m.problema).length}/${n.mensajes?.length ?? 1}`;
  const tokens = todos.length ? Math.round(todos.reduce((s, m) => s + m.tokens, 0) / todos.length) : 0;
  $("costo").textContent = simulada() ? tr("Simulada") : tokens.toLocaleString(lugarNumeros());
  $("costo").nextElementSibling.textContent = tr(simulada() ? "IA sin costo" : "tokens de IA por cliente");
  $("en-mano").hidden = !herramienta; $("en-mano").firstChild.textContent = herramienta ? tr("{} en la mano", nombre(herramienta)) : "";
  for (const b of $("barra").children) { const hay = n.maquinas.includes(b.dataset.tipo); b.classList.toggle("vacia", !hay); b.disabled = !!corrida || !hay; b.setAttribute("aria-pressed", hay && herramienta === b.dataset.tipo); }
  $("propio").hidden = !n.libre; pintarCuentas();
  $("arrancar").textContent = tr(corrida ? "Detener" : n.libre ? "Enviar" : "Iniciar"); $("arrancar").classList.toggle("parar", !!corrida);
  $("codigo").querySelector("pre").textContent = codigo();
  pintarTarjeta();
}

/* ---------- Dibujar ---------- */
const lienzo = $("lienzo"), g = lienzo.getContext("2d"), fondo = $("fondo"), gf = fondo.getContext("2d", { alpha: false }), piso = suelo(2176, 1536);
let firma = "";
const quietas = new Map();
let vista = { k: 1, d: 1, x: 0, y: 0, ancho: 0, alto: 0 };
function medir() {
  const r = lienzo.getBoundingClientRect(), d = devicePixelRatio || 1; for (const c of [lienzo, fondo]) { c.width = r.width * d; c.height = r.height * d; }
  firma = ""; quietas.clear(); ultimoCuadro = 0;
  // La barra flota sobre el terreno: la parte donde se construye queda siempre por encima de ella.
  const abajo = document.querySelector("footer").getBoundingClientRect().height, alto = r.height - abajo; $("mundo").style.setProperty("--abajo", `${abajo}px`);
  vista = { ...vista, d, ancho: r.width, alto };
  if (camara.auto) centrar(); else mover(0, 0);
}

/* ---------- Cámara ---------- */
// `x` e `y` son el punto del terreno que está en el centro. Mientras `auto`, encuadra sola la fábrica.
const camara = { x: 0, y: 0, k: 1, auto: true };
function enfocarCamara() {
  const { ancho, alto } = vista, { k } = camara;
  vista = { ...vista, k, x: ancho / 2 - camara.x * k, y: alto / 2 - camara.y * k };
  if (mouse.x !== -99999 && ultimoPuntero) ubicar(ultimoPuntero);
}
function centrar() {
  if (!vista.ancho) return;
  // Lo que se ve al empezar, o más si la fábrica creció hacia afuera. A la derecha sobra lugar para los botones de la cámara.
  const x = Math.min(0, ...maquinas.map((m) => m.x - 1)), y = Math.min(0, ...maquinas.map((m) => m.y - 1)), X = Math.max(COLS, ...maquinas.map((m) => (m.x + 4 > COLS ? m.x + 8 : 0))), Y = Math.max(FILAS, ...maquinas.map((m) => m.y + 5));
  Object.assign(camara, { auto: true, x: (x + X) / 2 * T, y: (y + Y) / 2 * T, k: Math.min(vista.ancho / ((X - x) * T), vista.alto / ((Y - y) * T)) });
  enfocarCamara();
}
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
// Desplaza la cámara en píxeles de pantalla.
function mover(dx, dy) {
  camara.auto = false; camara.x = limitar(camara.x + dx / camara.k, CAMPO.x * T, CAMPO.X * T); camara.y = limitar(camara.y + dy / camara.k, CAMPO.y * T, CAMPO.Y * T);
  encima = null; sinCartel(); enfocarCamara();
}
// Acerca o aleja sin que se mueva el punto que está bajo (px, py).
function acercar(veces, px = vista.ancho / 2, py = vista.alto / 2) {
  const base = Math.min(vista.ancho / (COLS * T), vista.alto / (FILAS * T)), k = limitar(camara.k * veces, base / 2.5, Math.max(2, base * 2)), x = (px - vista.x) / camara.k, y = (py - vista.y) / camara.k;
  Object.assign(camara, { k, x: x - (px - vista.ancho / 2) / k, y: y - (py - vista.alto / 2) / k }); mover(0, 0);
}
const FLECHAS = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
const apretadas = new Set();
function caminar(dt) { if (modo === "menu") return; let x = 0, y = 0; for (const t of apretadas) { x += FLECHAS[t][0]; y += FLECHAS[t][1]; } if (x || y) mover(x * 620 * dt, y * 620 * dt); }

function pintarFondo(grilla) {
  const { k, d, x, y, ancho } = vista, e = d * k, W = piso.width, H = piso.height; gf.setTransform(e, 0, 0, e, d * x, d * y);
  // El mismo terreno, espejado para cada lado, sin que se note la unión.
  const x0 = -x / k, y0 = -y / k, x1 = (ancho - x) / k, y1 = (fondo.height / d - y) / k;
  for (let i = Math.floor((x0 + COLS * T / 2) / W); i * W - COLS * T / 2 < x1; i++) for (let j = Math.floor((y0 + FILAS * T) / H); j * H - FILAS * T < y1; j++) {
    gf.save(); gf.translate(i * W - COLS * T / 2, j * H - FILAS * T); if (i % 2) { gf.translate(W, 0); gf.scale(-1, 1); } if (j % 2) { gf.translate(0, H); gf.scale(1, -1); } gf.drawImage(piso, 0, 0); gf.restore();
  }
  const a = (CAMPO.x + 1) * T, b = (CAMPO.y + 1) * T, A = (CAMPO.X - 1) * T, B = (CAMPO.Y - 1) * T;
  // Afuera del campo se ve oscuro: ahí no se construye.
  gf.fillStyle = "rgba(20,16,12,.6)"; gf.beginPath(); gf.rect(x0 - 9, y0 - 9, x1 - x0 + 18, y1 - y0 + 18); gf.rect(a, b, A - a, B - b); gf.fill("evenodd");
  if (grilla) {
    gf.strokeStyle = "rgba(255,240,210,.13)"; gf.lineWidth = 1 / Math.min(1, k); gf.beginPath();
    for (let i = Math.max(a, Math.ceil(x0 / T) * T); i <= Math.min(A, x1); i += T) { gf.moveTo(i, Math.max(b, y0)); gf.lineTo(i, Math.min(B, y1)); }
    for (let j = Math.max(b, Math.ceil(y0 / T) * T); j <= Math.min(B, y1); j += T) { gf.moveTo(Math.max(a, x0), j); gf.lineTo(Math.min(A, x1), j); } gf.stroke();
  }
  for (const c of cintas) if (!conectando?.movio || !esLaMisma(c, conectando)) cintaBase(gf, c.via, c === elegida ? "elegida" : "");
}
// Una máquina parada es siempre igual: se dibuja una vez y se reutiliza.
let escala = 0;
function quieta(tipo) {
  if (escala !== vista.k * vista.d) { escala = vista.k * vista.d; quietas.clear(); }
  tipo = dibujo(tipo);
  if (!quietas.has(tipo)) {
    const e = vista.k * vista.d, c = h("canvas", { width: Math.ceil(108 * e), height: Math.ceil(108 * e) }), q = c.getContext("2d");
    q.scale(e, e); dibujarMaquina(q, tipo, 4, 4, 0, false); quietas.set(tipo, c);
  }
  return quietas.get(tipo);
}
function dibujar() {
  const { k, d, x, y } = vista; g.setTransform(d * k, 0, 0, d * k, d * x, d * y);
  g.clearRect(-x / k, -y / k, lienzo.width / (d * k), lienzo.height / (d * k));
  const enMano = herramienta && !corrida, grilla = enMano || !!arrastre?.movio || !!conectando;
  const nueva = JSON.stringify([grilla, k, x, y, trazado, cintas.indexOf(elegida), !!conectando?.movio]);
  if (nueva !== firma) { firma = nueva; pintarFondo(grilla); }
  const avance = opciones.calma ? 0 : tiempo * (corrida ? VEL * velocidad : 16);
  const tendida = conectando?.movio ? conectando : null, vistas = tendida ? cintas.filter((c) => !esLaMisma(c, tendida)) : cintas;
  flechas(g, vistas.map((c) => c.via), avance);
  if (tendida) {
    const v = viaDe(tendida.m, tendida.puerto, buscar(tendida.hasta), tendida.casillas); g.globalAlpha = .8; cintaBase(g, v); flechas(g, [v], avance); g.globalAlpha = 1;
    if (tendida.choca) { const [a, b] = tendida.ultima; g.fillStyle = "rgba(255,80,50,.4)"; g.fillRect(a * T, b * T, T, T); }
  }
  for (const c of cintas) for (const m of c.lleva ?? []) { const p = en(c.via, m.d); dibujarMensaje(g, p.x, p.y, m.ficha); if (m === elegida) anillo(p); }
  for (const m of maquinas) {
    const X = m.x * T, Y = m.y * T;
    if (m.dentro && !m.dentro.procesado) dibujarMaquina(g, m.tipo, X, Y, opciones.calma ? .3 : tiempo, true);
    else g.drawImage(quieta(m.tipo), X - 4, Y - 4, 108, 108);
    if (m.tipo === "papelera" && papelera.length) cartel(g, String(papelera.length), X + 84, Y + 10, { color: "#241a0c", fondo: "#ffa024", px: 16 });
    if (m.clase) { g.save(); g.translate(m.x * T + 66, m.y * T - 4); g.scale(.85, .85); dato(g, CLASES[m.clase].da[0]); g.restore(); }
    if (m === elegida) { g.strokeStyle = "#ffa024"; g.lineWidth = 3; g.strokeRect(X - 3, Y - 3, 102, 102); }
    for (const p of TIPOS[m.tipo].puertos) {
      const { x: px, y: py } = posPuerto(m, p), suelto = !cintaDe(m.id, p), late = suelto && !corrida && !opciones.calma ? 1 + Math.sin(tiempo * 5) * .14 : 1;
      if (suelto || !corrida) perilla(px + 4, py, 0, suelto, late);
    }
  }
  // La punta de una cinta a medio tender: de ahí se sigue.
  for (const c of [...vistas, ...(tendida ? [{ ...tendida, cinta: null }] : [])]) if (!c.hasta) { const [a, b] = c.casillas.at(-1); perilla((a + .5) * T, (b + .5) * T, rumbo(c.casillas), true, corrida || opciones.calma ? 1 : 1 + Math.sin(tiempo * 5) * .14); }
  // Los nombres van después de todas las máquinas, para que ninguna los tape.
  for (const m of maquinas) {
    cartel(g, m.clase ? tr(CLASES[m.clase].clase) : nombre(m.tipo), m.x * T + 48, m.y * T + 110);
    for (const p of TIPOS[m.tipo].puertos) if (PUERTO[p]) { const q = posPuerto(m, p); cartel(g, tr(PUERTO[p]), q.x + (filaPuerto(m, p) === 1 ? 50 : 20), q.y + [-25, 0, 25][filaPuerto(m, p)], { px: 13 }); }
  }
  if (quitando) { const { x: a, y: b } = quitando.en; g.fillStyle = "#171513"; g.fillRect(a - 32, b - 30, 64, 11); g.fillStyle = "#ff7a62"; g.fillRect(a - 30, b - 28, 60 * Math.min(1, quitando.t / .4), 7); }
  if (enMano && mouse.x !== -99999 && !sobreMaquina(mouse.x, mouse.y) && !puertoCerca()) { const [a, b] = casilla(), ok = entra(a, b); g.globalAlpha = .65; dibujarMaquina(g, herramienta, a * T, b * T, tiempo, false); g.globalAlpha = 1; g.fillStyle = ok ? "rgba(124,207,91,.28)" : "rgba(255,80,50,.4)"; g.fillRect(a * T, b * T, 96, 96); }
  const izquierda = -x / k + 8, derecha = (vista.ancho - x) / k - 8, seVe = (a) => a > izquierda && a < derecha;
  for (const f of flotantes) { g.globalAlpha = Math.min(1, (2.4 - f.t) * 2); cartel(g, f.texto, seVe(f.x) ? limitar(f.x, izquierda + 130, derecha - 130) : f.x, f.y - f.t * 13, { color: f.color, px: 16 }); g.globalAlpha = 1; }
  const e = Math.min(2, Math.max(1, .8 / k));
  for (const [id, o] of Object.entries(globos)) { const m = buscar(id); if (!seVe((m.x + 1.5) * T)) continue; g.globalAlpha = Math.min(1, (5 - o.t) * 2); globo(g, o.texto, (m.x + 1.5) * T, m.y * T + 126, { color: id === "entrada" ? "#f0d9ab" : "#c9ecb4", izquierda, derecha, titulo: o.titulo, e }); g.globalAlpha = 1; }
}
function perilla(x, y, d, viva, e) {
  g.save(); g.translate(x, y); g.rotate(d * Math.PI / 2); g.scale(e, e); g.fillStyle = "#241a0c"; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.fillStyle = viva ? "#ffa024" : "#8d867a"; g.beginPath(); g.arc(0, 0, 10.5, 0, 7); g.fill();
  g.strokeStyle = "#241a0c"; g.lineWidth = 3; g.beginPath(); g.moveTo(-2.5, -5); g.lineTo(3, 0); g.lineTo(-2.5, 5); g.stroke(); g.restore();
}
function anillo(p) { g.strokeStyle = "#ffa024"; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, 21, 0, 7); g.stroke(); }
const casilla = () => [Math.round(mouse.x / T - 1.5), Math.round(mouse.y / T - 1.5)];

let antes = performance.now();
function simular() {
  const ahora = performance.now(); let dt = Math.min(2, (ahora - antes) / 1000); antes = ahora;
  for (; dt > 0; dt -= .05) {
    const p = Math.min(.05, dt); seguirQuitando(p); caminar(p);
    if (pausa) continue; // en pausa se puede mirar todo, y los carteles quedan quietos para leerlos
    tiempo += p; if (corrida) avanzar(p * velocidad);
    flotantes = flotantes.filter((f) => (f.t += p) < 2.4); for (const id in globos) if ((globos[id].t += p) >= 5) delete globos[id];
  }
  pintarDecision(); vigilar();
}
let ultimoCuadro = 0;
function cuadro(t) {
  requestAnimationFrame(cuadro);
  if (t - ultimoCuadro < 24) return; // hasta unos 40 cuadros por segundo: alcanza y no calienta la compu
  ultimoCuadro = t; simular(); dibujar();
}
// Con la pestaña oculta el navegador no dibuja, pero la fábrica sigue andando.
setInterval(() => { if (performance.now() - antes > 300) simular(); }, 250);

/* ---------- Mouse, dedo y teclado ---------- */
let ultimoPuntero = null;
function ubicar(e) { ultimoPuntero = { clientX: e.clientX, clientY: e.clientY }; const r = lienzo.getBoundingClientRect(); mouse = { x: (e.clientX - r.left - vista.x) / vista.k, y: (e.clientY - r.top - vista.y) / vista.k }; }
// Lo que se puede agarrar para tender: la flecha de una salida o la punta de una cinta, lo que esté más cerca.
function puertoCerca() {
  let mejor = null, cerca = Math.max(19, 20 / vista.k);
  const ver = (x, y, que, alcance = cerca) => { const d = Math.hypot(x - mouse.x, y - mouse.y); if (d < alcance && d < cerca) { cerca = d; mejor = que; } };
  for (const m of maquinas) for (const p of TIPOS[m.tipo].puertos) { const q = posPuerto(m, p); ver(q.x + 4, q.y, { m, puerto: p }); }
  for (const c of cintas) if (c.casillas.length > 1) { const [a, b] = c.casillas.at(-1); ver((a + .5) * T, (b + .5) * T, { m: buscar(c.desde), puerto: c.puerto, cinta: c }, c.hasta ? 16 : undefined); }
  return mejor;
}
function mensajeCerca() { for (const c of cintas) for (const m of c.lleva ?? []) { const p = en(c.via, m.d); if (Math.hypot(p.x - mouse.x, p.y - mouse.y) < 24) return m; } }
const cintaCerca = () => cintas.find((c) => c.via.puntos.some((q) => Math.hypot(q.x - mouse.x, q.y - mouse.y) < 14));
// Clic derecho sostenido: quita lo que está debajo, igual que picar en Factorio.
let quitando = null;
function empezarAQuitar() {
  if (conectando) { conectando = null; return; }
  const m = sobreMaquina(mouse.x, mouse.y), x = m ?? cintaCerca();
  if (!x) return tomar(null);
  if (corrida) return avisar("Detén la fábrica para quitar objetos.");
  if (m && !TIPOS[m.tipo].min) return avisar("La Entrada y el Camión no se pueden quitar.");
  sinCartel(); elegir(x); quitando = { x, t: 0, en: { ...mouse } };
}
function seguirQuitando(p) {
  if (!quitando) return;
  if (Math.hypot(mouse.x - quitando.en.x, mouse.y - quitando.en.y) > 40) { quitando = null; return; }
  if ((quitando.t += p) >= .4) { quitando = null; encima = null; borrarElegida(); }
}
// Arrastrar el terreno lo desplaza. Con dos dedos, además, acerca y aleja.
let paneo = null; const dedos = new Map();
function pellizcar() {
  const [a, b] = [...dedos.values()], r = lienzo.getBoundingClientRect(), ahora = { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top, l: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
  if (paneo?.l) { mover(paneo.x - ahora.x, paneo.y - ahora.y); acercar(ahora.l / paneo.l, ahora.x, ahora.y); }
  paneo = ahora;
}
lienzo.addEventListener("wheel", (e) => {
  e.preventDefault(); if (modo === "menu") return; ubicar(e);
  const r = lienzo.getBoundingClientRect(), paso = e.deltaY * (e.deltaMode ? 30 : 1); // algunos mouse miden en renglones
  acercar(Math.exp(-limitar(paso, -150, 150) * (e.ctrlKey ? .01 : .0016)), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
let porAbrir = null; // máquina tocada: si no la arrastran, se abre su ventana
lienzo.onpointerdown = (e) => {
  porAbrir = null; sinCartel();
  if (modo === "menu") return; ubicar(e);
  if (e.pointerType === "touch") {
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dedos.size === 2) { if (arrastre?.movio) cambio(); arrastre = conectando = paneo = null; lienzo.setPointerCapture(e.pointerId); return pellizcar(); }
    if (dedos.size > 2) return;
  }
  if (e.button === 1) { e.preventDefault(); lienzo.setPointerCapture(e.pointerId); paneo = { x: e.clientX, y: e.clientY }; return; }
  if (e.button === 2) { lienzo.setPointerCapture(e.pointerId); return empezarAQuitar(); }
  if (e.button) return; lienzo.setPointerCapture(e.pointerId);
  if (corrida) { const m = sobreMaquina(mouse.x, mouse.y); const s = mensajeCerca(); if (!s) porAbrir = m; if (!s && !m) paneo = { x: e.clientX, y: e.clientY }; return elegir(s ?? null); }
  // Con una máquina en la mano, tocar otra máquina o una flecha sigue funcionando.
  const p = puertoCerca(), m = sobreMaquina(mouse.x, mouse.y);
  if (herramienta && !p && !m) {
    const [x, y] = casilla();
    if (!entra(x, y)) return avisar("No hay espacio. Deja una casilla libre alrededor de cada máquina.");
    maquinas.push({ id: `${herramienta}${numero++}`, tipo: herramienta, x, y, clase: herramienta === "buscador" ? claseEnMano : undefined }); if (e.pointerType !== "mouse") herramienta = null; sonar("poner"); return cambio();
  }
  if (herramienta) tomar(null);
  if (conectando) { tender(); return soltarCinta(); }
  if (p) { elegir(p.cinta ?? null); return agarrar(p); }
  if (m) { elegir(m); porAbrir = m; arrastre = { m, dx: mouse.x - m.x * T, dy: mouse.y - m.y * T, x: mouse.x, y: mouse.y, cintas: cintas.map(plana) }; return; }
  elegir(cintaCerca() ?? null); paneo = { x: e.clientX, y: e.clientY };
};
lienzo.onclick = (e) => { const m = porAbrir; porAbrir = null; if (m) e.altKey ? (elegir(null), abrirEnciclopedia(m.tipo)) : abrirVentana(m); };
let encima = null;
function mirar(e) {
  const m = modo !== "menu" && e.pointerType === "mouse" && !e.buttons && !herramienta && !conectando && !mensajeCerca() && sobreMaquina(mouse.x, mouse.y) || null;
  if (m === encima) return; encima = m; sinCartel();
  if (m) mostrarCartel(() => { const r = lienzo.getBoundingClientRect(), x = r.left + vista.x + m.x * T * vista.k, l = 96 * vista.k; return { left: x, right: x + l, width: l, top: r.top + vista.y + m.y * T * vista.k }; }, m.tipo, { clase: m.clase, estado: () => estadoDe(m), pie: m.clase ? "Clic para elegir qué busca" : "Clic para abrir" }, 350);
}
lienzo.onpointermove = (e) => {
  ubicar(e);
  if (dedos.has(e.pointerId)) dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (dedos.size > 1) return pellizcar();
  if (paneo) {
    const dx = paneo.x - e.clientX, dy = paneo.y - e.clientY; if (!paneo.movio && Math.hypot(dx, dy) < 5) return;
    mover(dx, dy); paneo = { x: e.clientX, y: e.clientY, movio: true }; lienzo.style.cursor = "grabbing"; return;
  }
  mirar(e);
  if (arrastre) {
    if (!arrastre.movio && Math.hypot(mouse.x - arrastre.x, mouse.y - arrastre.y) < 8) return;
    arrastre.movio = true; porAbrir = null; const x = Math.round((mouse.x - arrastre.dx) / T), y = Math.round((mouse.y - arrastre.dy) / T), m = arrastre.m;
    if ((x !== m.x || y !== m.y) && entra(x, y, m)) { m.x = x; m.y = y; cintas = arrastre.cintas.map(plana); rutear(); } // siempre desde el trazado original: pasar por encima de una cinta no la deforma
  }
  if (conectando) tender();
  lienzo.style.cursor = herramienta || conectando ? "crosshair" : (corrida ? mensajeCerca() : puertoCerca()) || sobreMaquina(mouse.x, mouse.y) ? "pointer" : "default";
};
lienzo.onpointerup = (e) => {
  if (dedos.delete(e.pointerId) && dedos.size) { paneo = null; return; }
  if (paneo) { paneo = null; lienzo.style.cursor = "default"; return; }
  if (e.button === 2) { quitando = null; return; }
  ubicar(e); if (arrastre?.movio) cambio(); arrastre = null;
  // Arrastrar y soltar, o tocar la flecha y después la máquina: las dos formas sirven.
  if (!conectando) return;
  tender(); if (conectando.lejos) soltarCinta(); else if (conectando.cinta) conectando = null; else conectando.movio = false; // un toque en la flecha espera el segundo toque
};
lienzo.onpointercancel = (e) => { dedos.delete(e.pointerId); paneo = quitando = arrastre = conectando = null; };
lienzo.onpointerleave = () => { encima = null; sinCartel(); if (!conectando && !arrastre) mouse = { x: -99999, y: -99999 }; };
lienzo.oncontextmenu = (e) => e.preventDefault();
addEventListener("keydown", (e) => {
  if ($("ajustes").open || $("condiciones").open || e.target.matches("input, select, textarea") || e.altKey) return;
  const tecla = e.key.toLowerCase(), ventana = [$("ventana"), $("enciclopedia")].find((d) => d.open);
  if (e.ctrlKey || e.metaKey) { if (!ventana && modo !== "menu" && (tecla === "z" || tecla === "y")) { e.preventDefault(); deshacer(tecla === "y" || e.shiftKey); } return; }
  const n = "123456789".indexOf(e.key);
  // El espacio pausa, aunque el último botón tocado siga enfocado. Adentro de un panel, elige el botón como siempre.
  if (e.key === " " && modo !== "menu" && !ventana && !e.target.closest?.(".panel")) { e.preventDefault(); if (!e.repeat && corrida) ponerTiempo(pausa ? velocidad : 0); return; }
  if (tecla === "e") return ventana ? ventana.close() : abrirEnciclopedia();
  if (modo === "menu") return;
  if (ventana === $("ventana")) { if (e.key === "Delete") borrarElegida(); return; }
  if (ventana) { if (n >= 0) ponerEnCasilla(n); return; }
  if (FLECHAS[tecla]) { e.preventDefault(); return apretadas.add(tecla); }
  if (tecla === "c") return centrar();
  if (e.key === "Escape") { tomar(null); $("resultado").hidden = $("aviso-ia").hidden = true; }
  else if (tecla === "q") { const m = herramienta ? null : sobreMaquina(mouse.x, mouse.y); tomar(m?.tipo, m?.clase); }
  else if (e.key === "Delete" || e.key === "Backspace") borrarElegida();
  else if (n >= 0) tomar(opciones.barra[n] === herramienta ? null : opciones.barra[n]);
});

addEventListener("keyup", (e) => { apretadas.delete(e.key.toLowerCase()); if (e.key === " " && modo !== "menu" && e.target.matches?.("footer button, header button, #camara button")) e.preventDefault(); }); addEventListener("blur", () => apretadas.clear());
$("acercar").onclick = () => acercar(1.3); $("alejar").onclick = () => acercar(1 / 1.3); $("centrar").onclick = centrar;

/* ---------- Barra rápida y máquina en la mano ---------- */
const puedeTomar = (tipo) => modo !== "menu" && !corrida && actual().maquinas.includes(tipo);
let claseEnMano = "pedidos"; // al copiar un Buscador con la Q, se copia también lo que busca
function tomar(tipo, clase = "pedidos") { herramienta = puedeTomar(tipo) ? tipo : null; claseEnMano = clase; conectando = null; encima = null; sinCartel(); elegir(null); actualizar(); }
function pintarBarra() {
  $("barra").replaceChildren(...opciones.barra.map((tipo, i) => {
    const b = h("button", { type: "button" }, h("kbd", { textContent: i + 1 }), tipo && icono(tipo, 36)); b.dataset.tipo = tipo ?? "";
    if (!tipo) return b;
    b.setAttribute("aria-label", nombre(tipo)); b.onclick = () => tomar(herramienta === tipo ? null : tipo);
    const mostrar = (demora) => mostrarCartel(() => b.getBoundingClientRect(), tipo, { completo: true, pie: corrida ? "Detén la fábrica para usarla" : tr("Clic o tecla {} para tomarla", i + 1) }, demora);
    b.onpointerenter = (e) => { if (e.pointerType === "mouse") mostrar(120); }; b.onpointerleave = b.onblur = sinCartel; b.onfocus = () => { if (b.matches(":focus-visible")) mostrar(0); };
    return b;
  }));
}
// Como en Factorio: con la ventana abierta, un número manda lo que estás mirando a esa casilla.
function ponerEnCasilla(n) {
  const tipo = mirando(), b = opciones.barra, i = b.indexOf(tipo); if (i < 0 || !actual().maquinas.includes(tipo)) return;
  [b[i], b[n]] = [b[n], b[i]]; localStorage.setItem("fabrica-ajustes", JSON.stringify(opciones)); sonar("poner"); pintarBarra(); actualizar();
}

/* ---------- Menú de inicio ---------- */
const PLANTA = { maquinas: [["entrada", 1, 6], ["salida", 30, 6], ["clasificador", 12, 5], ["buscador", 14, 10], ["caja", 20, 10], ["redactor", 24, 5]], cintas: [["entrada", "sale", "clasificador"], ["clasificador", "consulta", "redactor"], ["clasificador", "reclamo", "buscador"], ["buscador", "sale", "caja"], ["caja", "sale", "redactor"], ["redactor", "sale", "salida"]] };
const muestrario = () => [0, 1, 0, 1, 1, 0].map((r) => ({ reclamo: r, texto: "", ficha: {}, resultados: [], tokens: 0 }));
// En el menú no se llama a ningún servidor: cada mensaje ya trae escrito lo que le va a pasar.
const guion = (m) => [["clasificador", { tipo: m.reclamo ? "reclamo" : "consulta", puerto: m.reclamo ? "reclamo" : "consulta" }], ...(m.reclamo ? [["buscador", { pedido: { producto: "", precio: 0 }, puerto: "sale" }], ["caja", { reembolsado: true, puerto: "sale" }]] : []), ["redactor", { respuesta: "ok", puerto: "sale" }]].map(([maquina, cambios]) => ({ maquina, cambios }));

function pintarMenu() {
  let p = 0; try { p = JSON.parse(localStorage.getItem("fabrica"))?.pasados ?? 0; } catch { /* partida dañada: empieza de cero */ }
  $("jugar").lastChild.textContent = p >= 3 ? tr("3 niveles completados. Usa IA real.") : p ? tr("Continuar en el nivel {}. Usa IA real.", p + 1) : tr("Tres niveles para aprender jugando. Usa IA real.");
}
function irAlMenu() {
  detener(); modo = "menu"; document.body.classList.add("en-menu"); $("resultado").hidden = $("codigo").hidden = true; $("ver-codigo").setAttribute("aria-pressed", false);
  herramienta = conectando = arrastre = null; velocidad = 1; ultimos = [];
  maquinas = PLANTA.maquinas.map(([tipo, x, y]) => ({ id: tipo, tipo, x, y })); cintas = PLANTA.cintas.map(([desde, puerto, hasta]) => ({ desde, puerto, hasta, lleva: [] })); rutear();
  corrida = { control: new AbortController(), muestra: true, porSalir: muestrario(), todos: [], reloj: 9, fin: 0 };
  centrar(); pintarMenu(); actualizar();
}
function entrar(cual) {
  detener(); modo = cual; document.body.classList.remove("en-menu"); ultimos = []; herramienta = null; velocidad = opciones.velocidad; $("mensaje").value = "";
  cargar(); centrar(); actualizar(); avisarIA();
}
// Cada vez que se entra a una pantalla con IA real, salvo que se haya pedido no verlo más.
function avisarIA() { $("aviso-ia-no").checked = false; $("aviso-ia").hidden = !opciones.avisarIA || modo === "menu" || simulada(); }
$("jugar-sin-ia").onclick = () => { conIA = false; entrar("campaña"); };
$("jugar").onclick = () => pedirIA("campaña");
for (const b of $("tipo-ia").children) b.onclick = () => { if (b.dataset.real) return iaSandbox || pedirIA("sandbox"); iaSandbox = false; ultimos = []; actualizar(); };
// La IA real gasta dinero de quien juega: primero acepta las condiciones y después, si le falta, conecta la suya.
const CONDICIONES = 2; // subirlo si cambian: se vuelven a pedir
let destinoIA = null; // adónde seguir cuando termine de conectarla
async function pedirIA(destino) {
  const c = await clave().catch(() => null), faltaLeerlas = opciones.condiciones !== CONDICIONES;
  if (faltaLeerlas) {
    if (!(await leerCondiciones(c))) return;
    opciones.condiciones = CONDICIONES; localStorage.setItem("fabrica-ajustes", JSON.stringify(opciones));
  }
  if (c?.lugar !== "falta") return usarIA(destino, faltaLeerlas);
  destinoIA = destino; await abrirAjustes(); $("seccion-clave").scrollIntoView(); if (guardada?.llavero) avisoClave("Conecta tu IA. Al cerrar Ajustes, sigues donde estabas.", true);
}
function usarIA(destino, recienLeidas = false) {
  if (destino === "campaña") { conIA = true; entrar(destino); }
  else {
    if (modo !== "sandbox") entrar("sandbox");
    iaSandbox = true; ultimos = []; $("cantidad").value = 1; actualizar(); avisarIA(); // de a uno, para no gastar de más sin querer
  }
  if (recienLeidas) $("aviso-ia").hidden = true; // acaba de leer lo mismo, completo
}
function leerCondiciones(c, soloLeer = false) {
  const d = $("condiciones"), lista = c && c.lugar !== "falta", enlace = lista && PROVEEDOR[c.proveedor][2];
  $("condiciones-proveedor").replaceChildren(...(enlace ? [tr("También rigen las de tu proveedor:") + " ", h("a", { href: enlace, target: "_blank", rel: "noopener noreferrer", textContent: PROVEEDOR[c.proveedor][0] }), "."] : [tr("También rigen las de tu proveedor.")]));
  $("condiciones-estado").textContent = lista ? tr("Conectada a {}, modelo {}.", PROVEEDOR[c.proveedor][0] ?? new URL(c.url).host, c.modelo) : tr("No hay ninguna IA conectada.");
  $("titulo-condiciones").textContent = tr(soloLeer ? "Qué significa usar IA real" : "Antes de usar IA real");
  $("condiciones-apagar").hidden = !soloLeer || modo === "menu" || simulada();
  $("condiciones-si").hidden = soloLeer; $("condiciones-si").textContent = tr(lista ? "Aceptar y usar IA real" : "Aceptar y conectar mi IA"); $("condiciones-no").textContent = tr(soloLeer ? "Cerrar" : "Cancelar");
  return new Promise((listo) => { d.returnValue = ""; d.onclose = () => listo(d.returnValue === "si"); d.showModal(); d.scrollTop = 0; });
}
$("condiciones-si").onclick = () => $("condiciones").close("si"); $("condiciones-no").onclick = () => $("condiciones").close("no");
$("ver-condiciones").onclick = () => leerCondiciones(guardada, true);
// Pasa a la simulada sin salir de donde estás. La conexión queda guardada: se borra en Ajustes.
$("condiciones-apagar").onclick = () => { $("condiciones").close("no"); detener(); if (modo === "sandbox") iaSandbox = false; else conIA = false; ultimos = []; avisar("IA real desactivada. Ahora usas IA simulada, sin costo."); };
$("aviso-ia-no").onchange = (e) => { opciones.avisarIA = !e.target.checked; localStorage.setItem("fabrica-ajustes", JSON.stringify(opciones)); aplicar(); };
$("aviso-ia-cerrar").onclick = $("aviso-ia-ok").onclick = $("aviso-ia").onanimationend = () => { $("aviso-ia").hidden = true; };
$("aviso-ia-mas").onclick = async () => { $("aviso-ia").hidden = true; leerCondiciones(await clave().catch(() => null), true); };
$("sandbox").onclick = () => entrar("sandbox");
$("ir-menu").onclick = irAlMenu;
for (const b of document.querySelectorAll(".abrir-enciclopedia")) b.onclick = () => abrirEnciclopedia();
prepararEnciclopedia((tipo) => {
  const desde = NIVELES.findIndex((n) => n.maquinas.includes(tipo));
  return { aparece: desde >= 0 && (NIVELES[desde].libre ? tr("Modo libre") : tr("Nivel {}", desde + 1)), poner: modo !== "menu" && !corrida && actual().maquinas.includes(tipo) && (() => tomar(tipo)), bloqueada: modo !== "menu" && desde >= 0 && !actual().maquinas.includes(tipo), enMenu: modo === "menu" };
});
hacerArrastrables(document.querySelectorAll(".panel, dialog"));
for (const d of [$("ventana"), $("enciclopedia")]) { d.onclick = (e) => { if (e.target === d || e.target.closest(".cerrar")) d.close(); }; }
$("ventana").onclose = () => { abierta = null; if (elegida?.tipo) elegir(null); };
$("v-quitar").onclick = () => borrarElegida();
$("v-mas").onclick = () => { const t = abierta.tipo; $("ventana").close(); abrirEnciclopedia(t); };
addEventListener("click", (e) => { if (e.target.closest?.("button")) sonar("boton"); });

/* ---------- Ajustes ---------- */
const BARRA = Array.from({ length: 9 }, (_, i) => TODAS[i] ?? null);
const opciones = { barra: BARRA, volumen: 40, velocidad: 1, avisarIA: true, tamano: matchMedia("(min-width: 901px)").matches ? .85 : 1, calma: matchMedia("(prefers-reduced-motion: reduce)").matches, idioma: navigator.language.startsWith("es") ? "es" : "en" };
try { Object.assign(opciones, JSON.parse(localStorage.getItem("fabrica-ajustes")?.replace(/"trituradora(\d*)"/g, '"papelera$1"') ?? null)); } catch { /* se usan los de fábrica */ }
for (const t of TODAS) if (!opciones.barra.includes(t) && opciones.barra.includes(null)) opciones.barra[opciones.barra.indexOf(null)] = t; // máquinas nuevas
if (opciones.barra.length !== 9 || !TODAS.every((t) => opciones.barra.includes(t))) opciones.barra = [...BARRA];
if (opciones.grande) opciones.tamano = 1.18; delete opciones.grande; // así se guardaba antes
if (![...$("tamano").options].some((o) => Number(o.value) === opciones.tamano)) opciones.tamano = 1;
if (!IDIOMAS.includes(opciones.idioma)) opciones.idioma = "es";
ponerIdioma(opciones.idioma);
function aplicar() {
  ponerVolumen(opciones.volumen / 100); document.body.style.setProperty("--z", opciones.tamano); medir();
  $("volumen").value = opciones.volumen; $("velocidad-inicial").value = opciones.velocidad; $("tamano").value = opciones.tamano; $("calma").checked = opciones.calma; $("avisar-ia").checked = opciones.avisarIA;
}
for (const [id, leer] of Object.entries({ volumen: (e) => ["volumen", Number(e.value)], "velocidad-inicial": (e) => ["velocidad", Number(e.value)], tamano: (e) => ["tamano", Number(e.value)], calma: (e) => ["calma", e.checked], "avisar-ia": (e) => ["avisarIA", e.checked] }))
  $(id).onchange = (e) => { const [k, v] = leer(e.target); opciones[k] = v; localStorage.setItem("fabrica-ajustes", JSON.stringify(opciones)); aplicar(); if (k === "volumen") sonar("bien"); };
$("completa").onchange = (e) => (e.target.checked ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => { e.target.checked = !!document.fullscreenElement; });
document.addEventListener("fullscreenchange", () => ($("completa").checked = !!document.fullscreenElement));

async function clave(metodo = "GET", ruta = "", cuerpo) {
  const r = await fetch(`/api/clave${ruta}`, { method: metodo, headers: cuerpo ? { "Content-Type": "application/json" } : {}, body: cuerpo && JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(tr(j.detail ?? "El servidor no respondió bien"));
  return j;
}
function avisoClave(t, bien = false) { const a = $("clave-aviso"); a.textContent = tr(t); a.hidden = !t; a.className = bien ? "bien" : ""; }
const PROVEEDOR = { openai: ["OpenAI", "https://platform.openai.com/api-keys", "https://openai.com/policies/"], anthropic: ["Anthropic", "https://platform.claude.com/settings/keys", "https://www.anthropic.com/legal/commercial-terms"], google: ["Google", "https://aistudio.google.com/apikey", "https://ai.google.dev/gemini-api/terms"], openrouter: ["OpenRouter", "https://openrouter.ai/settings/keys", "https://openrouter.ai/terms"], otro: [] };
let guardada = null; // lo último que dijo el servidor: dónde está la clave y con qué IA. Nunca la clave
function pintarClave(c) {
  guardada = c; if (c.lugar === "falta" && iaSandbox) { iaSandbox = false; actualizar(); }
  const e = $("clave-estado"); e.className = c.lugar;
  const ia = c.proveedor && tr("Conectada a {}, modelo {}.", PROVEEDOR[c.proveedor][0] ?? new URL(c.url).host, c.modelo);
  e.textContent = { llavero: () => `${ia} ${tr("La clave está cifrada en {}.", tr(c.llavero))}`, archivo: () => `${ia} ${tr("La clave está en el archivo .env, sin cifrar.")}`, falta: () => tr("No hay ninguna IA conectada.") }[c.lugar]();
  $("ia-proveedor").value = c.proveedor ?? "openai"; $("ia-url").value = c.proveedor === "otro" ? c.url : ""; pintarProveedor();
  $("clave-form").hidden = $("ia-entrar").hidden = !c.llavero; $("clave-mover").hidden = !(c.llavero && c.lugar === "archivo"); $("clave-borrar").hidden = c.lugar === "falta"; desarmar();
  if (!c.llavero) avisoClave("Esta computadora no tiene un llavero cifrado, así que el juego no guarda claves.");
}
function pintarProveedor() {
  const id = $("ia-proveedor").value, otro = id === "otro", misma = guardada?.proveedor === id, recomendado = guardada?.recomendados[id] ?? "";
  $("ia-otro").hidden = !otro; $("ia-url").required = $("ia-modelo").required = otro; $("ia-donde").hidden = $("ia-recomendado").hidden = otro;
  if (!otro) $("ia-enlace").href = PROVEEDOR[id][1];
  $("ia-modelo").value = misma && guardada.modelo !== recomendado ? guardada.modelo : ""; $("ia-modelo").placeholder = recomendado;
  $("clave-nueva").placeholder = misma ? tr("Vacía: se mantiene la actual") : "";
}
$("ia-proveedor").onchange = () => { avisoClave(""); pintarProveedor(); };
async function conClave(accion, exito) {
  avisoClave(""); const bs = $("seccion-clave").querySelectorAll("button"); bs.forEach((b) => (b.disabled = true));
  try { pintarClave(await accion()); avisoClave(exito, true); } catch (e) { avisoClave(e instanceof TypeError ? "No hay conexión con el servidor del juego." : e.message); } finally { bs.forEach((b) => (b.disabled = false)); }
}
$("clave-form").onsubmit = (e) => {
  e.preventDefault(); const campo = $("clave-nueva"), valor = campo.value; campo.value = ""; // no queda en la página
  conClave(() => clave("POST", "", { proveedor: $("ia-proveedor").value, url: $("ia-url").value, modelo: $("ia-modelo").value, clave: valor }), "Conexión comprobada y guardada.");
};
$("clave-mover").onclick = () => conClave(() => clave("POST", "/mover"), "Clave guardada en el llavero y eliminada del archivo .env.");
// Lo que no se puede deshacer pide un segundo toque.
const armados = new Map();
function confirmar(b, pregunta, accion, hace = () => true) { b.onclick = () => { if (armados.has(b) || !hace()) { desarmar(); accion(); } else { desarmar(); armados.set(b, b.textContent); b.textContent = tr(pregunta); b.classList.add("peligro"); } }; }
function desarmar() { for (const [b, t] of armados) { b.textContent = t; b.classList.remove("peligro"); } armados.clear(); }
confirmar($("clave-borrar"), "¿Confirmar?", () => conClave(() => clave("DELETE"), "Clave borrada de esta computadora."));
confirmar($("borrar-progreso"), "¿Confirmar? No se puede deshacer", () => { localStorage.removeItem("fabrica"); localStorage.removeItem("fabrica-sandbox"); irAlMenu(); $("borrar-progreso").textContent = tr("Progreso borrado"); });
// Iniciar sesión saca al navegador del juego y lo trae de vuelta con ?conexion=…
confirmar($("entrar-openrouter"), "Reemplazará tu IA actual. ¿Confirmar?", async () => {
  try { const { url } = await clave("POST", "/entrar"); if (destinoIA) sessionStorage.setItem("destino-ia", destinoIA); location.href = url; } catch (e) { avisoClave(e instanceof TypeError ? "No hay conexión con el servidor del juego." : e.message); }
}, () => guardada && guardada.lugar !== "falta");
const VUELTA = { lista: "Conexión lista. Ya puedes jugar con IA real.", sinsaldo: "Cuenta conectada, pero sin saldo. Agrega saldo en openrouter.ai para jugar.", cancelada: "Conexión cancelada.", vencida: "El inicio de sesión venció. Inténtalo de nuevo.", fallo: "No se pudo conectar con OpenRouter. Inténtalo de nuevo." };
async function volverDeOpenRouter() {
  const como = new URLSearchParams(location.search).get("conexion"); if (!Object.hasOwn(VUELTA, como ?? "")) return;
  const destino = sessionStorage.getItem("destino-ia"); sessionStorage.removeItem("destino-ia"); if (como === "lista") destinoIA = destino;
  history.replaceState(null, "", "/"); await abrirAjustes(); avisoClave(VUELTA[como], como === "lista"); $("seccion-clave").scrollIntoView();
}
async function abrirAjustes() { desarmar(); avisoClave(""); $("borrar-progreso").textContent = tr("Borrar niveles y sandbox"); $("ajustes").showModal(); try { pintarClave(await clave()); } catch { avisoClave("No hay conexión con el servidor del juego."); } }
$("abrir-ajustes").onclick = abrirAjustes; $("cerrar-ajustes").onclick = () => $("ajustes").close();
$("ajustes").onclose = () => { $("clave-nueva").value = ""; desarmar(); const destino = destinoIA; destinoIA = null; if (destino && guardada && guardada.lugar !== "falta") usarIA(destino); };

/* ---------- Idioma ---------- */
function cambiarIdioma(id) {
  desarmar(); opciones.idioma = id; localStorage.setItem("fabrica-ajustes", JSON.stringify(opciones)); ponerIdioma(id);
  pintarIdioma(); pintarBarra(); pintarMenu(); actualizar(); if (guardada) pintarClave(guardada); avisoClave("");
}
function pintarIdioma() { $("idioma").value = opciones.idioma; for (const b of $("idiomas").children) b.setAttribute("aria-pressed", b.dataset.idioma === opciones.idioma); }
for (const b of $("idiomas").children) b.onclick = () => cambiarIdioma(b.dataset.idioma);
$("idioma").onchange = (e) => cambiarIdioma(e.target.value);

/* ---------- Arranque ---------- */
pintarIdioma();
pintarBarra();
$("arrancar").onclick = () => (corrida ? detener() : arrancar());
$("propio").onsubmit = (e) => { e.preventDefault(); if (!corrida) arrancar(); };
function ponerTiempo(v) { pausa = !v && !!corrida; if (v) velocidad = v; pintarTiempo(); }
for (const b of $("tiempo").children) b.onclick = () => ponerTiempo(Number(b.dataset.v));
$("ver-codigo").onclick = () => { const p = $("codigo"); p.hidden = !p.hidden; $("ver-codigo").setAttribute("aria-pressed", !p.hidden); };
aplicar(); irAlMenu(); volverDeOpenRouter(); const medidor = new ResizeObserver(() => { medir(); dibujar(); }); medidor.observe(lienzo); medidor.observe(document.querySelector("footer")); medir(); document.fonts.ready.then(() => requestAnimationFrame(cuadro));
