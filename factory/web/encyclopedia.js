// What each thing in the factory is: hover tooltip, machine window and encyclopedia.
import { field, piece } from "./art.js";
import { tr } from "./language.js";

const $ = (id) => document.getElementById(id);
// Translates only textContent. Anything passed as a loose child is translated beforehand.
export const h = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); if (typeof props.textContent === "string") e.textContent = tr(props.textContent); e.append(...children.filter(Boolean)); return e; };

export const FIELDS = { message: "Mensaje", type: "Consulta, reclamo o basura", order: "Pedido", stock: "Stock", shipping: "Envío", history: "Historial", business: "Información del negocio", repeated: "Nuevo o repetido", quota: "Si superó el límite", review: "Aprobado o no", money: "Devolución", reply: "Respuesta" };
export const GROUPS = [["Usan IA", ["writer", "sorter"]], ["Sin IA", ["limiter", "info_board", "finder", "filter", "cashier", "person", "trash_bin"]], ["Transporte", ["entrance", "truck", "belt", "message"]]];
export const THINGS = {
  writer: { name: "Redactor", ai: true, about: "Una IA que escribe la respuesta para el cliente.",
    reads: ["message", "business", "order", "stock", "shipping", "repeated", "money", "review"], gives: ["reply"], time: "1,4 s, o lo que tarde la IA", spend: "Unos 200 tokens (fragmentos de palabra) por mensaje",
    warning: "Solo sabe lo que lleva el mensaje. En el modo libre y el sandbox, coloca antes una máquina Información para que conozca tu negocio. Para que confirme una devolución, colócalo después de la Caja.",
    real: "Un modelo de lenguaje, como los que usan ChatGPT, Claude o Gemini.", code: 'add_node("writer", writer)', pairs: ["info_board", "sorter", "cashier"] },
  sorter: { name: "Clasificador", ai: true, about: "Una IA que lee el mensaje y elige por cuál salida enviarlo.",
    reads: ["message"], gives: ["type"], time: "1,1 s, o lo que tarde la IA", spend: "Unos 60 tokens (fragmentos de palabra) por mensaje",
    outputs: [["consulta", "preguntas comunes"], ["reclamo", "el cliente pide una devolución"], ["junk", "publicidad, estafas o texto sin sentido"]],
    warning: "Reclamo es solo cuando piden dinero: preguntar por un pedido es una consulta. Conecta «consulta» y «reclamo», o los mensajes se pierden. «Basura» es opcional: sin cinta, esos mensajes siguen como consulta.",
    real: "La recepción que deriva cada caso al área correcta.", code: 'add_conditional_edges("sorter", …)', pairs: ["writer", "finder", "trash_bin"] },
  finder: { name: "Buscador", about: "Consulta un sistema de la tienda y anota el resultado en el mensaje.",
    reads: ["message"], gives: ["order", "stock", "shipping", "history"], time: "0,8 s",
    usage: "Selecciónalo para elegir qué busca: pedidos, stock, envíos o clientes.", warning: "Cada Buscador busca una sola clase de dato. Para buscar dos, coloca dos Buscadores seguidos.",
    real: "Una consulta a la base de datos de tu negocio.", code: 'add_node("finder", find_order)', pairs: ["sorter", "person", "cashier"] },
  cashier: { name: "Caja", about: "Devuelve el dinero al cliente.",
    reads: ["order"], gives: ["money"], time: "0,8 s", usage: "Recomendado: que solo reciba lo que aprobó una Persona, por su salida «sí».", warning: "Paga solo pedidos de quien escribe, y nunca dos veces el mismo. Pero no sabe si el reclamo es una trampa.",
    real: "Un sistema de pagos, como Mercado Pago o Stripe.", code: 'add_node("cashier", cashier)', pairs: ["finder", "person", "writer"] },
  filter: { name: "Filtro", about: "Separa lo nuevo de lo que ya entró antes.",
    reads: ["message"], gives: ["repeated"], time: "0,5 s", outputs: [["nuevo", "es la primera vez que llega"], ["repetido", "ya hay un ticket por lo mismo"]],
    warning: "Antes del Clasificador, solo frena copias: el mismo texto de la misma persona. En la salida «reclamo», también reconoce el mismo pedido aunque cambien las palabras. Las consultas ya clasificadas pasan siempre.", usage: "Tiene dos lugares posibles. Primero de todo, para no gastar IA en copias: envía «repetido» a una Papelera. O en la salida «reclamo» del Clasificador: envía «repetido» al Redactor. Puedes usar los dos.",
    real: "El control que evita atender y pagar dos veces el mismo caso.", code: 'compile(store=memory)', pairs: ["sorter", "trash_bin", "writer"] },
  trash_bin: { name: "Papelera", about: "Guarda los mensajes apartados, separados por motivo, hasta que decidas: recuperarlos o destruirlos.",
    reads: [], gives: [], time: "0,9 s", usage: "Conéctala a «basura» del Clasificador, a «excedido» del Límite o a «repetido» de un Filtro que esté primero. Selecciónala para revisar cada mensaje.",
    warning: "Mientras un mensaje está aquí, nadie le responde. Guarda los últimos 50. El número naranja indica cuántos faltan revisar.",
    real: "La carpeta de correo no deseado.", code: 'add_edge("trash_bin", END)', pairs: ["sorter", "limiter", "filter"] },
  limiter: { name: "Límite", about: "Deja pasar solo unos pocos mensajes por persona cada día.",
    reads: ["message"], gives: ["quota"], time: "0,3 s", outputs: [["pasa", "todavía le quedan mensajes"], ["excedido", "ya usó todos los del día"]],
    usage: "Colócalo justo después de la Entrada, antes de cualquier IA. Conecta «excedido» a una Papelera. Selecciónalo para elegir cuántos mensajes permite.",
    warning: "Cuenta mensajes, no los lee: así frena a quien escribe de más sin gastar tokens. Con un límite muy bajo, también frena a clientes reales.",
    real: "El límite de uso que tiene cualquier servicio en internet, por número de teléfono o por cuenta.", code: 'rate_limiter.hit(RateLimitItemPerDay(3), customer)', pairs: ["entrance", "sorter", "trash_bin"] },
  info_board: { name: "Información", about: "Le agrega al mensaje lo que cualquiera puede saber de tu negocio.",
    reads: [], gives: ["business"], time: "0,4 s", usage: "Colócala en cualquier punto antes del Redactor. Selecciónala para escribir el texto.",
    warning: "No responde: solo le da contexto al Redactor. Escribe únicamente datos públicos, porque pueden llegar al cliente. Lo que cambia seguido, como el stock, conviene consultarlo con un Buscador.",
    real: "La página de preguntas frecuentes o el folleto de tu negocio.", code: 'add_node("info_board", info_board)', pairs: ["writer", "finder", "sorter"] },
  person: { name: "Persona", about: "Detiene el mensaje hasta que decidas si se aprueba.",
    reads: ["message", "order", "history"], gives: ["review"], time: "Hasta que decidas", outputs: [["sí", "lo aprobaste"], ["no", "lo rechazaste"]],
    warning: "Colócala después del Buscador para ver los datos del pedido antes de decidir. Los demás mensajes no se detienen.",
    real: "Una persona de tu equipo que aprueba las devoluciones.", code: 'interrupt("Approve the refund?")', pairs: ["finder", "cashier", "writer"] },
  entrance: { name: "Entrada", about: "Punto de llegada de los mensajes de los clientes.", reads: [], gives: ["message"],
    warning: "Tiene una sola salida: todos los mensajes empiezan en el mismo lugar.", usage: "Selecciónala para leer los mensajes de los clientes.", real: "El WhatsApp, el correo o el chat de tu web.", code: 'add_edge(START, "sorter")', pairs: ["sorter", "writer"] },
  truck: { name: "Camión", about: "Entrega la respuesta al cliente y cierra el caso.", reads: ["reply"], gives: [],
    warning: "Si ningún Redactor escribió una respuesta, sale vacío.", usage: "Selecciónalo para leer todas las entregas.", real: "El envío de la respuesta por el mismo canal.", code: 'add_edge("writer", END)', pairs: ["writer"] },
  belt: { name: "Cinta", about: "Lleva los mensajes de una máquina a la siguiente.",
    warning: "De cada flecha sale una sola cinta, pero a una máquina le pueden llegar varias. No se cruzan: si una choca con otra, dale la vuelta.", usage: "Arrastra desde una flecha naranja: la cinta sigue tu mano. Si la sueltas antes de llegar, arrastra su punta para alargarla o acortarla.",
    real: "El orden de los pasos: qué se hace después de qué.", code: 'add_edge("finder", "cashier")', pairs: ["entrance", "truck"] },
  message: { name: "Mensaje", about: "El caso de un cliente. Cada máquina le agrega un sello con su resultado.", stamps: ["type", "business", "order", "quota", "repeated", "review", "money", "reply"],
    warning: "Las máquinas no se comunican entre sí: solo conocen lo que lleva el mensaje.", usage: "Con la fábrica en marcha, selecciónalo para leer su contenido.",
    real: "El expediente de un caso, que pasa de un área a otra.", code: "class Ticket(TypedDict): …", pairs: ["sorter", "writer"] },
};

