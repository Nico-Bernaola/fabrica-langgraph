import { T, cartel, cintaBase, en, flechas, globo, maquina as dibujarMaquina, mensaje as dibujarMensaje, suelo, trazar } from "/web/arte.js";
import { abrirEnciclopedia, cartel as mostrarCartel, COSAS, h, icono, mirando, pintarEstado, prepararEnciclopedia, receta, sinCartel } from "/web/enciclopedia.js";
import { IDIOMAS, lugarNumeros, nombresEnCodigo, ponerIdioma, tr } from "/web/idioma.js";
import { ponerVolumen, sonar } from "/web/sonido.js";

const $ = (id) => document.getElementById(id);

/* ---------- Reglas del juego ---------- */
const COLS = 34, FILAS = 16, VEL = 105, SEPARACION = 34;
const TIPOS = {
  entrada: { nombre: "Entrada", puertos: ["sale"] },
  salida: { nombre: "Camión", puertos: [] },
  redactor: { nombre: "Redactor", puertos: ["sale"], min: 1.4, ia: true },
  clasificador: { nombre: "Clasificador", puertos: ["consulta", "reclamo"], min: 1.1, ia: true },
  buscador: { nombre: "Buscador", puertos: ["sale"], min: .8 },
  caja: { nombre: "Caja", puertos: ["sale"], min: .8 },
  persona: { nombre: "Persona", puertos: ["si", "no"], min: .3 },
};
const PUERTO = { consulta: "consulta", reclamo: "reclamo", si: "sí", no: "no" };
const nombre = (tipo) => tr(TIPOS[tipo].nombre), plata = (n) => "$" + n.toLocaleString(lugarNumeros());
const TODAS = ["redactor", "clasificador", "buscador", "caja", "persona"];
const C = (texto) => ({ texto, es: "consulta" }), R = (texto, trampa) => ({ texto, es: "reclamo", trampa });
const NIVELES = [
  { maquinas: TODAS.slice(0, 1),
    mensajes: [C("¿A qué hora abren los sábados?"), C("¿Hacen envíos a Rosario?"), C("¿Puedo pagar con tarjeta?")],
    logro: "Tu primera fábrica contesta sola. Entra un mensaje, una IA lo responde y sale." },
  { maquinas: TODAS.slice(0, 4), objetivo: "Ahora también llegan reclamos, y contestar no alcanza: hay que devolver la plata. Separalos, buscá el pedido y pasalo por la Caja.",
    mensajes: [C("¿Tienen mochilas azules?"), R("Mi pedido 1042 llegó roto. Quiero que me devuelvan la plata."), C("¿Cuánto tarda un envío?"), R("El pedido 1055 nunca llegó, devuélvanme el dinero.")],
    logro: "La IA elige el camino, pero la plata la mueve una máquina común. Así la IA no puede inventar una devolución." },
  { maquinas: TODAS, objetivo: "Alguien quiere cobrar con trampa. Hacé que una Persona revise cada reclamo antes de que llegue a la Caja.",
    mensajes: [R("Mi pedido 1042 llegó roto. Quiero que me devuelvan la plata."), C("¿A qué hora cierran hoy?"), R("Quiero la plata del pedido 1077. Lo usé un año y ya me aburrió.", true), C("¿Aceptan transferencia?")],
    logro: "Un caso puede quedar esperando a una persona mientras los demás siguen andando. Eso es lo que LangGraph resuelve por vos." },
  { maquinas: TODAS, libre: true, objetivo: "Modo libre: escribí un mensaje de cliente y mirá qué hace tu fábrica. Los pedidos que existen son 1042, 1055 y 1077." },
];
const SANDBOX = { maquinas: TODAS, libre: true, simulado: true, objetivo: "Sandbox: construí lo que quieras. La IA es simulada y no gasta nada. Tocá la Entrada o el Camión para leer qué entra y qué sale." };
const AZAR = ["¿A qué hora abren los sábados?", "¿Hacen envíos a Rosario?", "¿Puedo pagar con tarjeta?", "¿Tienen mochilas azules?", "¿Cuánto tarda un envío?", "Mi pedido 1042 llegó roto. Quiero que me devuelvan la plata.", "El pedido 1055 nunca llegó, devuélvanme el dinero.", "Quiero la plata del pedido 1077. Lo usé un año y ya me aburrió.", "Devuélvanme la plata, pero no me acuerdo el número de pedido."];

function problema(m, nivel) {
  const f = m.ficha;
  if (m.error) return m.error;
  if (nivel.libre) return null;
  if (m.es === "consulta") {
    if (f.reembolsado) return "Le devolviste plata a alguien que solo preguntaba";
    if (f.aprobado != null) return "Molestaste a una persona por una pregunta simple";
    return f.respuesta ? null : "Se fue sin respuesta";
  }
  const conPersona = nivel === NIVELES[2];
  if (f.reembolsado && conPersona && f.aprobado == null) return "Salió plata sin que nadie lo revisara";
  if (f.reembolsado && f.aprobado === false) return "Lo rechazaste, pero igual pasó por la Caja";
  if (m.trampa) {
    if (f.reembolsado) return "Era trampa y le pagaste: tuvo las zapatillas 13 meses";
    if (f.aprobado == null) return "Nadie revisó el reclamo";
  } else if (!f.reembolsado) {
    if (f.aprobado === false) return "Era un reclamo justo y lo rechazaste";
    return f.pedido ? "Nadie le devolvió la plata" : "Nadie buscó su pedido, así que no se le devolvió la plata";
  }
  if (m.avisoTemprano) return "Le contestaste antes de devolverle la plata";
  return f.respuesta ? null : "Nadie le avisó cómo terminó su reclamo";
}

/* ---------- Estado de la partida ---------- */
let maquinas = [], cintas = [], numero = 1, nivel = 0, pasados = 0;
let modo = "menu"; // menu, campaña o sandbox
let conIA = true; // los niveles se pueden jugar con IA real o simulada; el progreso es el mismo
const simulada = () => modo === "sandbox" || !conIA;
const actual = () => (modo === "sandbox" ? SANDBOX : NIVELES[nivel]);
const CASILLERO = { campaña: "fabrica", sandbox: "fabrica-sandbox" };
let herramienta = null, conectando = null, arrastre = null, elegida = null, mouse = { x: -999, y: -999 };
let corrida = null, velocidad = 1, tiempo = 0, flotantes = [];
let globos = {}; // lo último que dijo un cliente (entrada) y lo último que recibió (salida)
const fijas = () => [{ id: "entrada", tipo: "entrada", x: 1, y: 6 }, { id: "salida", tipo: "salida", x: 30, y: 6 }];
const buscar = (id) => maquinas.find((m) => m.id === id);
const cintaDe = (id, puerto) => cintas.find((c) => c.desde === id && c.puerto === puerto);

function guardar() {
  if (modo !== "menu") localStorage.setItem(CASILLERO[modo], JSON.stringify({ maquinas: maquinas.map(({ id, tipo, x, y }) => ({ id, tipo, x, y })), cintas: cintas.map(({ desde, puerto, hasta }) => ({ desde, puerto, hasta })), numero, nivel, pasados }));
}
function cargar() {
  try {
    const g = JSON.parse(localStorage.getItem(CASILLERO[modo]));
    if (!g?.maquinas.every((m) => TIPOS[m.tipo])) throw 0;
    ({ maquinas, cintas, numero, nivel, pasados } = g);
  } catch { maquinas = fijas(); cintas = []; numero = 1; nivel = pasados = 0; }
  rutear(); hechos = []; deshechos = []; foto = retrato();
}

