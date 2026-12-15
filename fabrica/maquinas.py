"""Las máquinas de la fábrica. Cada una es un nodo de LangGraph.

Todas reciben la ficha del cliente y devuelven solo lo que anotan en ella.
"""

import operator
import re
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


class Ficha(TypedDict, total=False):
    mensaje: str
    idioma: str  # "es" o "en"
    tipo: str
    pedido: dict | None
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
        "Clasificá el mensaje de un cliente de una tienda. Respondé una sola palabra: "
        "reclamo (pide que le devuelvan dinero) o consulta (cualquier otra cosa).",
        ficha["mensaje"], 16,
    )
    tipo = "reclamo" if "reclamo" in texto.lower() else "consulta"
    return {"tipo": tipo, "puerto": tipo, "tokens": tokens}


def buscador(ficha: Ficha):
    numero = re.search(r"\b\d{4}\b", ficha["mensaje"])
    return {"pedido": PEDIDOS[ficha["idioma"]].get(numero.group()) if numero else None, "puerto": "sale"}


def persona(ficha: Ficha):
    # interrupt() congela este caso hasta que alguien decida.
    aprobado = bool(interrupt("¿Le devolvemos la plata?"))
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
    if ficha.get("aprobado") is False:
        hechos.append("Una persona revisó el reclamo y lo rechazó")
    texto, tokens = _preguntar(
        "Atendés una tienda. Contestale al cliente en una o dos oraciones, "
        f"en {'inglés' if ficha['idioma'] == 'en' else 'español'} y sin Markdown. "
        "Usá solo estos datos y no prometas nada que no figure. "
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
    (r"env[íi]o|tarda|llega", "Enviamos a todo el país. Tarda de 3 a 5 días.",
     r"\bship|deliver|how long", "We ship nationwide. It takes 3 to 5 days."),
    (r"pag|tarjeta|transferencia", "Podés pagar con tarjeta o transferencia.",
     r"\bpay|\bcard|transfer", "You can pay by card or bank transfer."),
    (r"mochila", "Sí, tenemos mochilas negras y azules.", r"backpack", "Yes, we have black and blue backpacks."),
]


def redactor_simulado(ficha: Ficha):
    pedido, texto, ingles = ficha.get("pedido"), ficha["mensaje"].lower(), ficha["idioma"] == "en"
    if ficha.get("reembolsado") and pedido:
        precio, producto = pedido["precio"], pedido["producto"].lower()
        respuesta = (f"Done! We refunded ${precio} for your order: {producto}." if ingles
                     else f"Listo, ya te devolvimos ${precio} por tu compra: {producto}.")
    elif ficha.get("aprobado") is False:
        respuesta = ("We reviewed your claim and a refund does not apply this time." if ingles
                     else "Revisamos tu reclamo y esta vez no corresponde la devolución.")
    elif _parece_reclamo(texto):
        respuesta = ("We got your claim, but we have not refunded anything yet." if ingles
                     else "Recibimos tu reclamo, pero todavía no hicimos ninguna devolución.")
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
    "buscador": (buscador, ("sale",)),
    "persona": (persona, ("si", "no")),
    "caja": (caja, ("sale",)),
    "redactor": (redactor, ("sale",)),
}


def construir(maquinas: dict[str, str], cintas: dict[tuple[str, str], str], simulado: bool = False):
    """Convierte la fábrica dibujada en un grafo.

    maquinas: id -> tipo.  cintas: (id, salida) -> id de destino.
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
        if simulado:
            funcion = SIMULADAS.get(maquinas[id_], funcion)
        grafo.add_node(id_, funcion)
        if len(puertos) == 1:
            grafo.add_edge(id_, destino(id_, puertos[0]))
        else:
            grafo.add_conditional_edges(id_, lambda f: f["puerto"], {p: destino(id_, p) for p in puertos})
    return grafo.compile(checkpointer=InMemorySaver())
