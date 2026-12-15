"""Comprueba la conexión con DeepRelay. Hace una sola llamada, muy corta.

Correr con:  uv run probar_conexion.py
"""

import sys

from modelo import FaltaClave, crear_modelo

if __name__ == "__main__":
    try:
        respuesta = crear_modelo().invoke("Respondé solamente: conexión lista")
    except FaltaClave as error:
        sys.exit(str(error))
    print(respuesta.content)
    print("Tokens:", respuesta.usage_metadata)
