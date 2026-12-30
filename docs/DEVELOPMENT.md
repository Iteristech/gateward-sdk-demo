# Desarrollo

Setup, gate y flujo de trabajo. Qué hace cada botón y el flujo de prueba están en el [README](../README.md).

## Setup
Los pasos numerados (clonar, Core, compilar el SDK, `pnpm provision`, `pnpm dev`), la salida esperada y los errores comunes están en el [README](../README.md#setup). Dos cosas que importan al desarrollar:
- El SDK se consume como `file:../gateward-sdk` y pnpm lo copia al instalar: tras cambiar el SDK, compílalo y corre `pnpm install` en el demo.
- La API key va sin prefijo `VITE_` para que no llegue al browser. Para Access y Mailing list necesita los scopes de `.env.example` (`pnpm provision` ya los pide).

## Gate
`pnpm test` (las rutas de `server/` contra un Core de mentira, la sesión del navegador y el `.env`) y `pnpm build` (`tsc --noEmit && vite build`), igual que en CI. No hay lint.

Ejecutado el 2026-10-15 con `pnpm install --frozen-lockfile` y `pnpm build`: pasó.

Ejecutado el 2026-12-24 con `pnpm build` y el SDK 0.3.0: pasó. El CI no fija versión: clona `gateward-sdk` en su rama por defecto.

## Verificación
Recorrido el 2026-12-24 en Chromium, botón por botón, contra un Core 0.3.0 local que mandaba correo a un receptor de prueba, con el SDK 0.3.0 (Node 26.0.0, pnpm 10):
- Verificado: registro, login, refresh, sesiones, perfil, contraseña, cambio de correo y borrado de cuenta; roles (403 de miembro, 409 del último `app_admin`); segundo factor completo, con política `optional` y `required`; lista de espera, invitaciones y exportación; listas de correo, difusión y baja por token; formulario de contacto con error por campo.
- Verificado el mismo día el camino de quien llega: `make run`, `make seed` y `make bootstrap-admin` en el Core; clon limpio de SDK y demo, compilar, `pnpm provision` y `pnpm dev`.

## Ramas y PR
- Una rama por cambio, PR a `main`, CI verde y squash-merge.
- `main` no despliega. `stg` y `prod` reciben solo PRs de promoción, con merge commit y nunca squash.
- Un PR no se mergea en rojo.

## Reglas
- Cada cambio (PR) cabe en 400-500 líneas de código.
- El repo es público: sin nombres de proyectos internos, hosts ni credenciales reales.
- CI ([workflow](../.github/workflows/strongback-ci.yml)): los PRs de forks corren en `ubuntu-latest`; no se usa `pull_request_target` con checkout del PR. Sin caches, con `timeout-minutes` y `concurrency`.
- Lo que se afirma en docs sin haberlo ejecutado se marca "no verificado".
