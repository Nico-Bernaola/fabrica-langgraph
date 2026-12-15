"""Lección 2: un chatbot que revisa el mensaje antes de gastar tokens.

Correr con:  uv run leccion_02_chatbot.py "¿Qué es un grafo?"
"""

import sys
from typing import Annotated, TypedDict

from langchain_core.messages import AIMessage, AnyMessage, HumanMessage, SystemMessage
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages

from modelo import crear_modelo

MAX_CARACTERES = 500
INSTRUCCIONES = SystemMessage(
    "Sos un asistente claro y amable. Respondé en español, en texto simple "
    "sin Markdown y en pocas oraciones."
)


class Estado(TypedDict):
    # add_messages es un REDUCER: los mensajes nuevos se agregan a la lista
    # en vez de reemplazarla.
    mensajes: Annotated[list[AnyMessage], add_messages]
    motivo: str


def revisar(estado: Estado):
    """Control barato, sin LLM."""
    texto = estado["mensajes"][-1].text
    if len(texto) > MAX_CARACTERES:
        return {"motivo": f"El mensaje supera los {MAX_CARACTERES} caracteres"}
    return {"motivo": ""}


def elegir_camino(estado: Estado):
    return "rechazar" if estado["motivo"] else "modelo"


def modelo(estado: Estado):
    """Único nodo que cuesta dinero."""
    respuesta = crear_modelo().invoke([INSTRUCCIONES, *estado["mensajes"]])
    return {"mensajes": [respuesta]}


def rechazar(estado: Estado):
    return {"mensajes": [AIMessage(f"{estado['motivo']}. ¿Podés acortarlo?")]}


def crear_app():
    grafo = StateGraph(Estado)
    grafo.add_node("revisar", revisar)
    grafo.add_node("modelo", modelo)
    grafo.add_node("rechazar", rechazar)
    grafo.add_edge(START, "revisar")
    grafo.add_conditional_edges("revisar", elegir_camino, ["modelo", "rechazar"])
    grafo.add_edge("modelo", END)
    grafo.add_edge("rechazar", END)
    return grafo.compile()


if __name__ == "__main__":
    pregunta = " ".join(sys.argv[1:]) or "¿Qué es un grafo?"
    final = crear_app().invoke({"mensajes": [HumanMessage(pregunta)], "motivo": ""})
    print(final["mensajes"][-1].text)
