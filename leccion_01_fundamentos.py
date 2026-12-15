"""Lección 1: estado, nodos, aristas y ciclos. No usa LLM ni API key.

Correr con:  uv run leccion_01_fundamentos.py
"""

from typing import TypedDict

from langgraph.errors import GraphRecursionError
from langgraph.graph import END, START, StateGraph

META = 100
MAX_INTENTOS = 10


# ESTADO: los datos que viajan por el grafo.
class Estado(TypedDict):
    numero: int
    intentos: int


# NODO: lee el estado y devuelve solo lo que cambia.
def duplicar(estado: Estado):
    return {
        "numero": estado["numero"] * 2,
        "intentos": estado["intentos"] + 1,
    }


# ARISTAS CONDICIONALES: miran el estado y eligen el próximo nodo.
def decidir_sin_freno(estado: Estado):
    return END if estado["numero"] > META else "duplicar"


def decidir_con_freno(estado: Estado):
    if estado["numero"] > META or estado["intentos"] >= MAX_INTENTOS:
        return END
    return "duplicar"


def crear_app(decidir):
    grafo = StateGraph(Estado)
    grafo.add_node("duplicar", duplicar)
    grafo.add_edge(START, "duplicar")
    grafo.add_conditional_edges("duplicar", decidir, ["duplicar", END])
    return grafo.compile()


def main():
    sin_freno = crear_app(decidir_sin_freno)
    con_freno = crear_app(decidir_con_freno)

    print("1) Empezando en 3, paso a paso:")
    for paso in sin_freno.stream({"numero": 3, "intentos": 0}):
        print("  ", paso)

    print("\n2) Empezando en 0, sin freno propio:")
    try:
        # recursion_limit es la red de seguridad de LangGraph: corta con un error.
        sin_freno.invoke({"numero": 0, "intentos": 0}, {"recursion_limit": 25})
    except GraphRecursionError as error:
        print("   GraphRecursionError:", str(error).splitlines()[0])

    print("\n3) Empezando en 0, con límite de intentos en el estado:")
    print("  ", con_freno.invoke({"numero": 0, "intentos": 0}))


if __name__ == "__main__":
    main()
