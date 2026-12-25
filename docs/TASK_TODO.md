# Backlog de gateward-sdk-demo

> Historial en [TASK_COMPLETED/](./TASK_COMPLETED/). Gate y flujo en [DEVELOPMENT.md](./DEVELOPMENT.md).

## Priority 1

### DEMO-007: Añadir una LICENSE `added: 2026-12-01`
Onboarding: no

El repo es público y no tiene archivo de licencia (verificado el 2026-12-01). El SDK es MIT. La licencia es una decisión legal del dueño del repo: esta tarea no la elige.

- [ ] El dueño decide la licencia (el SDK usa MIT)
- [ ] Añadir `LICENSE` en la raíz, permitirlo en `.doctos.yml` (`root_allowed`) y enlazarla desde el README

Hecho cuando: el repo tiene el `LICENSE` que decidió el dueño y el README lo menciona.

## Priority 2

### DEMO-004: Chequeos y dependencias `added: 2026-10-15`
- [ ] Decidir si hace falta lint o tests; hoy el gate es solo `tsc --noEmit && vite build` (`package.json`, workflow de CI)
- [ ] Cuando `@gateward/sdk` se publique en npm, cambiar `file:../gateward-sdk` por la versión y quitar el checkout hermano de `.github/workflows/strongback-ci.yml`. Hoy no hay fecha: npm devolvió 404 el 2026-11-25 y el 2026-12-01, y el SDK se distribuye como tarball de GitHub Release (v0.3.0). Alternativa sin esperar a npm: instalar el tarball de la Release por URL en lugar del checkout hermano (no verificado)
