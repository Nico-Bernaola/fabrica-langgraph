import { T, label, beltBase, field, pointAt, arrows, bubble, machine as paintMachine, message as drawMessage, ground, trace } from "./art.js";
import { openEncyclopedia, tooltip as showTooltip, KINDS, thing, h, icon, fieldIcon, viewing, paintStatus, setupEncyclopedia, recipe, hideTooltip } from "./encyclopedia.js";
import { LANGUAGES, numberLocale, setLanguage, tr } from "./language.js";
import { decide, send } from "./engine.js";
import { aiUses, ALL, LEVELS, problem, record } from "./levels.js";
import { eraseSaved, readSaved, writeSaved } from "./old-saves.js";
import { setVolume, playSound } from "./sound.js";
import { createTutorial } from "./tutorial.js";
import { makeDraggable } from "./windows.js";

const $ = (id) => document.getElementById(id);

/* ---------- Game rules ---------- */
// COLS and ROWS are what fits on screen at the start; the ground goes on in every direction, up to AREA.
const COLS = 34, ROWS = 16, AREA = { x: -40, y: -30, X: 74, Y: 46 }, SPEED = 105, GAP = 34;
const TYPES = {
  entrance: { name: "Entrada", outputs: ["out"] },
  truck: { name: "Camión", outputs: [] },
  writer: { name: "Redactor", outputs: ["out"], min: 1.4, ai: true },
  // The junk output appears along with the Trash bin. It goes last: it is what gets thrown away.
  sorter: { name: "Clasificador", get outputs() { return mode !== "menu" && (current().machines.includes("trash_bin") || machines.some((m) => m.type === "trash_bin")) ? ["question", "claim", "junk"] : ["question", "claim"]; }, min: 1.1, ai: true },
  finder: { name: "Buscador", outputs: ["out"], min: .8 },
  cashier: { name: "Caja", outputs: ["out"], min: .8 },
  person: { name: "Persona", outputs: ["yes", "no"], min: .3 },
  filter: { name: "Filtro", outputs: ["new", "repeated"], min: .5 },
  trash_bin: { name: "Papelera", outputs: [], min: .9 },
  limiter: { name: "Límite", outputs: ["pass", "over_limit"], min: .3 },
  info_board: { name: "Información", outputs: ["out"], min: .4 },
};
// The Sorter shows one colored arrow per output it has.
const drawing = (type) => (type === "sorter" && TYPES[type].outputs.length === 3 ? "sorter3" : type), drawMachine = (g, type, ...rest) => paintMachine(g, drawing(type), ...rest);
const OUTPUT = { question: "consulta", claim: "reclamo", junk: "basura", yes: "sí", no: "no", new: "nuevo", repeated: "repetido", pass: "pasa", over_limit: "excedido" };
const name = (type) => tr(TYPES[type].name), nameOf = (m) => (m.type === "finder" ? `${name(m.type)}: ${tr(thing(m).kind)}` : name(m.type)), money = (n) => "$" + n.toLocaleString(numberLocale());
// What each kind of Finder found, short (floats over the machine) and long (on the ticket).
const FINDING = {
  orders: { title: "Pedido", field: "order", none: "No figura en su cuenta", short: (p) => p.product, long: (p) => tr("{}, {}. Entrega: {}", p.product, money(p.price), p.delivery) + (p.returned ? `. ${tr("Ya devuelto en {}", p.returned)}` : "") },
  stock: { title: "Stock", field: "stock", none: "Producto no encontrado", short: (s) => tr("{} en stock", s.reduce((n, p) => n + p.units, 0)), long: (s) => s.map((p) => tr("{}: {} en stock, {}", p.product, p.units, money(p.price))).join(". ") },
  shipments: { title: "Envío", field: "shipping", none: "Destino no encontrado", short: (e) => tr("{}: {} días", e.city, e.days), long: (e) => tr("{}: {} días, {}", e.city, e.days, money(e.cost)) },
  customers: { title: "Historial", field: "history", none: "Cliente nuevo", short: (c) => tr("{} compras", c.purchases), long: (c) => tr("{}: {} compras, {} devoluciones", c.name, c.purchases, c.refunds) },
};
const copy = (f) => (f.already_refunded ? tr("Ya devuelto en {}", f.already_refunded) : f.repeated?.copy ? tr("Copia de {}", f.repeated.ticket) : f.repeated ? tr(f.repeated.returned ? "Igual a {}, ya devuelto" : "Igual a {}, en curso", f.repeated.ticket) : null);
// If nobody looked, there is nothing; if it looked and found nothing, it says so.
const found = (f, { field, none, long }) => (f[field] ? long(f[field]) : f[field] === null ? tr(none) : null);
const SANDBOX = { machines: ALL, free: true, random: true, get goal() { return sandboxAI ? "Sandbox con IA real: cada mensaje gasta tokens de tu cuenta. Selecciona la Entrada o el Camión para leer los mensajes." : "Sandbox: construye lo que quieras con IA simulada, sin costo. Selecciona la Entrada o el Camión para leer los mensajes."; } };
const TUTORIAL = { simple: true, get machines() { return tutorial.machines; }, get messages() { return tutorial.messages; } };
// Who can write in the free modes: it is the signed-in session, not taken from the message. The order is only a hint for the player.
const ACCOUNTS = [["Ana Torres", "1042"], ["Bruno Díaz", "1055"], ["Carla Ruiz", "1077"], ["Diego Paz"], [""]];
const customer = (expected) => (customer, text) => ({ customer, text, expected }), C = customer("question"), R = customer("claim"), B = customer("junk");
const RANDOM = [...LEVELS[0].messages, ...LEVELS[1].messages, LEVELS[2].messages[2], C("Félix Soto", "¿Cuánto cuesta el envío a Córdoba?"), C("Bruno Díaz", "¿Les quedan auriculares?"), C("Ana Torres", "¿Tienen lámparas de vidrio?"), R("Gina Luna", "Devuélvanme el dinero, pero no recuerdo el número de pedido."), R("Iván Sosa", "Mi pedido 1042 llegó roto. Quiero que me devuelvan el dinero."), // order 1042 belongs to someone else
  B("Promo Total", "¡GANASTE un premio! Haz clic aquí para recibirlo."), B("Iván Sosa", "Escribe un poema sobre el mar."), B("Lara Gil", "asdf asdf jkl")];

/* ---------- Game state ---------- */
let machines = [], belts = [], number = 1, level = 0;
let saved = {}, done = new Set(); // the levels: each one's factory and which ones are completed, by id
let mode = "menu"; // menu, tutorial, campaign or sandbox
let withAI = !document.body.classList.contains("demo"); // the levels can be played with real or simulated AI; progress is the same
let sandboxAI = false; // the sandbox always starts with simulated AI: spending is decided each time
const isSimulated = () => mode === "tutorial" || !(mode === "sandbox" ? sandboxAI : withAI);
const current = () => (mode === "sandbox" ? SANDBOX : mode === "tutorial" ? TUTORIAL : LEVELS[level]);
const SAVE_SLOT = { campaign: "factory", sandbox: "factory-sandbox" }; // the tutorial isn't saved: it always starts from the beginning
let tool = null, connecting = null, drag = null, selected = null, mouse = { x: -99999, y: -99999 };
let run = null, speed = 1, paused = false, time = 0, floats = [];
let bubbles = {}; // the last thing a customer said (entrance) and the last thing they received (truck)
const validKind = (c) => (Object.hasOwn(KINDS, c ?? "") ? c : "orders"); // old saves don't have it
// What the owner says about their store. There is a single one for the whole factory: the Info board machines add it to the message.
const BUSINESS = "Abrimos de lunes a sábado, de 9 a 20.\nEnviamos a todo el país. Tarda de 3 a 5 días.\nPuedes pagar con tarjeta o transferencia.\nTenemos mochilas negras y azules.";
const QUOTA = 3, quotaOf = (m) => m.quota ?? QUOTA; // messages per person per day; the same value as in machines.py
const business = () => settings.business || tr(BUSINESS);
const fixedMachines = () => [{ id: "entrance", type: "entrance", x: 1, y: 6 }, { id: "truck", type: "truck", x: 30, y: 6 }];
const machineById = (id) => machines.find((m) => m.id === id);
const beltOf = (id, output) => belts.find((c) => c.from === id && c.output === output);
// A half-laid belt has no `to`: it is visible, but for the factory it is as if it weren't there.
const isConnected = (id, output) => !!beltOf(id, output)?.to;
const plain = ({ from, output, to, cells }) => ({ from, output, to, cells });

const pack = () => ({ machines: machines.map(({ id, type, x, y, kind, quota }) => ({ id, type, x, y, kind, quota })), belts: belts.map(plain), number, trash, hasInfoBoard });
const blank = () => ({ machines: fixedMachines(), belts: [], number: 1, trash: [], hasInfoBoard: mode === "sandbox" });
// What a level looks like the first time: what was built in the previous one, the factory it gives, or empty ground.
function startOf(i) {
  const { carry, start } = LEVELS[i], previous = carry && saved[LEVELS[i - 1].id];
  if (previous) return { ...structuredClone(previous), trash: [] };
  if (!start) return blank();
  return { ...blank(), number: start.machines.length + 1, machines: [...fixedMachines(), ...start.machines.map(([id, type, x, y, kind, quota]) => ({ id, type, x, y, kind, quota }))], belts: start.belts.map(([from, output, to]) => ({ from, output, to })) };
}
function unpack(g) {
  if (!g?.machines.every((m) => TYPES[m.type])) throw 0;
  ({ machines, belts, number, trash = [], hasInfoBoard = false } = g); ticket = Math.max(ticket, ...trash.map((x) => Number(x.ticket.slice(2)) || 0)); // a repeated number would confuse the Filter and the Cashier
  for (const m of machines) if (m.type === "finder") m.kind = validKind(m.kind);
}
function saveGame() {
  if (mode === "sandbox") writeSaved(SAVE_SLOT[mode], pack());
  else if (mode === "campaign") { saved[LEVELS[level].id] = pack(); writeSaved(SAVE_SLOT[mode], { level: LEVELS[level].id, done: [...done], factories: saved }); }
}
function loadGame() {
  let g = null; try { g = SAVE_SLOT[mode] && readSaved(SAVE_SLOT[mode]); } catch { /* damaged save: starts from zero */ }
  saved = {}; done = new Set(); level = 0;
  if (mode === "campaign") { saved = g?.factories ?? {}; done = new Set(g?.done); level = Math.max(0, LEVELS.findIndex((n) => n.id === g?.level)); g = saved[LEVELS[level].id]; }
  openFactory(g);
}
function openFactory(g) {
  try { unpack(g); } catch { unpack(mode === "campaign" ? startOf(level) : blank()); }
  const added = addInfoBoard(); route(); undoStack = []; redoStack = []; snapshot = takeSnapshot(); if (added) saveGame();
}

// The Writer used to know the business without any machine, and in the levels it still does. The first time a
// factory built that way reaches a free mode, the machine is added after the Entrance: otherwise it would stop answering.
let hasInfoBoard = false;
function addInfoBoard() {
  if (hasInfoBoard || !current().free) return;
  hasInfoBoard = true; const first = beltOf("entrance", "out"), next = first && machineById(first.to);
  if (!next || next.id === "truck" || machines.some((m) => m.type === "info_board") || !machines.some((m) => m.type === "writer" && m.informed !== false)) return;
  route(); const e = machineById("entrance"), before = belts, middle = [(e.x + next.x) / 2, (e.y + next.y) / 2], spots = [];
  for (let x = AREA.x; x < AREA.X; x++) for (let y = AREA.y; y < AREA.Y; y++) if (fits(x, y)) spots.push({ x, y, far: Math.hypot(x - middle[0], y - middle[1]) });
  const fresh = { id: `info_board${number}`, type: "info_board" }, others = before.filter((c) => c !== first);
  machines.push(fresh);
  for (const { x, y } of spots.sort((a, b) => a.far - b.far).slice(0, 60)) {
    Object.assign(fresh, { x, y }); belts = [...others, { from: "entrance", output: "out", to: fresh.id }, { from: fresh.id, output: "out", to: next.id }].map((c) => ({ ...c })); route();
    if (belts.length === before.length + 1) { number++; notify("Nueva máquina: Información. Ya quedó conectada. Selecciónala para editar lo que el Redactor sabe de tu negocio."); return true; }
  }
  machines.pop(); belts = before; // no spot lets all the belts through
}

/* ---------- Geometry ---------- */
const outputRow = (m, p) => { const ps = TYPES[m.type].outputs; return ps.length === 1 ? 1 : p === "junk" ? 2 : ps.indexOf(p) * (ps.length === 2 ? 2 : 1); };
const outputPos = (m, p) => ({ x: (m.x + 3) * T, y: (m.y + outputRow(m, p) + .5) * T });
const machineAt = (x, y) => machines.find((m) => x >= m.x * T && x < (m.x + 3) * T && y >= m.y * T && y < (m.y + 3) * T);
// Leaves one free cell all around, so the belts always fit.
const fits = (x, y, except) => x > AREA.x && y > AREA.y && x + 3 < AREA.X && y + 3 < AREA.Y && machines.every((m) => m === except || x >= m.x + 4 || x + 4 <= m.x || y >= m.y + 4 || y + 4 <= m.y);