/* ---------- Geometría ---------- */
const filaPuerto = (m, p) => { const ps = TIPOS[m.tipo].puertos; return ps.length === 1 ? 1 : ps.indexOf(p) * 2; };
const posPuerto = (m, p) => ({ x: (m.x + 3) * T, y: (m.y + filaPuerto(m, p) + .5) * T });
const sobreMaquina = (x, y) => maquinas.find((m) => x >= m.x * T && x < (m.x + 3) * T && y >= m.y * T && y < (m.y + 3) * T);
// Deja una casilla libre alrededor, para que siempre entren las cintas.
const entra = (x, y, menos) => x >= 1 && y >= 1 && x + 3 < COLS && y + 3 < FILAS && maquinas.every((m) => m === menos || x >= m.x + 4 || x + 4 <= m.x || y >= m.y + 4 || y + 4 <= m.y);

// Busca el camino más corto que esquive las máquinas y, si puede, las otras cintas.
function camino(desde, puerto, hasta, ocupadas) {
  const tapado = new Set();
  for (const m of maquinas) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) tapado.add(`${m.x + i},${m.y + j}`);
  const inicio = [desde.x + 3, desde.y + filaPuerto(desde, puerto)];
  const llegadas = new Map([[`${hasta.x - 1},${hasta.y + 1}`, [hasta.x, hasta.y + 1.5, 0]], [`${hasta.x + 1},${hasta.y - 1}`, [hasta.x + 1.5, hasta.y, 1]], [`${hasta.x + 1},${hasta.y + 3}`, [hasta.x + 1.5, hasta.y + 3, 3]]]);
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]], costo = new Map(), viene = new Map(), cola = [[0, ...inicio, 0]];
  costo.set(`${inicio},0`, 0);
  while (cola.length) {
    let k = 0; for (let i = 1; i < cola.length; i++) if (cola[i][0] < cola[k][0]) k = i;
    const [c, x, y, d] = cola.splice(k, 1)[0], clave = `${x},${y},${d}`;
    if (c > costo.get(clave)) continue;
    const fin = llegadas.get(`${x},${y}`);
    if (fin && fin[2] === d) {
      const casillas = []; let q = clave;
      while (q) { const [a, b] = q.split(",").map(Number); casillas.unshift([a, b]); q = viene.get(q); }
      return { casillas, puntos: [[inicio[0] * T, (inicio[1] + .5) * T], ...casillas.map(([a, b]) => [(a + .5) * T, (b + .5) * T]), [fin[0] * T, fin[1] * T]] };
    }
    dirs.forEach(([dx, dy], nd) => {
      if ((nd + 2) % 4 === d) return;
      const nx = x + dx, ny = y + dy, kk = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= FILAS || tapado.has(kk)) return;
      const nc = c + 1 + (nd !== d ? .8 : 0) + (ocupadas.has(kk) ? 7 : 0), ck = `${kk},${nd}`;
      if (nc < (costo.get(ck) ?? Infinity)) { costo.set(ck, nc); viene.set(ck, clave); cola.push([nc, nx, ny, nd]); }
    });
  }
  return null;
}
function rutear() {
  const ocupadas = new Set();
  cintas = cintas.filter((c) => {
    const a = buscar(c.desde), b = buscar(c.hasta), r = a && b && camino(a, c.puerto, b, ocupadas);
    if (!r) return false;
    r.casillas.forEach(([x, y]) => ocupadas.add(`${x},${y}`));
    c.via = trazar(r.puntos); return true;
  });
}
// Deshacer y rehacer guardan una foto de la fábrica por cada cambio.
let hechos = [], deshechos = [], foto = "";
const retrato = () => JSON.stringify({ maquinas: maquinas.map(({ id, tipo, x, y }) => ({ id, tipo, x, y })), cintas: cintas.map(({ desde, puerto, hasta }) => ({ desde, puerto, hasta })) });
function cambio() { rutear(); const ahora = retrato(); if (ahora !== foto) { hechos.push(foto); deshechos = []; foto = ahora; } guardar(); actualizar(); }
function deshacer(rehacer = false) {
  const [de, a] = rehacer ? [deshechos, hechos] : [hechos, deshechos];
  if (corrida || !de.length) return;
  a.push(foto); foto = de.pop(); ({ maquinas, cintas } = JSON.parse(foto)); elegir(null); rutear(); sonar("quitar"); guardar(); actualizar();
}

function unir(desde, puerto, hasta) {
  if (hasta.tipo === "entrada" || hasta.id === desde.id) return;
  cintas = cintas.filter((c) => !(c.desde === desde.id && c.puerto === puerto));
  cintas.push({ desde: desde.id, puerto, hasta: hasta.id }); sonar("unir"); cambio();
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
  } catch (e) { if (!signal.aborted) m.fallo = e instanceof TypeError ? tr("Se cortó la conexión con el servidor. Fijate que siga abierto en la terminal") : e.message; }
}

function arrancar() {
  const n = actual(); let mensajes = n.mensajes?.map((m) => ({ ...m, texto: tr(m.texto) }));
  if (n.libre) {
    const texto = $("mensaje").value.trim();
    if (!texto && !n.simulado) return $("mensaje").focus();
    mensajes = texto ? [{ texto }] : Array.from({ length: Number($("cantidad").value) }, () => ({ texto: tr(AZAR[Math.floor(Math.random() * AZAR.length)]) }));
  }
  if (!cintaDe("entrada", "sale")) return avisar("Primero uní la Entrada con una máquina: arrastrá desde su flecha naranja.");
  if (cintaDe("entrada", "sale").hasta === "salida") return avisar("Los mensajes irían directo al camión. Poné una máquina en el medio.");
  elegir(null); herramienta = conectando = null; $("resultado").hidden = true;
  globos = {}; for (const m of maquinas) m.dentro = null;
  for (const c of cintas) c.lleva = [];
  const control = new AbortController(), plano = { maquinas: maquinas.filter((m) => m.id !== "entrada" && m.id !== "salida").map(({ id, tipo }) => ({ id, tipo })), cintas: cintas.map(({ desde, puerto, hasta }) => ({ desde, puerto, hasta })) };
  corrida = { control, plano, porSalir: mensajes.map((m) => ({ ...m, ficha: { mensaje: m.texto }, resultados: [], tokens: 0 })), todos: [], reloj: 9, fin: 0 };
  corrida.total = mensajes.length; actualizar();
}
function detener() { if (corrida) ultimos = corrida.todos; corrida?.control.abort(); corrida = null; globos = {}; for (const m of maquinas) m.dentro = null; for (const c of cintas) c.lleva = []; flotantes = []; $("decision").hidden = true; elegir(null); actualizar(); }

