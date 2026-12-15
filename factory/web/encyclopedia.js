// Qué es cada cosa de la fábrica: cartel al pasar el mouse, ventana de máquina y enciclopedia.
import { dato, pieza } from "/web/art.js";
import { nombresEnCodigo, tr } from "/web/language.js";

const $ = (id) => document.getElementById(id);
// Traduce solo el textContent. Lo que va como hijo suelto se traduce antes de pasarlo.
export const h = (tipo, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tipo), props); if (typeof props.textContent === "string") e.textContent = tr(props.textContent); e.append(...hijos.filter(Boolean)); return e; };

export const DATOS = { mensaje: "Mensaje", tipo: "Consulta, reclamo o basura", pedido: "Pedido", stock: "Stock", envio: "Envío", historial: "Historial", negocio: "Información del negocio", repetido: "Nuevo o repetido", cupo: "Si superó el límite", revision: "Aprobado o no", plata: "Devolución", respuesta: "Respuesta" };
export const GRUPOS = [["Usan IA", ["redactor", "clasificador"]], ["Sin IA", ["limite", "informacion", "buscador", "filtro", "caja", "persona", "papelera"]], ["Transporte", ["entrada", "salida", "cinta", "mensaje"]]];
export const COSAS = {
  redactor: { nombre: "Redactor", ia: true, que: "Una IA que escribe la respuesta para el cliente.",
    lee: ["mensaje", "negocio", "pedido", "stock", "envio", "repetido", "plata", "revision"], da: ["respuesta"], tiempo: "1,4 s, o lo que tarde la IA", gasto: "Unos 200 tokens (fragmentos de palabra) por mensaje",
    ojo: "Solo sabe lo que lleva el mensaje. En el modo libre y el sandbox, coloca antes una máquina Información para que conozca tu negocio. Para que confirme una devolución, colócalo después de la Caja.",
    real: "Un modelo de lenguaje, como los que usan ChatGPT, Claude o Gemini.", codigo: 'add_node("redactor", redactor)', con: ["informacion", "clasificador", "caja"] },
  clasificador: { nombre: "Clasificador", ia: true, que: "Una IA que lee el mensaje y elige por cuál salida enviarlo.",
    lee: ["mensaje"], da: ["tipo"], tiempo: "1,1 s, o lo que tarde la IA", gasto: "Unos 60 tokens (fragmentos de palabra) por mensaje",
    salidas: [["consulta", "preguntas comunes"], ["reclamo", "el cliente pide una devolución"], ["basura", "publicidad, estafas o texto sin sentido"]],
    ojo: "Reclamo es solo cuando piden dinero: preguntar por un pedido es una consulta. Conecta «consulta» y «reclamo», o los mensajes se pierden. «Basura» es opcional: sin cinta, esos mensajes siguen como consulta.",
    real: "La recepción que deriva cada caso al área correcta.", codigo: 'add_conditional_edges("clasificador", …)', con: ["redactor", "buscador", "papelera"] },
  buscador: { nombre: "Buscador", que: "Consulta un sistema de la tienda y anota el resultado en el mensaje.",
    lee: ["mensaje"], da: ["pedido", "stock", "envio", "historial"], tiempo: "0,8 s",
    uso: "Selecciónalo para elegir qué busca: pedidos, stock, envíos o clientes.", ojo: "Cada Buscador busca una sola clase de dato. Para buscar dos, coloca dos Buscadores seguidos.",
    real: "Una consulta a la base de datos de tu negocio.", codigo: 'add_node("buscador", buscar_pedido)', con: ["clasificador", "persona", "caja"] },
  caja: { nombre: "Caja", que: "Devuelve el dinero al cliente.",
    lee: ["pedido"], da: ["plata"], tiempo: "0,8 s", uso: "Recomendado: que solo reciba lo que aprobó una Persona, por su salida «sí».", ojo: "Paga solo pedidos de quien escribe, y nunca dos veces el mismo. Pero no sabe si el reclamo es una trampa.",
    real: "Un sistema de pagos, como Mercado Pago o Stripe.", codigo: 'add_node("caja", caja)', con: ["buscador", "persona", "redactor"] },
  filtro: { nombre: "Filtro", que: "Separa lo nuevo de lo que ya entró antes.",
    lee: ["mensaje"], da: ["repetido"], tiempo: "0,5 s", salidas: [["nuevo", "es la primera vez que llega"], ["repetido", "ya hay un ticket por lo mismo"]],
    ojo: "Antes del Clasificador, solo frena copias: el mismo texto de la misma persona. En la salida «reclamo», también reconoce el mismo pedido aunque cambien las palabras. Las consultas ya clasificadas pasan siempre.", uso: "Tiene dos lugares posibles. Primero de todo, para no gastar IA en copias: envía «repetido» a una Papelera. O en la salida «reclamo» del Clasificador: envía «repetido» al Redactor. Puedes usar los dos.",
    real: "El control que evita atender y pagar dos veces el mismo caso.", codigo: 'compile(store=memoria)', con: ["clasificador", "papelera", "redactor"] },
  papelera: { nombre: "Papelera", que: "Guarda los mensajes apartados, separados por motivo, hasta que decidas: recuperarlos o destruirlos.",
    lee: [], da: [], tiempo: "0,9 s", uso: "Conéctala a «basura» del Clasificador, a «excedido» del Límite o a «repetido» de un Filtro que esté primero. Selecciónala para revisar cada mensaje.",
    ojo: "Mientras un mensaje está aquí, nadie le responde. Guarda los últimos 50. El número naranja indica cuántos faltan revisar.",
    real: "La carpeta de correo no deseado.", codigo: 'add_edge("papelera", END)', con: ["clasificador", "limite", "filtro"] },
  limite: { nombre: "Límite", que: "Deja pasar solo unos pocos mensajes por persona cada día.",
    lee: ["mensaje"], da: ["cupo"], tiempo: "0,3 s", salidas: [["pasa", "todavía le quedan mensajes"], ["excedido", "ya usó todos los del día"]],
    uso: "Colócalo justo después de la Entrada, antes de cualquier IA. Conecta «excedido» a una Papelera. Selecciónalo para elegir cuántos mensajes permite.",
    ojo: "Cuenta mensajes, no los lee: así frena a quien escribe de más sin gastar tokens. Con un límite muy bajo, también frena a clientes reales.",
    real: "El límite de uso que tiene cualquier servicio en internet, por número de teléfono o por cuenta.", codigo: 'limitador.hit(RateLimitItemPerDay(3), cliente)', con: ["entrada", "clasificador", "papelera"] },
  informacion: { nombre: "Información", que: "Le agrega al mensaje lo que cualquiera puede saber de tu negocio.",
    lee: [], da: ["negocio"], tiempo: "0,4 s", uso: "Colócala en cualquier punto antes del Redactor. Selecciónala para escribir el texto.",
    ojo: "No responde: solo le da contexto al Redactor. Escribe únicamente datos públicos, porque pueden llegar al cliente. Lo que cambia seguido, como el stock, conviene consultarlo con un Buscador.",
    real: "La página de preguntas frecuentes o el folleto de tu negocio.", codigo: 'add_node("informacion", informacion)', con: ["redactor", "buscador", "clasificador"] },
  persona: { nombre: "Persona", que: "Detiene el mensaje hasta que decidas si se aprueba.",
    lee: ["mensaje", "pedido", "historial"], da: ["revision"], tiempo: "Hasta que decidas", salidas: [["sí", "lo aprobaste"], ["no", "lo rechazaste"]],
    ojo: "Colócala después del Buscador para ver los datos del pedido antes de decidir. Los demás mensajes no se detienen.",
    real: "Una persona de tu equipo que aprueba las devoluciones.", codigo: 'interrupt("¿Aprobar la devolución?")', con: ["buscador", "caja", "redactor"] },
  entrada: { nombre: "Entrada", que: "Punto de llegada de los mensajes de los clientes.", lee: [], da: ["mensaje"],
    ojo: "Tiene una sola salida: todos los mensajes empiezan en el mismo lugar.", uso: "Selecciónala para leer los mensajes de los clientes.", real: "El WhatsApp, el correo o el chat de tu web.", codigo: 'add_edge(START, "clasificador")', con: ["clasificador", "redactor"] },
  salida: { nombre: "Camión", que: "Entrega la respuesta al cliente y cierra el caso.", lee: ["respuesta"], da: [],
    ojo: "Si ningún Redactor escribió una respuesta, sale vacío.", uso: "Selecciónalo para leer todas las entregas.", real: "El envío de la respuesta por el mismo canal.", codigo: 'add_edge("redactor", END)', con: ["redactor"] },
  cinta: { nombre: "Cinta", que: "Lleva los mensajes de una máquina a la siguiente.",
    ojo: "De cada flecha sale una sola cinta, pero a una máquina le pueden llegar varias. No se cruzan: si una choca con otra, dale la vuelta.", uso: "Arrastra desde una flecha naranja: la cinta sigue tu mano. Si la sueltas antes de llegar, arrastra su punta para alargarla o acortarla.",
    real: "El orden de los pasos: qué se hace después de qué.", codigo: 'add_edge("buscador", "caja")', con: ["entrada", "salida"] },
  mensaje: { nombre: "Mensaje", que: "El caso de un cliente. Cada máquina le agrega un sello con su resultado.", sellos: ["tipo", "negocio", "pedido", "cupo", "repetido", "revision", "plata", "respuesta"],
    ojo: "Las máquinas no se comunican entre sí: solo conocen lo que lleva el mensaje.", uso: "Con la fábrica en marcha, selecciónalo para leer su contenido.",
    real: "El expediente de un caso, que pasa de un área a otra.", codigo: "class Ficha(TypedDict): …", con: ["clasificador", "redactor"] },
};