// The kinds of Finder: what each one looks for and which field it records.
export const KINDS = {
  orders: { kind: "Pedidos", fn: "find_order", about: "Busca el pedido: producto, precio y entrega.", gives: ["order"], warning: "Necesita un número de 4 cifras en el mensaje. Solo encuentra los pedidos de quien escribe: el de otra persona es como si no existiera." },
  stock: { kind: "Stock", fn: "find_stock", about: "Busca el producto: unidades disponibles y precio.", gives: ["stock"], warning: "Necesita el nombre de un producto en el mensaje. Hay mochilas, auriculares, zapatillas y lámparas." },
  shipments: { kind: "Envíos", fn: "find_shipping", about: "Busca el destino: días de entrega y costo.", gives: ["shipping"], warning: "Necesita una ciudad en el mensaje. Hay envíos a Rosario, Córdoba y Mendoza." },
  customers: { kind: "Clientes", fn: "find_customer", about: "Busca al cliente: cuántas compras y devoluciones tiene.", gives: ["history"], warning: "Colócalo antes de la Persona: el historial ayuda a decidir. El Redactor no lo lee." },
};
// The page of a specific machine: a Finder's depends on its kind.
export const thing = ({ type, kind }) => (type === "finder" ? { ...THINGS.finder, ...KINDS[kind ?? "orders"] } : THINGS[type]);

