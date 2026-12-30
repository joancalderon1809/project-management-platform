-- Último mes registrado de cada proyecto
CREATE VIEW v_corte AS
SELECT a.*
FROM avance_mensual a
JOIN (SELECT proyecto_id, MAX(mes) AS mes FROM avance_mensual GROUP BY proyecto_id) u
  ON u.proyecto_id = a.proyecto_id AND u.mes = a.mes;

-- Indicadores de valor ganado
CREATE VIEW v_indicadores AS
SELECT
  p.id, p.codigo, p.nombre, ar.nombre AS area, p.inicio, p.fin_plan,
  p.presupuesto, c.mes AS corte,
  c.valor_planeado, c.valor_ganado, c.costo_real,
  ROUND(100.0 * c.valor_ganado / p.presupuesto, 1)            AS avance_pct,
  ROUND(c.valor_ganado / NULLIF(c.costo_real, 0), 2)          AS cpi,
  ROUND(c.valor_ganado / NULLIF(c.valor_planeado, 0), 2)      AS spi,
  -- Estimado al cierre: supone que el costo sigue rindiendo igual
  ROUND(p.presupuesto * c.costo_real / NULLIF(c.valor_ganado, 0), 0) AS costo_estimado
FROM proyecto p
JOIN area ar  ON ar.id = p.area_id
JOIN v_corte c ON c.proyecto_id = p.id;

-- Semáforo: rojo bajo 0.85, ámbar bajo 0.95, en costo o en plazo
CREATE VIEW v_semaforo AS
SELECT i.*,
  ROUND(i.costo_estimado - i.presupuesto, 0) AS sobrecosto,
  CASE
    WHEN MIN(i.cpi, i.spi) IS NULL THEN 'Sin datos'
    WHEN MIN(i.cpi, i.spi) < 0.85 THEN 'Rojo'
    WHEN MIN(i.cpi, i.spi) < 0.95 THEN 'Ambar'
    ELSE 'Verde'
  END AS semaforo,
  CASE
    WHEN MIN(i.cpi, i.spi) IS NULL THEN 'Registrar avance y gasto'
    WHEN i.cpi < 0.85 AND i.spi < 0.85 THEN 'Revisar alcance y continuidad'
    WHEN i.cpi < 0.85 THEN 'Frenar gasto y renegociar costos'
    WHEN i.spi < 0.85 THEN 'Reforzar equipo o mover la fecha'
    WHEN MIN(i.cpi, i.spi) < 0.95 THEN 'Seguimiento semanal'
    ELSE 'Continuar según plan'
  END AS decision
FROM v_indicadores i;

CREATE VIEW v_riesgos AS
SELECT r.id, p.codigo, p.nombre AS proyecto, r.descripcion, r.probabilidad, r.impacto,
  r.probabilidad * r.impacto AS exposicion,
  CASE WHEN r.probabilidad * r.impacto >= 15 THEN 'Alto'
       WHEN r.probabilidad * r.impacto >= 8  THEN 'Medio'
       ELSE 'Bajo' END AS nivel,
  r.respuesta, r.responsable, r.estado
FROM riesgo r JOIN proyecto p ON p.id = r.proyecto_id;
