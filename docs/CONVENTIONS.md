# Convenciones

Reglas para escribir y revisar código de este demo. Cómo se corre y se entrega está en [DEVELOPMENT.md](DEVELOPMENT.md).

## Código

- Lo que hay aquí se copia en apps reales. Entre algo corto y algo correcto, gana lo correcto.
- Archivos y PR de 400 a 500 líneas como tope.
- Comentarios: de 1 a 3 líneas de por qué. Código en inglés, docs en español.
- Cada arreglo lleva una prueba que falla sin él.
- `pnpm lint` corre las reglas recomendadas de Biome y un aviso cuenta como error. Una regla que no sirve aquí se apaga en `biome.json`; una excepción puntual lleva su motivo en la misma línea.
- Lo que se afirma en docs sin haberlo ejecutado se marca "no verificado".

## Navegador

- Hay un solo cliente, el de `src/session.tsx`, y se suelta al desmontar. Los componentes lo piden con `useAuth()`.
- Los errores salen en la tarjeta Activity por medio de `run` (`src/log.ts`), nunca se callan.
- Las llamadas a `/api/*` pasan por `apiPost`, que las firma solo para este origen.

## Servidor

- La API key vive en variables sin prefijo `VITE_` y no llega al navegador.
- Una ruta nueva va en `server/routes.ts` y dice quién la puede pedir (`who`). La persona sale del token y la app, de la configuración: nunca del cuerpo de la petición.
- El `.env` se escribe en modo `0600` y no se versiona.

## El SDK

- El CI prueba con un commit fijo del SDK, el de la última versión liberada (`ref` en `.github/workflows/strongback-ci.yml`). El mismo commit viaja de `main` a `stg` y a `prod`.
- Al salir una versión: cambiar ese `ref` por el commit de su tag y la versión que nombra el [README](../README.md). El demo no usa nada del SDK que no esté liberado.
- Mientras el SDK no esté en npm se consume como `file:../gateward-sdk`.

## Repo público

- Sin nombres de proyectos internos, hosts ni credenciales reales.
- Los PRs de forks corren en `ubuntu-latest`; no se usa `pull_request_target` con checkout del PR.
- El CI de cualquier colaborador externo espera aprobación, no solo el de quien llega por primera vez.
- GitHub no deja fusionar a `main`, `stg` ni `prod` sin `Strongback CI (sbk-small)` en verde. Si cambia el nombre del job, hay que cambiarlo
  también en la regla «CI en verde para fusionar». `audit` no está en ella porque solo corre al cambiar dependencias: se revisa a mano.
- Las acciones de GitHub se fijan por SHA. Los workflows van sin caches, con `timeout-minutes` y `concurrency`.