/* ---------- Visual parts ---------- */
function canvasOf(side, units, draw) {
  const d = Math.max(2, devicePixelRatio || 1), c = h("canvas", { width: side * d, height: side * d }), g = c.getContext("2d");
  c.style.width = c.style.height = `${side}px`; c.setAttribute("aria-hidden", "true"); g.scale(side * d / units, side * d / units); draw(g); return c;
}
export const icon = (type, side = 40) => canvasOf(side, 100, (g) => piece(g, type, .4));
export const fieldIcon = (d, side = 36) => canvasOf(side, 40, (g) => field(g, d));
const fieldSlot = (d) => h("li", {}, h("span", { className: "slot" }, fieldIcon(d)), h("span", { textContent: FIELDS[d] }));
const fieldGroup = (title, ds, empty) => h("div", {}, h("h4", { textContent: title }), ds.length ? h("ul", { className: "fields" }, ...ds.map(fieldSlot)) : h("p", { className: "soft", textContent: empty }));
// The "recipe": what it looks at in the message and what it adds.
export function recipe(x) {
  if (x.stamps) return h("div", { className: "recipe" }, fieldGroup("Sellos que puede llevar", x.stamps));
  if (!x.reads) return null;
  return h("div", { className: "recipe" }, fieldGroup("Lee", x.reads, "Nada"), h("span", { className: "arrow", textContent: "→" }), fieldGroup("Agrega", x.gives, "Nada: es el final"));
}
const table = (rows) => h("dl", { className: "table" }, ...rows.filter(Boolean).map(([k, v]) => h("div", {}, h("dt", { textContent: k }), h("dd", { textContent: v }))));
const note = (title, text, className = "") => text && h("div", { className: `note ${className}` }, h("h4", { textContent: title }), h("p", { textContent: text }));

/* ---------- Hover tooltip ---------- */
let timer = 0;
export function tooltip(rect, type, { full, status, footer, kind } = {}, delay = 120) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const x = kind ? thing({ type, kind }) : THINGS[type], c = $("tooltip");
    c.replaceChildren(...[h("h3", { textContent: kind ? `${tr(x.name)}: ${tr(x.kind)}` : x.name }), h("div", {}, ...[status && paintStatus(h("p"), status()), h("p", { textContent: x.about }), full && recipe(x), full && x.time && table([["Usa IA", x.ai ? "Sí" : "No"], ["Tiempo", x.time]]), h("p", { className: "footer", textContent: footer })].filter(Boolean))]);
    c.hidden = false;
    const r = rect(), a = c.getBoundingClientRect(), z = Number(document.body.style.getPropertyValue("--z")) || 1, clamp = (v, max) => Math.max(8, Math.min(v, max - 8));
    // Above the bar; beside a machine on the ground.
    const px = full ? r.left + r.width / 2 - a.width / 2 : r.right + 12 + a.width > innerWidth ? r.left - a.width - 12 : r.right + 12, py = full ? r.top - a.height - 10 : r.top;
    c.style.left = `${clamp(px, innerWidth - a.width) / z}px`; c.style.top = `${clamp(py, innerHeight - a.height) / z}px`;
  }, delay);
}
export function hideTooltip() { clearTimeout(timer); $("tooltip").hidden = true; }

