# Backlog de gateward-sdk-demo

> Historial en [TASK_COMPLETED/](./TASK_COMPLETED/). Gate y flujo en [DEVELOPMENT.md](./DEVELOPMENT.md).

## Priority 1

### DEMO-003: Verificar el demo contra un Core local `added: 2026-10-15`
Onboarding: si

Verificado el 2026-10-16 por curl desde un clon limpio (detalle en [DEVELOPMENT.md](./DEVELOPMENT.md#verificación)): setup, `pnpm provision`, `pnpm dev`, register/login y las rutas `/api/*` salvo las de abajo. Falta la parte de navegador y no se repitió con el SDK v0.2.0 (no verificado).

Pasos:
- [ ] Recorrer el "Flujo de prueba" del README en un navegador, botón por botón
- [ ] Probar cambio de email (token en el log del Core) y borrado de cuenta
- [x] Flujos por curl de `/api/invite` y `/api/release-waitlist` (2026-10-16, ver DEVELOPMENT.md)
- [ ] Probar en el navegador las tarjetas Access, Mailing list y Contact form (con lista y formulario creados en el Core), `/api/broadcast` con una lista real y `/api/set-role`
- [ ] Probar `make bootstrap-admin` desde cero con el Core (el target existe en el Makefile del Core; no se ejecutó)
- [ ] Probar `make seed` del Core tal como lo describe el README (no se ejecutó)

Hecho cuando: cada botón del README responde como describe (o queda abierta una tarea por cada discrepancia, con el paso que falla) y se quita lo "no verificado" de [DEVELOPMENT.md](./DEVELOPMENT.md).

### DEMO-006: Ejercitar la entrega de la lista de espera del SDK 0.2.0 `added: 2026-12-01`
Onboarding: no

Verificado el 2026-11-25 y de nuevo el 2026-12-01: el demo solo usa `confirmWaitlist` (browser, `src/Access.tsx`) y `releaseWaitlist`; no usa `getWaitlistEntry`, `exportWaitlist` ni el filtro `updatedSince` de `listWaitlist`, que el SDK trae desde v0.2.0.

- [ ] Rutas en `server/plugin.ts` y llamadas en `src/api.ts` para `getWaitlistEntry`, `exportWaitlist` (CSV) y `listWaitlist` con `updatedSince`
- [ ] Un escenario o página que las dispare (por ejemplo, en la tarjeta Access) y muestre el resultado en el log
- [ ] README: tabla "Qué ejercita" y lista de rutas al día; scopes de la API key en `.env.example` si hacen falta
- [ ] Subir la dependencia del SDK si el cambio exige una versión posterior a v0.2.0

Hecho cuando: las tres llamadas se pueden disparar desde el demo contra un Core local y `pnpm build` pasa.

### DEMO-007: Añadir una LICENSE `added: 2026-12-01`
Onboarding: no

El repo es público y no tiene archivo de licencia (verificado el 2026-12-01). El SDK es MIT. La licencia es una decisión legal del dueño del repo: esta tarea no la elige.

- [ ] El dueño decide la licencia (el SDK usa MIT)
- [ ] Añadir `LICENSE` en la raíz, permitirlo en `.doctos.yml` (`root_allowed`) y enlazarla desde el README

Hecho cuando: el repo tiene el `LICENSE` que decidió el dueño y el README lo menciona.

## Priority 2

### DEMO-004: Chequeos y dependencias `added: 2026-10-15`
- [ ] Decidir si hace falta lint o tests; hoy el gate es solo `tsc --noEmit && vite build` (`package.json`, workflow de CI)
- [x] `scripts/verify-user.mjs` ya toma el contenedor de `PG_CONTAINER` (por defecto `gateward-core-postgres-1`), presente desde el commit inicial
- [ ] Fijar también usuario, base y password de Postgres (hoy van fijos en el script) con variables de entorno
- [ ] Escapar el email del SQL en `scripts/verify-user.mjs` (hoy se interpola en el SQL; `make verify-user` del Core lo pasa como variable de psql)
- [ ] Documentar `PG_CONTAINER` en el README
- [ ] Cuando `@gateward/sdk` se publique en npm, cambiar `file:../gateward-sdk` por la versión y quitar el checkout hermano de `.github/workflows/strongback-ci.yml`. Hoy no hay fecha: npm devolvió 404 el 2026-11-25 y el 2026-12-01, y el SDK se distribuye como tarball de GitHub Release (v0.2.0). Alternativa sin esperar a npm: instalar el tarball de la Release por URL en lugar del checkout hermano (no verificado)