// Las clases de Buscador: qué busca cada una y qué dato anota.
export const CLASES = {
  pedidos: { clase: "Pedidos", funcion: "buscar_pedido", que: "Busca el pedido: producto, precio y entrega.", da: ["pedido"], ojo: "Necesita un número de 4 cifras en el mensaje. Solo encuentra los pedidos de quien escribe: el de otra persona es como si no existiera." },
  stock: { clase: "Stock", funcion: "buscar_stock", que: "Busca el producto: unidades disponibles y precio.", da: ["stock"], ojo: "Necesita el nombre de un producto en el mensaje. Hay mochilas, auriculares, zapatillas y lámparas." },
  envios: { clase: "Envíos", funcion: "buscar_envio", que: "Busca el destino: días de entrega y costo.", da: ["envio"], ojo: "Necesita una ciudad en el mensaje. Hay envíos a Rosario, Córdoba y Mendoza." },
  clientes: { clase: "Clientes", funcion: "buscar_cliente", que: "Busca al cliente: cuántas compras y devoluciones tiene.", da: ["historial"], ojo: "Colócalo antes de la Persona: el historial ayuda a decidir. El Redactor no lo lee." },
};
// La ficha de una máquina concreta: la de un Buscador depende de su clase.
export const cosa = ({ tipo, clase }) => (tipo === "buscador" ? { ...COSAS.buscador, ...CLASES[clase ?? "pedidos"] } : COSAS[tipo]);

