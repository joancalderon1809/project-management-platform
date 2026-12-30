# Tablero PMO

Muestra qué proyectos de una cartera de TI necesitan una decisión y cuánto costará terminar si nada cambia.

**[Ver el tablero](https://stuar18.github.io/tablero-pmo/)**

![Tablero con el estado de ocho proyectos, su curva de avance y sus riesgos](docs/captura.png)

Los proyectos y montos son ficticios.

## Qué responde

1. ¿Qué proyectos están en estado crítico y qué conviene hacer con cada uno?
2. ¿Cuánto se pasaría la cartera del presupuesto?
3. ¿Qué área concentra el sobrecosto?
4. ¿Qué proyectos empeoraron desde el mes pasado?
5. ¿Qué riesgos altos siguen abiertos y quién responde por ellos?

Las consultas están en [`sql/03_preguntas.sql`](sql/03_preguntas.sql).

## Cómo se calcula

| Indicador | Fórmula | Se lee así |
|:--|:--|:--|
| CPI | valor ganado / costo real | Bajo 1, el trabajo sale más caro de lo previsto |
| SPI | valor ganado / valor planeado | Bajo 1, va atrasado |
| Costo estimado al cierre | presupuesto / CPI | Supone que el gasto sigue rindiendo igual |

Un proyecto es **crítico** si el CPI o el SPI baja de 0.85, y está **en alerta** si baja de 0.95. Son límites elegidos para este ejercicio; cada organización define los suyos.

## Cómo está hecho

```mermaid
flowchart LR
  A[Datos de ejemplo<br>Python] --> B[(SQLite<br>4 tablas)]
  B --> C[Vistas SQL<br>CPI, SPI, semáforo]
  C --> D[Tablero web]
  C --> E[CSV para Power BI]
```

Los cálculos viven en vistas SQL y no en la pantalla. Así el tablero web y Power BI muestran los mismos números.

## Cómo correrlo

```bash
python src/construir.py            # crea la base, los CSV y los datos del tablero
pip install pytest && python -m pytest
```

Luego abre `docs/index.html`. Para Power BI, importa los tres archivos de `datos/`.

## Gestión del proyecto

- [Requisitos y criterios de aceptación](gestion/requisitos.md)
- [Riesgos y decisiones](gestion/riesgos-y-decisiones.md)

Hecho con apoyo de herramientas de IA.
