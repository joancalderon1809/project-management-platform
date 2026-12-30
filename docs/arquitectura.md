# Arquitectura

```mermaid
flowchart LR
  UI[Interfaz<br/>React] -->|HTTP| API[API<br/>Hono]
  API --> D[Dominio<br/>valor ganado, ruta crítica, permisos]
  API --> DB[(PostgreSQL)]
```

| Carpeta | Qué contiene |
| --- | --- |
| `src/domain` | Reglas y cálculos sin acceso a red ni base de datos |
| `src/server` | API, autenticación y acceso a datos |
| `src/web` | Interfaz |
| `migrations` | Esquema de la base de datos |

## Modelo de datos

```mermaid
erDiagram
  organizations ||--o{ memberships : tiene
  users ||--o{ memberships : pertenece
  organizations ||--o{ projects : tiene
  projects ||--o{ tasks : contiene
  projects ||--o{ expenses : registra
  projects ||--o{ risks : anota
  tasks ||--o{ comments : recibe
  tasks ||--o{ task_dependencies : espera
```

## Decisiones

**La misma API corre en el servidor y en el navegador.** Solo necesita una función para consultar la base de datos. En producción usa PostgreSQL; en desarrollo, en las pruebas y en la versión de navegador usa PGlite, que es PostgreSQL compilado a WebAssembly. Así no hay dos versiones de la lógica que mantener.

**Cada consulta filtra por equipo.** Toda búsqueda de un proyecto pasa por `findProject`, que exige que sea del equipo de la sesión. Si no lo es, responde 404 para no revelar que existe.

**Las tareas llevan número de versión.** Si dos personas editan la misma tarea, la segunda recibe un aviso en lugar de borrar el cambio de la primera.

**Las sesiones se guardan en la base de datos.** Un token firmado evitaría esa consulta, pero no se podría anular al salir. Solo se guarda el hash del token.

**El token vive en `localStorage`.** Permite usar el mismo código en la versión de navegador. A cambio, un script malicioso podría leerlo. Por eso el servidor envía una política de contenido que solo permite scripts propios.

## Cómo se calculan los indicadores

- **Valor planeado:** costo de cada tarea repartido por igual entre sus días.
- **Valor ganado:** costo planeado por el avance de la tarea.
- **CPI:** valor ganado entre lo gastado. **SPI:** valor ganado entre valor planeado.
- **Costo previsto:** lo gastado más el trabajo restante al ritmo de costo actual.
- **Estado:** crítico si el menor índice baja de 0.85, en alerta si baja de 0.95.
- **Margen:** días que una tarea puede atrasarse sin mover el final. Con cero, está en la ruta crítica.
