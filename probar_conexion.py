"""Comprueba la conexión con tu proveedor de IA. Hace una sola llamada, muy corta.

Correr con:  uv run probar_conexion.py
"""

import sys

import claves
from modelo import FaltaClave, crear_modelo

if __name__ == "__main__":
    try:
        respuesta = crear_modelo().invoke("Respondé solamente: conexión lista")
    except FaltaClave as error:
        sys.exit(str(error))
    c = claves.leer()
    print(f"{c.proveedor}, {c.modelo}: {respuesta.text}")
    print("Tokens:", respuesta.usage_metadata)
