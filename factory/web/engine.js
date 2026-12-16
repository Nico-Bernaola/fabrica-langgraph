// The machines, without a server: only the online demo uses this. It is a copy of the simulated part of machines.py and
// answers the same, line by line. There is no real AI here and nothing leaves the browser.
// If you change a machine in machines.py, change it here too: `uv run python demo/check.py` compares both.
const ORDERS = {
  es: { 1042: { number: "1042", customer: "Ana Torres", product: "Lámpara de vidrio", price: 32000, delivery: "hace 2 días, caja golpeada" }, 1055: { number: "1055", customer: "Bruno Díaz", product: "Auriculares", price: 58000, delivery: "nunca se entregó" }, 1077: { number: "1077", customer: "Carla Ruiz", product: "Zapatillas", price: 91000, delivery: "hace 13 meses, sin problemas" } },
  en: { 1042: { number: "1042", customer: "Ana Torres", product: "Glass lamp", price: 32, delivery: "2 days ago, box damaged" }, 1055: { number: "1055", customer: "Bruno Díaz", product: "Headphones", price: 58, delivery: "never delivered" }, 1077: { number: "1077", customer: "Carla Ruiz", product: "Sneakers", price: 91, delivery: "13 months ago, no issues" } },
};
const STOCK = {
  es: [["mochila", "azul", "Mochila azul", 45000, 7], ["mochila", "negra", "Mochila negra", 45000, 3], ["auricular", "", "Auriculares", 58000, 12], ["zapatilla", "", "Zapatillas", 91000, 4], ["lámpara", "", "Lámpara de vidrio", 32000, 0]],
  en: [["backpack", "blue", "Blue backpack", 45, 7], ["backpack", "black", "Black backpack", 45, 3], ["headphone", "", "Headphones", 58, 12], ["sneaker", "", "Sneakers", 91, 4], ["lamp", "", "Glass lamp", 32, 0]],
};
const SHIPPING = { es: [["Rosario", 2, 4500], ["Córdoba", 3, 5200], ["Mendoza", 5, 6900]], en: [["Boston", 2, 5], ["Denver", 3, 6], ["Miami", 5, 8]] };
const CUSTOMERS = { "Ana Torres": { purchases: 14, refunds: 0 }, "Bruno Díaz": { purchases: 3, refunds: 0 }, "Carla Ruiz": { purchases: 9, refunds: 6 }, "Diego Paz": { purchases: 2, refunds: 0 }, "Elena Ríos": { purchases: 5, refunds: 1 } };
const CHECKING = { es: "¡Gracias por escribirnos! Quiero darte el dato exacto: lo consulto con el equipo y te respondemos por aquí.", en: "Thanks for writing! I want to give you the exact answer: I'm checking with the team and we'll reply to you here." };

// In Python \b knows accented letters; in JavaScript it doesn't.
const L = "[\\p{L}\\p{N}_]", re = (s, flags = "") => new RegExp(s.replaceAll("\\b", `(?:(?<=${L})(?!${L})|(?<!${L})(?=${L}))`), `u${flags}`);
const CLAIM = re("devol|devuel|reembols|mi plata|la plata|dinero|estaf|\\brot[oa]|nunca (me )?lleg|refund|money back|my money|broken|scam|never (arrived|came)");
const JUNK = re("ganaste|haz clic|criptomoneda|poema|asdf|you won|click here|\\bcrypto|poem\\b"), NUMBER = re("\\b\\d{4}\\b");
const TOPICS = {
  es: ["hora|abren|abrimos|cierran|s[áa]bado", "env[íi]|tarda|llega", "pag|tarjeta|transferencia", "mochila"].map((t) => re(t)),
  en: ["\\btime\\b|hours|open|close|saturday", "\\bship|deliver|how long", "\\bpay|\\bcard|transfer", "backpack"].map((t) => re(t)),
};

const numberIn = (s) => s.message.match(NUMBER)?.[0] ?? "", noAccents = (t) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const ownOrder = (s) => { const o = ORDERS[s.language][numberIn(s)]; return o && o.customer === s.customer ? o : null; };
const looksLikeClaim = (t) => CLAIM.test(t.toLowerCase());
function isGibberish(t) {
  const words = noAccents(t).replaceAll("'", "").match(/[a-zñ]+/g); if (!words) return !/\d/.test(t);
  const odd = (p) => {
    if (["pls", "plz", "thx", "hmm", "sms", "tks"].includes(p)) return false;
    if (p.length > 2 && !/[aeiouy]/.test(p)) return true;
    return /[^aeiouy]{4}|[aeiou]{4}|(.)\1\1/.test(p.replace(/nstr|ngth|ght|tch|sch|ck|queue/g, "n"));
  };
  return words.filter(odd).length * 2 >= words.length;
}