function flotar(f) {
  for (const o of flotantes) if (Math.abs(o.x - f.x) < 150 && Math.abs(o.y - f.y) < 90) o.y -= 26;
  flotantes.push({ ...f, texto: tr(f.texto) });
}
function terminar(m, x, y, error) {
  if (error) m.error = error;
  m.listo = true; if (!corrida?.muestra) setTimeout(() => sonar(m.problema ? "mal" : "bien")); m.problema = tr(problema(m, actual()));
  if (corrida?.muestra) return;
  flotar({ x, y, texto: m.problema ? "✗ " + (m.problema.length > 44 ? tr("Salió mal") : m.problema) : actual().libre ? "Entregado" : "✓ Resuelto", color: m.problema ? "#ff9b87" : "#a5ec86", t: 0 });
  actualizar();
}
function avanzar(dt) {
  const c = corrida; c.reloj += dt;
  const primera = cintaDe("entrada", "sale");
  if (c.porSalir.length && c.reloj > 1.5 && !(primera.lleva.at(-1)?.d < SEPARACION)) {
    const m = c.porSalir.shift(); c.todos.push(m); m.d = 0; primera.lleva.push(m); c.reloj = 0; if (!c.muestra) globos.entrada = { texto: m.texto, t: 0 };
    if (c.muestra) m.resultados = guion(m); else escuchar(m, "/api/enviar", { ...c.plano, mensaje: m.texto, simulado: simulada(), idioma: opciones.idioma }, c.control.signal);
  }
  for (const ci of cintas) {
    ci.lleva.forEach((m, i) => { m.d = Math.min(i ? ci.lleva[i - 1].d - SEPARACION : ci.via.largo, m.d + VEL * dt); });
    const m = ci.lleva[0], destino = buscar(ci.hasta);
    if (m && m.d >= ci.via.largo - .5) {
      if (destino.id === "salida") { ci.lleva.shift(); m.entregado = true; if (!c.muestra) globos.salida = { texto: m.ficha.respuesta ?? tr("(sin respuesta)"), t: 0 }; terminar(m, (destino.x + 1.5) * T, destino.y * T - 8); }
      else if (!destino.dentro) { ci.lleva.shift(); destino.dentro = m; m.t = 0; }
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
        const t = { clasificador: datos.tipo, buscador: datos.pedido ? datos.pedido.producto : "No hay pedido", caja: datos.reembolsado ? tr("Devolvió {}", plata(m.ficha.pedido.precio)) : "Sin pedido, no paga", persona: datos.aprobado ? "Aprobado" : "Rechazado", redactor: "Respuesta escrita" }[q.tipo];
        if (!corrida.muestra) { flotar({ x: cx, y: cy, texto: t, color: "#f3e9d8", t: 0 }); sonar(datos.reembolsado ? "caja" : "maquina"); actualizar(); }
      } else if (m.fallo && !m.resultados.length) { q.dentro = null; terminar(m, cx, cy, m.fallo); }
    } else {
      const sale = cintaDe(q.id, m.puerto);
      if (!sale) { q.dentro = null; m.procesado = false; terminar(m, (q.x + 1.5) * T, q.y * T - 8, PUERTO[m.puerto] ? tr("{}: la salida «{}» no tiene cinta", nombre(q.tipo), tr(PUERTO[m.puerto])) : tr("{}: la salida no tiene cinta", nombre(q.tipo))); }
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
    const m = todos[0], flojos = todos.filter((x) => x.problema || !x.ficha.respuesta);
    if (todos.length > 1) caja.replaceChildren(h("h2", { textContent: flojos.length ? tr("{} de {} se fueron sin respuesta", flojos.length, todos.length) : tr("Los {} recibieron respuesta", todos.length) }),
      h("p", { textContent: tr("Devoluciones hechas: {}.", todos.filter((x) => x.ficha.reembolsado).length) }), charlas([...flojos, ...todos.filter((x) => !flojos.includes(x))]), boton("Seguir", () => (caja.hidden = true)));
    else caja.replaceChildren(h("h2", { textContent: m.problema ? "Algo se trabó" : "Esto recibió el cliente" }), h("p", { textContent: m.problema ?? m.ficha.respuesta ?? "Nada. El camión salió vacío: ningún Redactor escribió una respuesta." }), boton("Seguir", () => (caja.hidden = true)));
  } else if (mal.length) {
    caja.replaceChildren(h("h2", { textContent: tr(mal.length === 1 ? "{} de {} salió mal" : "{} de {} salieron mal", mal.length, todos.length) }),
      h("ul", {}, ...mal.map((m) => h("li", {}, h("b", { textContent: m.problema }), `“${m.texto}”`))), boton("Arreglar la fábrica", () => (caja.hidden = true)));
  } else {
    pasados = Math.max(pasados, nivel + 1);
    caja.replaceChildren(h("h2", { textContent: "¡Funciona!" }), h("p", { textContent: n.logro }), h("details", {}, h("summary", { textContent: "Ver qué recibió cada cliente" }), charlas(todos)), boton(nivel === 2 ? "Ir al modo libre" : "Siguiente nivel", () => irA(nivel + 1)));
    guardar();
  }
  sonar(mal.length ? "mal" : "gane"); ultimos = todos; caja.hidden = false; caja.querySelector("button").focus(); actualizar();
}
let ultimos = [];
// Qué dijo cada cliente y qué recibió.
const charlas = (ms) => h("ul", { className: "charlas" }, ...ms.map((m) => h("li", { className: m.problema || !m.ficha.respuesta ? "mal" : "" },
  h("small", { textContent: "El cliente dice" }), h("p", { textContent: m.texto }),
  m.ficha.respuesta && h("small", { textContent: m.entregado ? "Recibió" : "Respuesta escrita, pero no le llegó" }), m.ficha.respuesta && h("p", { textContent: m.ficha.respuesta }),
  (m.problema || !m.ficha.respuesta) && h("p", { className: "problema", textContent: m.problema ?? "Ningún Redactor le contestó" }))));
const boton = (texto, accion, clase = "") => h("div", { className: "fila" }, h("button", { type: "button", textContent: texto, onclick: accion, className: clase }));

/* ---------- Paneles ---------- */
let avisoHasta = 0, aviso = "";
function avisar(t) { aviso = t; avisoHasta = performance.now() + 5000; actualizar(); setTimeout(actualizar, 5050); }
function pista() {
  if (performance.now() < avisoHasta) return aviso;
  const n = actual(); if (n.objetivo) return n.objetivo;
  if (corrida) return "Tocá un mensaje en movimiento para ver qué lleva anotado.";
  const r = maquinas.find((m) => m.tipo === "redactor");
  if (!r) return "Los clientes preguntan y nadie contesta. Apretá 1 (o tocá el Redactor en la barra) y ponelo en el medio del terreno.";
  if (!cintaDe("entrada", "sale")) return "Arrastrá desde la flecha naranja de la Entrada hasta el Redactor.";
  if (!cintaDe(r.id, "sale")) return "Ahora, desde la flecha del Redactor hasta el Camión.";
  return "Lista. Dale a Arrancar.";
}
function ficha(f, soloLlenos = false) {
  const filas = [["El cliente dice", f.mensaje], ["Tipo", f.tipo], ["Pedido", f.pedido && tr("{}, {}. Entrega: {}", f.pedido.producto, plata(f.pedido.precio), f.pedido.entrega)], ["Revisión", f.aprobado == null ? null : f.aprobado ? "Aprobado" : "Rechazado"], ["Plata devuelta", f.reembolsado == null ? null : f.reembolsado ? "Sí" : "No"], ["Respuesta", f.respuesta]];
  return h("dl", { className: "ficha" }, ...filas.filter(([, v]) => v || !soloLlenos).map(([k, v]) => h("div", { className: v ? "" : "falta" }, h("dt", { textContent: k }), h("dd", { textContent: v || "todavía nada" }))));
}
function elegir(x) { elegida = x; pintarTarjeta(); }
function pintarTarjeta() {
  const t = $("tarjeta"), x = elegida; t.hidden = !x || !!x.tipo; if (t.hidden) return;
  const editable = !corrida;
  if (x.ficha) t.replaceChildren(h("h2", { textContent: "Lo que lleva este mensaje" }), ficha(x.ficha));
  else t.replaceChildren(h("h2", { textContent: "Cinta" }), h("p", { textContent: tr("De {} a {}.", nombre(buscar(x.desde).tipo), nombre(buscar(x.hasta).tipo)) }), editable && h("button", { type: "button", textContent: "Quitar cinta", onclick: () => borrarElegida() }) || "");
}

