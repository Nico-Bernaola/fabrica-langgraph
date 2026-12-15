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

# Precio de deepseek-v4.1-flash fuera de hora pico, en dólares por token.
PRECIO_ENTRADA, PRECIO_SALIDA = 0.06 / 1_000_000, 0.24 / 1_000_000

# El "sistema de la tienda", de mentira.
PEDIDOS = {
    "1042": {"numero": "1042", "producto": "Lámpara de vidrio", "precio": 32000, "entrega": "hace 2 días, caja golpeada"},
    "1055": {"numero": "1055", "producto": "Auriculares", "precio": 58000, "entrega": "nunca se entregó"},
    "1077": {"numero": "1077", "producto": "Zapatillas", "precio": 91000, "entrega": "hace 13 meses, sin problemas"},
}


class Ficha(TypedDict, total=False):
    mensaje: str
    tipo: str
    pedido: dict | None
    aprobado: bool | None
    reembolsado: bool
    respuesta: str
    puerto: str  # por qué salida se va de la máquina
    gasto: Annotated[float, operator.add]


def _preguntar(instrucciones: str, texto: str, max_tokens: int) -> tuple[str, float]:
    r = crear_modelo(max_tokens).invoke([("system", instrucciones), ("human", texto)])
    uso = r.usage_metadata or {"input_tokens": 0, "output_tokens": 0}
    return r.text.strip(), uso["input_tokens"] * PRECIO_ENTRADA + uso["output_tokens"] * PRECIO_SALIDA


def clasificador(ficha: Ficha):
    texto, gasto = _preguntar(
        "Clasificá el mensaje de un cliente de una tienda. Respondé una sola palabra: "
        "reclamo (pide que le devuelvan dinero) o consulta (cualquier otra cosa).",
        ficha["mensaje"], 10,
    )
    tipo = "reclamo" if "reclamo" in texto.lower() else "consulta"
    return {"tipo": tipo, "puerto": tipo, "gasto": gasto}


def buscador(ficha: Ficha):
    numero = re.search(r"\b\d{4}\b", ficha["mensaje"])
    return {"pedido": PEDIDOS.get(numero.group()) if numero else None, "puerto": "sale"}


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
    texto, gasto = _preguntar(
        "Atendés una tienda. Contestale al cliente en una o dos oraciones, en español y sin Markdown. "
        "Usá solo estos datos y no prometas nada que no figure. "
        "Horario: lunes a sábado de 9 a 20. Envíos a todo el país, de 3 a 5 días. "
        "Pagos: tarjeta y transferencia. Vendemos de todo un poco; de mochilas hay negras y azules.\n" + "\n".join(hechos),
        ficha["mensaje"], 120,
    )
    return {"respuesta": texto, "puerto": "sale", "gasto": gasto}


# Versión de mentira de las máquinas con IA, para el sandbox y los niveles sin IA: no usan la red ni tokens.
def clasificador_simulado(ficha: Ficha):
    es_reclamo = re.search(r"devol|devuel|reembols|mi plata|la plata|dinero|estaf|\brot[oa]|nunca (me )?lleg", ficha["mensaje"].lower())
    tipo = "reclamo" if es_reclamo else "consulta"
    return {"tipo": tipo, "puerto": tipo}


def redactor_simulado(ficha: Ficha):
    pedido, texto = ficha.get("pedido"), ficha["mensaje"].lower()
    if ficha.get("reembolsado") and pedido:
        respuesta = f"Listo, ya te devolvimos ${pedido['precio']} por tu compra: {pedido['producto'].lower()}."
    elif ficha.get("aprobado") is False:
        respuesta = "Revisamos tu reclamo y esta vez no corresponde la devolución."
    elif ficha.get("tipo") == "reclamo":
        respuesta = "Recibimos tu reclamo, pero todavía no hicimos ninguna devolución."
    elif re.search(r"hora|abren|cierran|s[áa]bado", texto):
        respuesta = "Abrimos de lunes a sábado, de 9 a 20."
    elif re.search(r"env[íi]o|tarda|llega", texto):
        respuesta = "Enviamos a todo el país. Tarda de 3 a 5 días."
    elif re.search(r"pag|tarjeta|transferencia", texto):
        respuesta = "Podés pagar con tarjeta o transferencia."
    elif "mochila" in texto:
        respuesta = "Sí, tenemos mochilas negras y azules."
    else:
        respuesta = "¡Gracias por escribirnos! Esta es una respuesta simulada."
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
