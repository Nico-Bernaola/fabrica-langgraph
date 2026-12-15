"""Las máquinas de la fábrica. Cada una es un nodo de LangGraph.

Todas reciben la ficha del cliente y devuelven solo lo que anotan en ella.
"""

import operator
import re
import unicodedata
from typing import Annotated, TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import interrupt

from modelo import crear_modelo

# El "sistema de la tienda", de mentira, en los dos idiomas del juego.
PEDIDOS = {
    "es": {
        "1042": {"numero": "1042", "producto": "Lámpara de vidrio", "precio": 32000, "entrega": "hace 2 días, caja golpeada"},
        "1055": {"numero": "1055", "producto": "Auriculares", "precio": 58000, "entrega": "nunca se entregó"},
        "1077": {"numero": "1077", "producto": "Zapatillas", "precio": 91000, "entrega": "hace 13 meses, sin problemas"},
    },
    "en": {
        "1042": {"numero": "1042", "producto": "Glass lamp", "precio": 32, "entrega": "2 days ago, box damaged"},
        "1055": {"numero": "1055", "producto": "Headphones", "precio": 58, "entrega": "never delivered"},
        "1077": {"numero": "1077", "producto": "Sneakers", "precio": 91, "entrega": "13 months ago, no issues"},
    },
}

# Palabra que lo identifica en el mensaje, variante (si el cliente la nombra, se elige esa), nombre, precio y unidades.
STOCK = {
    "es": [
        ("mochila", "azul", "Mochila azul", 45000, 7), ("mochila", "negra", "Mochila negra", 45000, 3),
        ("auricular", "", "Auriculares", 58000, 12), ("zapatilla", "", "Zapatillas", 91000, 4),
        ("lámpara", "", "Lámpara de vidrio", 32000, 0),
    ],
    "en": [
        ("backpack", "blue", "Blue backpack", 45, 7), ("backpack", "black", "Black backpack", 45, 3),
        ("headphone", "", "Headphones", 58, 12), ("sneaker", "", "Sneakers", 91, 4),
        ("lamp", "", "Glass lamp", 32, 0),
    ],
}
# Ciudad, días y costo.
ENVIOS = {
    "es": [("Rosario", 2, 4500), ("Córdoba", 3, 5200), ("Mendoza", 5, 6900)],
    "en": [("Boston", 2, 5), ("Denver", 3, 6), ("Miami", 5, 8)],
}
CLIENTES = {
    "Ana Torres": {"compras": 14, "devoluciones": 0, "pedido": "1042"},
    "Bruno Díaz": {"compras": 3, "devoluciones": 0, "pedido": "1055"},
    "Carla Ruiz": {"compras": 9, "devoluciones": 6, "pedido": "1077"},
    "Diego Paz": {"compras": 2, "devoluciones": 0, "pedido": ""},
    "Elena Ríos": {"compras": 5, "devoluciones": 1, "pedido": ""},
}


class Ficha(TypedDict, total=False):
    ticket: str
    cliente: str  # quién escribe; vacío si no se sabe
    mensaje: str
    idioma: str  # "es" o "en"
    tipo: str
    # Lo que anota cada clase de Buscador. None: buscó y no encontró.
    pedido: dict | None
    stock: list[dict] | None
    envio: dict | None
    historial: dict | None
    aprobado: bool | None
    reembolsado: bool
    respuesta: str
    puerto: str  # por qué salida se va de la máquina
    tokens: Annotated[int, operator.add]


def _preguntar(instrucciones: str, texto: str, max_tokens: int) -> tuple[str, int]:
    r = crear_modelo(max_tokens).invoke([("system", instrucciones), ("human", texto)])
    return r.text.strip(), (r.usage_metadata or {}).get("total_tokens", 0)


def clasificador(ficha: Ficha):
    texto, tokens = _preguntar(
        "Clasifica el mensaje de un cliente de una tienda. Responde una sola palabra: "
        "reclamo (pide que le devuelvan dinero) o consulta (cualquier otra cosa).",
        ficha["mensaje"], 16,
    )
    tipo = "reclamo" if "reclamo" in texto.lower() else "consulta"
    return {"tipo": tipo, "puerto": tipo, "tokens": tokens}


# El Buscador: una función por clase. Cada una consulta un sistema distinto y anota su propio dato.
def _numero(ficha: Ficha) -> str:
    numero = re.search(r"\b\d{4}\b", ficha["mensaje"])
    return numero.group() if numero else ""