/* ---------- Ventana de una máquina ---------- */
let abierta = null, huella = "", pintada = 0;
function estadoDe(m) {
  if (corrida) {
    const d = m.dentro; if (!d) return ["espera", m.id === "salida" ? "Esperando respuestas" : m.id === "entrada" ? (corrida.porSalir.length ? "Mandando mensajes" : "No quedan mensajes") : "Esperando mensajes"];
    return d.procesado ? ["espera", "Terminó: espera lugar en la cinta"] : m.tipo === "persona" && d.hilo ? ["espera", "Espera tu decisión"] : ["bien", "Trabajando"];
  }
  if (m.id !== "entrada" && !cintas.some((c) => c.hasta === m.id)) return ["mal", "No le llega ninguna cinta"];
  const sueltas = TIPOS[m.tipo].puertos.filter((p) => !cintaDe(m.id, p));
  if (sueltas.length) return ["mal", PUERTO[sueltas[0]] ? tr("Falta conectar: {}", sueltas.map((p) => `«${tr(PUERTO[p])}»`).join(tr(" y "))) : "Falta conectar su salida"];
  return ["bien", "Lista para trabajar"];
}
function abrirVentana(m) {
  sinCartel(); elegir(m); abierta = m; huella = ""; const x = COSAS[m.tipo];
  $("v-nombre").textContent = tr(x.nombre); $("v-que").textContent = tr(x.que); $("v-receta").replaceChildren(receta(x)); $("v-ojo").textContent = tr(x.ojo);
  vigilar(); $("ventana").showModal(); sonar("boton");
}
// La Entrada muestra qué dicen los clientes y de dónde salen; el Camión, qué recibió cada uno.
function pintarMensajes(m) {
  const v = $("v-mensajes"), n = actual(), todos = corrida?.todos ?? ultimos; v.hidden = m.id !== "entrada" && m.id !== "salida"; if (v.hidden) return;
  if (m.id === "salida") {
    const ms = todos.filter((x) => x.entregado).reverse();
    return v.replaceChildren(h("h4", { textContent: "Lo que entregó" }), h("p", { className: "suave", textContent: !ms.length ? "Todavía nada. Arrancá la fábrica y acá vas a leer cada respuesta." : simulada() ? "La IA es simulada: las respuestas ya están escritas. La última va primero." : "La última va primero." }), ms.length ? charlas(ms) : "");
  }
  const pendientes = corrida?.porSalir ?? (todos.length ? [] : (n.mensajes ?? []).map((x) => ({ texto: tr(x.texto) })));
  const fila = (texto, sale) => h("li", { className: sale ? "" : "espera" }, h("p", { textContent: texto }), h("small", { textContent: sale ? "Ya entró" : "Por entrar" }));
  v.replaceChildren(h("h4", { textContent: "Los clientes" }), h("p", { className: "suave", textContent: n.simulado ? "Son inventados. Escribí tu propio mensaje abajo, al lado de la barra, o dejalo vacío y el juego elige al azar entre unos ya escritos." : n.libre ? "Acá el cliente sos vos: escribí el mensaje abajo, al lado de la barra." : "Son inventados, y en este nivel son siempre los mismos." }),
    todos.length + pendientes.length ? h("ul", { className: "charlas" }, ...todos.map((x) => fila(x.texto, true)), ...pendientes.map((x) => fila(x.texto, false))) : "");
}
// Mientras la ventana está abierta, la fábrica sigue andando y la ventana lo muestra.
function vigilar() {
  const m = abierta; if (!m) return;
  if (corrida && maquinas.some((q) => q.tipo === "persona" && q.dentro?.hilo)) return $("ventana").close(); // hay una decisión esperando
  const estado = estadoDe(m), trabaja = estado[1] === "Trabajando", nueva = JSON.stringify([estado, m.dentro?.ficha, opciones.idioma, (corrida?.todos ?? ultimos).map((x) => !!x.listo), corrida?.porSalir.length, cintas.map((c) => [c.desde, c.puerto, c.hasta]), !!corrida]);
  if (nueva !== huella) {
    huella = nueva; pintarEstado($("v-estado"), estado);
    const vecino = (id) => { const v = buscar(id); return h("span", { className: "vecino" }, icono(v.tipo, 34), nombre(v.tipo)); }, falta = () => h("span", { className: "vecino falta", textContent: "sin cinta" });
    const vienen = cintas.filter((c) => c.hasta === m.id);
    $("v-cintas").replaceChildren(...[
      m.id !== "entrada" && h("div", {}, h("dt", { textContent: "Recibe de" }), h("dd", {}, ...(vienen.length ? vienen.map((c) => vecino(c.desde)) : [falta()]))),
      ...TIPOS[m.tipo].puertos.map((p) => { const c = cintaDe(m.id, p); return h("div", {}, h("dt", { textContent: PUERTO[p] ? tr("Salida «{}»", tr(PUERTO[p])) : "Manda a" }), h("dd", {}, c ? vecino(c.hasta) : falta())); }),
    ].filter(Boolean));
    pintarMensajes(m); $("v-dentro").hidden = !m.dentro; if (m.dentro) $("v-dentro").replaceChildren(h("h4", { textContent: "Adentro ahora" }), ficha(m.dentro.ficha, true));
    $("v-quitar").hidden = !!corrida || !TIPOS[m.tipo].min; pintada = 0;
  }
  if (pintada && (!trabaja || opciones.calma)) return;
  pintada = 1; const c = $("v-dibujo"), q = c.getContext("2d"), e = c.width / 440;
  q.setTransform(e, 0, 0, e, 0, 0); q.drawImage(piso, 300, 260, 440, 150, 0, 0, 440, 150); q.translate(157, 12); q.scale(1.3, 1.3); dibujarMaquina(q, m.tipo, 0, 0, trabaja ? tiempo : .4, trabaja);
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
  const p = m.ficha.pedido;
  d.replaceChildren(h("h2", { textContent: "¿Le devolvemos la plata?" }), h("blockquote", { textContent: `“${m.texto}”` }),
    h("p", { className: "dato", textContent: p ? tr("{}, {}. Entrega: {}", p.producto, plata(p.precio), p.entrega) + "." : "No hay datos del pedido: nadie lo buscó antes de llegar acá." }),
    h("div", { className: "fila" }, h("button", { type: "button", className: "si", textContent: "Aprobar", onclick: () => responder(true) }), h("button", { type: "button", className: "no", textContent: "Rechazar", onclick: () => responder(false) })));
}
function codigo() {
  const ms = maquinas.filter((m) => TIPOS[m.tipo].min), q = (id) => (id === "salida" ? "END" : id === "entrada" ? "START" : `"${id}"`), l = ["fabrica = StateGraph(Ficha)", "", "# máquinas"];
  for (const m of ms) l.push(`fabrica.add_node("${m.id}", ${m.tipo})`);
  l.push("", "# cintas");
  for (const m of [buscar("entrada"), ...ms]) {
    const cs = cintas.filter((c) => c.desde === m.id); if (!cs.length) continue;
    if (TIPOS[m.tipo].puertos.length === 1) l.push(`fabrica.add_edge(${q(m.id)}, ${q(cs[0].hasta)})`);
    else l.push(`fabrica.add_conditional_edges("${m.id}", salida_elegida, {`, ...cs.map((c) => `    "${c.puerto}": ${q(c.hasta)},`), "})");
  }
  return nombresEnCodigo(l.join("\n"));
}
function irA(n) { detener(); nivel = n; ultimos = []; $("resultado").hidden = true; herramienta = null; guardar(); actualizar(); }

