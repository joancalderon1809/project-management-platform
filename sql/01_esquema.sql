-- Esquema de la cartera de proyectos (SQLite)
PRAGMA foreign_keys = ON;

CREATE TABLE area (
  id     INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE
);

CREATE TABLE proyecto (
  id          INTEGER PRIMARY KEY,
  codigo      TEXT NOT NULL UNIQUE,
  nombre      TEXT NOT NULL,
  area_id     INTEGER NOT NULL REFERENCES area(id),
  inicio      TEXT NOT NULL,
  fin_plan    TEXT NOT NULL,
  presupuesto REAL NOT NULL CHECK (presupuesto > 0),
  CHECK (fin_plan > inicio)
);

-- Valores acumulados al cierre de cada mes, en soles
CREATE TABLE avance_mensual (
  proyecto_id     INTEGER NOT NULL REFERENCES proyecto(id),
  mes             TEXT NOT NULL,           -- AAAA-MM
  valor_planeado  REAL NOT NULL CHECK (valor_planeado >= 0),  -- PV
  valor_ganado    REAL NOT NULL CHECK (valor_ganado >= 0),    -- EV
  costo_real      REAL NOT NULL CHECK (costo_real >= 0),      -- AC
  PRIMARY KEY (proyecto_id, mes)
);

CREATE TABLE riesgo (
  id           INTEGER PRIMARY KEY,
  proyecto_id  INTEGER NOT NULL REFERENCES proyecto(id),
  descripcion  TEXT NOT NULL,
  probabilidad INTEGER NOT NULL CHECK (probabilidad BETWEEN 1 AND 5),
  impacto      INTEGER NOT NULL CHECK (impacto BETWEEN 1 AND 5),
  respuesta    TEXT NOT NULL,
  responsable  TEXT NOT NULL,
  estado       TEXT NOT NULL CHECK (estado IN ('Abierto','Cerrado'))
);
