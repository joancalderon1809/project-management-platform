-- 1. ¿Qué proyectos necesitan una decisión esta semana?
SELECT codigo, nombre, cpi, spi, decision
FROM v_semaforo WHERE semaforo = 'Rojo' ORDER BY MIN(cpi, spi);

-- 2. ¿Cuánto costaría la cartera si todo sigue igual?
SELECT SUM(presupuesto) AS presupuesto, SUM(costo_estimado) AS estimado,
       SUM(sobrecosto) AS diferencia
FROM v_semaforo;

-- 3. ¿Qué área concentra el sobrecosto?
SELECT area, COUNT(*) AS proyectos, SUM(sobrecosto) AS sobrecosto
FROM v_semaforo GROUP BY area ORDER BY sobrecosto DESC;

-- 4. ¿Qué proyectos empeoraron en costo respecto al mes anterior?
WITH serie AS (
  SELECT proyecto_id, mes, valor_ganado / NULLIF(costo_real, 0) AS cpi,
         LAG(valor_ganado / NULLIF(costo_real, 0)) OVER (PARTITION BY proyecto_id ORDER BY mes) AS cpi_previo,
         ROW_NUMBER() OVER (PARTITION BY proyecto_id ORDER BY mes DESC) AS n
  FROM avance_mensual)
SELECT p.codigo, p.nombre, ROUND(cpi_previo, 2) AS antes, ROUND(cpi, 2) AS ahora
FROM serie s JOIN proyecto p ON p.id = s.proyecto_id
WHERE n = 1 AND cpi < cpi_previo - 0.005 ORDER BY cpi - cpi_previo;

-- 5. ¿Qué riesgos altos siguen abiertos y quién responde por ellos?
SELECT codigo, descripcion, exposicion, responsable
FROM v_riesgos WHERE estado = 'Abierto' AND nivel = 'Alto' ORDER BY exposicion DESC;