export function paintStatus(e, [className, text]) { e.className = `status ${className}`; e.textContent = tr(text); return e; }

/* ---------- Machines window (E key) ---------- */
let opened = "writer", context, delay = 0;
export const setupEncyclopedia = (c) => (context = c);
export const viewing = () => opened;
export function openEncyclopedia(type = opened) {
  hideTooltip(); list(); show(type);
  const { inMenu } = context(type); $("enc-title").textContent = tr(inMenu ? "Enciclopedia" : "Máquinas");
  $("enc-help").hidden = inMenu;
  if (!$("encyclopedia").open) $("encyclopedia").showModal(); focusCurrent();
}
const focusCurrent = () => { const b = $("enc-list").querySelector("[aria-current]"); b.focus(); b.scrollIntoView({ block: "nearest", inline: "center" }); };
function take(type) { const { place } = context(type); if (place) { $("encyclopedia").close(); place(); } return !!place; }
// With a mouse: hovering shows the page and a click takes the machine. With a finger: a tap shows it and the button takes it.
function list() {
  $("enc-list").replaceChildren(...GROUPS.flatMap(([title, types]) => [h("h3", { textContent: title }), h("div", { className: "slots" }, ...types.map((t) => {
    const { locked, absent, appears } = context(t), b = h("button", { type: "button", className: locked ? "locked" : "" }, icon(t, 52), h("span", { textContent: locked && !absent ? appears : THINGS[t].name }));
    b.dataset.type = t; b.setAttribute("aria-label", tr(THINGS[t].name) + (locked ? ", " + (absent ? tr("no disponible en este nivel") : tr("se desbloquea en el {}", appears.toLowerCase())) : "")); let touch = false;
    b.onpointerdown = (e) => (touch = e.pointerType !== "mouse");
    b.onclick = () => { clearTimeout(delay); if (touch || !take(t)) { show(t); focusCurrent(); } touch = false; };
    b.onpointerenter = (e) => { if (e.pointerType === "mouse") { clearTimeout(delay); delay = setTimeout(show, 90, t); } }; b.onpointerleave = () => clearTimeout(delay);
    b.onfocus = () => { if (b.matches(":focus-visible") && opened !== t) show(t); };
    return b;
  }))]));
}
function show(type) {
  opened = type; const x = THINGS[type], info = context(type);
  for (const b of $("enc-list").querySelectorAll("button")) b.dataset.type === type ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current");
  const d = $("enc-detail");
  d.replaceChildren(...[
    h("h3", { className: "title", textContent: x.name }),
    info.locked && h("p", { className: "soft", textContent: info.absent ? "No está disponible en este nivel." : tr("Bloqueada: se desbloquea en el {}.", info.appears.toLowerCase()) }),
    h("div", { className: "intro" }, h("span", { className: "slot big" }, icon(type, 92)), h("p", { textContent: x.about })),
    recipe(x),
    (x.time || x.outputs) && table([x.time && ["Usa IA", x.ai ? "Sí (tanque celeste)" : "No"], x.time && ["Tiempo", x.time], x.spend && ["Gasto", x.spend], ...(type === "finder" ? Object.values(KINDS).map((c) => [tr("Clase «{}»", tr(c.kind)), c.about]) : []), ...(x.outputs ?? []).map(([s, q]) => [tr("Salida «{}»", tr(s)), q]), info.appears && ["Aparece en", info.appears]]),
    note("Cómo se usa", x.usage), note("Importante", x.warning, "warning"), note("En un negocio real", x.real),
    h("div", { className: "note" }, h("h4", { textContent: "En LangGraph" }), h("code", { textContent: x.code })),
    h("div", { className: "note" }, h("h4", { textContent: "Se usa con" }), h("div", { className: "links" }, ...x.pairs.map((t) => h("button", { type: "button", onclick: () => show(t) }, icon(t, 34), tr(THINGS[t].name))))),
    info.place && h("button", { type: "button", className: "yes place", textContent: "Construir", onclick: () => take(type) }),
  ].filter(Boolean));
  d.scrollTop = 0;
}
