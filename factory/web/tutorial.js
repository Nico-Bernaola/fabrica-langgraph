// The tutorial: a small factory of its own, with simulated AI, that the player builds one step at a time.
// No step is a screen to read: each one ends when the player does it. Steps are worked out from what is built, not
// counted, so undoing or removing something goes back to the right one by itself.
import { T, label, machine as drawMachine } from "/web/art.js";
import { h } from "/web/encyclopedia.js";
import { tr } from "/web/language.js";

const $ = (id) => document.getElementById(id);
const MESSAGES = [
  [{ customer: "Diego Paz", text: "¿A qué hora abren los sábados?", expected: "question" }],
  [{ customer: "Elena Ríos", text: "¿Hacen envíos a Rosario?", expected: "question" }, { customer: "Ana Torres", text: "Mi pedido 1042 llegó roto. Quiero que me devuelvan el dinero.", expected: "claim" }],
];
const SPOT = { writer: [20, 6], sorter: [11, 6] }; // where each machine is suggested; anywhere else works too

// `game` is what the tutorial sees of the game: see `guide` in game.js.
export function createTutorial(game) {
  let part = 0, seen = {}, shown = "", finished = false;
  const find = (type) => game.machines.find((m) => m.type === type), next = (id, output) => { const m = game.machines.find((x) => x.id === game.beltOf(id, output)?.to); return m?.type; };
  const touch = matchMedia("(hover: none)").matches;

  const takeStep = (type, text, textWithKey) => ({ text: () => { const n = game.slotOf(type) + 1; return touch ? tr(text) : `${tr(text)} ${tr(textWithKey, n)}`; }, at: () => `#bar [data-type=${type}]`, done: () => game.tool === type || find(type) });
  const placeStep = (type) => ({ text: touch ? "Toca el lugar marcado para colocarlo." : "Haz clic en el lugar marcado para colocarlo.", spot: type, done: () => find(type) });
  const startStep = (text, done) => ({ text, at: () => "#start", done: () => game.run || done() });
  const writerTaken = takeStep("writer", "Una tienda recibe mensajes y nadie los contesta. Toma el Redactor: escribe respuestas con IA.", "Está en la barra, o en la tecla {}.");
  const writerPlaced = placeStep("writer"), writerOut = { text: "Ahora une el Redactor con el Camión, que entrega las respuestas.", link: ["writer", "out", "truck"], done: () => next(find("writer")?.id, "out") === "truck" };
  const again = (s) => ({ ...s, again: true }), claimReady = () => next(find("sorter")?.id, "claim") === "writer"; // `again`: only shown if that part was undone

  const PARTS = [
    { title: "Tu primera respuesta", steps: [
      writerTaken, writerPlaced,
      { text: "Arrastra desde la flecha naranja de la Entrada hasta el Redactor. Así se tiende una cinta.", link: ["entrance", "out", "writer"], done: () => next("entrance", "out") === "writer" },
      writerOut,
      startStep("Todo conectado. Presiona Iniciar.", () => seen.end),
      { text: "Diego hizo una pregunta. Su mensaje viaja solo hasta el Redactor.", done: () => seen.wrote || seen.end },
      { text: "El Redactor ya contestó, y el tiempo está en pausa. Selecciona el mensaje para ver qué lleva.", message: true, done: () => seen.read || seen.end },
      { text: "El mensaje lleva anotado lo que dijo el cliente y lo que hizo cada máquina. La siguiente lee esas notas.", button: ["Continuar", () => { seen.understood = true; game.resume(); }], done: () => seen.understood || seen.end },
      { text: "Falta entregarlo.", done: () => seen.end },
      { text: "¡Entregado! Diego ya sabe a qué hora abren.", button: ["Seguir", () => { part = 1; seen = {}; game.clear(); }], done: () => false },
    ] },
    { title: "Dos caminos", steps: [
      again(writerTaken), again(writerPlaced), again(writerOut),
      takeStep("sorter", "Ahora también escribe Ana: su pedido llegó roto y quiere su dinero. Toma el Clasificador, que separa las preguntas de los reclamos.", "Tecla {}."),
      placeStep("sorter"),
      { text: touch ? "La cinta vieja esquiva al Clasificador. Tócala y presiona «Quitar cinta»." : "La cinta vieja esquiva al Clasificador. Quítala: mantén el clic derecho sobre ella.", belt: ["entrance", "out"], done: () => next("entrance", "out") !== "writer" },
      { text: "Une la Entrada con el Clasificador.", link: ["entrance", "out", "sorter"], done: () => next("entrance", "out") === "sorter" },
      { text: "El Clasificador tiene dos salidas. Une «consulta» con el Redactor.", link: ["sorter", "question", "writer"], done: () => next(find("sorter")?.id, "question") === "writer" },
      startStep("La salida «reclamo» sigue suelta. Presiona Iniciar y mira qué le pasa a Ana.", () => seen.lost || claimReady()),
      { text: "La IA lee cada mensaje y elige su salida.", done: () => seen.lost || claimReady() },
      { text: "El mensaje de Ana se perdió. Selecciona el Clasificador para ver qué le falta.", machine: "sorter", done: () => seen.opened || claimReady() },
      { text: "Une la salida «reclamo» con el Redactor.", link: ["sorter", "claim", "writer"], done: claimReady },
      startStep(() => tr(seen.lost ? "Presiona Iniciar otra vez." : "Todo conectado. Presiona Iniciar."), () => seen.solved),
      { text: "Ahora los dos tienen un camino.", done: () => seen.solved },
      { text: "Ana ya tiene respuesta, pero todavía no su dinero. De eso se trata el nivel 2.", button: [() => game.nextLabel(), () => game.leave()], done: () => false },
    ] },
  ];
  const steps = () => PARTS[part].steps, current = () => steps().find((s) => !s.done());

  // The suggested spot, or the closest free one if something is already there.
  function spotFor(type) {
    const [x, y] = SPOT[type]; let best = null, near = Infinity;
    for (let i = 4; i < 28; i++) for (let j = 1; j < 12; j++) { const d = Math.hypot(i - x, j - y); if (d < near && game.fits(i, j)) { near = d; best = [i, j]; } }
    return best;
  }
  function paint() {
    const s = current(), own = steps().filter((x) => !x.again), index = Math.max(0, own.indexOf(s));
    const bar = h("div", { className: "progress" }, h("i")); bar.firstChild.style.width = `${index / (own.length - 1) * 100}%`;
    const text = typeof s.text === "function" ? s.text() : tr(s.text), [caption, action] = s.button ?? [];
    $("guide").replaceChildren(h("h2", { textContent: PARTS[part].title }), h("small", { className: "soft", textContent: tr("Parte {} de {}", part + 1, PARTS.length) }), bar, h("p", { textContent: text }), ...(game.notice ? [h("p", { className: "problem", textContent: game.notice })] : []),
      ...(s.button ? [h("div", { className: "row" }, h("button", { type: "button", className: "yes", textContent: typeof caption === "function" ? caption() : caption, onclick: () => { action(); check(); } }))] : []));
    for (const e of document.querySelectorAll(".guide-here")) e.classList.remove("guide-here");
    if (s.at) document.querySelector(s.at())?.classList.add("guide-here");
  }
  // Moves on as soon as the step is done.
  function check(force = false) {
    const s = current(), key = `${part},${steps().indexOf(s)}`; if (!force && key === shown) return;
    if (!force) game.dismiss(); // a notice about the previous step no longer helps
    shown = key; paint();
  }

  return {
    get messages() { return MESSAGES[part]; },
    get machines() { return part || find("sorter") ? ["writer", "sorter"] : ["writer"]; },
    get ready() { return current().at?.() === "#start"; }, // Start only works when it is its turn
    begin() { part = 0; seen = {}; shown = ""; finished = false; $("guide").hidden = false; check(true); },
    end() { $("guide").hidden = true; for (const e of document.querySelectorAll(".guide-here")) e.classList.remove("guide-here"); },
    paint: () => check(true),
    // Called many times per second while the factory runs. The first reply stops time, so the message can be caught.
    tick() {
      const m = game.run?.all[0];
      if (!part && m?.state.reply && !seen.wrote && !m.finished) { const b = game.beltOf(find("writer")?.id, "out"); if (b?.carrying.includes(m) && m.d > Math.min(70, b.track.len / 2)) { seen.wrote = true; if (!seen.read) game.pause(); } }
      if (game.selected?.state?.reply) seen.read = true;
      check();
    },
    stopped() { if (!seen.end) seen.wrote = false; }, // stopped halfway: it has to be started again
    opened(type) { if (type === "sorter") seen.opened = true; },
    // A batch ended. Returns true if the tutorial is complete.
    ran(all) {
      const bad = all.some((m) => m.problem);
      if (!part) seen.end = !bad; else if (bad) { seen.lost = true; seen.opened = false; } else { seen.solved = true; finished = true; }
      check(true); return finished;
    },
    draw(g, view) {
      const s = current(), now = performance.now() / 1000, calm = game.calm, pulse = calm ? .5 : .5 + Math.sin(now * 5) * .5, e = Math.max(1, .7 / view.k);
      g.save(); g.strokeStyle = g.fillStyle = "#ffa024"; g.lineWidth = 4 * e; g.lineCap = "round";
      const frame = (x, y, size) => { const o = 6 + pulse * 6; g.strokeRect(x - o, y - o, size + o * 2, size + o * 2); };
      if (s.spot) { const p = spotFor(s.spot); if (p) { const [x, y] = p.map((v) => v * T); g.globalAlpha = .4; drawMachine(g, s.spot, x, y, 0, false); g.globalAlpha = 1; frame(x, y, 96); label(g, tr("Aquí"), x + 48, y + 116, { color: "#241a0c", background: "#ffa024", px: 16 * e }); } }
      if (s.link && !game.connecting?.moved) {
        const [from, output, to] = s.link, a = find(from), b = find(to);
        if (a && b) {
          const p = game.outputPos(a, output), q = { x: b.x * T - 6, y: Math.max(b.y * T + 16, Math.min(b.y * T + 80, p.y)) }, at = calm ? 1 : Math.min(1, (now % 1.8) / 1.3);
          g.globalAlpha = .75; g.setLineDash([2, 14]); g.beginPath(); g.moveTo(p.x + 22, p.y); g.lineTo(q.x, q.y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
          g.beginPath(); g.arc(p.x + 4, p.y, 18 + pulse * 7, 0, 7); g.stroke(); // the arrow to grab
          frame(b.x * T, b.y * T, 96);
          g.beginPath(); g.arc(p.x + 4 + (q.x - p.x - 4) * at, p.y + (q.y - p.y) * at, 9 * e, 0, 7); g.fill(); g.strokeStyle = "#241a0c"; g.lineWidth = 3; g.stroke();
        }
      }
      if (s.belt) { const b = game.beltOf(...s.belt); if (b) { g.globalAlpha = .35 + pulse * .5; g.lineWidth = 7 * e; g.beginPath(); b.track.points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); } }
      if (s.message) for (const m of game.run?.all ?? []) { const b = game.belts.find((c) => c.carrying?.includes(m)); if (b) { const p = game.pointAt(b.track, m.d); g.beginPath(); g.arc(p.x, p.y, 24 + pulse * 9, 0, 7); g.stroke(); } }
      if (s.machine) { const m = find(s.machine); if (m && !game.run) frame(m.x * T, m.y * T, 96); }
      g.restore();
    },
  };
}