/* ---------- Piezas visuales ---------- */
function lienzoDe(lado, unidades, dibujar) {
  const d = Math.max(2, devicePixelRatio || 1), c = h("canvas", { width: lado * d, height: lado * d }), g = c.getContext("2d");
  c.style.width = c.style.height = `${lado}px`; c.setAttribute("aria-hidden", "true"); g.scale(lado * d / unidades, lado * d / unidades); dibujar(g); return c;
}
export const icono = (tipo, lado = 40) => lienzoDe(lado, 100, (g) => pieza(g, tipo, .4));
export const iconoDato = (d, lado = 36) => lienzoDe(lado, 40, (g) => dato(g, d));
const casillaDato = (d) => h("li", {}, h("span", { className: "casilla" }, iconoDato(d)), h("span", { textContent: DATOS[d] }));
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
export function cartel(rect, tipo, { completo, estado, pie, clase } = {}, demora = 120) {
  clearTimeout(espera);
  espera = setTimeout(() => {
    const x = clase ? cosa({ tipo, clase }) : COSAS[tipo], c = $("cartel");
    c.replaceChildren(...[h("h3", { textContent: clase ? `${tr(x.nombre)}: ${tr(x.clase)}` : x.nombre }), h("div", {}, ...[estado && pintarEstado(h("p"), estado()), h("p", { textContent: x.que }), completo && receta(x), completo && x.tiempo && tabla([["Usa IA", x.ia ? "Sí" : "No"], ["Tiempo", x.tiempo]]), h("p", { className: "pie", textContent: pie })].filter(Boolean))]);
    c.hidden = false;
    const r = rect(), a = c.getBoundingClientRect(), z = Number(document.body.style.getPropertyValue("--z")) || 1, entre = (v, max) => Math.max(8, Math.min(v, max - 8));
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
    info.bloqueada && h("p", { className: "suave", textContent: tr("Bloqueada: se desbloquea en el {}.", info.aparece.toLowerCase()) }),
    h("div", { className: "presenta" }, h("span", { className: "casilla grande" }, icono(tipo, 92)), h("p", { textContent: x.que })),
    receta(x),
    (x.tiempo || x.salidas) && tabla([x.tiempo && ["Usa IA", x.ia ? "Sí (tanque celeste)" : "No"], x.tiempo && ["Tiempo", x.tiempo], x.gasto && ["Gasto", x.gasto], ...(tipo === "buscador" ? Object.values(CLASES).map((c) => [tr("Clase «{}»", tr(c.clase)), c.que]) : []), ...(x.salidas ?? []).map(([s, q]) => [tr("Salida «{}»", tr(s)), q]), info.aparece && ["Aparece en", info.aparece]]),
    nota("Cómo se usa", x.uso), nota("Importante", x.ojo, "ojo"), nota("En un negocio real", x.real),
    h("div", { className: "nota" }, h("h4", { textContent: "En LangGraph" }), h("code", { textContent: nombresEnCodigo(x.codigo) })),
    h("div", { className: "nota" }, h("h4", { textContent: "Se usa con" }), h("div", { className: "enlaces" }, ...x.con.map((t) => h("button", { type: "button", onclick: () => ver(t) }, icono(t, 34), tr(COSAS[t].nombre))))),
    info.poner && h("button", { type: "button", className: "si poner", textContent: "Construir", onclick: () => tomar(tipo) }),
  ].filter(Boolean));
  d.scrollTop = 0;
}
