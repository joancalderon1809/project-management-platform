import re
import sqlite3
import sys
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "src"))
from construir import PROYECTOS, crear_bd, curva_s  # noqa: E402


@pytest.fixture()
def con():
    c = crear_bd()
    yield c
    c.close()


def agregar(con, pv, ev, ac):
    con.execute("INSERT INTO proyecto VALUES (99,'T99','Prueba',1,'2026-01','2026-12',1000)")
    con.execute("INSERT INTO avance_mensual VALUES (99,'2026-06',?,?,?)", (pv, ev, ac))
    return con.execute("SELECT * FROM v_semaforo WHERE id = 99").fetchone()


def test_indicadores_calculados_a_mano(con):
    p = agregar(con, pv=500, ev=400, ac=500)
    assert (p["cpi"], p["spi"]) == (0.8, 0.8)
    assert p["costo_estimado"] == 1250      # 1000 / 0.8
    assert p["sobrecosto"] == 250


@pytest.mark.parametrize("ev,ac,color", [
    (500, 500, "Verde"), (475, 500, "Verde"), (470, 500, "Ambar"),
    (425, 500, "Ambar"), (420, 500, "Rojo"),
])
def test_limites_del_semaforo(con, ev, ac, color):
    assert agregar(con, 500, ev, ac)["semaforo"] == color


def test_proyecto_sin_gasto_no_sale_en_verde(con):
    p = agregar(con, pv=0, ev=0, ac=0)
    assert p["cpi"] is None and p["spi"] is None
    assert p["semaforo"] == "Sin datos"


def test_se_usa_el_ultimo_mes(con):
    con.execute("INSERT INTO avance_mensual VALUES (1,'2026-12',420000,420000,420000)")
    assert con.execute("SELECT corte FROM v_indicadores WHERE id=1").fetchone()[0] == "2026-12"


def test_la_base_rechaza_riesgo_fuera_de_escala(con):
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("INSERT INTO riesgo VALUES (99,1,'x',6,1,'x','x','Abierto')")


def test_curva_s():
    assert curva_s(0) == 0 and curva_s(1) == 1 and curva_s(0.5) == 0.5


def test_todos_los_proyectos_tienen_indicadores(con):
    assert con.execute("SELECT COUNT(*) FROM v_semaforo WHERE cpi > 0 AND spi > 0").fetchone()[0] == len(PROYECTOS)


def test_consultas_de_negocio_funcionan(con):
    texto = (RAIZ / "sql" / "03_preguntas.sql").read_text(encoding="utf-8")
    consultas = [c for c in re.sub(r"--.*", "", texto).split(";") if c.strip()]
    assert len(consultas) == 5
    for c in consultas:
        assert con.execute(c).fetchall()