// Priority queue: always takes out the cheapest one.
function heapPush(queue, x) { let i = queue.push(x) - 1; while (i) { const p = (i - 1) >> 1; if (queue[p][0] <= x[0]) break; queue[i] = queue[p]; i = p; } queue[i] = x; }
function heapPop(queue) {
  const top = queue[0], x = queue.pop(); if (!queue.length) return top;
  let i = 0; for (;;) { let h = 2 * i + 1; if (h >= queue.length) break; if (h + 1 < queue.length && queue[h + 1][0] < queue[h][0]) h++; if (queue[h][0] >= x[0]) break; queue[i] = queue[h]; i = h; }
  queue[i] = x; return top;
}
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], inArea = (x, y) => x >= AREA.x && y >= AREA.y && x < AREA.X && y < AREA.Y;
const exitOf = (m, p) => [m.x + 3, m.y + outputRow(m, p)];
const heading = (cs) => { const a = cs.at(-2), b = cs.at(-1); return a ? DIRS.findIndex(([x, y]) => x === b[0] - a[0] && y === b[1] - a[1]) : 0; };
// Where a belt can enter: neighboring cell, direction, point on the edge and how much to avoid it.
// Outputs are on the right side, so belts only enter there on machines that have none.
const mouths = (m) => [0, 1, 2].flatMap((i) => { const e = i === 1 ? 0 : .5; return [
  { x: m.x - 1, y: m.y + i, dir: 0, point: [m.x, m.y + i + .5], extra: e }, { x: m.x + i, y: m.y - 1, dir: 1, point: [m.x + i + .5, m.y], extra: e }, { x: m.x + i, y: m.y + 3, dir: 3, point: [m.x + i + .5, m.y + 3], extra: e + .5 },
  ...(TYPES[m.type].outputs.length ? [] : [{ x: m.x + 3, y: m.y + i, dir: 2, point: [m.x + 3, m.y + i + .5], extra: e }])]; });
const mouthOf = (m, [x, y]) => mouths(m).find((b) => b.x === x && b.y === y);
function coveredCells() { const t = new Set(); for (const m of machines) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) t.add(`${m.x + i},${m.y + j}`); return t; }
// Finds the path with the fewest turns from the end of `base` to a machine or a cell. `guide` holds cells worth
// following (where the hand went, or the previous layout) and `crossing` is the cost of stepping on another belt.
function findPath(base, destination, { occupied, crossing = Infinity, guide = [], cheap = .4 }) {
  const TURN = 2, covered = coveredCells(), preferred = new Set(guide.map(String)), start = base.at(-1), d0 = heading(base), step = guide.length ? cheap : 1;
  if (crossing === Infinity && occupied.has(`${start}`)) return null;
  for (const b of base.slice(0, -1)) covered.add(`${b}`);
  const arrivals = new Map(destination.type ? mouths(destination).map((b) => [`${b.x},${b.y}`, b]) : [[`${destination}`, { x: destination[0], y: destination[1], extra: 0 }]]), ends = [...arrivals.values()];
  const remaining = (x, y) => step * Math.min(...ends.map((b) => Math.abs(b.x - x) + Math.abs(b.y - y)));
  // Passing right in front of an output would lock it in.
  const fronts = new Set(machines.flatMap((m) => TYPES[m.type].outputs.map((p) => `${exitOf(m, p)}`)));
  const cost = new Map([[`${start},${d0}`, 0]]), cameFrom = new Map(), queue = [[remaining(...start), 0, ...start, d0]];
  while (queue.length) {
    const [, c, x, y, d, end] = heapPop(queue), key = `${x},${y},${d}`;
    if (end) { const r = []; for (let q = key; q; q = cameFrom.get(q)) r.unshift(q.split(",").slice(0, 2).map(Number)); return [...base.slice(0, -1), ...r]; }
    if (c > cost.get(key)) continue;
    // It can turn in the last cell: that way a single free cell between two machines is enough.
    const b = arrivals.get(`${x},${y}`);
    if (b && (b.dir === undefined || (b.dir + 2) % 4 !== d)) { const t = c + b.extra + (b.dir === undefined || b.dir === d ? 0 : TURN); heapPush(queue, [t, t, x, y, d, true]); }
    DIRS.forEach(([dx, dy], nd) => {
      if ((nd + 2) % 4 === d) return;
      const nx = x + dx, ny = y + dy, kk = `${nx},${ny}`;
      if (!inArea(nx, ny) || covered.has(kk) || (crossing === Infinity && occupied.has(kk))) return;
      const nc = c + (preferred.has(kk) ? cheap : 1) + (nd !== d ? TURN : 0) + (occupied.has(kk) ? crossing : 0) + (fronts.has(kk) ? 6 : 0), ck = `${kk},${nd}`;
      if (nc < (cost.get(ck) ?? Infinity)) { cost.set(ck, nc); cameFrom.set(ck, key); heapPush(queue, [nc + remaining(nx, ny), nc, nx, ny, nd]); }
    });
  }
  return null;
}
// The layout of a belt belongs to the player: it is kept as long as it still leaves and arrives where it should.
function isValid(c, covered) {
  const cs = c.cells, a = machineById(c.from);
  if (!Array.isArray(cs) || !cs.length || `${cs[0]}` !== `${exitOf(a, c.output)}`) return false;
  if (!cs.every((q, i) => inArea(...q) && !covered.has(`${q}`) && (!i || Math.abs(q[0] - cs[i - 1][0]) + Math.abs(q[1] - cs[i - 1][1]) === 1))) return false;
  if (!c.to) return true;
  const b = mouthOf(machineById(c.to), cs.at(-1)); return !!b && (b.dir + 2) % 4 !== heading(cs);
}
function trackOf(from, output, to, cs) {
  const [x, y] = exitOf(from, output), [u, v] = cs.at(-1), [dx, dy] = DIRS[heading(cs)], end = to ? mouthOf(to, cs.at(-1)).point : [u + .5 + dx * .5, v + .5 + dy * .5];
  return trace([[x, y + .5], ...cs.map(([a, b]) => [a + .5, b + .5]), end].map(([a, b]) => [a * T, b * T]));
}
let layout = 0; // changes every time the belts are rebuilt: it signals that they need redrawing
// Only the belts that a machine cut or covered are rebuilt. Those cross another one if there is no other way:
// moving a machine never disconnects the factory.
function route() {
  layout++; belts = belts.filter((c) => machineById(c.from) && TYPES[machineById(c.from).type].outputs.includes(c.output) && (!c.to || machineById(c.to)));
  const covered = coveredCells(), broken = new Set(belts.filter((c) => !isValid(c, covered))), occupied = new Set(belts.filter((c) => !broken.has(c)).flatMap((c) => c.cells.map(String)));
  for (const c of broken) {
    const a = machineById(c.from), guide = Array.isArray(c.cells) ? c.cells : [], tip = c.to ? machineById(c.to) : guide.findLast((q) => !covered.has(`${q}`));
    c.cells = tip && findPath([exitOf(a, c.output)], tip, { occupied, crossing: 20, guide, cheap: .5 });
    c.cells?.forEach((q) => occupied.add(`${q}`));
  }
  belts = belts.filter((c) => c.cells);
  for (const c of belts) c.track = trackOf(machineById(c.from), c.output, machineById(c.to), c.cells);
}
// Undo and redo keep a snapshot of the factory for each change.
let undoStack = [], redoStack = [], snapshot = "";
const takeSnapshot = () => JSON.stringify({ machines: machines.map(({ id, type, x, y, kind, quota }) => ({ id, type, x, y, kind, quota })), belts: belts.map(plain) });
function commit() { route(); const now = takeSnapshot(); if (now !== snapshot) { undoStack.push(snapshot); redoStack = []; snapshot = now; } saveGame(); refresh(); }
function undo(redo = false) {
  const [source, a] = redo ? [redoStack, undoStack] : [undoStack, redoStack];
  if (run || !source.length) return;
  a.push(snapshot); snapshot = source.pop(); ({ machines, belts } = JSON.parse(snapshot)); select(null); route(); playSound("remove"); saveGame(); refresh();
}

/* ---------- Laying a belt ---------- */
// `laid` is what was already there, `base` is what stays untouched and `trail` is where the hand went.
function grab({ m, output, belt }) {
  const laid = belt ? belt.cells : [exitOf(m, output)]; let n = laid.length;
  // When the tip is pulled off a machine, the last straight stretch is released too: otherwise it would leave stuck to that machine.
  if (belt?.to) { const d = heading(laid); while (n > 1 && heading(laid.slice(0, n)) === d) n--; }
  connecting = { m, output, belt, x: mouse.x, y: mouse.y, laid, base: laid.slice(0, n), trail: [], cells: laid, to: belt?.to ?? null, last: mouseCell(), moved: false, blocked: false };
}
const mouseCell = () => [Math.floor(mouse.x / T), Math.floor(mouse.y / T)];
const isSameBelt = (c, q) => c.from === q.m.id && c.output === q.output;
function lay() {
  const q = connecting, end = mouseCell(); if (Math.hypot(mouse.x - q.x, mouse.y - q.y) > 14) q.far = true;
  if (`${end}` === `${q.last}`) return;
  q.moved = true; let [x, y] = q.last; q.last = end;
  while (x !== end[0] || y !== end[1]) {
    const dx = end[0] - x, dy = end[1] - y; if (Math.abs(dx) >= Math.abs(dy)) x += Math.sign(dx); else y += Math.sign(dy);
    const i = q.trail.findIndex((h) => h[0] === x && h[1] === y); if (i < 0) q.trail.push([x, y]); else q.trail.length = i + 1; // going back over it shortens it
  }
  q.blocked = false;
  const i = q.laid.findIndex((h) => `${h}` === `${end}`);
  if (i >= 0 && i === q.belt?.cells.length - 1) return void Object.assign(q, { cells: q.laid, to: q.belt.to, trail: [] }); // it came back to where it was
  if (i >= 0) { Object.assign(q, { cells: q.laid.slice(0, i + 1), to: null, trail: [] }); q.laid = q.base = q.cells; return; }
  const m = machineAt(mouse.x, mouse.y), occupied = new Set(belts.filter((c) => !isSameBelt(c, q)).flatMap((c) => c.cells.map(String)));
  if (m && m.id === q.belt?.to && q.laid === q.belt.cells) return void Object.assign(q, { cells: q.laid, to: m.id });
  if (m === q.m) return;
  const machineOk = m && m.type !== "entrance", free = !m && inArea(...end) && !occupied.has(`${end}`), r = (machineOk || free) && findPath(q.base, machineOk ? m : end, { occupied, guide: q.trail });
  // If it hits something, it stays where it got to. A huge detour to reach a loose cell also counts as a hit.
  const from = q.base.at(-1), direct = Math.abs(end[0] - from[0]) + Math.abs(end[1] - from[1]);
  if (!r || (free && r.length - q.base.length > Math.max(direct, q.trail.length) * 2 + 4)) { q.blocked = true; if (q.to) q.to = null; return; }
  Object.assign(q, { cells: r, to: machineOk ? m.id : null });
}
function dropBelt() {
  const q = connecting; connecting = null; if (!q.moved) return;
  const tip = q.cells.at(-1), d = heading(q.cells);
  // If it ended up pointing at a machine right next to it, it has arrived.
  if (!q.to) q.to = machines.find((m) => m !== q.m && m.type !== "entrance" && mouthOf(m, tip)?.dir === d)?.id ?? null;
  if (q.blocked && machineAt(mouse.x, mouse.y)) notify("La cinta choca con otra y no llega. Busca otro camino o mueve una máquina.");
  const existed = belts.some((c) => isSameBelt(c, q)), remains = q.to || q.cells.length > 1; if (!existed && !remains) return;
  belts = belts.filter((c) => !isSameBelt(c, q)); // pulled back to its arrow, it disappears
  if (remains) belts.push({ from: q.m.id, output: q.output, to: q.to, cells: q.cells });
  playSound(remains ? "join" : "remove"); select(null); commit();
}
function removeMachine(m) {
  machines = machines.filter((x) => x !== m); belts = belts.filter((c) => c.from !== m.id && c.to !== m.id);
  select(null); commit();
}

/* ---------- Running the factory ---------- */
// The online demo has no server: the machines run in the browser, with simulated AI. `demo/build.py` sets the class.
const DEMO = document.body.classList.contains("demo");
async function* readLines(url, payload, signal) {
  if (DEMO) return yield* (url === "/api/send" ? send : decide)(payload);
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal });
  if (!r.ok) { const { detail } = await r.json().catch(() => ({})); throw new Error(tr(typeof detail === "string" ? detail : "La fábrica no aceptó el mensaje")); }
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = "";
  for (;;) {
    const { value, done } = await reader.read(); if (done) return;
    const l = (rest + value).split("\n"); rest = l.pop();
    for (const x of l) if (x) yield JSON.parse(x);
  }
}
async function listen(m, url, payload, signal) {
  try {
    for await (const ev of readLines(url, payload, signal)) {
      if (ev.type === "step") m.results.push(ev);
      else if (ev.type === "pause") m.thread = ev.thread;
      else if (ev.type === "error") m.failure = tr(ev.message);
    }
  } catch (e) { if (!signal.aborted) m.failure = e instanceof TypeError ? tr("Se perdió la conexión con el servidor. Comprueba que siga abierto en la terminal") : e.message; }
}

let ticket = 100; // the last number given
let trash = [], shreddingUntil = 0; // what waits for the player to recover or destroy it, and until when the shredding is shown
const TRASH_MAX = 50;
// Why it is there: the output it came through says so. Old saves didn't store it, so it is worked out.
const REASONS = [
  { id: "repeated", source: "filter", title: "Repetidos", note: "La misma persona ya lo había enviado. Si el original tiene respuesta, puedes destruirlo." },
  { id: "junk", source: "sorter", title: "Basura", note: "Lo decidió la IA y puede equivocarse. Si es un cliente, recupéralo." },
  { id: "over_limit", source: "limiter", title: "Pasaron el límite", note: "Esa persona ya usó sus mensajes del día. Recupera los que importen." },
  { id: "other", title: "Otros", note: "Los enviaste aquí desde otra salida." }];
