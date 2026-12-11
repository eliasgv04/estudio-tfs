"""Pone al día el Excel de estadísticas del sénior (partidos y goles de cada jugador).

Para cada fila mira su ÚLTIMA FECHA y suma los partidos jugados después según las actas
de la FFCM (data/actas-senior.json, que lee herramientas/actas.mjs): un partido por cada
convocatoria (titular o suplente) y los goles de la lista de goleadores. Después pone en
ÚLTIMA FECHA el día del último partido sumado, así nunca se cuenta dos veces.

Solo se suman partidos seguidos: si falta el acta de una jornada ya jugada (la FFCM aún
no la tiene o no se pudo leer), se para ahí y el resto se suma otro día.

Los nombres del Excel se emparejan con los códigos de jugador de la FFCM en
herramientas/jugadores-senior.json. Un jugador de las actas que no esté ahí se avisa y no
se suma: se añade al emparejamiento y la próxima vez se le suma todo (con la fecha vacía
en su fila, se cuentan todos los partidos de las actas).

Uso: python herramientas/estadisticas.py [ruta del Excel]
     (sin ruta: EstadisticasFutsal.xlsx de la carpeta de OneDrive de la UCLM)
Lo ejecuta cada día la tarea programada de Windows "Estadísticas Torrenueva" (con pythonw,
apuntando lo que hace en herramientas/estadisticas.log).
"""

import datetime as dt
import json
import pathlib
import sys
import urllib.request

import openpyxl

AQUI = pathlib.Path(__file__).resolve().parent
EXCEL = pathlib.Path.home() / "OneDrive - Universidad de Castilla-La Mancha" / "EstadisticasFutsal.xlsx"
ACTAS_WEB = "https://estudio-torrenueva.vercel.app/data/actas-senior.json"
ACTAS_LOCAL = AQUI.parent / "data" / "actas-senior.json"


def cargar_actas():
    """Las de la web (las pone al día la Action cada mañana); si no hay red, las locales."""
    try:
        with urllib.request.urlopen(f"{ACTAS_WEB}?t={dt.datetime.now().timestamp():.0f}", timeout=30) as r:
            return json.load(r)
    except Exception as e:
        print(f"(sin conexión con la web: {e}; uso las actas locales)")
        return json.loads(ACTAS_LOCAL.read_text(encoding="utf8"))


def partidos_seguidos(actas):
    """Partidos de las jornadas leídas sin huecos desde la 1 (los descansos no cuentan)."""
    leidos = actas["partidos"]
    lista = []
    n = 1
    while str(n) in leidos:
        p = leidos[str(n)]
        if not p.get("descanso"):
            lista.append(p)
        n += 1
    return lista, n - 1


def main():
    excel = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else EXCEL
    emparejar = json.loads((AQUI / "jugadores-senior.json").read_text(encoding="utf8"))
    ids_de = {}  # nombre del Excel -> códigos FFCM
    for codigo, nombre in emparejar["jugadores"].items():
        ids_de.setdefault(nombre, set()).add(codigo)

    partidos, hasta = partidos_seguidos(cargar_actas())
    if not partidos:
        print("No hay actas leídas.")
        return
    print(f"Actas leídas sin huecos hasta la jornada {hasta} (último partido el {partidos[-1]['fecha']}).")

    # Jugadores de las actas sin emparejar: se avisa.
    sin = {}
    for p in partidos:
        for j in p["convocados"]:
            if j["id"] not in emparejar["jugadores"] and j["id"] not in emparejar.get("ignorar", {}):
                sin[j["id"]] = j["nombre"]
    for codigo, nombre in sin.items():
        print(f"AVISO: {nombre} (código {codigo}) sale en las actas y no está emparejado con ninguna fila del Excel")

    libro = openpyxl.load_workbook(excel)
    hoja = libro.active
    cab = {str(c.value).strip().upper(): c.column for c in hoja[1] if c.value}
    c_nombre, c_part, c_goles, c_fecha = (cab[k] for k in ("JUGADOR", "PARTIDOS", "GOLES", "ÚLTIMA FECHA"))

    filas = {}
    for fila in range(2, hoja.max_row + 1):
        nombre = hoja.cell(fila, c_nombre).value
        if nombre:
            filas[str(nombre).strip()] = fila

    tocado = False
    # Filas nuevas para los jugadores emparejados que aún no estén en el Excel.
    for nombre in ids_de:
        if nombre not in filas:
            fila = hoja.max_row + 1
            hoja.cell(fila, c_nombre, nombre)
            hoja.cell(fila, c_part, 0)
            hoja.cell(fila, c_goles, 0)
            for col in range(1, hoja.max_column + 1):  # mismo formato que la fila de arriba
                hoja.cell(fila, col)._style = hoja.cell(fila - 1, col)._style
            filas[nombre] = fila
            print(f"Fila nueva: {nombre}")
            tocado = True

    ultimo = dt.datetime.fromisoformat(partidos[-1]["fecha"])
    cambios = []
    for nombre, fila in filas.items():
        desde = hoja.cell(fila, c_fecha).value
        if isinstance(desde, dt.date) and not isinstance(desde, dt.datetime):
            desde = dt.datetime.combine(desde, dt.time())
        nuevos = [p for p in partidos if desde is None or dt.datetime.fromisoformat(p["fecha"]) > desde]
        if not nuevos:
            continue
        ids = ids_de.get(nombre, set())
        jugados = [p for p in nuevos if any(j["id"] in ids for j in p["convocados"])]
        goles = sum(1 for p in nuevos for g in p["goles"] if g["id"] in ids)
        hoja.cell(fila, c_part).value = (hoja.cell(fila, c_part).value or 0) + len(jugados)
        hoja.cell(fila, c_goles).value = (hoja.cell(fila, c_goles).value or 0) + goles
        hoja.cell(fila, c_fecha).value = ultimo
        tocado = True
        if jugados or goles:
            cambios.append(f"  {nombre}: +{len(jugados)} partidos, +{goles} goles (jornadas {', '.join(str(p['jornada']) for p in jugados)})")

    if hoja.auto_filter.ref:
        hoja.auto_filter.ref = f"{hoja.auto_filter.ref.split(':')[0]}:{hoja.auto_filter.ref.split(':')[1][0]}{hoja.max_row}"

    if not tocado:
        print("El Excel ya estaba al día.")
        return
    try:
        libro.save(excel)
    except PermissionError:
        print("No se puede guardar: el Excel está abierto en el ordenador. Ciérralo y se hará la próxima vez.")
        sys.exit(1)
    if cambios:
        print(f"Sumado hasta el {ultimo:%d/%m/%Y}:")
        print("\n".join(cambios))


if __name__ == "__main__":
    # Desde la tarea programada (pythonw, sin ventana) no hay consola: se apunta en un registro.
    if sys.stdout is None:
        registro = AQUI / "estadisticas.log"
        sys.stdout = sys.stderr = open(registro, "a", encoding="utf8")
        print(f"\n== {dt.datetime.now():%d/%m/%Y %H:%M} ==")
    try:
        main()
    except Exception as e:
        print(f"ERROR: {e}")
        raise
