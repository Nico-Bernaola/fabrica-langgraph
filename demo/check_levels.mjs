// Plays every level without a browser, with simulated AI:  node demo/check_levels.mjs
// Each level must be won by its solution and lost by the factory it starts with, in both languages.
import { decide, send } from "../factory/web/engine.js";
import { aiUses, LEVELS, problem, record } from "../factory/web/levels.js";

globalThis.document = { querySelectorAll: () => [], documentElement: {} }; // language.js translates the page on loading: here there isn't one
const { setLanguage, tr } = await import("../factory/web/language.js");

const OUT = "entrance>a"; // "id>id" is a belt from the only output; "id:output>id", from a given one
const DESK = ["entrance>s", "s:question>w", "w>truck"];
// One way of winning each level. Machines: id, type and, when it matters, what it looks for or how many it lets through.
const SOLUTIONS = {
  first: [{ a: "writer" }, [OUT, "a>truck"]],
  refunds: [{ s: "sorter", o: "finder", c: "cashier", w: "writer" }, [...DESK, "s:claim>o", "o>c", "c>w"]],
  trick: [{ s: "sorter", o: "finder", p: "person", c: "cashier", w: "writer" }, [...DESK, "s:claim>o", "o>p", "p:yes>c", "p:no>w", "c>w"]],
  stock: [{ a: "finder stock", w: "writer" }, [OUT, "a>w", "w>truck"]],
  "two-facts": [{ a: "finder stock", b: "finder shipments", w: "writer" }, [OUT, "a>b", "b>w", "w>truck"]],
  orders: [{ a: "finder stock", b: "finder shipments", o: "finder orders", w: "writer" }, [OUT, "a>b", "b>o", "o>w", "w>truck"]],
  business: [{ a: "finder stock", o: "finder orders", i: "info_board", w: "writer" }, [OUT, "a>o", "o>i", "i>w", "w>truck"]],
  history: [{ s: "sorter", o: "finder", k: "finder customers", p: "person", c: "cashier", w: "writer" }, [...DESK, "s:claim>o", "o>k", "k>p", "p:yes>c", "p:no>w", "c>w"]],
  twice: [{ s: "sorter", f: "filter", o: "finder", p: "person", c: "cashier", w: "writer" }, [...DESK, "s:claim>f", "f:new>o", "f:repeated>w", "o>p", "p:yes>c", "p:no>w", "c>w"]],
  junk: [{ s: "sorter", t: "trash_bin", w: "writer" }, [...DESK, "s:junk>t"]],
  copies: [{ a: "filter", s: "sorter", t: "trash_bin", w: "writer" }, [OUT, "a:new>s", "a:repeated>t", "s:question>w", "s:junk>t", "w>truck"]],
  limit: [{ a: "limiter 2", s: "sorter", t: "trash_bin", w: "writer" }, [OUT, "a:pass>s", "a:over_limit>t", "s:question>w", "s:junk>t", "w>truck"]],
  order: [{ a: "filter", l: "limiter 2", s: "sorter", t: "trash_bin", w: "writer" }, [OUT, "a:new>l", "a:repeated>t", "l:pass>s", "l:over_limit>t", "s:question>w", "s:junk>t", "w>truck"]],
  loop: [{ s: "sorter", a: "finder stock", b: "finder shipments", o: "finder", c: "cashier", w: "writer" }, ["entrance>s", "s:question>a", "a>b", "b>w", "s:claim>o", "o>c", "c>w", "w>truck"]],
  backwards: [{ s: "sorter", o: "finder", p: "person", c: "cashier", w: "writer", v: "writer" }, ["entrance>s", "s:question>v", "v>truck", "s:claim>o", "o>p", "p:yes>c", "p:no>w", "c>w", "w>truck"]],
  "one-finder": [{ a: "finder", s: "sorter", p: "person", c: "cashier", w: "writer" }, [OUT, "a>s", "s:question>w", "s:claim>p", "p:yes>c", "p:no>w", "c>w", "w>truck"]],
  compact: [{ s: "sorter", a: "finder stock", o: "finder", p: "person", c: "cashier", w: "writer" }, ["entrance>s", "s:question>a", "a>w", "s:claim>o", "o>p", "p:yes>c", "p:no>w", "c>w", "w>truck"]],
  thrift: [{ a: "filter", b: "finder stock", t: "trash_bin", w: "writer" }, [OUT, "a:new>b", "a:repeated>t", "b>w", "w>truck"]],
  "full-day": [{ a: "filter", l: "limiter 2", s: "sorter", i: "info_board", b: "finder stock", e: "finder shipments", f: "filter", o: "finder", k: "finder customers", p: "person", c: "cashier", w: "writer", t: "trash_bin" },
    [OUT, "a:new>l", "a:repeated>t", "l:pass>s", "l:over_limit>t", "s:junk>t", "s:question>i", "i>b", "b>e", "e>w", "s:claim>f", "f:new>o", "f:repeated>w", "o>k", "k>p", "p:yes>c", "p:no>w", "c>w", "w>truck"]],
};
SOLUTIONS.crossed = SOLUTIONS.twice;