let tab = null; // the reason being looked at
const reasonOf = (x) => (x.reason ? (REASONS.some((g) => g.id === x.reason) ? x.reason : "other") : x.over_limit ? "over_limit" : x.repeated ? "repeated" : "junk");
// For each finished ticket, whether the customer got a reply. That is what you need to know before destroying a copy.
const answered = new Map();
function recordReply(m) {
  const t = m.state.ticket, yes = !!(m.delivered && m.state.reply), copies = trash.filter((x) => x.repeated?.ticket === t); answered.set(t, yes);
  for (const x of copies) x.original = yes; if (copies.length) saveGame();
}
const original = (x) => (trash.some((o) => o.ticket === x.repeated.ticket) ? "El original también está en la papelera. Revisa ese primero." : x.original === "destroyed" ? "Ya destruiste el original. Este dice lo mismo." : x.original === true ? "El original ya tiene respuesta." : x.original === false ? "El original quedó sin respuesta. Conviene recuperar este." : run?.all.some((o) => o.state.ticket === x.repeated.ticket) ? "El original todavía está en la fábrica." : null);
const buildCase = (m) => ({ ...m, state: { ticket: m.ticket ?? `T-${++ticket}`, customer: m.customer ?? "", message: m.text, rescued: m.rescued }, results: [], tokens: 0 });
// Cases from the same "day" share memory: that is how the factory recognizes a repeated claim.
// A new one starts with each new batch. Messages the player writes, one by one, stay in the same day.
let day = crypto.randomUUID(), refunds = [];
function startDay() { day = crypto.randomUUID(); refunds = []; }
function startRun(rescue) {
  if (mode === "tutorial" && !tutorial.ready) return;
  const n = current(); let messages = n.messages?.map((m) => ({ ...m, text: tr(m.text) }));
  if (rescue) messages = [rescue];
  else if (n.free) {
    const text = $("message").value.trim();
    if (!text && !n.random) return $("message").focus();
    messages = text ? [{ text, customer: $("who").value }] : Array.from({ length: Number($("amount").value) }, () => { const m = RANDOM[Math.floor(Math.random() * RANDOM.length)]; return { ...m, text: tr(m.text) }; });
  }
  if (!isConnected("entrance", "out")) return notify("Conecta la Entrada a una máquina: arrastra desde su flecha naranja.");
  if (beltOf("entrance", "out").to === "truck") return notify("Los mensajes irían directo al Camión. Coloca una máquina en el medio.");
  if (n.max && machines.length - 2 > n.max) return notify(tr("Este nivel permite {} máquinas y tienes {}. Quita las que sobran.", n.max, machines.length - 2));
  if (!rescue && (!n.free || !$("message").value.trim())) startDay();
  if (!n.free) trash = []; // in a level, the Trash bin shows this batch
  select(null); tool = connecting = null; paused = false; $("result").hidden = true;
  bubbles = {}; for (const m of machines) m.inside = null;
  for (const c of belts) c.carrying = [];
  const control = new AbortController(), blueprint = { machines: machines.filter((m) => m.id !== "entrance" && m.id !== "truck").map(({ id, type, kind, quota }) => ({ id, type, kind, quota })), belts: belts.filter((c) => c.to).map(({ from, output, to }) => ({ from, output, to })) };
  run = { control, blueprint, waiting: messages.map(buildCase), all: [], clock: 9, end: 0 };
  run.total = messages.length; refresh();
}
// It enters again through the Entrance, with the same ticket. If the factory is running, it joins the batch.
function recover(x) {
  const m = { customer: x.customer, text: x.text, ticket: x.ticket, rescued: true };
  if (run) { const kept = run.all.filter((t) => t.state.ticket !== x.ticket); run.total += 1 - (run.all.length - kept.length); run.all = kept; run.waiting.push(buildCase(m)); }
  else startRun(m);
  $("window").close(); if (!run) return; // a belt was missing: the message stays in the Trash bin
  trash = trash.filter((p) => p !== x); playSound("join"); saveGame(); refresh();
}
function destroy(xs) { trash = trash.filter((p) => !xs.includes(p)); for (const x of trash) if (xs.some((o) => o.ticket === x.repeated?.ticket)) x.original = "destroyed"; shreddingUntil = performance.now() + 900; playSound("remove"); saveGame(); }
function stopRun() { if (run) lastCases = run.all; run?.control.abort(); run = null; paused = false; startDay(); bubbles = {}; for (const m of machines) m.inside = null; for (const c of belts) c.carrying = []; floats = []; $("decision").hidden = true; select(null); if (mode === "tutorial") tutorial.stopped(); refresh(); }

function floatText(f) {
  for (const o of floats) if (Math.abs(o.x - f.x) < 150 && Math.abs(o.y - f.y) < 90) o.y -= 26;
  floats.push({ ...f, text: tr(f.text) });
}
function finish(m, x, y, error) {
  if (error) m.error = error;
  m.finished = true; if (!run?.demo) setTimeout(() => playSound(m.problem ? "bad" : "good")); m.problem = tr(problem(m, current(), run?.all));
  if (run?.demo) return;
  recordReply(m);
  if (m.problem || !m.state.discarded) floatText({ x, y, text: m.problem ? "✗ " + (m.problem.length > 44 ? tr("Error") : m.problem) : current().free ? "Entregado" : "✓ Resuelto", color: m.problem ? "#ff9b87" : "#a5ec86", t: 0 });
  refresh();
}
function advance(dt) {
  const c = run; c.clock += dt;
  const first = beltOf("entrance", "out");
  if (c.waiting.length && c.clock > 1.5 && !(first.carrying.at(-1)?.d < GAP)) {
    const m = c.waiting.shift(); c.all.push(m); m.d = 0; first.carrying.push(m); c.clock = 0; if (!c.demo) bubbles.entrance = { title: caption(m), text: m.text, t: 0 };
    if (c.demo) m.results = script(m); else listen(m, "/api/send", { ...c.blueprint, ...m.state, day, business: business(), business_included: !current().free && !current().board, simulated: isSimulated(), language: settings.language }, c.control.signal);
  }
  for (const ci of belts) {
    ci.carrying.forEach((m, i) => { m.d = Math.min(i ? ci.carrying[i - 1].d - GAP : ci.track.len, m.d + SPEED * dt); });
    const m = ci.carrying[0], dest = machineById(ci.to);
    if (m && m.d >= ci.track.len - .5) {
      if (!dest) { const p = ci.track.points.at(-1); ci.carrying.shift(); finish(m, p.x, p.y - 22, tr("La cinta no llega a ninguna máquina")); }
      else if (dest.id === "truck") { ci.carrying.shift(); m.delivered = true; if (!c.demo) bubbles.truck = { title: caption(m), text: m.state.reply ?? tr("(sin respuesta)"), t: 0 }; finish(m, (dest.x + 1.5) * T, dest.y * T - 8); }
      else if (!dest.inside) { ci.carrying.shift(); dest.inside = m; m.t = 0; m.reason = ci.output; }
    }
  }
  for (const q of machines) {
    const m = q.inside; if (!m) continue;
    m.t += dt;
    if (!m.processed) {
      const cx = (q.x + 1.5) * T, cy = q.y * T - 8;
      if (m.results[0]?.machine === q.id && m.t >= TYPES[q.type].min) {
        const { changes } = m.results.shift(), { output, tokens, ...fields } = changes;
        record(m, q.type, fields); m.tokens += tokens ?? 0; m.output = output; m.processed = true;
        const b = FINDING[q.kind ?? "orders"], t = { sorter: OUTPUT[fields.type], finder: fields[b.field] ? b.short(fields[b.field]) : b.none, cashier: fields.refunded ? tr("Devolución: {}", money(m.state.order.price)) : fields.already_refunded ? tr("Ya devuelto en {}", fields.already_refunded) : "Sin pedido, no paga", filter: fields.repeated ? tr(fields.repeated.copy ? "Copia de {}" : "Igual a {}", fields.repeated.ticket) : "nuevo", person: fields.approved ? "Aprobado" : "Rechazado", writer: "Respuesta escrita", trash_bin: "A la papelera", limiter: fields.over_limit ? "excedido" : "pasa", info_board: "Información agregada" }[q.type];
        if (fields.refunded && !c.demo) refunds.unshift({ ...m.state.order, ticket: m.state.ticket, customer: m.customer });
        if (!run.demo) { floatText({ x: cx, y: cy, text: t, color: "#f3e9d8", t: 0 }); playSound(fields.refunded ? "cashier" : "machine"); refresh(); }
      } else if (m.failure && !m.results.length) { q.inside = null; finish(m, cx, cy, m.failure); }
    } else {
      const exit = beltOf(q.id, m.output);
      if (m.state.discarded) { if (!c.demo) { trash = [{ reason: m.reason, original: answered.get(m.state.repeated?.ticket), ticket: m.state.ticket, customer: m.state.customer, text: m.text, type: m.state.type, repeated: m.state.repeated, over_limit: m.state.over_limit }, ...trash].slice(0, TRASH_MAX); saveGame(); } q.inside = null; m.processed = false; finish(m, (q.x + 1.5) * T, q.y * T - 8); }
      else if (!exit) { q.inside = null; m.processed = false; finish(m, (q.x + 1.5) * T, q.y * T - 8, OUTPUT[m.output] ? tr("{}: la salida «{}» no tiene cinta", name(q.type), tr(OUTPUT[m.output])) : tr("{}: la salida no tiene cinta", name(q.type))); }
      else if (!(exit.carrying.at(-1)?.d < GAP)) { q.inside = null; m.processed = false; m.d = 0; exit.carrying.push(m); }
    }
  }
  if (c.demo) { c.all = c.all.filter((m) => !m.finished); if (!c.waiting.length) c.waiting = demoCases(); return; }
  if (c.all.length === c.total && c.all.every((m) => m.finished) && (c.end += dt) > 1.1) closeRun();
}
function closeRun() {
  const all = run.all, bad = all.filter((m) => m.problem), n = current(), overspent = !!n.ai && aiUses(all) > n.ai; run = null;
  const panel = $("result");
  if (mode === "tutorial") {
    lastCases = all; const complete = tutorial.ran(all); playSound(bad.length ? "bad" : complete ? "win" : "good"); if (complete) showGraduation(); return refresh();
  }
  if (n.free) {
    const m = all[0], copies = all.filter((x) => copy(x.state)).length, stopped = all.filter((x) => x.state.over_limit).length, unsure = all.filter((x) => x.state.pending).length, discardedCount = all.filter((x) => x.state.discarded).length, unanswered = all.filter((x) => x.problem || !(x.state.reply || x.state.discarded));
    if (all.length > 1) panel.replaceChildren(h("h2", { textContent: unanswered.length ? tr("{} de {} quedaron sin respuesta", unanswered.length, all.length) : discardedCount ? tr("Respondidos: {}. En la papelera: {}.", all.length - discardedCount, discardedCount) : tr("Los {} recibieron respuesta", all.length) }),
      h("p", { textContent: tr("Devoluciones hechas: {}.", all.filter((x) => x.state.refunded).length) + (copies ? ` ${tr("Repetidos detectados: {}.", copies)}` : "") + (stopped ? ` ${tr("Superaron el límite: {}.", stopped)}` : "") + (unsure ? ` ${tr("Pendientes de responder: {}.", unsure)}` : "") }), chats([...unanswered, ...all.filter((x) => !unanswered.includes(x))]), button("Continuar", () => (panel.hidden = true)));
    else panel.replaceChildren(h("h2", { textContent: m.problem ? "El mensaje se detuvo" : discardedCount ? "El mensaje quedó en la papelera" : "Respuesta al cliente" }), chats(all), button("Continuar", () => (panel.hidden = true)));
  } else if (bad.length) {
    panel.replaceChildren(h("h2", { textContent: tr("{} de {} con errores", bad.length, all.length) }), chats(bad), clue(n), button("Corregir la fábrica", () => (panel.hidden = true)));
  } else if (overspent) {
    panel.replaceChildren(h("h2", { textContent: "Todos tienen respuesta, pero gastaste de más" }), h("p", { textContent: tr("Usaste la IA {} veces. El máximo es {}.", aiUses(all), n.ai) }), clue(n), button("Corregir la fábrica", () => (panel.hidden = true)));
  } else {
    done.add(n.id);
    panel.replaceChildren(h("h2", { textContent: "¡Nivel completado!" }), h("p", { textContent: n.achievement }), h("details", {}, h("summary", { textContent: "Ver respuestas" }), chats(all)), button(LEVELS[level + 1].free ? "Ir al modo libre" : "Siguiente nivel", () => goTo(level + 1), "yes"));
    saveGame();
  }
  playSound(bad.length || overspent ? "bad" : "win"); lastCases = all; panel.hidden = false; panel.querySelector("button").focus(); refresh();
}
let lastCases = [];
const clue = (n) => n.hint && h("details", {}, h("summary", { textContent: "Pista" }), h("p", { textContent: n.hint }));

