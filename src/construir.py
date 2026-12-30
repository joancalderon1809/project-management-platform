"""Crea la base de datos, exporta los CSV para Power BI y arma los datos del tablero web.

Uso: python src/construir.py
Todos los proyectos y montos son ficticios.
"""
import csv
import json
import sqlite3
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
BD = RAIZ / "datos" / "cartera.db"

AREAS = ["Operaciones", "Comercial", "Finanzas", "Tecnología"]

# código, nombre, área, inicio, fin, presupuesto, meses del plan,
# ritmo de avance (1 = según plan) y rendimiento del costo, inicial y final
PROYECTOS = [
    ("P01", "Migración de servidores a la nube", 4, "2026-03", "2026-12", 420000, 10, 0.98, (1.02, 0.99)),
    ("P02", "App de seguimiento de pedidos", 2, "2026-04", "2027-01", 310000, 10, 0.78, (0.95, 0.82)),
    ("P03", "Control de inventario con código de barras", 1, "2026-05", "2026-12", 185000, 8, 1.02, (1.00, 1.04)),
    ("P04", "Facturación electrónica", 3, "2026-02", "2026-12", 240000, 11, 0.91, (0.98, 0.93)),
    ("P05", "Mesa de ayuda interna", 4, "2026-06", "2027-02", 96000, 9, 1.00, (0.97, 1.01)),
    ("P06", "Tablero de ventas por sede", 2, "2026-07", "2027-01", 74000, 7, 0.80, (1.03, 1.00)),
    ("P07", "Renovación de la red de almacenes", 1, "2026-03", "2027-02", 365000, 12, 0.96, (0.92, 0.80)),
    ("P08", "Automatización de conciliaciones", 3, "2026-08", "2027-03", 128000, 8, 0.97, (0.99, 0.97)),
]

RIESGOS = [
    (1, "Corte de servicio durante el cambio de servidores", 2, 5, "Migrar por etapas y ensayar la reversión", "Líder de infraestructura", "Abierto"),
    (2, "El alcance crece con pedidos nuevos del área comercial", 5, 4, "Congelar el alcance y pasar lo nuevo a la segunda versión", "Jefe de proyecto", "Abierto"),
    (2, "Rotación en el equipo de desarrollo", 4, 4, "Documentar y rotar responsabilidades", "Jefe de proyecto", "Abierto"),
    (3, "Las etiquetas no se leen en zonas de frío", 3, 3, "Probar dos materiales antes de comprar", "Supervisor de almacén", "Cerrado"),
    (4, "Cambio de requisitos tributarios", 3, 4, "Revisión mensual con contabilidad", "Analista funcional", "Abierto"),
    (5, "Los usuarios siguen pidiendo soporte por mensaje", 3, 2, "Capacitar y cerrar el canal informal", "Coordinador de soporte", "Abierto"),
    (6, "Datos de ventas incompletos en dos sedes", 4, 3, "Validar la carga cada semana", "Analista de datos", "Abierto"),
    (7, "Alza en el precio de los equipos importados", 4, 5, "Cotizar proveedores alternos y comprar por lotes", "Compras", "Abierto"),
    (7, "Demora en permisos para trabajar de noche", 3, 4, "Tramitar con 30 días de anticipación", "Supervisor de obra", "Abierto"),
    (8, "El banco cambia el formato del estado de cuenta", 2, 3, "Separar la lectura del archivo en un módulo", "Analista funcional", "Abierto"),
]

CORTE = "2026-11"


def meses(inicio: str, fin: str):
    a, m = map(int, inicio.split("-"))
    while f"{a}-{m:02d}" <= fin:
        yield f"{a}-{m:02d}"
        a, m = (a + 1, 1) if m == 12 else (a, m + 1)


def curva_s(x: float) -> float:
    """Avance planeado: lento al inicio y al final, rápido al medio."""
    x = min(max(x, 0.0), 1.0)
    return 3 * x**2 - 2 * x**3


def serie(inicio, presupuesto, duracion, ritmo, rendimiento):
    ms = list(meses(inicio, CORTE))
    for i, mes in enumerate(ms, start=1):
        pv = presupuesto * curva_s(i / duracion)
        # el retraso aparece de a pocos, no desde el primer mes
        t = i / len(ms)
        ev = min(pv * (1 + (ritmo - 1) * t), presupuesto)
        cpi = rendimiento[0] + (rendimiento[1] - rendimiento[0]) * t
        yield mes, round(pv, 2), round(ev, 2), round(ev / cpi, 2)


def crear_bd(ruta=":memory:") -> sqlite3.Connection:
    if ruta != ":memory:":
        Path(ruta).parent.mkdir(parents=True, exist_ok=True)
        Path(ruta).unlink(missing_ok=True)
    con = sqlite3.connect(ruta)
    con.row_factory = sqlite3.Row
    for archivo in ("01_esquema.sql", "02_vistas.sql"):
        con.executescript((RAIZ / "sql" / archivo).read_text(encoding="utf-8"))
    con.executemany("INSERT INTO area VALUES (?, ?)", enumerate(AREAS, start=1))
    for pid, (cod, nom, area, ini, fin, pres, dur, ritmo, rend) in enumerate(PROYECTOS, start=1):
        con.execute("INSERT INTO proyecto VALUES (?,?,?,?,?,?,?)", (pid, cod, nom, area, ini, fin, pres))
        con.executemany(
            "INSERT INTO avance_mensual VALUES (?,?,?,?,?)",
            [(pid, *fila) for fila in serie(ini, pres, dur, ritmo, rend)],
        )
    con.executemany(
        "INSERT INTO riesgo (proyecto_id, descripcion, probabilidad, impacto, respuesta, responsable, estado)"
        " VALUES (?,?,?,?,?,?,?)", RIESGOS)
    con.commit()
    return con


def filas(con, consulta):
    return [dict(f) for f in con.execute(consulta)]


def main():
    con = crear_bd(str(BD))
    datos = {
        "corte": CORTE,
        "proyectos": filas(con, "SELECT * FROM v_semaforo ORDER BY codigo"),
        "avance": filas(con, "SELECT * FROM avance_mensual ORDER BY proyecto_id, mes"),
        "riesgos": filas(con, "SELECT * FROM v_riesgos ORDER BY exposicion DESC, id"),
    }
    texto = json.dumps(datos, ensure_ascii=False, indent=1)
    (RAIZ / "docs" / "datos.js").write_text(f"window.DATOS = {texto};\n", encoding="utf-8")
    for nombre in ("proyectos", "avance", "riesgos"):
        with open(RAIZ / "datos" / f"{nombre}.csv", "w", newline="", encoding="utf-8-sig") as f:
            w = csv.DictWriter(f, fieldnames=datos[nombre][0].keys())
            w.writeheader()
            w.writerows(datos[nombre])
    con.close()
    for p in datos["proyectos"]:
        print(f'{p["codigo"]} {p["semaforo"]:<6} CPI {p["cpi"]:.2f} SPI {p["spi"]:.2f}  {p["decision"]}')


if __name__ == "__main__":
    main()
