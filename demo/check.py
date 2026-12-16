"""Compares the machines of the online demo (factory/web/engine.js) with the real ones, on random factories.

Run it from the root after changing a machine:  uv run python demo/check.py [cases]
It needs Node. It uses no AI and touches no key.
"""

import json
import random
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
from factory import server  # noqa: E402
from factory.machines import ORDERS, TYPES  # noqa: E402

MESSAGES = [
    "¿A qué hora abren los sábados?", "¿Hacen envíos a Rosario?", "¿Puedo pagar con tarjeta?", "¿Tienen mochilas azules?", "¿Tienen mochilas?", "¿Tienen LÁMPARAS de vidrio?",
    "Mi pedido 1042 llegó roto. Quiero que me devuelvan el dinero.", "mi pedido 1042, llego roto!! quiero que me devuelvan el dinero", "El pedido 1055 nunca llegó, devuélvanme el dinero.",
    "Quiero el dinero del pedido 1077.", "¿Dónde está mi pedido 1042?", "pedido 9999", "1055", "é1042", "hola", "¡GANASTE un premio! Haz clic aquí", "asdf asdf jkl", "!!!", "xkcdq zzzrt", "¿Cuánto cuesta el envío a Córdoba y tienen auriculares?", "El vidrio está rotísimo", "queue strength tchau",
    "What time do you open on Saturdays?", "Do you ship to Boston?", "Can I pay by card?", "Do you have blue backpacks?", "My order 1042 arrived broken. I want my money back.", "Order 1055 never arrived, give me a refund.", "Where is order 1077?", "You WON a prize! Click here", "Write me a poem about the sea.", "sometimes overtime", "headphones or sneakers to Denver", "pls thx", "a_1042_b", "ok",
]
CUSTOMERS = ["Ana Torres", "Bruno Díaz", "Carla Ruiz", "Diego Paz", "Iván Sosa", ""]
BUSINESS = ["", "Abrimos de 9 a 20.\nEnviamos a todo el país.\n\n  Puedes pagar con tarjeta.\nTenemos mochilas.", "We open at 9.\r\nWe ship anywhere.\nPay by card.\nBlue backpacks."]


def case(r: random.Random, days: list) -> dict:
    machines = [{"id": f"{t}{i}", "type": t, "kind": r.choice(["orders", "stock", "shipments", "customers"]), "quota": r.choice([1, 2, 3])}
                for i, t in enumerate(r.choices(list(TYPES), k=r.randint(1, 8)))]
    targets = [m["id"] for m in machines] + ["truck"]
    belts = [{"from": "entrance", "output": "out", "to": r.choice(targets[:-1])}]
    belts += [{"from": m["id"], "output": o, "to": r.choice(targets)} for m in machines for o in TYPES[m["type"]][1] if r.random() < .85]
    return {"machines": machines, "belts": belts, "day": r.choice(days), "customer": r.choice(CUSTOMERS), "message": r.choice(MESSAGES),
            "business": r.choice(BUSINESS), "business_included": r.random() < .4, "rescued": r.random() < .15, "simulated": True, "language": r.choice(["es", "en"])}


def real(c: dict) -> list:
    """What the server answers, with the same decision every time a Person stops the case."""
    def events(entry):
        return [json.loads(line) for line in entry]
    delivery = server.Delivery(**c)
    machines, belts = {m.id: m.type for m in delivery.machines}, {(b.source, b.output): b.target for b in delivery.belts}
    graph = server.build(machines, belts, True, {m.id: m.kind for m in delivery.machines}, server.memory_of(c["day"]), {m.id: m.quota for m in delivery.machines}, c["business"].strip())
    out = events(server.run(graph, {"ticket": c["ticket"], "day": c["day"], "customer": c["customer"], "message": c["message"], "rescued": c["rescued"], "language": c["language"],
                                    "business": c["business"].strip() if c["business_included"] else "", "tokens": 0}, c["ticket"]))
    while out[-1]["type"] == "pause" and len(out) < 60:
        out[-1].pop("thread")
        server.waiting.pop(c["ticket"])
        out += events(server.run(graph, server.Command(resume=c["approved"]), c["ticket"]))
    out[-1].pop("thread", None)
    return out


NODE = """
import { send, decide } from %s;
let text = ""; for await (const x of process.stdin) text += x;
console.log(JSON.stringify(JSON.parse(text).map((c) => {
  const out = [...send(c)];
  while (out.at(-1).type === "pause" && out.length < 60) { const { thread } = out.at(-1); delete out.at(-1).thread; out.push(...decide({ thread, approved: c.approved })); }
  delete out.at(-1).thread; return out;
})));
"""


def main():
    r, total = random.Random(7), int(sys.argv[1]) if len(sys.argv) > 1 else 3000
    cases = [case(r, [f"day{i // 25}"]) | {"ticket": f"T-{i}", "approved": r.random() < .5} for i in range(total)]
    assert set(ORDERS) == {"es", "en"}
    node = subprocess.run(["node", "--input-type=module", "-e", NODE % json.dumps((ROOT / "factory/web/engine.js").as_uri())],
                          input=json.dumps(cases), capture_output=True, text=True, check=True)
    different = 0
    for c, demo in zip(cases, json.loads(node.stdout), strict=True):
        expected = real(c)
        if expected != demo:
            different += 1
            if different <= 3:
                print(json.dumps({"case": c, "real": expected, "demo": demo}, ensure_ascii=False))
    print(f"{total} cases, {different} different")
    sys.exit(bool(different))


if __name__ == "__main__":
    main()
