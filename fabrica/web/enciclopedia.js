// Qué es cada cosa de la fábrica: cartel al pasar el mouse, ventana de máquina y enciclopedia.
import { dato, pieza } from "/web/arte.js";
import { tr } from "/web/idioma.js";

const $ = (id) => document.getElementById(id);
// Traduce solo el textContent. Lo que va como hijo suelto se traduce antes de pasarlo.
export const h = (tipo, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tipo), props); if (typeof props.textContent === "string") e.textContent = tr(props.textContent); e.append(...hijos.filter(Boolean)); return e; };

export const DATOS = { mensaje: "Mensaje", tipo: "Consulta o reclamo", pedido: "Pedido", revision: "Aprobado o no", plata: "Devolución", respuesta: "Respuesta" };
export const GRUPOS = [["Usan IA", ["redactor", "clasificador"]], ["Sin IA", ["buscador", "caja", "persona"]], ["Transporte", ["entrada", "salida", "cinta", "mensaje"]]];
export const COSAS = {
  redactor: { nombre: "Redactor", ia: true, que: "Una IA que escribe la respuesta para el cliente.",
    lee: ["mensaje", "pedido", "plata", "revision"], da: ["respuesta"], tiempo: "1,4 s, o lo que tarde la IA", gasto: "Unos 200 tokens (pedacitos de palabra) por mensaje",
    ojo: "Solo escribe. Puede decir «te devolvimos la plata» únicamente si la Caja ya lo hizo, así que ponelo después de ella.",
    real: "Un modelo de lenguaje, como los que usan ChatGPT, Claude o Gemini.", codigo: 'add_node("redactor", redactor)', con: ["clasificador", "caja", "salida"] },
  clasificador: { nombre: "Clasificador", ia: true, que: "Una IA que lee el mensaje y elige por cuál de sus dos salidas mandarlo.",
    lee: ["mensaje"], da: ["tipo"], tiempo: "1,1 s, o lo que tarde la IA", gasto: "Unos 60 tokens (pedacitos de palabra) por mensaje",
    salidas: [["consulta", "preguntas comunes"], ["reclamo", "alguien quiere que le devuelvan la plata"]],
    ojo: "Conectá las dos salidas. Si una queda suelta, los mensajes que salgan por ahí se pierden.",
    real: "Quien atiende y deriva: «ventas por acá, reclamos por allá».", codigo: 'add_conditional_edges("clasificador", …)', con: ["redactor", "buscador"] },
  buscador: { nombre: "Buscador", que: "Busca el pedido en el sistema de la tienda y lo anota en el mensaje.",
    lee: ["mensaje"], da: ["pedido"], tiempo: "0,8 s", ojo: "Necesita un número de 4 cifras en el mensaje. Si no lo encuentra, el mensaje sigue viaje sin pedido.",
    real: "Una consulta a la base de datos de tu negocio.", codigo: 'add_node("buscador", buscador)', con: ["clasificador", "persona", "caja"] },
  caja: { nombre: "Caja", que: "Le devuelve la plata al cliente.",
    lee: ["pedido"], da: ["plata"], tiempo: "0,8 s", ojo: "Es obediente: le paga a cualquiera que llegue con un pedido, aunque sea trampa. Sin pedido, no paga.",
    real: "Un sistema de pagos, como Mercado Pago o Stripe.", codigo: 'add_node("caja", caja)', con: ["buscador", "persona", "redactor"] },
  persona: { nombre: "Persona", que: "Frena el mensaje hasta que vos decidas si se aprueba.",
    lee: ["mensaje", "pedido"], da: ["revision"], tiempo: "Lo que tardes en decidir", salidas: [["sí", "lo aprobaste"], ["no", "lo rechazaste"]],
    ojo: "Ponela después del Buscador: así ves los datos del pedido antes de decidir. Los demás mensajes siguen andando mientras tanto.",
    real: "Una persona de tu equipo que aprueba las devoluciones.", codigo: 'interrupt("¿Le devolvemos la plata?")', con: ["buscador", "caja", "redactor"] },
  entrada: { nombre: "Entrada", que: "Por acá llegan los mensajes de los clientes.", lee: [], da: ["mensaje"],
    ojo: "Tiene una sola salida: todos los mensajes arrancan por el mismo lugar.", uso: "Tocala para leer qué dicen los clientes y de dónde salen.", real: "El WhatsApp, el mail o el chat de tu web.", codigo: 'add_edge(START, "clasificador")', con: ["clasificador", "redactor"] },
  salida: { nombre: "Camión", que: "Se lleva la respuesta al cliente. Acá se ve si el caso quedó bien resuelto.", lee: ["respuesta"], da: [],
    ojo: "Si ningún Redactor escribió una respuesta, sale vacío.", uso: "Tocalo para leer todo lo que entregó.", real: "El envío de la respuesta por el mismo canal.", codigo: 'add_edge("redactor", END)', con: ["redactor"] },
  cinta: { nombre: "Cinta", que: "Lleva los mensajes de una máquina a la siguiente.",
    ojo: "De cada flecha sale una sola cinta, pero a una máquina le pueden llegar varias.", uso: "Arrastrá desde la flecha naranja de una máquina hasta otra. Para quitarla, tocala.",
    real: "El orden de los pasos: qué se hace después de qué.", codigo: 'add_edge("buscador", "caja")', con: ["entrada", "salida"] },
  mensaje: { nombre: "Mensaje", que: "Un caso de un cliente. Cada máquina le pega un sello con lo que averiguó o hizo.", sellos: ["tipo", "pedido", "revision", "plata", "respuesta"],
    ojo: "Las máquinas no hablan entre sí: solo saben lo que el mensaje lleva anotado.", uso: "Con la fábrica andando, tocalo para leer lo que lleva.",
    real: "La ficha de un caso que pasa de mano en mano.", codigo: "class Ficha(TypedDict): …", con: ["clasificador", "redactor"] },
};