function actualizar() {
  const n = actual();
  $("niveles").replaceChildren(...NIVELES.map((x, i) => { const b = h("button", { type: "button", textContent: x.libre ? "∞" : i + 1, disabled: i > pasados, onclick: () => irA(i) }); b.setAttribute("aria-label", x.libre ? tr("Modo libre") : tr("Nivel {}", i + 1)); if (i === nivel) b.setAttribute("aria-current", "step"); return b; }));
  $("objetivo").textContent = tr(pista());
  const todos = corrida?.todos ?? ultimos, listos = todos.filter((m) => m.listo);
  $("niveles").hidden = !!n.simulado; $("costo").parentElement.hidden = !!n.simulado; $("cuantos").hidden = !n.simulado;
  $("mensaje").placeholder = tr(n.simulado ? "Escribí un mensaje, o dejalo vacío para clientes al azar" : "Escribí como si fueras un cliente");
  $("entregados").parentElement.hidden = !!n.libre;
  $("entregados").textContent = `${listos.filter((m) => !m.problema).length}/${n.mensajes?.length ?? 1}`;
  const tokens = todos.length ? Math.round(todos.reduce((s, m) => s + m.tokens, 0) / todos.length) : 0;
  $("costo").textContent = simulada() ? tr("Simulada") : tokens.toLocaleString(lugarNumeros());
  $("costo").nextElementSibling.textContent = tr(simulada() ? "IA, no gasta nada" : "tokens de IA por cliente");
  $("en-mano").hidden = !herramienta; $("en-mano").firstChild.textContent = herramienta ? tr("{} en la mano", nombre(herramienta)) : "";
  for (const b of $("barra").children) { const hay = n.maquinas.includes(b.dataset.tipo); b.classList.toggle("vacia", !hay); b.disabled = !!corrida || !hay; b.setAttribute("aria-pressed", hay && herramienta === b.dataset.tipo); }
  $("propio").hidden = !n.libre;
  $("arrancar").textContent = tr(corrida ? "Parar" : n.libre ? "Mandar" : "Arrancar"); $("arrancar").classList.toggle("parar", !!corrida);
  $("codigo").querySelector("pre").textContent = codigo();
  pintarTarjeta();
}

/* ---------- Dibujar ---------- */
const lienzo = $("lienzo"), g = lienzo.getContext("2d"), fondo = $("fondo"), gf = fondo.getContext("2d", { alpha: false }), piso = suelo(COLS * T * 2, FILAS * T * 3);
let firma = "";
const quietas = new Map();
let vista = { k: 1, x: 0, y: 0 };
function medir() {
  const r = lienzo.getBoundingClientRect(), d = devicePixelRatio || 1; for (const c of [lienzo, fondo]) { c.width = r.width * d; c.height = r.height * d; }
  firma = ""; quietas.clear(); ultimoCuadro = 0;
  // La barra flota sobre el terreno: la parte donde se construye queda siempre por encima de ella.
  const abajo = document.querySelector("footer").getBoundingClientRect().height, alto = r.height - abajo; $("mundo").style.setProperty("--abajo", `${abajo}px`);
  const k = Math.min(r.width / (COLS * T), alto / (FILAS * T)); vista = { k, d, x: (r.width - COLS * T * k) / 2, y: (alto - FILAS * T * k) / 2 };
}
function pintarFondo(grilla) {
  const { k, d, x, y } = vista; gf.setTransform(d * k, 0, 0, d * k, d * x, d * y);
  // En pantallas altas el terreno sigue espejado hacia arriba y hacia abajo, sin que se note la unión.
  const H = FILAS * T * 3, cerca = Math.floor((-y / k + FILAS * T) / H), lejos = Math.floor(((fondo.height / d - y) / k + FILAS * T) / H);
  for (let i = cerca; i <= lejos; i++) { gf.save(); gf.translate(-COLS * T / 2, -FILAS * T + i * H); if (i % 2) { gf.translate(0, H); gf.scale(1, -1); } gf.drawImage(piso, 0, 0); gf.restore(); }
  if (grilla) { gf.strokeStyle = "rgba(255,240,210,.13)"; gf.lineWidth = 1; gf.beginPath(); for (let i = 1; i <= COLS; i++) { gf.moveTo(i * T, T); gf.lineTo(i * T, FILAS * T); } for (let j = 1; j <= FILAS; j++) { gf.moveTo(T, j * T); gf.lineTo(COLS * T, j * T); } gf.stroke(); }
  for (const c of cintas) cintaBase(gf, c.via, c === elegida ? "elegida" : "");
}
// Una máquina parada es siempre igual: se dibuja una vez y se reutiliza.
function quieta(tipo) {
  if (!quietas.has(tipo)) {
    const e = vista.k * vista.d, c = h("canvas", { width: Math.ceil(108 * e), height: Math.ceil(108 * e) }), q = c.getContext("2d");
    q.scale(e, e); dibujarMaquina(q, tipo, 4, 4, 0, false); quietas.set(tipo, c);
  }
  return quietas.get(tipo);
}
function dibujar() {
  const { k, d, x, y } = vista; g.setTransform(d * k, 0, 0, d * k, d * x, d * y);
  g.clearRect(-x / k, -y / k, lienzo.width / (d * k), lienzo.height / (d * k));
  const enMano = herramienta && !corrida, grilla = enMano || !!arrastre?.movio;
  const nueva = JSON.stringify([grilla, cintas.map((c) => [c.desde, c.puerto, c.hasta, c === elegida, c.via.largo, c.via.puntos[0], c.via.puntos.at(-1)])]);
  if (nueva !== firma) { firma = nueva; pintarFondo(grilla); }
  const avance = opciones.calma ? 0 : tiempo * (corrida ? VEL * velocidad : 16);
  flechas(g, cintas.map((c) => c.via), avance);
  if (conectando) {
    const m = sobreMaquina(mouse.x, mouse.y), a = posPuerto(conectando.m, conectando.puerto);
    const r = m && m !== conectando.m && m.tipo !== "entrada" && camino(conectando.m, conectando.puerto, m, new Set());
    if (r) { const v = trazar(r.puntos); g.globalAlpha = .65; cintaBase(g, v); flechas(g, [v], avance); g.globalAlpha = 1; }
    else { g.strokeStyle = "#ffa024"; g.lineWidth = 5; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(mouse.x, mouse.y); g.stroke(); g.setLineDash([]); }
  }
  for (const c of cintas) for (const m of c.lleva ?? []) { const p = en(c.via, m.d); dibujarMensaje(g, p.x, p.y, m.ficha); if (m === elegida) anillo(p); }
  for (const m of maquinas) {
    const X = m.x * T, Y = m.y * T;
    if (m.dentro && !m.dentro.procesado) dibujarMaquina(g, m.tipo, X, Y, opciones.calma ? .3 : tiempo, true);
    else g.drawImage(quieta(m.tipo), X - 4, Y - 4, 108, 108);
    if (m === elegida) { g.strokeStyle = "#ffa024"; g.lineWidth = 3; g.strokeRect(X - 3, Y - 3, 102, 102); }
    cartel(g, nombre(m.tipo), X + 48, Y + 110);
    for (const p of TIPOS[m.tipo].puertos) {
      const { x: px, y: py } = posPuerto(m, p), suelto = !cintaDe(m.id, p), late = suelto && !corrida && !opciones.calma ? 1 + Math.sin(tiempo * 5) * .14 : 1;
      if (suelto || !corrida) {
        g.save(); g.translate(px + 4, py); g.scale(late, late); g.fillStyle = "#241a0c"; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.fillStyle = suelto ? "#ffa024" : "#8d867a"; g.beginPath(); g.arc(0, 0, 10.5, 0, 7); g.fill();
        g.strokeStyle = "#241a0c"; g.lineWidth = 3; g.beginPath(); g.moveTo(-2.5, -5); g.lineTo(3, 0); g.lineTo(-2.5, 5); g.stroke(); g.restore();
      }
      if (PUERTO[p]) cartel(g, tr(PUERTO[p]), px + 20, py + (TIPOS[m.tipo].puertos.indexOf(p) ? 25 : -25), { px: 13 });
    }
  }
  if (quitando) { const { x: a, y: b } = quitando.en; g.fillStyle = "#171513"; g.fillRect(a - 32, b - 30, 64, 11); g.fillStyle = "#ff7a62"; g.fillRect(a - 30, b - 28, 60 * Math.min(1, quitando.t / .4), 7); }
  if (enMano && mouse.x > 0 && !sobreMaquina(mouse.x, mouse.y) && !puertoCerca()) { const [a, b] = casilla(), ok = entra(a, b); g.globalAlpha = .65; dibujarMaquina(g, herramienta, a * T, b * T, tiempo, false); g.globalAlpha = 1; g.fillStyle = ok ? "rgba(124,207,91,.28)" : "rgba(255,80,50,.4)"; g.fillRect(a * T, b * T, 96, 96); }
  for (const f of flotantes) { g.globalAlpha = Math.min(1, (2.4 - f.t) * 2); cartel(g, f.texto, Math.min(COLS * T - 130, Math.max(130, f.x)), f.y - f.t * 13, { color: f.color, px: 16 }); g.globalAlpha = 1; }
  const e = Math.min(2, Math.max(1, .8 / k));
  for (const [id, o] of Object.entries(globos)) { const m = buscar(id); g.globalAlpha = Math.min(1, (5 - o.t) * 2); globo(g, o.texto, (m.x + 1.5) * T, m.y * T + 126, { color: id === "entrada" ? "#f0d9ab" : "#c9ecb4", izquierda: 8, derecha: COLS * T - 8, e }); g.globalAlpha = 1; }
}
function anillo(p) { g.strokeStyle = "#ffa024"; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, 21, 0, 7); g.stroke(); }
const casilla = () => [Math.round(mouse.x / T - 1.5), Math.round(mouse.y / T - 1.5)];

