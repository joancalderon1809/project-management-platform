# Project Management Platform

Aplicación web para planificar proyectos y saber a tiempo cuándo se están saliendo de plazo o de presupuesto.

[Abrir la aplicación](https://joancalderon1809.github.io/project-management-platform/) · [Arquitectura](docs/arquitectura.md)

[![CI](https://github.com/joancalderon1809/project-management-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/joancalderon1809/project-management-platform/actions/workflows/ci.yml)

![Lista de proyectos con su estado, avance, costo y plazo](docs/images/proyectos.png)

## Qué hace

- **Proyectos:** muestra primero los que necesitan atención, con el costo previsto al terminar.
- **Tablero:** mueve tareas entre columnas. Una tarea no empieza si falta terminar otra de la que depende.
- **Cronograma:** dibuja las dependencias, marca la ruta crítica y avisa si las fechas se contradicen.
- **Costos:** compara lo planeado, lo hecho y lo gastado con el método de valor ganado.
- **Riesgos:** ordena los riesgos por probabilidad e impacto, con responsable y respuesta.
- **Equipo:** invitaciones, cuatro roles y un historial de quién cambió qué.

| Tablero | Cronograma |
| --- | --- |
| ![Tablero de tareas en cuatro columnas](docs/images/tablero.png) | ![Cronograma con la ruta crítica marcada](docs/images/cronograma.png) |
| **Costos** | **Riesgos** |
| ![Curva de costo planeado y gastado](docs/images/costos.png) | ![Matriz de probabilidad e impacto](docs/images/riesgos.png) |

## Tecnología

TypeScript, React, Hono, PostgreSQL, Docker y GitHub Actions.

## Cómo ejecutarla

Con Docker:

```bash
docker compose up --build
```

Sin Docker, con Node 22. Usa una base de datos local, sin instalar nada más:

```bash
npm install
npm run build
SEED=true npm start
```

Abre `http://localhost:3000` y entra con `lucia@ejemplo.pe` y la contraseña `proyectos-2026`.

## Publicarla en la nube

El archivo `render.yaml` describe el servicio y su base de datos para Render: crea un Blueprint y elige este repositorio. También funciona en cualquier servicio que acepte contenedores, con la variable `DATABASE_URL`.

## Pruebas

```bash
npm test
```

Cubren los cálculos con casos resueltos a mano, los permisos de cada rol, el aislamiento entre equipos y los cambios simultáneos. En cada cambio se ejecutan dos veces: con la base embebida y con PostgreSQL.

## Limitaciones

- El enlace de arriba abre la versión de navegador: guarda los datos en ese navegador y no los comparte entre personas. Para trabajar en equipo hay que instalar la versión con servidor.
- Las invitaciones se comparten con un enlace; no se envían por correo.
- No hay recuperación de contraseña.
- Los montos están en soles.

Hecho con apoyo de herramientas de IA. Licencia MIT.