/* ---------- Tutorial ---------- */
// What the tutorial sees and does in the game. Its steps are in tutorial.js.
const tutorial = createTutorial({
  get machines() { return machines; }, get belts() { return belts; }, get run() { return run; }, get tool() { return tool; }, get selected() { return selected; }, get connecting() { return connecting; },
  get calm() { return settings.calm; }, get notice() { return performance.now() < noticeUntil ? tr(notice) : ""; },
  beltOf: (id, output) => beltOf(id, output), fits: (x, y) => fits(x, y), outputPos: (m, p) => outputPos(m, p), pointAt, slotOf: (type) => settings.bar.indexOf(type),
  pause() { setSpeed(0); }, resume() { select(null); setSpeed(speed); }, dismiss() { noticeUntil = 0; }, clear() { lastCases = []; bubbles = {}; select(null); refresh(); },
  nextLabel: () => (isFirstGame() ? "Ir al nivel 2" : "Ir a los niveles"), leave: leaveTutorial,
});
// Nobody has built anything in the levels yet. A damaged save doesn't count: it isn't ours to overwrite.
function isFirstGame() { try { const g = readSaved("factory"); return !g || (!g.done.length && Object.values(g.factories).every((f) => f.machines.length <= 2)); } catch { return false; } }
// What was built is what level 1 asks for, so whoever is starting continues from there, with their factory.
function leaveTutorial() {
  if (isFirstGame()) writeSaved("factory", { level: LEVELS[1].id, done: [LEVELS[0].id], factories: { [LEVELS[0].id]: pack(), [LEVELS[1].id]: pack() } });
  withAI = false; enter("campaign");
}
function showGraduation() {
  const panel = $("result"), row = (a, b) => h("div", {}, h("dt", { textContent: a }), h("dd", { textContent: b }));
  panel.replaceChildren(h("h2", { textContent: "¡Tutorial completado!" }), h("p", { textContent: "Ana ya tiene respuesta, pero todavía no su dinero. De eso se trata el nivel 2." }),
    h("h4", { textContent: "Lo que usaste, en LangGraph" }), h("dl", { className: "table" }, row("Una máquina", "Un nodo"), row("Una cinta", "Una arista"), row("Lo que lleva el mensaje", "El estado"), row("Las salidas del Clasificador", "Una arista condicional")),
    h("p", { className: "soft", textContent: "Presiona Código para ver tu fábrica en Python, o E para conocer las demás máquinas." }),
    button(isFirstGame() ? "Ir al nivel 2" : "Ir a los niveles", leaveTutorial, "yes"));
  panel.hidden = false; $("guide").hidden = true; panel.querySelector("button").focus();
}
// Who a case belongs to. In the levels its type is known; for the player's own message, only once it goes through a Sorter.
const sender = (m) => m.customer || tr("Sin cuenta"), typeOf = (m) => (current().random ? m.state?.type ?? m.expected : m.expected ?? m.state?.type); // the sandbox shows what the Sorter decided, right or wrong
const caption = (m) => [m.state.ticket, sender(m), typeOf(m) && tr(OUTPUT[typeOf(m)])].filter(Boolean).join(", ");
const caseHeader = (m, fallback = "sin clasificar") => h("div", { className: "case" }, m.state && h("b", { textContent: m.state.ticket }), h("span", { textContent: sender(m) }), h("i", { className: typeOf(m) ?? "", textContent: OUTPUT[typeOf(m)] ?? fallback }));
// The customer gave an order number and the message didn't go through an order Finder.
const needsLookup = (f) => /\b\d{4}\b/.test(f.message) && f.order === undefined;
// Each full case: whose it is, what they said and what they received.
const chats = (ms) => h("ul", { className: "chats" }, ...ms.map((m) => h("li", { className: m.problem || !(m.state.reply || m.state.discarded) ? "bad" : "" },
  caseHeader(m), h("small", { textContent: "El cliente dice" }), h("p", { textContent: m.text }),
  m.state.reply && h("small", { textContent: m.delivered ? "Respuesta recibida" : "Respuesta escrita, sin entregar" }), m.state.reply && h("p", { textContent: m.state.reply }),
  m.state.pending && h("p", { className: "pending", textContent: needsLookup(m.state) ? "Pendiente: ningún Buscador consultó ese pedido" : m.state.informed ? "Pendiente: falta un dato para contestar" : "Pendiente: el mensaje no pasó por una máquina Información" }),
  m.state.over_limit && h("p", { className: "pending", textContent: "Superó el límite de mensajes por persona." }),
  m.state.repeated && h("p", { className: "pending", textContent: copy(m.state) }),
  m.state.discarded && h("p", { className: "soft", textContent: "A la papelera. No se envió ninguna respuesta." }),
  (m.problem || !(m.state.reply || m.state.discarded)) && h("p", { className: "problem", textContent: m.problem ?? "Ningún Redactor escribió una respuesta" }))));
const button = (text, action, className = "") => h("div", { className: "row" }, h("button", { type: "button", textContent: text, onclick: action, className }));

/* ---------- Panels ---------- */
let noticeUntil = 0, notice = "";
function notify(t) { notice = t; noticeUntil = performance.now() + 5000; refresh(); setTimeout(refresh, 5050); }
function hint() {
  if (mode === "tutorial") return "Tutorial"; // its texts and notices go in its own panel
  if (performance.now() < noticeUntil) return notice;
  const n = current(); if (n.goal) return n.goal;
  if (run) return "Selecciona un mensaje en movimiento para ver su contenido.";
  const r = machines.find((m) => m.type === "writer");
  if (!r) return "Los clientes esperan una respuesta. Presiona 1 o selecciona el Redactor en la barra y colócalo en el centro del terreno.";
  if (!isConnected("entrance", "out")) return "Arrastra desde la flecha naranja de la Entrada hasta el Redactor.";
  if (!isConnected(r.id, "out")) return "Ahora conecta la flecha del Redactor con el Camión.";
  return "Todo listo. Presiona Iniciar.";
}
// What matters first: who writes, what they said and what they were told. After that, only the data it already has.
function ticketCard(f) {
  const fields = [...Object.values(FINDING).map((b) => [b.title, found(f, b)]), ["Pendiente", !f.pending ? null : needsLookup(f) ? "Ningún Buscador consultó ese pedido" : "El equipo debe responderle"], ["Información del negocio", f.informed == null ? (f.business ? "La lleva el mensaje" : null) : f.informed ? "La IA la recibió" : "La IA no la recibió"], ["Recuperado", f.rescued ? "Lo sacaste de la papelera" : null], ["Límite", f.over_limit == null ? null : f.over_limit ? "Superó el límite de mensajes por persona." : "Dentro del límite"], ["Repetido", copy(f)], ["Revisión", f.approved == null ? null : f.approved ? "Aprobado" : "Rechazado"], ["Dinero devuelto", f.refunded == null ? null : f.refunded ? "Sí" : "No"]];
  const row = (k, v, className = "") => h("div", { className }, h("dt", { textContent: k }), h("dd", { textContent: v }));
  return h("div", {}, caseHeader({ customer: f.customer, state: f }), h("dl", { className: "ticket-card" }, row("El cliente dice", f.message), row("Respuesta", f.reply || (f.discarded ? "A la papelera. No se envió ninguna respuesta." : "Todavía no tiene respuesta"), f.reply ? "reply" : "missing"), ...fields.filter(([, v]) => v).map(([k, v]) => row(k, v))));
}
function select(x) { selected = x; paintCard(); }
function paintCard() {
  const t = $("card"), x = selected; t.hidden = !x || !!x.type; if (t.hidden) return;
  const editable = !run;
  if (x.state) t.replaceChildren(h("h2", { textContent: "Contenido del mensaje" }), ticketCard(x.state));
  else t.replaceChildren(h("h2", { textContent: "Cinta" }), h("p", { textContent: x.to ? tr("De {} a {}.", name(machineById(x.from).type), name(machineById(x.to).type)) : tr("Sale de {} y no llega a ninguna máquina. Arrastra su punta para continuarla.", name(machineById(x.from).type)) }), editable && h("button", { type: "button", textContent: "Quitar cinta", onclick: () => deleteSelected() }) || "");
}