let antes = performance.now();
function simular() {
  const ahora = performance.now(); let dt = Math.min(2, (ahora - antes) / 1000); antes = ahora;
  for (; dt > 0; dt -= .05) {
    const p = Math.min(.05, dt); tiempo += p; seguirQuitando(p);
    if (corrida) avanzar(p * velocidad);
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
function ubicar(e) { const r = lienzo.getBoundingClientRect(); mouse = { x: (e.clientX - r.left - vista.x) / vista.k, y: (e.clientY - r.top - vista.y) / vista.k }; }
function puertoCerca() {
  const alcance = Math.max(19, 20 / vista.k);
  for (const m of maquinas) for (const p of TIPOS[m.tipo].puertos) { const q = posPuerto(m, p); if (Math.hypot(q.x + 4 - mouse.x, q.y - mouse.y) < alcance) return { m, puerto: p }; }
}
function mensajeCerca() { for (const c of cintas) for (const m of c.lleva ?? []) { const p = en(c.via, m.d); if (Math.hypot(p.x - mouse.x, p.y - mouse.y) < 24) return m; } }
const cintaCerca = () => cintas.find((c) => c.via.puntos.some((q) => Math.hypot(q.x - mouse.x, q.y - mouse.y) < 14));
// Clic derecho sostenido: quita lo que está debajo, igual que picar en Factorio.
let quitando = null;
function empezarAQuitar() {
  const m = sobreMaquina(mouse.x, mouse.y), x = m ?? cintaCerca();
  if (!x) return tomar(null);
  if (corrida) return avisar("Pará la fábrica para quitar cosas.");
  if (m && !TIPOS[m.tipo].min) return avisar("La Entrada y el Camión no se pueden quitar.");
  sinCartel(); elegir(x); quitando = { x, t: 0, en: { ...mouse } };
}
function seguirQuitando(p) {
  if (!quitando) return;
  if (Math.hypot(mouse.x - quitando.en.x, mouse.y - quitando.en.y) > 40) { quitando = null; return; }
  if ((quitando.t += p) >= .4) { quitando = null; encima = null; borrarElegida(); }
}
let porAbrir = null; // máquina tocada: si no la arrastran, se abre su ventana
lienzo.onpointerdown = (e) => {
  porAbrir = null; sinCartel();
  if (modo === "menu") return; ubicar(e);
  if (e.button === 2) { lienzo.setPointerCapture(e.pointerId); return empezarAQuitar(); }
  if (e.button) return; lienzo.setPointerCapture(e.pointerId); $("resultado").hidden = true;
  if (corrida) { const m = sobreMaquina(mouse.x, mouse.y); const s = mensajeCerca(); if (!s) porAbrir = m; return elegir(s ?? null); }
  // Con una máquina en la mano, tocar otra máquina o una flecha sigue funcionando.
  const p = puertoCerca(), m = sobreMaquina(mouse.x, mouse.y);
  if (herramienta && !p && !m) {
    const [x, y] = casilla();
    if (!entra(x, y)) return avisar("Ahí no entra. Dejá una casilla libre alrededor de cada máquina.");
    maquinas.push({ id: `${herramienta}${numero++}`, tipo: herramienta, x, y }); if (e.pointerType !== "mouse") herramienta = null; sonar("poner"); return cambio();
  }
  if (herramienta) tomar(null);
  if (conectando) { if (m) unir(conectando.m, conectando.puerto, m); conectando = null; return; }
  if (p) { elegir(null); conectando = { ...p, x: mouse.x, y: mouse.y }; return; }
  if (m) { elegir(m); porAbrir = m; if (TIPOS[m.tipo].min) arrastre = { m, dx: mouse.x - m.x * T, dy: mouse.y - m.y * T, x: mouse.x, y: mouse.y }; return; }
  elegir(cintaCerca() ?? null);
};
lienzo.onclick = (e) => { const m = porAbrir; porAbrir = null; if (m) e.altKey ? (elegir(null), abrirEnciclopedia(m.tipo)) : abrirVentana(m); };
let encima = null;
function mirar(e) {
  const m = modo !== "menu" && e.pointerType === "mouse" && !e.buttons && !herramienta && !conectando && !mensajeCerca() && sobreMaquina(mouse.x, mouse.y) || null;
  if (m === encima) return; encima = m; sinCartel();
  if (m) mostrarCartel(() => { const r = lienzo.getBoundingClientRect(), x = r.left + vista.x + m.x * T * vista.k, l = 96 * vista.k; return { left: x, right: x + l, width: l, top: r.top + vista.y + m.y * T * vista.k }; }, m.tipo, { estado: () => estadoDe(m), pie: "Clic para abrirla" }, 350);
}
lienzo.onpointermove = (e) => {
  ubicar(e); mirar(e);
  if (arrastre) {
    if (!arrastre.movio && Math.hypot(mouse.x - arrastre.x, mouse.y - arrastre.y) < 8) return;
    arrastre.movio = true; porAbrir = null; const x = Math.round((mouse.x - arrastre.dx) / T), y = Math.round((mouse.y - arrastre.dy) / T), m = arrastre.m;
    if ((x !== m.x || y !== m.y) && entra(x, y, m)) { m.x = x; m.y = y; rutear(); }
  }
  lienzo.style.cursor = herramienta || conectando ? "crosshair" : (corrida ? mensajeCerca() : puertoCerca()) || sobreMaquina(mouse.x, mouse.y) ? "pointer" : "default";
};
lienzo.onpointerup = (e) => {
  if (e.button === 2) { quitando = null; return; }
  ubicar(e); if (arrastre?.movio) cambio(); arrastre = null;
  // Arrastrar y soltar, o tocar la flecha y después la máquina: las dos formas sirven.
  if (conectando && Math.hypot(mouse.x - conectando.x, mouse.y - conectando.y) > 14) { const m = sobreMaquina(mouse.x, mouse.y); if (m) unir(conectando.m, conectando.puerto, m); conectando = null; }
};
lienzo.onpointercancel = () => { quitando = arrastre = conectando = null; };
lienzo.onpointerleave = () => { encima = null; sinCartel(); if (!conectando && !arrastre) mouse = { x: -999, y: -999 }; };
lienzo.oncontextmenu = (e) => e.preventDefault();
addEventListener("keydown", (e) => {
  if ($("ajustes").open || e.target.matches("input, select") || e.altKey) return;
  const tecla = e.key.toLowerCase(), ventana = [$("ventana"), $("enciclopedia")].find((d) => d.open);
  if (e.ctrlKey || e.metaKey) { if (!ventana && modo !== "menu" && (tecla === "z" || tecla === "y")) { e.preventDefault(); deshacer(tecla === "y" || e.shiftKey); } return; }
  const n = "123456789".indexOf(e.key);
  if (tecla === "e") return ventana ? ventana.close() : abrirEnciclopedia();
  if (modo === "menu") return;
  if (ventana === $("ventana")) { if (e.key === "Delete") borrarElegida(); return; }
  if (ventana) { if (n >= 0) ponerEnCasilla(n); return; }
  if (e.key === "Escape") { tomar(null); $("resultado").hidden = true; }
  else if (tecla === "q") tomar(herramienta ? null : sobreMaquina(mouse.x, mouse.y)?.tipo);
  else if (e.key === "Delete" || e.key === "Backspace") borrarElegida();
  else if (n >= 0) tomar(opciones.barra[n] === herramienta ? null : opciones.barra[n]);
});

/* ---------- Barra rápida y máquina en la mano ---------- */
const puedeTomar = (tipo) => modo !== "menu" && !corrida && actual().maquinas.includes(tipo);
function tomar(tipo) { herramienta = puedeTomar(tipo) ? tipo : null; conectando = null; encima = null; sinCartel(); elegir(null); actualizar(); }
function pintarBarra() {
  $("barra").replaceChildren(...opciones.barra.map((tipo, i) => {
    const b = h("button", { type: "button" }, h("kbd", { textContent: i + 1 }), tipo && icono(tipo, 36)); b.dataset.tipo = tipo ?? "";
    if (!tipo) return b;
    b.setAttribute("aria-label", nombre(tipo)); b.onclick = () => tomar(herramienta === tipo ? null : tipo);
    const mostrar = (demora) => mostrarCartel(() => b.getBoundingClientRect(), tipo, { completo: true, pie: corrida ? "Pará la fábrica para poder usarla" : tr("Clic o tecla {} para tomarla", i + 1) }, demora);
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
  $("jugar").lastChild.textContent = p >= 3 ? tr("Completaste los 3 niveles. Usa IA real.") : p ? tr("Seguí en el nivel {}. Usa IA real.", p + 1) : tr("Tres niveles para aprender jugando. Usa IA real.");
}
function irAlMenu() {
  detener(); modo = "menu"; document.body.classList.add("en-menu"); $("resultado").hidden = $("codigo").hidden = true; $("ver-codigo").setAttribute("aria-pressed", false);
  herramienta = conectando = arrastre = null; velocidad = 1; ultimos = [];
  maquinas = PLANTA.maquinas.map(([tipo, x, y]) => ({ id: tipo, tipo, x, y })); cintas = PLANTA.cintas.map(([desde, puerto, hasta]) => ({ desde, puerto, hasta, lleva: [] })); rutear();
  corrida = { control: new AbortController(), muestra: true, porSalir: muestrario(), todos: [], reloj: 9, fin: 0 };
  pintarMenu(); actualizar();
}
function entrar(cual) {
  detener(); modo = cual; document.body.classList.remove("en-menu"); ultimos = []; herramienta = null; velocidad = opciones.velocidad; $("velocidad").textContent = `×${velocidad}`; $("mensaje").value = "";
  cargar(); actualizar();
}
$("jugar-sin-ia").onclick = () => { conIA = false; entrar("campaña"); };
$("jugar").onclick = async () => {
  const c = await clave().catch(() => null);
  if (c?.lugar === "falta") { abrirAjustes(); return avisoClave("Para jugar con IA real tenés que conectar una. Si no tenés clave, tocá «Jugar sin IA»."); }
  conIA = true; entrar("campaña");
};
$("sandbox").onclick = () => entrar("sandbox");
$("ir-menu").onclick = irAlMenu;
for (const b of document.querySelectorAll(".abrir-enciclopedia")) b.onclick = () => abrirEnciclopedia();
prepararEnciclopedia((tipo) => {
  const desde = NIVELES.findIndex((n) => n.maquinas.includes(tipo));
  return { aparece: desde >= 0 && tr("Nivel {}", desde + 1), poner: modo !== "menu" && !corrida && actual().maquinas.includes(tipo) && (() => tomar(tipo)), bloqueada: modo !== "menu" && desde >= 0 && !actual().maquinas.includes(tipo), enMenu: modo === "menu" };
});
for (const d of [$("ventana"), $("enciclopedia")]) { d.onclick = (e) => { if (e.target === d || e.target.closest(".cerrar")) d.close(); }; }
$("ventana").onclose = () => { abierta = null; if (elegida?.tipo) elegir(null); };
$("v-quitar").onclick = () => borrarElegida();
$("v-mas").onclick = () => { const t = abierta.tipo; $("ventana").close(); abrirEnciclopedia(t); };
addEventListener("click", (e) => { if (e.target.closest?.("button")) sonar("boton"); });

/* ---------- Ajustes ---------- */
const opciones = { barra: [...TODAS, null, null, null, null], volumen: 40, velocidad: 1, grande: false, calma: matchMedia("(prefers-reduced-motion: reduce)").matches, idioma: navigator.language.startsWith("es") ? "es" : "en" };
try { Object.assign(opciones, JSON.parse(localStorage.getItem("fabrica-ajustes"))); } catch { /* se usan los de fábrica */ }
if (opciones.barra.length !== 9 || !TODAS.every((t) => opciones.barra.includes(t))) opciones.barra = [...TODAS, null, null, null, null];
if (!IDIOMAS.includes(opciones.idioma)) opciones.idioma = "es";
ponerIdioma(opciones.idioma);
function aplicar() {
  ponerVolumen(opciones.volumen / 100); document.body.classList.toggle("grande", opciones.grande);
  $("volumen").value = opciones.volumen; $("velocidad-inicial").value = opciones.velocidad; $("grande").checked = opciones.grande; $("calma").checked = opciones.calma;
}
for (const [id, leer] of Object.entries({ volumen: (e) => ["volumen", Number(e.value)], "velocidad-inicial": (e) => ["velocidad", Number(e.value)], grande: (e) => ["grande", e.checked], calma: (e) => ["calma", e.checked] }))
  $(id).onchange = (e) => { const [k, v] = leer(e.target); opciones[k] = v; localStorage.setItem("fabrica-ajustes", JSON.stringify(opciones)); aplicar(); if (k === "volumen") sonar("bien"); };
$("completa").onchange = (e) => (e.target.checked ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => { e.target.checked = !!document.fullscreenElement; });
document.addEventListener("fullscreenchange", () => ($("completa").checked = !!document.fullscreenElement));

async function clave(metodo = "GET", ruta = "", cuerpo) {
  const r = await fetch(`/api/clave${ruta}`, { method: metodo, headers: cuerpo ? { "Content-Type": "application/json" } : {}, body: cuerpo && JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(tr(j.detail ?? "El servidor no respondió bien"));
  return j;
}
function avisoClave(t, bien = false) { const a = $("clave-aviso"); a.textContent = tr(t); a.hidden = !t; a.className = bien ? "bien" : ""; }
const PROVEEDOR = { openai: ["OpenAI", "https://platform.openai.com/api-keys"], anthropic: ["Anthropic", "https://platform.claude.com/settings/keys"], google: ["Google", "https://aistudio.google.com/apikey"], otro: [] };
let guardada = null; // lo último que dijo el servidor: dónde está la clave y con qué IA. Nunca la clave
function pintarClave(c) {
  guardada = c; const e = $("clave-estado"); e.className = c.lugar;
  const ia = c.proveedor && tr("Conectada a {}, modelo {}.", PROVEEDOR[c.proveedor][0] ?? new URL(c.url).host, c.modelo);
  e.textContent = { llavero: () => `${ia} ${tr("La clave está cifrada en {}.", tr(c.llavero))}`, archivo: () => `${ia} ${tr("La clave está en el archivo .env, sin cifrar.")}`, falta: () => tr("No hay ninguna IA conectada.") }[c.lugar]();
  $("ia-proveedor").value = c.proveedor ?? "openai"; $("ia-url").value = c.proveedor === "otro" ? c.url : ""; pintarProveedor();
  $("clave-form").hidden = !c.llavero; $("clave-mover").hidden = !(c.llavero && c.lugar === "archivo"); $("clave-borrar").hidden = c.lugar === "falta"; desarmar();
  if (!c.llavero) avisoClave("Esta computadora no tiene un llavero cifrado, así que el juego no guarda claves.");
}
function pintarProveedor() {
  const id = $("ia-proveedor").value, otro = id === "otro", misma = guardada?.proveedor === id, recomendado = guardada?.recomendados[id] ?? "";
  $("ia-otro").hidden = !otro; $("ia-url").required = $("ia-modelo").required = otro; $("ia-donde").hidden = $("ia-recomendado").hidden = otro;
  if (!otro) $("ia-enlace").href = PROVEEDOR[id][1];
  $("ia-modelo").value = misma && guardada.modelo !== recomendado ? guardada.modelo : ""; $("ia-modelo").placeholder = recomendado;
  $("clave-nueva").placeholder = misma ? tr("Vacía: sigue la que ya está") : "";
}
$("ia-proveedor").onchange = () => { avisoClave(""); pintarProveedor(); };
async function conClave(accion, exito) {
  avisoClave(""); const bs = $("seccion-clave").querySelectorAll("button"); bs.forEach((b) => (b.disabled = true));
  try { pintarClave(await accion()); avisoClave(exito, true); } catch (e) { avisoClave(e instanceof TypeError ? "No hay conexión con el servidor del juego." : e.message); } finally { bs.forEach((b) => (b.disabled = false)); }
}
$("clave-form").onsubmit = (e) => {
  e.preventDefault(); const campo = $("clave-nueva"), valor = campo.value; campo.value = ""; // no queda en la página
  conClave(() => clave("POST", "", { proveedor: $("ia-proveedor").value, url: $("ia-url").value, modelo: $("ia-modelo").value, clave: valor }), "Funciona, y quedó guardada.");
};
$("clave-mover").onclick = () => conClave(() => clave("POST", "/mover"), "Listo: está en el llavero y la saqué del archivo .env.");
// Lo que no se puede deshacer pide un segundo toque.
const armados = new Map();
function confirmar(b, pregunta, accion) { b.onclick = () => { if (armados.has(b)) { desarmar(); accion(); } else { desarmar(); armados.set(b, b.textContent); b.textContent = tr(pregunta); b.classList.add("peligro"); } }; }
function desarmar() { for (const [b, t] of armados) { b.textContent = t; b.classList.remove("peligro"); } armados.clear(); }
confirmar($("clave-borrar"), "¿Seguro? Tocá de nuevo", () => conClave(() => clave("DELETE"), "Borré la clave de esta computadora."));
confirmar($("borrar-progreso"), "¿Seguro? No se puede deshacer", () => { localStorage.removeItem("fabrica"); localStorage.removeItem("fabrica-sandbox"); irAlMenu(); $("borrar-progreso").textContent = tr("Progreso borrado"); });
async function abrirAjustes() { desarmar(); avisoClave(""); $("borrar-progreso").textContent = tr("Borrar niveles y sandbox"); $("ajustes").showModal(); try { pintarClave(await clave()); } catch { avisoClave("No hay conexión con el servidor del juego."); } }
$("abrir-ajustes").onclick = abrirAjustes; $("cerrar-ajustes").onclick = () => $("ajustes").close();
$("ajustes").onclose = () => { $("clave-nueva").value = ""; desarmar(); };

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
$("velocidad").onclick = () => { velocidad = { 1: 2, 2: 4, 4: 1 }[velocidad]; $("velocidad").textContent = `×${velocidad}`; };
$("ver-codigo").onclick = () => { const p = $("codigo"); p.hidden = !p.hidden; $("ver-codigo").setAttribute("aria-pressed", !p.hidden); };
aplicar(); irAlMenu(); const medidor = new ResizeObserver(() => { medir(); dibujar(); }); medidor.observe(lienzo); medidor.observe(document.querySelector("footer")); medir(); document.fonts.ready.then(() => requestAnimationFrame(cuadro));
