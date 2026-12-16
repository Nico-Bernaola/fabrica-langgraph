// Reading and writing what stays in the browser: levels, sandbox and settings.
// Before the code was translated, everything was saved under Spanish names. Those entries are read, converted and left
// as they were: whoever comes from an old version loses nothing.
const OLD = { factory: "fabrica", "factory-sandbox": "fabrica-sandbox", "factory-settings": "fabrica-ajustes" };
const KEYS = {
  maquinas: "machines", cintas: "belts", numero: "number", nivel: "level", pasados: "passed", papelera: "trash", conInformacion: "hasInfoBoard",
  tipo: "type", clase: "kind", cupo: "quota", informado: "informed", desde: "from", puerto: "output", hasta: "to", casillas: "cells",
  por: "reason", cliente: "customer", texto: "text", repetido: "repeated", excedido: "over_limit", devuelto: "returned", copia: "copy",
  barra: "bar", volumen: "volume", velocidad: "speed", avisarIA: "warnAI", tamano: "size", grande: "large", calma: "calm", idioma: "language", negocio: "business", condiciones: "terms",
};
const WORDS = {
  entrada: "entrance", salida: "truck", redactor: "writer", clasificador: "sorter", buscador: "finder", caja: "cashier", persona: "person", filtro: "filter", papelera: "trash_bin", trituradora: "trash_bin", limite: "limiter", informacion: "info_board",
  sale: "out", consulta: "question", reclamo: "claim", basura: "junk", si: "yes", nuevo: "new", repetido: "repeated", pasa: "pass", excedido: "over_limit",
  pedidos: "orders", envios: "shipments", clientes: "customers", destruido: "destroyed",
};
// Only these hold names from the code. The rest is written by people and isn't touched.
const CODED = new Set(["id", "tipo", "clase", "desde", "puerto", "hasta", "por", "original", "barra"]);

function convert(x, key) {
  if (Array.isArray(x)) return x.map((y) => convert(y, key));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [Object.hasOwn(KEYS, k) ? KEYS[k] : k, convert(v, k)]));
  return typeof x === "string" && CODED.has(key) ? x.replace(/^[a-z]+/, (w) => (Object.hasOwn(WORDS, w) ? WORDS[w] : w)) : x;
}
// Null if there is nothing saved. A damaged entry fails: whoever calls decides what to do.
export function readSaved(name) { const now = localStorage.getItem(name), g = now ? JSON.parse(now) : convert(JSON.parse(localStorage.getItem(OLD[name]))); return name === "factory" ? perLevel(g) : g; }
// There used to be three levels and the free mode, numbered, all sharing one factory. Now each level keeps its own.
const FIRST_LEVELS = ["first", "refunds", "trick", "free"];
function perLevel(g) {
  if (!g || g.factories) return g;
  const { level = 0, passed = 0, ...factory } = g, id = FIRST_LEVELS[level] ?? "first";
  return { level: id, done: FIRST_LEVELS.slice(0, Math.min(passed, 3)), factories: { [id]: factory } };
}
export const writeSaved = (name, data) => localStorage.setItem(name, JSON.stringify(data));
export function eraseSaved(name) { localStorage.removeItem(name); localStorage.removeItem(OLD[name]); }