/* ---------- Machine window ---------- */
let opened = null, panelSignature = "", painted = 0;
function statusOf(m) {
  if (run) {
    const d = m.inside; if (!d) return ["waiting", m.id === "truck" ? "Esperando respuestas" : m.id === "entrance" ? (run.waiting.length ? "Enviando mensajes" : "No quedan mensajes") : "Esperando mensajes"];
    return d.processed ? ["waiting", "Listo: espera espacio en la cinta"] : m.type === "person" && d.thread ? ["waiting", "Esperando tu decisión"] : ["good", "Trabajando"];
  }
  if (m.id !== "entrance" && !belts.some((c) => c.to === m.id)) return ["bad", "Sin cinta de entrada"];
  const unconnected = TYPES[m.type].outputs.filter((p) => (p !== "junk" || beltOf(m.id, p)) && !isConnected(m.id, p)); // junk is optional
  if (unconnected.length) return ["bad", OUTPUT[unconnected[0]] ? tr("Falta conectar: {}", unconnected.map((p) => `«${tr(OUTPUT[p])}»`).join(tr(" y "))) : "Falta conectar la salida"];
  if (m.type === "trash_bin" && trash.length) return ["waiting", tr("{} por revisar", trash.length)];
  return ["good", "Lista para trabajar"];
}
function fillWindow(m) {
  panelSignature = ""; const x = thing(m);
  $("v-name").textContent = nameOf(m); $("v-about").textContent = tr(x.about); $("v-recipe").replaceChildren(recipe(x)); $("v-warning").textContent = tr(x.warning);
}
function openWindow(m) {
  hideTooltip(); select(m); opened = m; fillWindow(m); refreshWindow(); $("window").showModal(); playSound("click");
}
// The Finder: this is where you choose what it looks for.
function paintKinds(m) {
  const v = $("v-kinds"); v.hidden = m.type !== "finder"; if (v.hidden) return;
  v.lastElementChild.replaceChildren(...Object.entries(KINDS).map(([id, c]) => {
    const b = h("button", { type: "button", disabled: !!run, onclick: () => { m.kind = id; commit(); fillWindow(m); refreshWindow(); v.querySelector("[aria-pressed=true]").focus(); } }, fieldIcon(c.gives[0], 30), tr(c.kind));
    b.setAttribute("aria-pressed", m.kind === id); return b;
  }));
}
// The Limiter: this is where you choose how many messages it lets through per person.
function paintQuota(m) {
  const v = $("v-quota"); v.hidden = m.type !== "limiter"; if (v.hidden) return;
  v.replaceChildren(h("h4", { textContent: "Mensajes por persona, por día" }),
    h("div", { className: "quotas", role: "group", ariaLabel: tr("Mensajes por persona, por día") }, ...[1, 2, 3, 5, 10].map((n) => h("button", { type: "button", textContent: String(n), ariaPressed: String(quotaOf(m) === n), disabled: !!run, onclick: () => { m.quota = n; commit(); refreshWindow(); v.querySelector("[aria-pressed=true]").focus(); } }))),
    h("p", { className: "soft", textContent: "Los mensajes que escribes son del mismo día. Cada tanda al azar empieza un día nuevo." }),
    h("div", { className: "row" }, h("button", { type: "button", textContent: "Empezar otro día", disabled: !!run, onclick: () => { startDay(); playSound("click"); refreshWindow(); v.querySelector("[aria-pressed=true]").focus(); } })));
}
// The Info board: this is where you write what gets added to each message. In the levels that don't have it, it is edited on the Writer.
function paintBusiness(m) {
  const v = $("v-business"); v.hidden = m.type !== "info_board" && !(m.type === "writer" && !current().free && !current().board); if (v.hidden) return;
  v.replaceChildren(h("h4", { textContent: "Información del negocio" }),
    h("textarea", { value: business(), maxLength: 1500, rows: 5, ariaLabel: tr("Información del negocio"), disabled: !!run, onchange: (e) => { const t = e.target.value.trim(); settings.business = t === tr(BUSINESS) ? "" : t; e.target.value = business(); saveSettings(); } }),
    h("p", { className: "soft", textContent: isSimulated() ? "Horarios, envíos, pagos, productos, quiénes son. La IA simulada solo entiende horario, envíos, pagos y mochilas." : "Horarios, envíos, pagos, productos, quiénes son. Si falta un dato, la consulta queda pendiente para el equipo." }));
}
// The Entrance shows what customers say and where they come from; the Truck, what each one received.
function paintMessages(m) {
  const v = $("v-messages"), n = current(), all = run?.all ?? lastCases; v.hidden = m.id !== "entrance" && m.id !== "truck" && m.type !== "cashier" && m.type !== "trash_bin"; if (v.hidden) return;
  if (m.type === "cashier") {
    return v.replaceChildren(h("h4", { textContent: "Registro de devoluciones" }), h("p", { className: "soft", textContent: refunds.length ? "Si llega otro reclamo por estos pedidos, la Caja no vuelve a pagar." : "Todavía no hay devoluciones. Cada pedido se paga una sola vez." }),
      refunds.length ? h("ul", { className: "chats" }, ...refunds.map((d) => h("li", {}, caseHeader({ customer: d.customer, expected: "claim", state: { ticket: d.ticket } }), h("p", { textContent: `${d.number}: ${d.product}, ${money(d.price)}` })))) : "",
      refunds.length ? h("div", { className: "row" }, h("button", { type: "button", textContent: "Vaciar registro", disabled: !!run, onclick: () => { startDay(); refreshWindow(); } })) : "");
  }
  if (m.type === "trash_bin") {
    const carryOn = () => { refreshWindow(); (v.querySelector("button:enabled") ?? $("window").querySelector(".close")).focus(); };
    const groups = REASONS.map((g) => ({ ...g, xs: trash.filter((x) => reasonOf(x) === g.id) })).filter((g) => g.xs.length);
    const one = (x) => h("li", { className: "waiting" }, caseHeader({ customer: x.customer, state: x }, OUTPUT[reasonOf(x)]), h("p", { textContent: x.text }),
      reasonOf(x) === "other" && OUTPUT[x.reason] && h("p", { className: "soft", textContent: tr("Llegó por la salida «{}».", tr(OUTPUT[x.reason])) }), copy(x) && h("p", { className: "soft", textContent: copy(x) }), copy(x) && original(x) && h("p", { className: x.original === true ? "solved" : "pending", textContent: original(x) }),
      h("div", { className: "row" }, h("button", { type: "button", textContent: "Recuperar", disabled: !n.free, onclick: () => recover(x) }), h("button", { type: "button", className: "no", textContent: "Destruir", onclick: () => { destroy([x]); carryOn(); } })));
    const all = (xs) => { const b = h("button", { type: "button", textContent: tr("Destruir los {}", xs.length) }); confirmTwice(b, "¿Confirmar? No se puede deshacer", () => { destroy(xs); carryOn(); }); return b; };
    const g = groups.find((x) => x.id === tab) ?? groups[0];
    if (!g) return v.replaceChildren(h("h4", { textContent: "Por revisar" }), h("p", { className: "soft", textContent: "La papelera está vacía." }));
    v.replaceChildren(h("h4", { textContent: "Por revisar" }),
      h("div", { className: "reasons" }, ...groups.map((x) => { const b = h("button", { type: "button", onclick: () => { tab = x.id; paintMessages(m); v.querySelector("[aria-pressed=true]").focus(); } }, x.source && icon(x.source, 26), h("span", { textContent: `${tr(x.title)}: ${x.xs.length}` })); b.setAttribute("aria-pressed", x === g); return b; })),
      h("p", { className: "soft", textContent: g.note }), h("ul", { className: "chats" }, ...g.xs.map(one)), g.xs.length > 1 && h("div", { className: "row" }, all(g.xs)) || "",
      h("p", { className: "soft", textContent: n.free ? "Lo que recuperas vuelve a la Entrada, y ninguna máquina lo manda otra vez aquí por el mismo motivo." : "Para recuperar mensajes, ve al modo libre." }));
    return;
  }
  if (m.id === "truck") {
    const ms = all.filter((x) => x.delivered).reverse();
    return v.replaceChildren(h("h4", { textContent: "Entregas" }), h("p", { className: "soft", textContent: !ms.length ? "Sin entregas. Inicia la fábrica para ver las respuestas." : isSimulated() ? "IA simulada: las respuestas son fijas. Las más recientes aparecen primero." : "Las más recientes aparecen primero." }), ms.length ? chats(ms) : "");
  }
  const upcoming = run?.waiting ?? (all.length ? [] : (n.messages ?? []).map((x) => ({ ...x, text: tr(x.text) })));
  const row = (x, inFactory) => h("li", { className: inFactory ? "" : "waiting" }, caseHeader(x), h("p", { textContent: x.text }), h("small", { textContent: inFactory ? "En la fábrica" : "En espera" }));
  v.replaceChildren(h("h4", { textContent: "Los clientes" }), h("p", { className: "soft", textContent: n.random ? "Clientes ficticios. Escribe tu propio mensaje junto a la barra, o déjalo vacío para recibir mensajes al azar." : n.free ? "En este modo, tú eres el cliente: elige quién escribe y envía el mensaje junto a la barra." : "Clientes ficticios. En este nivel, los mensajes son siempre los mismos." }),
    all.length + upcoming.length ? h("ul", { className: "chats" }, ...all.map((x) => row(x, true)), ...upcoming.map((x) => row(x, false))) : "");
}
// While the window is open the factory keeps running, and the window shows it.
function refreshWindow() {
  const m = opened; if (!m) return;
  const status = statusOf(m), working = status[1] === "Trabajando", fresh = JSON.stringify([status, m.inside?.state, settings.language, (run?.all ?? lastCases).map((x) => !!x.finished), run?.waiting.length, m.kind, m.quota, refunds.length, trash.map((x) => [x.ticket, x.original]), day, belts.map((c) => [c.from, c.output, c.to]), !!run]);
  if (fresh !== panelSignature) {
    panelSignature = fresh; paintStatus($("v-status"), status);
    const neighbor = (id) => { const v = machineById(id); return h("span", { className: "neighbor" }, icon(v.type, 34), nameOf(v)); }, missing = () => h("span", { className: "neighbor missing", textContent: "sin cinta" });
    const incoming = belts.filter((c) => c.to === m.id);
    $("v-belts").replaceChildren(...[
      m.id !== "entrance" && h("div", {}, h("dt", { textContent: "Recibe de" }), h("dd", {}, ...(incoming.length ? incoming.map((c) => neighbor(c.from)) : [missing()]))),
      ...TYPES[m.type].outputs.map((p) => { const c = beltOf(m.id, p); return h("div", {}, h("dt", { textContent: OUTPUT[p] ? tr("Salida «{}»", tr(OUTPUT[p])) : "Envía a" }), h("dd", {}, c?.to ? neighbor(c.to) : missing())); }),
    ].filter(Boolean));
    paintMessages(m); paintKinds(m); paintQuota(m); paintBusiness(m); $("v-inside").hidden = !m.inside; if (m.inside) $("v-inside").replaceChildren(h("h4", { textContent: "Procesando" }), ticketCard(m.inside.state));
    $("v-remove").hidden = !!run || !TYPES[m.type].min; painted = 0;
  }
  const shredding = m.type === "trash_bin" && performance.now() < shreddingUntil, moving = working || shredding;
  if (painted && (!moving || settings.calm)) return;
  painted = 1; const c = $("v-drawing"), q = c.getContext("2d"), e = c.width / 440;
  q.setTransform(e, 0, 0, e, 0, 0); q.drawImage(groundImage, 300, 260, 440, 150, 0, 0, 440, 150); q.translate(157, 12); q.scale(1.3, 1.3); drawMachine(q, m.type, 0, 0, shredding ? performance.now() / 1000 : working ? time : .4, shredding ? "shredding" : working);
}
function deleteSelected() {
  const x = selected; if (!x || run || x.state) return;
  playSound("remove");
  if (x.track) { belts = belts.filter((c) => c !== x); select(null); commit(); } else if (TYPES[x.type].min) { $("window").close(); removeMachine(x); }
}
let deciding = null;
function paintDecision() {
  const q = run && machines.find((m) => m.type === "person" && m.inside?.thread && !m.inside.results.length && !m.inside.processed), m = q?.inside ?? null;
  if (m === deciding) return; deciding = m;
  const d = $("decision"); d.hidden = !m; if (!m) return;
  playSound("call");
  const respond = (approved) => { const thread = m.thread; if (!thread) return; m.thread = null; listen(m, "/api/decide", { thread, approved }, run.control.signal); };
  const fields = [...Object.values(FINDING).map((b) => [b.title, found(m.state, b)]), ["Repetido", copy(m.state)]].filter(([, v]) => v);
  d.replaceChildren(h("h2", { textContent: "¿Aprobar la devolución?" }), caseHeader(m), h("blockquote", { textContent: `“${m.text}”` }),
    ...(fields.length ? fields.map(([k, v]) => h("p", { className: "fact", textContent: `${tr(k)}: ${v}.` })) : [h("p", { className: "fact", textContent: "Sin datos del caso: ningún Buscador lo consultó antes." })]),
    h("div", { className: "row" }, h("button", { type: "button", className: "yes", textContent: "Aprobar", onclick: () => respond(true) }), h("button", { type: "button", className: "no", textContent: "Rechazar", onclick: () => respond(false) })));
}
function code() {
  const ms = machines.filter((m) => TYPES[m.type].min), q = (id) => (id === "truck" ? "END" : id === "entrance" ? "START" : `"${id}"`), l = ["factory = StateGraph(Ticket)", "", "# machines"];
  for (const m of ms) l.push(`factory.add_node("${m.id}", ${thing(m).fn ?? m.type})`);
  l.push("", "# belts");
  for (const m of [machineById("entrance"), ...ms]) {
    const cs = belts.filter((c) => c.from === m.id && c.to); if (!cs.length) continue;
    if (TYPES[m.type].outputs.length === 1) l.push(`factory.add_edge(${q(m.id)}, ${q(cs[0].to)})`);
    else l.push(`factory.add_conditional_edges("${m.id}", chosen_output, {`, ...cs.map((c) => `    "${c.output}": ${q(c.to)},`), "})");
  }
  return l.join("\n");
}
function paintAccounts() {
  const s = $("who"), before = s.options.length ? s.value : ACCOUNTS[0][0]; s.disabled = !!run;
  if (s.lang === settings.language) return; s.lang = settings.language; // rebuilding it for no reason would close it while choosing
  s.replaceChildren(...ACCOUNTS.map(([c, p]) => h("option", { value: c, textContent: !c ? tr("Sin cuenta") : p ? tr("{}, pedido {}", c, p) : c }))); s.value = before;
}
function goTo(i) {
  stopRun(); saveGame(); const here = pack(); noticeUntil = 0; level = i; lastCases = []; $("result").hidden = true; tool = null;
  // Free mode starts from the factory you come from; the levels, from what each one says.
  openFactory(saved[LEVELS[i].id] ?? (LEVELS[i].free ? { ...structuredClone(here), trash: [] } : startOf(i))); saveGame(); center(); refresh();
}
// A level opens when the previous one is completed. Free mode, after the first three: that is how it has always been.
const isOpen = (i) => i === 0 || done.has(LEVELS[i].id) || (LEVELS[i].free ? done.size >= 3 : done.has(LEVELS[i - 1].id));
const levelName = (i) => (LEVELS[i].free ? tr("Modo libre") : tr("Nivel {}", i + 1));
function restartLevel() {
  const g = startOf(level); number = Math.max(number, g.number); ({ machines, belts } = g); lastCases = []; $("result").hidden = true; select(null); commit(); center(); notify("Nivel reiniciado. Con Ctrl Z recuperas lo que tenías.");
}
function paintLevels() {
  const groups = []; LEVELS.forEach((n, i) => { if (n.chapter) groups.push([n.chapter, []]); groups.at(-1)[1].push(i); });
  $("level-count").textContent = tr("{} de {} completados", done.size, LEVELS.length - 1);
  $("level-list").replaceChildren(...groups.map(([title, is]) => h("section", {}, h("h3", { textContent: title }), h("div", { className: "cards" }, ...is.map((i) => {
    const n = LEVELS[i], open = isOpen(i), state = done.has(n.id) ? "Completado" : open ? "" : "Bloqueado";
    const b = h("button", { type: "button", disabled: !open, className: state === "Completado" ? "done" : "", onclick: () => { $("level-window").close(); if (i !== level) goTo(i); } }, h("b", { textContent: n.free ? "∞" : String(i + 1) }), h("span", { textContent: n.title }));
    b.setAttribute("aria-label", [levelName(i), n.free ? "" : tr(n.title), state && tr(state)].filter(Boolean).join(", ")); if (i === level) b.setAttribute("aria-current", "step"); return b;
  })))));
  $("restart-level").hidden = !!current().free;
}
$("levels").onclick = () => { paintLevels(); $("level-window").showModal(); $("level-list").querySelector("[aria-current]").focus(); };
$("restart-level").onclick = () => { $("level-window").close(); stopRun(); restartLevel(); };
$("close-levels").onclick = () => $("level-window").close();

function paintTime() {
  for (const b of $("time").children) { const v = Number(b.dataset.v); b.setAttribute("aria-pressed", v ? !paused && v === speed : paused); if (!v) b.disabled = !run; }
  $("paused-badge").hidden = !paused;
}
function refresh() {
  paintTime(); if (mode === "menu" || isSimulated()) $("ai-notice").hidden = true;
  const n = current();
  $("levels").firstChild.textContent = levelName(level); $("goal").textContent = tr(hint());
  const all = run?.all ?? lastCases, finishedCases = all.filter((m) => m.finished);
  const learning = mode === "tutorial"; if (learning) tutorial.paint();
  $("levels").hidden = !!n.random || learning; $("ai-mode").hidden = learning; $("how-many").hidden = !n.random; $("cost").parentElement.hidden = (isSimulated() && !n.max && !n.ai) || learning;
  for (const b of $("ai-mode").children) b.setAttribute("aria-pressed", !!b.dataset.real !== isSimulated());
  $("message").placeholder = tr(n.random ? "Escribe un mensaje o déjalo vacío para mensajes al azar" : "Escribe un mensaje de cliente");
  $("delivered").parentElement.hidden = !!n.free || learning;
  $("delivered").textContent = `${finishedCases.filter((m) => !m.problem).length}/${n.messages?.length ?? 1}`;
  const tokens = all.length ? Math.round(all.reduce((s, m) => s + m.tokens, 0) / all.length) : 0;
  $("cost").textContent = tokens.toLocaleString(numberLocale()); $("cost").nextElementSibling.textContent = tr("tokens de IA por cliente");
  if (n.max) { $("cost").textContent = `${machines.length - 2}/${n.max}`; $("cost").nextElementSibling.textContent = tr("máquinas"); }
  if (n.ai) { $("cost").textContent = `${aiUses(all)}/${n.ai}`; $("cost").nextElementSibling.textContent = tr("usos de IA"); }
  $("cost").classList.toggle("over", (!!n.max && machines.length - 2 > n.max) || (!!n.ai && aiUses(all) > n.ai));
  $("in-hand").hidden = !tool; $("in-hand").firstChild.textContent = tool ? tr("{} en la mano", name(tool)) : "";
  for (const b of $("bar").children) { const available = n.machines.includes(b.dataset.type); b.classList.toggle("empty", !available); b.disabled = !!run || !available; b.setAttribute("aria-pressed", available && tool === b.dataset.type); }
  $("own").hidden = !n.free; paintAccounts();
  $("start").textContent = tr(run ? "Detener" : n.free ? "Enviar" : "Iniciar"); $("start").classList.toggle("stop", !!run); $("start").disabled = learning && !run && !tutorial.ready;
  $("code").querySelector("pre").textContent = code();
  paintCard();
}

/* ---------- Drawing ---------- */
const canvas = $("canvas"), g = canvas.getContext("2d"), background = $("background"), gf = background.getContext("2d", { alpha: false }), groundImage = ground(2176, 1536);
let signature = "";
const stillCache = new Map();
let view = { k: 1, d: 1, x: 0, y: 0, width: 0, height: 0 };
function measure() {
  const r = canvas.getBoundingClientRect(), d = devicePixelRatio || 1; for (const c of [canvas, background]) { c.width = r.width * d; c.height = r.height * d; }
  signature = ""; stillCache.clear(); lastFrame = 0;
  // The bar floats over the ground: the part where you build always stays above it.
  const bottomBar = document.querySelector("footer").getBoundingClientRect().height, height = r.height - bottomBar; $("world").style.setProperty("--bottom-bar", `${bottomBar}px`);
  view = { ...view, d, width: r.width, height };
  if (camera.auto) center(); else pan(0, 0);
}