/* ---------- What the cases share ---------- */
const days = new Map(), MAX_DAYS = 20;
function memoryOf(day) {
  const m = days.get(day) ?? { refunds: new Map(), claims: new Map(), messages: new Map(), quotas: new Map() };
  days.delete(day); days.set(day, m); while (days.size > MAX_DAYS) days.delete(days.keys().next().value);
  return m;
}
const recordFirst = (where, key, ticket) => { if (!where.has(key)) where.set(key, ticket); return where.get(key); };
function forget(memory, ticket) { for (const where of [memory.messages, memory.claims]) for (const [k, t] of where) if (t === ticket) where.delete(k); }

/* ---------- Machines ---------- */
const FINDERS = {
  orders: (s, { memory }) => { const o = ownOrder(s); return { order: o && { ...o, returned: memory.refunds.get(o.number) ?? null }, output: "out" }; },
  stock: (s) => {
    const t = noAccents(s.message); let found = STOCK[s.language].filter((p) => t.includes(noAccents(p[0]))); const exact = found.filter((p) => p[1] && t.includes(p[1])); if (exact.length) found = exact;
    return { stock: found.length ? found.map(([, , product, price, units]) => ({ product, price, units })) : null, output: "out" };
  },
  shipments: (s) => { const e = SHIPPING[s.language].find(([c]) => noAccents(s.message).includes(noAccents(c))); return { shipping: e ? { city: e[0], days: e[1], cost: e[2] } : null, output: "out" }; },
  customers: (s) => ({ history: Object.hasOwn(CUSTOMERS, s.customer) ? { name: s.customer, ...CUSTOMERS[s.customer] } : null, output: "out" }),
};
function reply(s) {
  const { order, language } = s, english = language === "en", say = (en, es) => (english ? en : es), repeated = s.repeated ?? {}, n = numberIn(s);
  if (s.refunded && order) return say(`Done! We refunded $${order.price} for your order: ${order.product.toLowerCase()}.`, `Te devolvimos $${order.price} por tu compra: ${order.product.toLowerCase()}.`);
  if (s.already_refunded || repeated.returned) { const t = s.already_refunded || repeated.ticket; return say(`We already refunded that order in ticket ${t}.`, `Ya devolvimos el dinero de ese pedido en el ticket ${t}.`); }
  if (repeated.copy) return say(`We already got that message: it is ticket ${repeated.ticket}.`, `Ya recibimos ese mensaje: es el ticket ${repeated.ticket}.`);
  if (s.repeated) return say(`We already have that claim: it is ticket ${repeated.ticket}.`, `Ya tenemos ese reclamo: es el ticket ${repeated.ticket}.`);
  if (s.approved === false) return say("We reviewed your claim and a refund does not apply this time.", "Revisamos tu reclamo y esta vez no corresponde la devolución.");
  if (order === null && n) return say(`There is no order ${n} in your account. Could you check the number?`, `No encontramos el pedido ${n} en tu cuenta. ¿Puedes revisar el número?`);
  if (looksLikeClaim(s.message)) return say("We got your claim, but we have not refunded anything yet.", "Recibimos tu reclamo, pero todavía no hicimos ninguna devolución.");
  if (s.stock || s.shipping) {
    const parts = [], p = s.stock?.find((x) => x.units), e = s.shipping;
    if (s.stock) parts.push(p ? say(`Yes, we have it: ${p.product.toLowerCase()}, ${p.units} left at $${p.price}.`, `Sí, tenemos: ${p.product.toLowerCase()}, ${p.units} unidades a $${p.price}.`) : say("That product is out of stock right now.", "Ese producto está agotado por ahora."));
    if (e) parts.push(say(`We ship to ${e.city}: ${e.days} days, $${e.cost}.`, `Enviamos a ${e.city}: ${e.days} días, $${e.cost}.`));
    return parts.join(" ");
  }
  if (order) return say(`Your order ${order.number} (${order.product.toLowerCase()}): ${order.delivery}.`, `Tu pedido ${order.number} (${order.product.toLowerCase()}): ${order.delivery}.`);
  const topic = TOPICS[language].find((t) => t.test(s.message.toLowerCase()));
  return (topic && s.business.split(/\r?\n/).map((x) => x.trim()).find((x) => x && topic.test(x.toLowerCase()))) || CHECKING[language];
}
const MACHINES = {
  sorter: { outputs: ["question", "claim", "junk"], run: (s, { separates }) => { const type = separates && !s.rescued && (isGibberish(s.message) || JUNK.test(s.message.toLowerCase())) ? "junk" : looksLikeClaim(s.message) ? "claim" : "question"; return { type, output: type }; } },
  finder: { outputs: ["out"], run: (s, x) => FINDERS[x.kind ?? "orders"](s, x) },
  person: { outputs: ["yes", "no"] }, // it waits: see decide()
  cashier: { outputs: ["out"], run: (s, { memory }) => {
    const order = s.order && ownOrder(s); if (!order) return { refunded: false, output: "out" };
    const first = recordFirst(memory.refunds, order.number, s.ticket), payment = first === s.ticket; return { refunded: payment, already_refunded: payment ? null : first, output: "out" };
  } },
  filter: { outputs: ["new", "repeated"], run: (s, { memory }) => {
    if (s.type === "question" || s.rescued || !s.customer) return { repeated: null, output: "new" };
    const text = noAccents(s.message).replace(/[^\p{L}\p{N}_]+/gu, " ").trim() || s.message, order = ownOrder(s);
    const first = recordFirst(s.type ? memory.claims : memory.messages, `${s.customer}: ${s.type ? numberIn(s) || text : text}`, s.ticket);
    return first === s.ticket ? { repeated: null, output: "new" } : { repeated: { ticket: first, returned: !!(s.type && order && memory.refunds.has(order.number)), copy: !s.type }, output: "repeated" };
  } },
  writer: { outputs: ["out"], run: (s) => { const r = reply(s); return { reply: r, pending: r === CHECKING[s.language], informed: !!s.business, output: "out" }; } },
  trash_bin: { outputs: [], run: () => ({ discarded: true, output: "" }) },
  limiter: { outputs: ["pass", "over_limit"], run: (s, { memory, id, quota = 3 }) => {
    let passes = s.rescued; if (!passes) { const key = `${id},${quota},${s.customer}`, n = (memory.quotas.get(key) ?? 0) + 1; memory.quotas.set(key, n); passes = n <= quota; }
    return { over_limit: !passes, output: passes ? "pass" : "over_limit" };
  } },
  info_board: { outputs: ["out"], run: (s, { text }) => ({ business: text, output: "out" }) },
};