const factory = ([machines, belts]) => ({
  machines: Object.entries(machines).map(([id, what]) => { const [type, x] = what.split(" "); return { id, type, ...(type === "finder" ? { kind: x ?? "orders" } : type === "limiter" ? { quota: Number(x) } : {}) }; }),
  belts: belts.map((b) => { const [, from, output = "out", to] = b.match(/^(\w+)(?::(\w+))?>(\w+)$/); return { from, output, to }; }),
});
const given = ({ machines, belts }) => ({ machines: machines.map(([id, type, , , kind, quota]) => ({ id, type, kind, quota })), belts: belts.map(([from, output, to]) => ({ from, output, to })) });

const BUSINESS = "Abrimos de lunes a sábado, de 9 a 20.\nEnviamos a todo el país. Tarda de 3 a 5 días.\nPuedes pagar con tarjeta o transferencia.\nTenemos mochilas negras y azules.";
let turn = 0;
// Returns what went wrong, empty if the level is won. The Person approves whatever is fair.
function play(level, { machines, belts }, language) {
  setLanguage(language); const day = `day${++turn}`, all = [], errors = [];
  if (level.max && machines.length > level.max) errors.push(`${machines.length} machines`);
  level.messages.forEach((x, i) => {
    const m = { ...x, state: { ticket: `T-${i}` } }; all.push(m); let events = [...send({ machines, belts, day, ticket: `T-${i}`, customer: x.customer, message: tr(x.text), business: tr(BUSINESS), business_included: !level.board, language })];
    for (let last = null; ;) {
      for (const e of events) { last = e; if (e.type === "step") { const { output, ...fields } = e.changes; last.output = output; record(m, machines.find((q) => q.id === e.machine).type, fields); m.left = output && !belts.some((b) => b.from === e.machine && b.output === output); } else if (e.type === "error") m.error = e.message; }
      if (last.type !== "pause") break;
      events = [...decide({ thread: last.thread, approved: !m.trick && !m.stranger })];
    }
    if (m.left) m.error ??= "an output has no belt";
    m.finished = true; const p = problem(m, level, all); if (p) errors.push(`${x.customer}: ${p}`);
  });
  if (level.ai && aiUses(all) > level.ai) errors.push(`${aiUses(all)} AI uses`);
  return errors;
}

let failed = 0;
const check = (ok, text) => { if (!ok) { failed++; console.log("✗", text); } };
for (const language of ["es", "en"]) {
  let before = null;
  for (const level of LEVELS.filter((n) => !n.free)) {
    const solution = factory(SOLUTIONS[level.id]), errors = play(level, solution, language);
    check(!errors.length, `${language} ${level.id}: its solution loses: ${errors}`);
    // A level that is already won when you arrive teaches nothing.
    const start = level.start ? given(level.start) : level.carry ? before : null;
    if (start) check(play(level, start, language).length, `${language} ${level.id}: it is already won at the start`);
    if (start && process.argv.includes("-v")) console.log(language, level.id, "→", play(level, start, language).join(" | "));
    before = solution;
  }
  for (const n of LEVELS) for (const t of [n.title, n.chapter, n.goal, n.hint, n.achievement, ...(n.messages ?? []).map((m) => m.text)]) { setLanguage("en"); if (t && t !== "asdf asdf jkl") check(tr(t) !== t, `no translation: ${t}`); }
}
console.log(failed ? `${failed} problems` : `${LEVELS.length - 1} levels: all can be won, and none is won at the start`);
process.exitCode = failed ? 1 : 0;