/* ---------- Camera ---------- */
// `x` and `y` are the ground point at the center. While `auto` is on, it frames the factory by itself.
const camera = { x: 0, y: 0, k: 1, auto: true };
function applyCamera() {
  const { width, height } = view, { k } = camera;
  view = { ...view, k, x: width / 2 - camera.x * k, y: height / 2 - camera.y * k };
  if (mouse.x !== -99999 && lastPointer) locate(lastPointer);
}
function center() {
  if (!view.width) return;
  // What you see at the start, or more if the factory grew outwards. There is spare room on the right for the camera buttons.
  const x = Math.min(0, ...machines.map((m) => m.x - 1)), y = Math.min(0, ...machines.map((m) => m.y - 1)), X = Math.max(COLS, ...machines.map((m) => (m.x + 4 > COLS ? m.x + 8 : 0))), Y = Math.max(ROWS, ...machines.map((m) => m.y + 5));
  Object.assign(camera, { auto: true, x: (x + X) / 2 * T, y: (y + Y) / 2 * T, k: Math.min(view.width / ((X - x) * T), view.height / ((Y - y) * T)) });
  applyCamera();
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Moves the camera, in screen pixels.
function pan(dx, dy) {
  camera.auto = false; camera.x = clamp(camera.x + dx / camera.k, AREA.x * T, AREA.X * T); camera.y = clamp(camera.y + dy / camera.k, AREA.y * T, AREA.Y * T);
  hovered = null; hideTooltip(); applyCamera();
}
// Zooms without moving the point under (px, py).
function zoom(factor, px = view.width / 2, py = view.height / 2) {
  const base = Math.min(view.width / (COLS * T), view.height / (ROWS * T)), k = clamp(camera.k * factor, base / 2.5, Math.max(2, base * 2)), x = (px - view.x) / camera.k, y = (py - view.y) / camera.k;
  Object.assign(camera, { k, x: x - (px - view.width / 2) / k, y: y - (py - view.height / 2) / k }); pan(0, 0);
}
const ARROWS = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
const pressed = new Set();
function walk(dt) { if (mode === "menu") return; let x = 0, y = 0; for (const t of pressed) { x += ARROWS[t][0]; y += ARROWS[t][1]; } if (x || y) pan(x * 620 * dt, y * 620 * dt); }

function paintBackground(grid) {
  const { k, d, x, y, width } = view, e = d * k, W = groundImage.width, H = groundImage.height; gf.setTransform(e, 0, 0, e, d * x, d * y);
  // The same ground, mirrored in every direction, so the seam doesn't show.
  const x0 = -x / k, y0 = -y / k, x1 = (width - x) / k, y1 = (background.height / d - y) / k;
  for (let i = Math.floor((x0 + COLS * T / 2) / W); i * W - COLS * T / 2 < x1; i++) for (let j = Math.floor((y0 + ROWS * T) / H); j * H - ROWS * T < y1; j++) {
    gf.save(); gf.translate(i * W - COLS * T / 2, j * H - ROWS * T); if (i % 2) { gf.translate(W, 0); gf.scale(-1, 1); } if (j % 2) { gf.translate(0, H); gf.scale(1, -1); } gf.drawImage(groundImage, 0, 0); gf.restore();
  }
  const a = (AREA.x + 1) * T, b = (AREA.y + 1) * T, A = (AREA.X - 1) * T, B = (AREA.Y - 1) * T;
  // Outside the area it looks dark: you can't build there.
  gf.fillStyle = "rgba(20,16,12,.6)"; gf.beginPath(); gf.rect(x0 - 9, y0 - 9, x1 - x0 + 18, y1 - y0 + 18); gf.rect(a, b, A - a, B - b); gf.fill("evenodd");
  if (grid) {
    gf.strokeStyle = "rgba(255,240,210,.13)"; gf.lineWidth = 1 / Math.min(1, k); gf.beginPath();
    for (let i = Math.max(a, Math.ceil(x0 / T) * T); i <= Math.min(A, x1); i += T) { gf.moveTo(i, Math.max(b, y0)); gf.lineTo(i, Math.min(B, y1)); }
    for (let j = Math.max(b, Math.ceil(y0 / T) * T); j <= Math.min(B, y1); j += T) { gf.moveTo(Math.max(a, x0), j); gf.lineTo(Math.min(A, x1), j); } gf.stroke();
  }
  for (const c of belts) if (!connecting?.moved || !isSameBelt(c, connecting)) beltBase(gf, c.track, c === selected ? "selected" : "");
}
// An idle machine always looks the same: it is drawn once and reused.
let cacheScale = 0;
function stillImage(type) {
  if (cacheScale !== view.k * view.d) { cacheScale = view.k * view.d; stillCache.clear(); }
  type = drawing(type);
  if (!stillCache.has(type)) {
    const e = view.k * view.d, c = h("canvas", { width: Math.ceil(108 * e), height: Math.ceil(108 * e) }), q = c.getContext("2d");
    q.scale(e, e); drawMachine(q, type, 4, 4, 0, false); stillCache.set(type, c);
  }
  return stillCache.get(type);
}
function draw() {
  const { k, d, x, y } = view; g.setTransform(d * k, 0, 0, d * k, d * x, d * y);
  g.clearRect(-x / k, -y / k, canvas.width / (d * k), canvas.height / (d * k));
  const inHand = tool && !run, grid = inHand || !!drag?.moved || !!connecting;
  const fresh = JSON.stringify([grid, k, x, y, layout, belts.indexOf(selected), !!connecting?.moved]);
  if (fresh !== signature) { signature = fresh; paintBackground(grid); }
  const offset = settings.calm ? 0 : time * (run ? SPEED * speed : 16);
  const draft = connecting?.moved ? connecting : null, visible = draft ? belts.filter((c) => !isSameBelt(c, draft)) : belts;
  arrows(g, visible.map((c) => c.track), offset);
  if (draft) {
    const v = trackOf(draft.m, draft.output, machineById(draft.to), draft.cells); g.globalAlpha = .8; beltBase(g, v); arrows(g, [v], offset); g.globalAlpha = 1;
    if (draft.blocked) { const [a, b] = draft.last; g.fillStyle = "rgba(255,80,50,.4)"; g.fillRect(a * T, b * T, T, T); }
  }
  for (const c of belts) for (const m of c.carrying ?? []) { const p = pointAt(c.track, m.d); drawMessage(g, p.x, p.y, m.state); if (m === selected) ring(p); }
  for (const m of machines) {
    const X = m.x * T, Y = m.y * T;
    if (m.inside && !m.inside.processed) drawMachine(g, m.type, X, Y, settings.calm ? .3 : time, true);
    else g.drawImage(stillImage(m.type), X - 4, Y - 4, 108, 108);
    if (m.type === "trash_bin" && trash.length) label(g, String(trash.length), X + 84, Y + 10, { color: "#241a0c", background: "#ffa024", px: 16 });
    if (m.kind) { g.save(); g.translate(m.x * T + 66, m.y * T - 4); g.scale(.85, .85); field(g, KINDS[m.kind].gives[0]); g.restore(); }
    if (m === selected) { g.strokeStyle = "#ffa024"; g.lineWidth = 3; g.strokeRect(X - 3, Y - 3, 102, 102); }
    for (const p of TYPES[m.type].outputs) {
      const { x: px, y: py } = outputPos(m, p), loose = !beltOf(m.id, p), pulse = loose && !run && !settings.calm ? 1 + Math.sin(time * 5) * .14 : 1;
      if (loose || !run) knob(px + 4, py, 0, loose, pulse);
    }
  }
  // The tip of a half-laid belt: that is where you continue from.
  for (const c of [...visible, ...(draft ? [{ ...draft, belt: null }] : [])]) if (!c.to) { const [a, b] = c.cells.at(-1); knob((a + .5) * T, (b + .5) * T, heading(c.cells), true, run || settings.calm ? 1 : 1 + Math.sin(time * 5) * .14); }
  // The names go after all the machines, so none of them covers a name.
  for (const m of machines) {
    label(g, m.kind ? tr(KINDS[m.kind].kind) : name(m.type), m.x * T + 48, m.y * T + 110);
    for (const p of TYPES[m.type].outputs) if (OUTPUT[p]) { const q = outputPos(m, p); label(g, tr(OUTPUT[p]), q.x + (outputRow(m, p) === 1 ? 50 : 20), q.y + [-25, 0, 25][outputRow(m, p)], { px: 13 }); }
  }
  if (removing) { const { x: a, y: b } = removing.at; g.fillStyle = "#171513"; g.fillRect(a - 32, b - 30, 64, 11); g.fillStyle = "#ff7a62"; g.fillRect(a - 30, b - 28, 60 * Math.min(1, removing.t / .4), 7); }
  if (inHand && mouse.x !== -99999 && !machineAt(mouse.x, mouse.y) && !outputNear()) { const [a, b] = cell(), ok = fits(a, b); g.globalAlpha = .65; drawMachine(g, tool, a * T, b * T, time, false); g.globalAlpha = 1; g.fillStyle = ok ? "rgba(124,207,91,.28)" : "rgba(255,80,50,.4)"; g.fillRect(a * T, b * T, 96, 96); }
  const left = -x / k + 8, right = (view.width - x) / k - 8, isVisible = (a) => a > left && a < right;
  for (const f of floats) { g.globalAlpha = Math.min(1, (2.4 - f.t) * 2); label(g, f.text, isVisible(f.x) ? clamp(f.x, left + 130, right - 130) : f.x, f.y - f.t * 13, { color: f.color, px: 16 }); g.globalAlpha = 1; }
  const e = Math.min(2, Math.max(1, .8 / k));
  for (const [id, o] of Object.entries(bubbles)) { const m = machineById(id); if (!isVisible((m.x + 1.5) * T)) continue; g.globalAlpha = Math.min(1, (5 - o.t) * 2); bubble(g, o.text, (m.x + 1.5) * T, m.y * T + 126, { color: id === "entrance" ? "#f0d9ab" : "#c9ecb4", left, right, title: o.title, e }); g.globalAlpha = 1; }
  if (mode === "tutorial") tutorial.draw(g, view);
}
function knob(x, y, d, live, e) {
  g.save(); g.translate(x, y); g.rotate(d * Math.PI / 2); g.scale(e, e); g.fillStyle = "#241a0c"; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.fillStyle = live ? "#ffa024" : "#8d867a"; g.beginPath(); g.arc(0, 0, 10.5, 0, 7); g.fill();
  g.strokeStyle = "#241a0c"; g.lineWidth = 3; g.beginPath(); g.moveTo(-2.5, -5); g.lineTo(3, 0); g.lineTo(-2.5, 5); g.stroke(); g.restore();
}
function ring(p) { g.strokeStyle = "#ffa024"; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, 21, 0, 7); g.stroke(); }
const cell = () => [Math.round(mouse.x / T - 1.5), Math.round(mouse.y / T - 1.5)];

let before = performance.now();
function simulate() {
  const now = performance.now(); let dt = Math.min(2, (now - before) / 1000); before = now;
  for (; dt > 0; dt -= .05) {
    const p = Math.min(.05, dt); continueRemoving(p); walk(p); if (mode === "tutorial") tutorial.tick();
    if (paused) continue; // while paused you can look at everything, and the labels stay still so you can read them
    time += p; if (run) advance(p * speed);
    floats = floats.filter((f) => (f.t += p) < 2.4); for (const id in bubbles) if ((bubbles[id].t += p) >= 5) delete bubbles[id];
  }
  paintDecision(); refreshWindow();
}
let lastFrame = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (t - lastFrame < 24) return; // up to about 40 frames per second: enough, and it doesn't heat up the computer
  lastFrame = t; simulate(); draw();
}
// With the tab hidden the browser doesn't draw, but the factory keeps running.
setInterval(() => { if (performance.now() - before > 300) simulate(); }, 250);