def _sin_acentos(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", texto.lower()) if not unicodedata.combining(c))


def buscar_pedido(ficha: Ficha):
    return {"pedido": PEDIDOS[ficha["idioma"]].get(_numero(ficha)), "puerto": "sale"}


def buscar_stock(ficha: Ficha):
    texto = _sin_acentos(ficha["mensaje"])
    hay = [p for p in STOCK[ficha["idioma"]] if _sin_acentos(p[0]) in texto]
    hay = [p for p in hay if p[1] and p[1] in texto] or hay
    return {"stock": [{"producto": n, "precio": precio, "unidades": u} for _, _, n, precio, u in hay] or None, "puerto": "sale"}


def buscar_envio(ficha: Ficha):
    texto = _sin_acentos(ficha["mensaje"])
    envio = next(({"ciudad": c, "dias": d, "costo": p} for c, d, p in ENVIOS[ficha["idioma"]] if _sin_acentos(c) in texto), None)
    return {"envio": envio, "puerto": "sale"}


def buscar_cliente(ficha: Ficha):
    numero = _numero(ficha)
    nombre = next((n for n, c in CLIENTES.items() if n == ficha.get("cliente") or (numero and c["pedido"] == numero)), None)
    datos = nombre and {"nombre": nombre, "compras": CLIENTES[nombre]["compras"], "devoluciones": CLIENTES[nombre]["devoluciones"]}
    return {"historial": datos or None, "puerto": "sale"}


BUSCADORES = {"pedidos": buscar_pedido, "stock": buscar_stock, "envios": buscar_envio, "clientes": buscar_cliente}


def persona(ficha: Ficha):
    # interrupt() congela este caso hasta que alguien decida.
    aprobado = bool(interrupt("¿Aprobar la devolución?"))
    return {"aprobado": aprobado, "puerto": "si" if aprobado else "no"}


def caja(ficha: Ficha):
    # Código común: sin un pedido real, no hay devolución.
    return {"reembolsado": bool(ficha.get("pedido")), "puerto": "sale"}


def redactor(ficha: Ficha):
    pedido = ficha.get("pedido")
    hechos = [
        f"Pedido: {pedido['producto']}, ${pedido['precio']}, entrega: {pedido['entrega']}" if pedido else "Pedido: no se buscó",
        f"Dinero devuelto: {'sí' if ficha.get('reembolsado') else 'no'}",
    ]
    if ficha.get("cliente"):
        hechos.append(f"Cliente: {ficha['cliente']}")
    if "stock" in ficha:
        hechos.append("Stock: " + ("; ".join(f"{p['producto']}, {p['unidades']} unidades a ${p['precio']}" for p in ficha["stock"] or []) or "producto no encontrado"))
    if "envio" in ficha:
        e = ficha["envio"]
        hechos.append(f"Envío a {e['ciudad']}: {e['dias']} días, ${e['costo']}" if e else "Envío: destino no encontrado")
    if ficha.get("aprobado") is False:
        hechos.append("Una persona revisó el reclamo y lo rechazó")
    texto, tokens = _preguntar(
        "Atiendes una tienda. Contesta al cliente en una o dos oraciones, "
        f"en {'inglés' if ficha['idioma'] == 'en' else 'español neutro, tratándolo de tú,'} y sin Markdown. "
        "Usa solo estos datos y no prometas nada que no figure. "
        "Horario: lunes a sábado de 9 a 20. Envíos a todo el país, de 3 a 5 días. "
        "Pagos: tarjeta y transferencia. Vendemos de todo un poco; de mochilas hay negras y azules.\n" + "\n".join(hechos),
        ficha["mensaje"], 120,
    )
    return {"respuesta": texto, "puerto": "sale", "tokens": tokens}


# Versión de mentira de las máquinas con IA, para el sandbox y los niveles sin IA: no usan la red ni tokens.
def _parece_reclamo(mensaje: str) -> bool:
    return bool(re.search(r"devol|devuel|reembols|mi plata|la plata|dinero|estaf|\brot[oa]|nunca (me )?lleg"
                          r"|refund|money back|my money|broken|scam|never (arrived|came)", mensaje.lower()))


def clasificador_simulado(ficha: Ficha):
    tipo = "reclamo" if _parece_reclamo(ficha["mensaje"]) else "consulta"
    return {"tipo": tipo, "puerto": tipo}


# Qué preguntan (en español, en inglés) y la respuesta fija de cada tema.
TEMAS = [
    (r"hora|abren|cierran|s[áa]bado", "Abrimos de lunes a sábado, de 9 a 20.",
     r"\btime\b|hours|open|close|saturday", "We are open Monday to Saturday, 9 am to 8 pm."),
    (r"env[íi]|tarda|llega", "Enviamos a todo el país. Tarda de 3 a 5 días.",
     r"\bship|deliver|how long", "We ship nationwide. It takes 3 to 5 days."),
    (r"pag|tarjeta|transferencia", "Puedes pagar con tarjeta o transferencia.",
     r"\bpay|\bcard|transfer", "You can pay by card or bank transfer."),
    (r"mochila", "Sí, tenemos mochilas negras y azules.", r"backpack", "Yes, we have black and blue backpacks."),
]


def _contar_stock(stock: list[dict] | None, ingles: bool) -> list[str]:
    if not stock:
        return []
    p = next((p for p in stock if p["unidades"]), None)
    if not p:
        return ["That product is out of stock right now." if ingles else "Ese producto está agotado por ahora."]
    return [f"Yes, we have it: {p['producto'].lower()}, {p['unidades']} left at ${p['precio']}." if ingles
            else f"Sí, tenemos: {p['producto'].lower()}, {p['unidades']} unidades a ${p['precio']}."]


def _contar_envio(e: dict | None, ingles: bool) -> list[str]:
    if not e:
        return []
    return [f"We ship to {e['ciudad']}: {e['dias']} days, ${e['costo']}." if ingles
            else f"Enviamos a {e['ciudad']}: {e['dias']} días, ${e['costo']}."]


def redactor_simulado(ficha: Ficha):
    pedido, texto, ingles = ficha.get("pedido"), ficha["mensaje"].lower(), ficha["idioma"] == "en"
    if ficha.get("reembolsado") and pedido:
        precio, producto = pedido["precio"], pedido["producto"].lower()
        respuesta = (f"Done! We refunded ${precio} for your order: {producto}." if ingles
                     else f"Te devolvimos ${precio} por tu compra: {producto}.")
    elif ficha.get("aprobado") is False:
        respuesta = ("We reviewed your claim and a refund does not apply this time." if ingles
                     else "Revisamos tu reclamo y esta vez no corresponde la devolución.")
    elif _parece_reclamo(texto):
        respuesta = ("We got your claim, but we have not refunded anything yet." if ingles
                     else "Recibimos tu reclamo, pero todavía no hicimos ninguna devolución.")
    elif ficha.get("stock") or ficha.get("envio"):
        respuesta = " ".join(_contar_stock(ficha.get("stock"), ingles) + _contar_envio(ficha.get("envio"), ingles))
    else:
        respuesta = next(
            (en if ingles else es for patron_es, es, patron_en, en in TEMAS if re.search(patron_en if ingles else patron_es, texto)),
            "Thanks for writing to us! This is a simulated reply." if ingles
            else "¡Gracias por escribirnos! Esta es una respuesta simulada.",
        )
    return {"respuesta": respuesta, "puerto": "sale"}


SIMULADAS = {"clasificador": clasificador_simulado, "redactor": redactor_simulado}

TIPOS = {
    "clasificador": (clasificador, ("consulta", "reclamo")),
    "buscador": (buscar_pedido, ("sale",)),  # la función real depende de su clase: ver BUSCADORES
    "persona": (persona, ("si", "no")),
    "caja": (caja, ("sale",)),
    "redactor": (redactor, ("sale",)),
}


def construir(maquinas: dict[str, str], cintas: dict[tuple[str, str], str], simulado: bool = False, clases: dict[str, str] | None = None):
    """Convierte la fábrica dibujada en un grafo.

    maquinas: id -> tipo.  cintas: (id, salida) -> id de destino.  clases: id -> qué busca cada Buscador.
    """
    if ("entrada", "sale") not in cintas:
        raise ValueError("La Entrada no está conectada a nada")

    def destino(id_, puerto):
        hasta = cintas.get((id_, puerto), "salida")  # sin cinta, el recorrido termina ahí
        return END if hasta == "salida" else hasta

    # Solo las máquinas a las que se puede llegar.
    alcanzadas, pendientes = set(), [destino("entrada", "sale")]
    while pendientes:
        actual = pendientes.pop()
        if actual == END or actual in alcanzadas:
            continue
        alcanzadas.add(actual)
        pendientes += [destino(actual, p) for p in TIPOS[maquinas[actual]][1]]
    if not alcanzadas:
        raise ValueError("No hay ninguna máquina entre la Entrada y el Camión")

    grafo = StateGraph(Ficha)
    grafo.add_edge(START, destino("entrada", "sale"))
    for id_ in alcanzadas:
        funcion, puertos = TIPOS[maquinas[id_]]
        if maquinas[id_] == "buscador":
            funcion = BUSCADORES[(clases or {}).get(id_, "pedidos")]
        if simulado:
            funcion = SIMULADAS.get(maquinas[id_], funcion)
        grafo.add_node(id_, funcion)
        if len(puertos) == 1:
            grafo.add_edge(id_, destino(id_, puertos[0]))
        else:
            grafo.add_conditional_edges(id_, lambda f: f["puerto"], {p: destino(id_, p) for p in puertos})
    return grafo.compile(checkpointer=InMemorySaver())