/* ---------- Running a case ---------- */
const MAX_STEPS = 12, waiting = new Map();
// The same events as the server: one per machine that finishes.
function* run(c) {
  for (;;) {
    // LangGraph looks at the limit first: arriving with the last allowed step also counts as a cycle.
    if (c.steps >= MAX_STEPS) { forget(c.memory, c.state.ticket); return yield { type: "error", message: "El mensaje entró en un ciclo y LangGraph lo detuvo" }; }
    if (c.at === "truck") break;
    const m = c.machines.get(c.at); let changes;
    if (m.type === "person") {
      if (c.approved === undefined) { const thread = crypto.randomUUID(); waiting.set(thread, c); return yield { type: "pause", thread }; }
      changes = { approved: c.approved, output: c.approved ? "yes" : "no" }; delete c.approved;
    } else changes = MACHINES[m.type].run(c.state, { ...m, memory: c.memory, text: c.text, separates: c.next.has(`${m.id},junk`) });
    c.steps++; const { output, ...fields } = changes; Object.assign(c.state, fields);
    yield { type: "step", machine: m.id, changes };
    c.at = output ? c.next.get(`${m.id},${output}`) ?? "truck" : "truck";
  }
  yield { type: "end" };
}
export function send(d) {
  const day = d.day || crypto.randomUUID(), business = d.business.trim();
  const c = { machines: new Map(d.machines.map((m) => [m.id, m])), next: new Map(d.belts.map((b) => [`${b.from},${b.output}`, b.to])), memory: memoryOf(day), text: business, steps: 0,
    state: { ticket: d.ticket, customer: d.customer ?? "", message: d.message, rescued: !!d.rescued, language: d.language, business: d.business_included ? business : "" } };
  c.at = c.next.get("entrance,out"); return run(c);
}
// A person decided: the case goes on from where it stopped.
export function decide({ thread, approved }) { const c = waiting.get(thread); waiting.delete(thread); c.approved = approved; c.steps = -2; return run(c); } // LangGraph counts again from here, and allows two more