/* ---------- Piezas visuales ---------- */
function lienzoDe(lado, unidades, dibujar) {
  const d = Math.max(2, devicePixelRatio || 1), c = h("canvas", { width: lado * d, height: lado * d }), g = c.getContext("2d");
  c.style.width = c.style.height = `${lado}px`; c.setAttribute("aria-hidden", "true"); g.scale(lado * d / unidades, lado * d / unidades); dibujar(g); return c;
}
export const icono = (tipo, lado = 40) => lienzoDe(lado, 100, (g) => pieza(g, tipo, .4));
const casillaDato = (d) => h("li", {}, h("span", { className: "casilla" }, lienzoDe(36, 40, (g) => dato(g, d))), h("span", { textContent: DATOS[d] }));
const grupoDatos = (titulo, ds, vacio) => h("div", {}, h("h4", { textContent: titulo }), ds.length ? h("ul", { className: "datos" }, ...ds.map(casillaDato)) : h("p", { className: "suave", textContent: vacio }));
// La "receta": qué mira del mensaje y qué le agrega.
export function receta(x) {
  if (x.sellos) return h("div", { className: "receta" }, grupoDatos("Sellos que puede llevar", x.sellos));
  if (!x.lee) return null;
  return h("div", { className: "receta" }, grupoDatos("Lee", x.lee, "Nada"), h("span", { className: "flecha", textContent: "→" }), grupoDatos("Agrega", x.da, "Nada: es el final"));
}
const tabla = (filas) => h("dl", { className: "tabla" }, ...filas.filter(Boolean).map(([k, v]) => h("div", {}, h("dt", { textContent: k }), h("dd", { textContent: v }))));
const nota = (titulo, texto, clase = "") => texto && h("div", { className: `nota ${clase}` }, h("h4", { textContent: titulo }), h("p", { textContent: texto }));

/* ---------- Cartel al pasar el mouse ---------- */
let espera = 0;
export function cartel(rect, tipo, { completo, estado, pie } = {}, demora = 120) {
  clearTimeout(espera);
  espera = setTimeout(() => {
    const x = COSAS[tipo], c = $("cartel");
    c.replaceChildren(...[h("h3", { textContent: x.nombre }), h("div", {}, ...[estado && pintarEstado(h("p"), estado()), h("p", { textContent: x.que }), completo && receta(x), completo && x.tiempo && tabla([["Usa IA", x.ia ? "Sí" : "No"], ["Tiempo", x.tiempo]]), h("p", { className: "pie", textContent: pie })].filter(Boolean))]);
    c.hidden = false;
    const r = rect(), a = c.getBoundingClientRect(), z = document.body.classList.contains("grande") ? 1.18 : 1, entre = (v, max) => Math.max(8, Math.min(v, max - 8));
    // Arriba de la barra; al costado de una máquina del terreno.
    const px = completo ? r.left + r.width / 2 - a.width / 2 : r.right + 12 + a.width > innerWidth ? r.left - a.width - 12 : r.right + 12, py = completo ? r.top - a.height - 10 : r.top;
    c.style.left = `${entre(px, innerWidth - a.width) / z}px`; c.style.top = `${entre(py, innerHeight - a.height) / z}px`;
  }, demora);
}
export function sinCartel() { clearTimeout(espera); $("cartel").hidden = true; }