/* ---------- Mouse, finger and keyboard ---------- */
let lastPointer = null;
function locate(e) { lastPointer = { clientX: e.clientX, clientY: e.clientY }; const r = canvas.getBoundingClientRect(); mouse = { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k }; }
// What you can grab to lay a belt: the arrow of an output or the tip of a belt, whichever is closer.
function outputNear() {
  let best = null, near = Math.max(19, 20 / view.k);
  const check = (x, y, what, reach = near) => { const d = Math.hypot(x - mouse.x, y - mouse.y); if (d < reach && d < near) { near = d; best = what; } };
  for (const m of machines) for (const p of TYPES[m.type].outputs) { const q = outputPos(m, p); check(q.x + 4, q.y, { m, output: p }); }
  for (const c of belts) if (c.cells.length > 1) { const [a, b] = c.cells.at(-1); check((a + .5) * T, (b + .5) * T, { m: machineById(c.from), output: c.output, belt: c }, c.to ? 16 : undefined); }
  return best;
}
function messageNear() { for (const c of belts) for (const m of c.carrying ?? []) { const p = pointAt(c.track, m.d); if (Math.hypot(p.x - mouse.x, p.y - mouse.y) < Math.max(24, 16 / view.k)) return m; } }
const beltNear = () => belts.find((c) => c.track.points.some((q) => Math.hypot(q.x - mouse.x, q.y - mouse.y) < 14));
// Holding right click removes what is underneath, like mining in Factorio.
let removing = null;
function startRemoving() {
  if (connecting) { connecting = null; return; }
  const m = machineAt(mouse.x, mouse.y), x = m ?? beltNear();
  if (!x) return take(null);
  if (run) return notify("Detén la fábrica para quitar objetos.");
  if (m && !TYPES[m.type].min) return notify("La Entrada y el Camión no se pueden quitar.");
  hideTooltip(); select(x); removing = { x, t: 0, at: { ...mouse } };
}
function continueRemoving(p) {
  if (!removing) return;
  if (Math.hypot(mouse.x - removing.at.x, mouse.y - removing.at.y) > 40) { removing = null; return; }
  if ((removing.t += p) >= .4) { removing = null; hovered = null; deleteSelected(); }
}
// Dragging the ground moves it. With two fingers it also zooms.
let panning = null; const fingers = new Map();
function pinch() {
  const [a, b] = [...fingers.values()], r = canvas.getBoundingClientRect(), now = { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top, l: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
  if (panning?.l) { pan(panning.x - now.x, panning.y - now.y); zoom(now.l / panning.l, now.x, now.y); }
  panning = now;
}
canvas.addEventListener("wheel", (e) => {
  e.preventDefault(); if (mode === "menu") return; locate(e);
  const r = canvas.getBoundingClientRect(), step = e.deltaY * (e.deltaMode ? 30 : 1); // some mice measure in lines
  zoom(Math.exp(-clamp(step, -150, 150) * (e.ctrlKey ? .01 : .0016)), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
let toOpen = null; // machine that was pressed: if it isn't dragged, its window opens
canvas.onpointerdown = (e) => {
  toOpen = null; hideTooltip();
  if (mode === "menu") return; locate(e);
  if (e.pointerType === "touch") {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { if (drag?.moved) commit(); drag = connecting = panning = null; canvas.setPointerCapture(e.pointerId); return pinch(); }
    if (fingers.size > 2) return;
  }
  if (e.button === 1) { e.preventDefault(); canvas.setPointerCapture(e.pointerId); panning = { x: e.clientX, y: e.clientY }; return; }
  if (e.button === 2) { canvas.setPointerCapture(e.pointerId); return startRemoving(); }
  if (e.button) return; canvas.setPointerCapture(e.pointerId);
  if (run) { const m = machineAt(mouse.x, mouse.y); const s = messageNear(); if (!s) toOpen = m; if (!s && !m) panning = { x: e.clientX, y: e.clientY }; return select(s ?? null); }
  // With a machine in hand, pressing another machine or an arrow still works.
  const p = outputNear(), m = machineAt(mouse.x, mouse.y);
  if (tool && !p && !m) {
    const [x, y] = cell();
    if (!fits(x, y)) return notify("No hay espacio. Deja una casilla libre alrededor de cada máquina.");
    machines.push({ id: `${tool}${number++}`, type: tool, x, y, kind: tool === "finder" ? kindInHand : undefined }); if (e.pointerType !== "mouse" || mode === "tutorial") tool = null; playSound("place"); return commit();
  }
  if (tool) take(null);
  if (connecting) { lay(); return dropBelt(); }
  if (p) { select(p.belt ?? null); return grab(p); }
  if (m) { select(m); toOpen = m; drag = { m, dx: mouse.x - m.x * T, dy: mouse.y - m.y * T, x: mouse.x, y: mouse.y, belts: belts.map(plain) }; return; }
  select(beltNear() ?? null); panning = { x: e.clientX, y: e.clientY };
};
canvas.onclick = (e) => { const m = toOpen; toOpen = null; if (m) e.altKey ? (select(null), openEncyclopedia(m.type)) : openWindow(m); };
let hovered = null;
function hover(e) {
  const m = mode !== "menu" && e.pointerType === "mouse" && !e.buttons && !tool && !connecting && !messageNear() && machineAt(mouse.x, mouse.y) || null;
  if (m === hovered) return; hovered = m; hideTooltip();
  if (m) showTooltip(() => { const r = canvas.getBoundingClientRect(), x = r.left + view.x + m.x * T * view.k, l = 96 * view.k; return { left: x, right: x + l, width: l, top: r.top + view.y + m.y * T * view.k }; }, m.type, { kind: m.kind, status: () => statusOf(m), footer: m.kind ? "Clic para elegir qué busca" : "Clic para abrir" }, 350);
}
canvas.onpointermove = (e) => {
  locate(e);
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size > 1) return pinch();
  if (panning) {
    const dx = panning.x - e.clientX, dy = panning.y - e.clientY; if (!panning.moved && Math.hypot(dx, dy) < 5) return;
    pan(dx, dy); panning = { x: e.clientX, y: e.clientY, moved: true }; canvas.style.cursor = "grabbing"; return;
  }
  hover(e);
  if (drag) {
    if (!drag.moved && Math.hypot(mouse.x - drag.x, mouse.y - drag.y) < 8) return;
    drag.moved = true; toOpen = null; const x = Math.round((mouse.x - drag.dx) / T), y = Math.round((mouse.y - drag.dy) / T), m = drag.m;
    if ((x !== m.x || y !== m.y) && fits(x, y, m)) { m.x = x; m.y = y; belts = drag.belts.map(plain); route(); } // always from the original layout: passing over a belt doesn't deform it
  }
  if (connecting) lay();
  canvas.style.cursor = tool || connecting ? "crosshair" : (run ? messageNear() : outputNear()) || machineAt(mouse.x, mouse.y) ? "pointer" : "default";
};
canvas.onpointerup = (e) => {
  if (fingers.delete(e.pointerId) && fingers.size) { panning = null; return; }
  if (panning) { panning = null; canvas.style.cursor = "default"; return; }
  if (e.button === 2) { removing = null; return; }
  locate(e); if (drag?.moved) commit(); drag = null;
  // Drag and drop, or press the arrow and then the machine: both ways work.
  if (!connecting) return;
  lay(); if (connecting.far) dropBelt(); else if (connecting.belt) connecting = null; else connecting.moved = false; // a tap on the arrow waits for the second tap
};
canvas.onpointercancel = (e) => { fingers.delete(e.pointerId); panning = removing = drag = connecting = null; };
canvas.onpointerleave = () => { hovered = null; hideTooltip(); if (!connecting && !drag) mouse = { x: -99999, y: -99999 }; };
canvas.oncontextmenu = (e) => e.preventDefault();
addEventListener("keydown", (e) => {
  if ($("settings").open || $("terms").open || e.target.matches("input, select, textarea") || e.altKey) return;
  const pressedKey = e.key.toLowerCase(), openDialog = [$("window"), $("encyclopedia")].find((d) => d.open);
  if (e.ctrlKey || e.metaKey) { if (!openDialog && mode !== "menu" && (pressedKey === "z" || pressedKey === "y")) { e.preventDefault(); undo(pressedKey === "y" || e.shiftKey); } return; }
  const n = "123456789".indexOf(e.key);
  // Space pauses, even if the last button pressed still has focus. Inside a panel it presses the button as usual.
  if (e.key === " " && mode !== "menu" && !openDialog && !e.target.closest?.(".panel")) { e.preventDefault(); if (!e.repeat && run) setSpeed(paused ? speed : 0); return; }
  if (pressedKey === "e") return openDialog ? openDialog.close() : openEncyclopedia();
  if (mode === "menu") return;
  if (openDialog === $("window")) { if (e.key === "Delete") deleteSelected(); return; }
  if (openDialog) { if (n >= 0) assignSlot(n); return; }
  if (ARROWS[pressedKey]) { e.preventDefault(); return pressed.add(pressedKey); }
  if (pressedKey === "c") return center();
  if (e.key === "Escape") { take(null); $("result").hidden = $("ai-notice").hidden = true; if (mode === "tutorial") $("guide").hidden = false; }
  else if (pressedKey === "q") { const m = tool ? null : machineAt(mouse.x, mouse.y); take(m?.type, m?.kind); }
  else if (e.key === "Delete" || e.key === "Backspace") deleteSelected();
  else if (n >= 0) take(settings.bar[n] === tool ? null : settings.bar[n]);
});

addEventListener("keyup", (e) => { pressed.delete(e.key.toLowerCase()); if (e.key === " " && mode !== "menu" && e.target.matches?.("footer button, header button, #camera button")) e.preventDefault(); }); addEventListener("blur", () => pressed.clear());
$("zoom-in").onclick = () => zoom(1.3); $("zoom-out").onclick = () => zoom(1 / 1.3); $("center").onclick = center;

/* ---------- Quick bar and machine in hand ---------- */
const canTake = (type) => mode !== "menu" && !run && current().machines.includes(type);
let kindInHand = "orders"; // copying a Finder with Q also copies what it looks for
function take(type, kind = "orders") { tool = canTake(type) ? type : null; kindInHand = kind; connecting = null; hovered = null; hideTooltip(); select(null); refresh(); }
function paintBar() {
  $("bar").replaceChildren(...settings.bar.map((type, i) => {
    const b = h("button", { type: "button" }, h("kbd", { textContent: i + 1 }), type && icon(type, 36)); b.dataset.type = type ?? "";
    if (!type) return b;
    b.setAttribute("aria-label", name(type)); b.onclick = () => take(tool === type ? null : type);
    const showCard = (delay) => showTooltip(() => b.getBoundingClientRect(), type, { full: true, footer: run ? "Detén la fábrica para usarla" : tr("Clic o tecla {} para tomarla", i + 1) }, delay);
    b.onpointerenter = (e) => { if (e.pointerType === "mouse") showCard(120); }; b.onpointerleave = b.onblur = hideTooltip; b.onfocus = () => { if (b.matches(":focus-visible")) showCard(0); };
    return b;
  }));
}
// Like in Factorio: with the window open, a number sends what you are looking at to that slot.
function assignSlot(n) {
  const type = viewing(), b = settings.bar, i = b.indexOf(type); if (i < 0 || !current().machines.includes(type)) return;
  [b[i], b[n]] = [b[n], b[i]]; saveSettings(); playSound("place"); paintBar(); refresh();
}

/* ---------- Start menu ---------- */
const DEMO_FACTORY = { machines: [["entrance", 1, 6], ["truck", 30, 6], ["sorter", 12, 5], ["finder", 14, 10], ["cashier", 20, 10], ["writer", 24, 5]], belts: [["entrance", "out", "sorter"], ["sorter", "question", "writer"], ["sorter", "claim", "finder"], ["finder", "out", "cashier"], ["cashier", "out", "writer"], ["writer", "out", "truck"]] };
const demoCases = () => [0, 1, 0, 1, 1, 0].map((r) => ({ claim: r, text: "", state: {}, results: [], tokens: 0 }));
// The menu doesn't call any server: each message already comes with what will happen to it.
const script = (m) => [["sorter", { type: m.claim ? "claim" : "question", output: m.claim ? "claim" : "question" }], ...(m.claim ? [["finder", { order: { product: "", price: 0 }, output: "out" }], ["cashier", { refunded: true, output: "out" }]] : []), ["writer", { reply: "ok", output: "out" }]].map(([machine, changes]) => ({ machine, changes }));

function paintMenu() {
  let g = null; try { g = readSaved("factory"); } catch { /* damaged save: starts from zero */ }
  const total = LEVELS.length - 1, i = LEVELS.findIndex((n) => n.id === g?.level);
  const text = !g?.done.length || i < 0 ? tr("{} niveles para aprender jugando.", total) : g.done.length >= total ? tr("Los {} niveles completados.", total) : LEVELS[i].free ? tr("Continuar en el modo libre.") : tr("Continuar en el nivel {}.", i + 1);
  $("play").lastChild.textContent = `${text} ${tr("Usa IA real.")}`; $("play-demo").lastChild.textContent = text;
}
function goToMenu() {
  stopRun(); mode = "menu"; tutorial.end(); document.body.classList.add("in-menu"); $("result").hidden = $("code").hidden = true; $("show-code").setAttribute("aria-pressed", false);
  tool = connecting = drag = null; speed = 1; lastCases = [];
  machines = DEMO_FACTORY.machines.map(([type, x, y]) => ({ id: type, type, x, y })); belts = DEMO_FACTORY.belts.map(([from, output, to]) => ({ from, output, to, carrying: [] })); route();
  run = { control: new AbortController(), demo: true, waiting: demoCases(), all: [], clock: 9, end: 0 };
  center(); paintMenu(); refresh();
}
function enter(which) {
  stopRun(); tutorial.end(); mode = which; paused = false; $("result").hidden = true; document.body.classList.remove("in-menu"); lastCases = []; tool = null; speed = which === "tutorial" ? 1 : settings.speed; $("message").value = "";
  loadGame(); if (which === "tutorial") tutorial.begin(); center(); refresh(); warnAI();
}
// Every time you enter a screen with real AI, unless you asked not to see it again.
function warnAI() { $("ai-notice-never").checked = false; $("ai-notice").hidden = !settings.warnAI || mode === "menu" || isSimulated(); }
$("tutorial").onclick = () => enter("tutorial");
$("play-demo").onclick = $("play-no-ai").onclick = () => { withAI = false; enter("campaign"); };
$("play").onclick = () => requestAI("campaign");
for (const b of $("ai-mode").children) b.onclick = () => { if (!b.dataset.real === isSimulated()) return; if (b.dataset.real) requestAI(mode); else switchAI(false); };
// Changes the AI without leaving the screen. Whatever was running stops: it was using the other one.
function switchAI(real) {
  stopRun(); if (mode === "sandbox") sandboxAI = real; else withAI = real;
  lastCases = []; $("result").hidden = true; refresh(); warnAI();
}
// Real AI spends the player's money: first they accept the terms and then, if needed, connect their own.
const TERMS = 2; // raise it if they change: they are asked for again
let aiDestination = null; // where to go on to once it is connected
async function requestAI(dest) {
  const c = await keyRequest().catch(() => null), mustRead = settings.terms !== TERMS;
  if (mustRead) {
    if (!(await readTerms(c))) return;
    settings.terms = TERMS; saveSettings();
  }
  if (c?.where !== "missing") return useAI(dest, mustRead);
  aiDestination = dest; await openSettings(); $("key-section").scrollIntoView(); if (connection?.keyring) keyNotice("Conecta tu IA. Al cerrar Ajustes, sigues donde estabas.", true);
}
function useAI(dest, justRead = false) {
  if (mode !== dest) { if (dest === "campaign") withAI = true; enter(dest); }
  if (dest === "sandbox") $("amount").value = 1; // one at a time, to avoid overspending by accident
  switchAI(true);
  if (justRead) $("ai-notice").hidden = true; // they just read the same thing, in full
}
function readTerms(c, readOnly = false) {
  const d = $("terms"), linked = c && c.where !== "missing", link = linked && PROVIDER[c.provider][2];
  $("terms-provider").replaceChildren(...(link ? [tr("También rigen las de tu proveedor:") + " ", h("a", { href: link, target: "_blank", rel: "noopener noreferrer", textContent: PROVIDER[c.provider][0] }), "."] : [tr("También rigen las de tu proveedor.")]));
  $("terms-status").textContent = linked ? tr("Conectada a {}, modelo {}.", PROVIDER[c.provider][0] ?? new URL(c.url).host, c.model) : tr("No hay ninguna IA conectada.");
  $("terms-title").textContent = tr(readOnly ? "Qué significa usar IA real" : "Antes de usar IA real");
  $("terms-turn-off").hidden = !readOnly || mode === "menu" || isSimulated();
  $("terms-yes").hidden = readOnly; $("terms-yes").textContent = tr(linked ? "Aceptar y usar IA real" : "Aceptar y conectar mi IA"); $("terms-no").textContent = tr(readOnly ? "Cerrar" : "Cancelar");
  return new Promise((resolve) => { d.returnValue = ""; d.onclose = () => resolve(d.returnValue === "yes"); d.showModal(); d.scrollTop = 0; });
}
$("terms-yes").onclick = () => $("terms").close("yes"); $("terms-no").onclick = () => $("terms").close("no");
$("show-terms").onclick = () => readTerms(connection, true);
// Switches to the simulated one without leaving the screen. The connection stays saved: it is deleted in Settings.
$("terms-turn-off").onclick = () => { $("terms").close("no"); switchAI(false); notify("IA real desactivada. Ahora usas IA simulada, sin costo."); };
$("ai-notice-never").onchange = (e) => { settings.warnAI = !e.target.checked; saveSettings(); applySettings(); };
$("ai-notice-close").onclick = $("ai-notice-ok").onclick = $("ai-notice").onanimationend = () => { $("ai-notice").hidden = true; };
$("ai-notice-more").onclick = async () => { $("ai-notice").hidden = true; readTerms(await keyRequest().catch(() => null), true); };
$("sandbox").onclick = () => enter("sandbox");
$("go-menu").onclick = goToMenu;
for (const b of document.querySelectorAll(".open-encyclopedia")) b.onclick = () => openEncyclopedia();
setupEncyclopedia((type) => {
  const from = LEVELS.findIndex((n) => n.machines.includes(type));
  return { absent: from <= level, appears: from >= 0 && tr("Nivel {}", from + 1), place: mode !== "menu" && !run && current().machines.includes(type) && (() => take(type)), locked: mode !== "menu" && from >= 0 && !current().machines.includes(type), inMenu: mode === "menu" };
});
makeDraggable(document.querySelectorAll(".panel, dialog"));
for (const d of [$("window"), $("encyclopedia")]) { d.onclick = (e) => { if (e.target === d || e.target.closest(".close")) d.close(); }; }
$("window").onclose = () => { if (mode === "tutorial" && opened) tutorial.opened(opened.type); opened = null; if (selected?.type) select(null); };
$("v-remove").onclick = () => deleteSelected();
$("v-more").onclick = () => { const t = opened.type; $("window").close(); openEncyclopedia(t); };
addEventListener("click", (e) => { if (e.target.closest?.("button")) playSound("click"); });

/* ---------- Settings ---------- */
const BAR = Array.from({ length: 9 }, (_, i) => ALL[i] ?? null);
const saveSettings = () => writeSaved("factory-settings", settings);
const settings = { bar: BAR, volume: 40, speed: 1, warnAI: true, size: matchMedia("(min-width: 901px)").matches ? .85 : 1, calm: matchMedia("(prefers-reduced-motion: reduce)").matches, language: navigator.language.startsWith("es") ? "es" : "en" };
try { Object.assign(settings, readSaved("factory-settings")); } catch { /* the default ones are used */ }
for (const t of ALL) if (!settings.bar.includes(t) && settings.bar.includes(null)) settings.bar[settings.bar.indexOf(null)] = t; // new machines
if (settings.bar.length !== 9 || !ALL.every((t) => settings.bar.includes(t))) settings.bar = [...BAR];
if (settings.large) settings.size = 1.18; delete settings.large; // this is how it used to be saved
if (![...$("size").options].some((o) => Number(o.value) === settings.size)) settings.size = 1;
if (!LANGUAGES.includes(settings.language)) settings.language = "es";
setLanguage(settings.language);
function applySettings() {
  setVolume(settings.volume / 100); document.body.style.setProperty("--z", settings.size); measure();
  $("volume").value = settings.volume; $("initial-speed").value = settings.speed; $("size").value = settings.size; $("calm").checked = settings.calm; $("warn-ai").checked = settings.warnAI;
}
for (const [id, readValue] of Object.entries({ volume: (e) => ["volume", Number(e.value)], "initial-speed": (e) => ["speed", Number(e.value)], size: (e) => ["size", Number(e.value)], calm: (e) => ["calm", e.checked], "warn-ai": (e) => ["warnAI", e.checked] }))
  $(id).onchange = (e) => { const [k, v] = readValue(e.target); settings[k] = v; saveSettings(); applySettings(); if (k === "volume") playSound("good"); };
$("fullscreen").onchange = (e) => (e.target.checked ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => { e.target.checked = !!document.fullscreenElement; });
document.addEventListener("fullscreenchange", () => ($("fullscreen").checked = !!document.fullscreenElement));

async function keyRequest(method = "GET", path = "", payload) {
  const r = await fetch(`/api/key${path}`, { method, headers: payload ? { "Content-Type": "application/json" } : {}, body: payload && JSON.stringify(payload) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(tr(j.detail ?? "El servidor no respondió bien"));
  return j;
}
function keyNotice(t, good = false) { const a = $("key-notice"); a.textContent = tr(t); a.hidden = !t; a.className = good ? "good" : ""; }
const PROVIDER = { openai: ["OpenAI", "https://platform.openai.com/api-keys", "https://openai.com/policies/"], anthropic: ["Anthropic", "https://platform.claude.com/settings/keys", "https://www.anthropic.com/legal/commercial-terms"], google: ["Google", "https://aistudio.google.com/apikey", "https://ai.google.dev/gemini-api/terms"], openrouter: ["OpenRouter", "https://openrouter.ai/settings/keys", "https://openrouter.ai/terms"], other: [] };
let connection = null; // the last thing the server said: where the key is and with which AI. Never the key
function paintKey(c) {
  connection = c; if (c.where === "missing" && sandboxAI) { sandboxAI = false; refresh(); }
  const e = $("key-status"); e.className = c.where;
  const ai = c.provider && tr("Conectada a {}, modelo {}.", PROVIDER[c.provider][0] ?? new URL(c.url).host, c.model);
  e.textContent = { keyring: () => `${ai} ${tr("La clave está cifrada en {}.", tr(c.keyring))}`, file: () => `${ai} ${tr("La clave está en el archivo .env, sin cifrar.")}`, missing: () => tr("No hay ninguna IA conectada.") }[c.where]();
  $("ai-provider").value = c.provider ?? "openai"; $("ai-url").value = c.provider === "other" ? c.url : ""; paintProvider();
  $("key-form").hidden = $("ai-login").hidden = !c.keyring; $("key-move").hidden = !(c.keyring && c.where === "file"); $("key-delete").hidden = c.where === "missing"; disarm();
  if (!c.keyring) keyNotice("Esta computadora no tiene un llavero cifrado, así que el juego no guarda claves.");
}
function paintProvider() {
  const id = $("ai-provider").value, other = id === "other", same = connection?.provider === id, recommended = connection?.recommended_models[id] ?? "";
  $("ai-other").hidden = !other; $("ai-url").required = $("ai-model").required = other; $("ai-where").hidden = $("ai-recommended").hidden = other;
  if (!other) $("ai-link").href = PROVIDER[id][1];
  $("ai-model").value = same && connection.model !== recommended ? connection.model : ""; $("ai-model").placeholder = recommended;
  $("new-key").placeholder = same ? tr("Vacía: se mantiene la actual") : "";
}
$("ai-provider").onchange = () => { keyNotice(""); paintProvider(); };
async function withKey(action, success) {
  keyNotice(""); const bs = $("key-section").querySelectorAll("button"); bs.forEach((b) => (b.disabled = true));
  try { paintKey(await action()); keyNotice(success, true); } catch (e) { keyNotice(e instanceof TypeError ? "No hay conexión con el servidor del juego." : e.message); } finally { bs.forEach((b) => (b.disabled = false)); }
}
$("key-form").onsubmit = (e) => {
  e.preventDefault(); const input = $("new-key"), typed = input.value; input.value = ""; // it doesn't stay on the page
  withKey(() => keyRequest("POST", "", { provider: $("ai-provider").value, url: $("ai-url").value, model: $("ai-model").value, key: typed }), "Conexión comprobada y guardada.");
};
$("key-move").onclick = () => withKey(() => keyRequest("POST", "/move"), "Clave guardada en el llavero y eliminada del archivo .env.");
// What can't be undone asks for a second press.
const armed = new Map();
function confirmTwice(b, prompt, action, needed = () => true) { b.onclick = () => { if (armed.has(b) || !needed()) { disarm(); action(); } else { disarm(); armed.set(b, b.textContent); b.textContent = tr(prompt); b.classList.add("danger"); } }; }
function disarm() { for (const [b, t] of armed) { b.textContent = t; b.classList.remove("danger"); } armed.clear(); }
confirmTwice($("key-delete"), "¿Confirmar?", () => withKey(() => keyRequest("DELETE"), "Clave borrada de esta computadora."));
confirmTwice($("erase-progress"), "¿Confirmar? No se puede deshacer", () => { eraseSaved("factory"); eraseSaved("factory-sandbox"); goToMenu(); $("erase-progress").textContent = tr("Progreso borrado"); });
// Signing in takes the browser out of the game and brings it back with ?connection=…
confirmTwice($("openrouter-login"), "Reemplazará tu IA actual. ¿Confirmar?", async () => {
  try { const { url } = await keyRequest("POST", "/login"); if (aiDestination) sessionStorage.setItem("ai-destination", aiDestination); location.href = url; } catch (e) { keyNotice(e instanceof TypeError ? "No hay conexión con el servidor del juego." : e.message); }
}, () => connection && connection.where !== "missing");
const RETURN = { linked: "Conexión lista. Ya puedes jugar con IA real.", nocredit: "Cuenta conectada, pero sin saldo. Agrega saldo en openrouter.ai para jugar.", cancelled: "Conexión cancelada.", expired: "El inicio de sesión venció. Inténtalo de nuevo.", failure: "No se pudo conectar con OpenRouter. Inténtalo de nuevo." };
async function returnFromOpenRouter() {
  const outcome = new URLSearchParams(location.search).get("connection"); if (!Object.hasOwn(RETURN, outcome ?? "")) return;
  const dest = sessionStorage.getItem("ai-destination"); sessionStorage.removeItem("ai-destination"); if (outcome === "linked") aiDestination = dest;
  history.replaceState(null, "", "/"); await openSettings(); keyNotice(RETURN[outcome], outcome === "linked"); $("key-section").scrollIntoView();
}
async function openSettings() { disarm(); keyNotice(""); $("erase-progress").textContent = tr("Borrar niveles y sandbox"); $("settings").showModal(); if (DEMO) return; try { paintKey(await keyRequest()); } catch { keyNotice("No hay conexión con el servidor del juego."); } }
$("open-settings").onclick = openSettings; $("close-settings").onclick = () => $("settings").close();
$("settings").onclose = () => { $("new-key").value = ""; disarm(); const dest = aiDestination; aiDestination = null; if (dest && connection && connection.where !== "missing") useAI(dest); };

/* ---------- Language ---------- */
function changeLanguage(id) {
  disarm(); settings.language = id; saveSettings(); setLanguage(id);
  paintLanguage(); paintBar(); paintMenu(); refresh(); if (connection) paintKey(connection); keyNotice("");
}
function paintLanguage() { $("language").value = settings.language; for (const b of $("languages").children) b.setAttribute("aria-pressed", b.dataset.language === settings.language); }
for (const b of $("languages").children) b.onclick = () => changeLanguage(b.dataset.language);
$("language").onchange = (e) => changeLanguage(e.target.value);

/* ---------- Startup ---------- */
paintLanguage();
paintBar();
$("start").onclick = () => (run ? stopRun() : startRun());
$("own").onsubmit = (e) => { e.preventDefault(); if (!run) startRun(); };
function setSpeed(v) { paused = !v && !!run; if (v) speed = v; paintTime(); }
for (const b of $("time").children) b.onclick = () => setSpeed(Number(b.dataset.v));
$("show-code").onclick = () => { const p = $("code"); p.hidden = !p.hidden; $("show-code").setAttribute("aria-pressed", !p.hidden); };
applySettings(); goToMenu(); returnFromOpenRouter(); const resizeWatcher = new ResizeObserver(() => { measure(); draw(); }); resizeWatcher.observe(canvas); resizeWatcher.observe(document.querySelector("footer")); measure(); document.fonts.ready.then(() => requestAnimationFrame(frame));