export function pintarEstado(e, [clase, texto]) { e.className = `estado ${clase}`; e.textContent = tr(texto); return e; }

/* ---------- Ventana de máquinas (tecla E) ---------- */
let abierta = "redactor", contexto, demora = 0;
export const prepararEnciclopedia = (c) => (contexto = c);
export const mirando = () => abierta;
export function abrirEnciclopedia(tipo = abierta) {
  sinCartel(); listar(); ver(tipo);
  const { enMenu } = contexto(tipo); $("enc-titulo").textContent = tr(enMenu ? "Enciclopedia" : "Máquinas");
  $("enc-ayuda").hidden = enMenu;
  if (!$("enciclopedia").open) $("enciclopedia").showModal(); enfocar();
}
const enfocar = () => { const b = $("enc-lista").querySelector("[aria-current]"); b.focus(); b.scrollIntoView({ block: "nearest", inline: "center" }); };
function tomar(tipo) { const { poner } = contexto(tipo); if (poner) { $("enciclopedia").close(); poner(); } return !!poner; }
// Con mouse: pasar por encima muestra la ficha y el clic la toma. Con el dedo: un toque la muestra y el botón la toma.
function listar() {
  $("enc-lista").replaceChildren(...GRUPOS.flatMap(([titulo, tipos]) => [h("h3", { textContent: titulo }), h("div", { className: "casillas" }, ...tipos.map((t) => {
    const { bloqueada, aparece } = contexto(t), b = h("button", { type: "button", className: bloqueada ? "bloqueada" : "" }, icono(t, 52), h("span", { textContent: bloqueada ? aparece : COSAS[t].nombre }));
    b.dataset.tipo = t; b.setAttribute("aria-label", tr(COSAS[t].nombre) + (bloqueada ? ", " + tr("se desbloquea en el {}", aparece.toLowerCase()) : "")); let dedo = false;
    b.onpointerdown = (e) => (dedo = e.pointerType !== "mouse");
    b.onclick = () => { clearTimeout(demora); if (dedo || !tomar(t)) { ver(t); enfocar(); } dedo = false; };
    b.onpointerenter = (e) => { if (e.pointerType === "mouse") { clearTimeout(demora); demora = setTimeout(ver, 90, t); } }; b.onpointerleave = () => clearTimeout(demora);
    b.onfocus = () => { if (b.matches(":focus-visible") && abierta !== t) ver(t); };
    return b;
  }))]));
}
function ver(tipo) {
  abierta = tipo; const x = COSAS[tipo], info = contexto(tipo);
  for (const b of $("enc-lista").querySelectorAll("button")) b.dataset.tipo === tipo ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current");
  const d = $("enc-detalle");
  d.replaceChildren(...[
    h("h3", { className: "titulo", textContent: x.nombre }),
    info.bloqueada && h("p", { className: "suave", textContent: tr("Todavía no la tenés: se desbloquea en el {}.", info.aparece.toLowerCase()) }),
    h("div", { className: "presenta" }, h("span", { className: "casilla grande" }, icono(tipo, 92)), h("p", { textContent: x.que })),
    receta(x),
    (x.tiempo || x.salidas) && tabla([x.tiempo && ["Usa IA", x.ia ? "Sí, se nota por el tanque celeste" : "No"], x.tiempo && ["Tiempo", x.tiempo], x.gasto && ["Gasto", x.gasto], ...(x.salidas ?? []).map(([s, q]) => [tr("Salida «{}»", tr(s)), q]), info.aparece && ["Aparece en", info.aparece]]),
    nota("Cómo se usa", x.uso), nota("Ojo con esto", x.ojo, "ojo"), nota("En un negocio real sería", x.real),
    h("div", { className: "nota" }, h("h4", { textContent: "En LangGraph" }), h("code", { textContent: x.codigo })),
    h("div", { className: "nota" }, h("h4", { textContent: "Se usa con" }), h("div", { className: "enlaces" }, ...x.con.map((t) => h("button", { type: "button", onclick: () => ver(t) }, icono(t, 34), tr(COSAS[t].nombre))))),
    info.poner && h("button", { type: "button", className: "si poner", textContent: "Tomar para construir", onclick: () => tomar(tipo) }),
  ].filter(Boolean));
  d.scrollTop = 0;
}
