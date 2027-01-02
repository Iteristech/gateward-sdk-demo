# Gateward SDK Demo

App runnable que ejercita **las dos mitades** de `@gateward/sdk` contra un Core local:

- **Browser** (`GatewardAuth`): config pública de la app y guarda de environment
  (`ready`), validación local del password contra la policy real, register (con auto-login
  si la app no exige verificación) / login / refresh / logout, perfil propio, change
  password, sesiones y `revokeAllSessions`, miembros y roles (`listMembers` /
  `setMemberRole`, con refresh automático al cambiarte a ti mismo), cambio de email en
  dos pasos (`changeEmail` → `verifyEmailChange`), segundo factor (`enrollMfa`,
  `verifyMfa`, códigos de recuperación) y `deleteAccount`.
- **Server-side** (`GatewardServer`, vía un plugin de Vite): verifica el token de quien llama y, con la **API key**, emite eventos,
  escribe metadata, maneja miembros y roles, invita, atiende la lista de espera y manda envíos masivos. La key **nunca llega al
  browser** (vive solo en Node). Quién puede pedir cada ruta está en [Quién puede usar la API key](#quién-puede-usar-la-api-key).

Es la referencia de integración canónica: replica el patrón real (browser hace auth de
usuario; el backend, con la API key, emite eventos y verifica tokens).

> **Nota:** este demo consume el SDK por `file:../gateward-sdk`, o sea que
> espera el repo [`gateward-sdk`](https://github.com/Iteristech/gateward-sdk)
> clonado al lado. `@gateward/sdk` no está en npm: la distribución actual es el
> tarball de cada [GitHub Release](https://github.com/Iteristech/gateward-sdk/releases).
> Este demo no usa el tarball:
> compila el checkout hermano, así que ponlo en el tag que quieras probar
> (`git -C ../gateward-sdk checkout <tag>`). Con cuál se prueba en el CI lo dice `.github/workflows/strongback-ci.yml`. La tarjeta Second factor pide SDK y Core 0.3.0 o posteriores; **my apps**, SDK 0.5.0 y Core 0.11.0; el código por correo, SDK 0.7.0 y Core 0.14.0.

## Setup

Prerequisitos: Node 22 o posterior y pnpm 10 (verificado con Node 26.0.0 y pnpm 10.23.0; el CI usa Node 22),
Docker (solo para `pnpm verify-user`) y un Core local. Los tres repos (`gateward-core`,
`gateward-sdk` y este) van clonados lado a lado:

```bash
git clone https://github.com/Iteristech/gateward-sdk.git
git clone https://github.com/Iteristech/gateward-sdk-demo.git
cd gateward-sdk-demo
```

1. **Levanta el Core local** (repo `gateward-core`, sus pasos están en su README):
   ```bash
   make run    # en una terminal: docker + migraciones + :8080
   make seed   # en otra: crea el admin dev y los datos de prueba (idempotente)
   ```
   `make seed` imprime el `app_id`, una API key y un usuario final ya verificado (`user@gateward.local` /
   `User-pass-123!`), y el bloque `.env` listo para pegar en el paso 3. El origen
   `http://localhost:5173` ya queda permitido en la app; no hay que tocar el `.env` del Core.
   Comprueba con `curl localhost:8080/health/ready`: tiene que decir `"db":"ok","redis":"ok"`.

2. **Compila el SDK e instala el demo**, en este orden:
   ```bash
   pnpm -C ../gateward-sdk install
   pnpm -C ../gateward-sdk build     # genera ../gateward-sdk/dist
   pnpm install                      # copia el SDK ya compilado a node_modules
   ```
   El orden importa: pnpm copia `file:../gateward-sdk` al instalar, no lo enlaza. Si instalaste el
   demo antes de compilar el SDK, vuelve a correr `pnpm install`.

3. **Llena el `.env`.** Lo más corto: copia el bloque `.env` que imprimió `make seed` (tres líneas:
   `VITE_GATEWARD_APP_ID`, `GATEWARD_APP_ID`, `GATEWARD_API_KEY`) sobre `cp .env.example .env`. La key sale
   con los scopes que usa el demo. Alternativa que hace lo mismo desde aquí y crea una app nueva en cada corrida:
   ```bash
   PLATFORM_EMAIL=dev@gateward.local PLATFORM_PASSWORD='Dev-pass-123!' pnpm provision
   ```
   Si ya tienes un `.env`, cambia solo sus seis variables y respeta el resto.
   Salida esperada: `app <uuid> lista; .env actualizado (la key no se vuelve a mostrar)`. A mano (Swagger en
   `/swagger-ui`, o `curl`) el camino es platform-login, ecosystem, pool, app y `POST /v1/admin/api-keys`.

4. **Corre el demo:**
   ```bash
   pnpm dev      # http://localhost:5173
   ```
   Debes ver `VITE v6... ready` y `Local: http://localhost:5173/`. Para comprobar el backend del demo:
   ```bash
   curl -s localhost:5173/api/verify -H 'content-type: application/json' -d '{}'
   ```
   Responde 401 con `sign in first`: la ruta existe y pide sesión. Con `-H "authorization: Bearer <access_token>"` da 200 y los `claims`.

### Errores comunes (vistos en una instalación limpia)

| Si ves | Pasa porque | Arreglo |
|---|---|---|
| `sh: tsup: command not found` al compilar el SDK | faltó instalar las dependencias del SDK | `pnpm -C ../gateward-sdk install` y después `build` |
| `Failed to resolve entry for package "@gateward/sdk"` en `pnpm dev` | el demo se instaló antes de compilar el SDK | compila el SDK y corre `pnpm install` otra vez |
| `faltan PLATFORM_EMAIL y PLATFORM_PASSWORD` | el script necesita el platform_admin del Core | pásalos como en el paso 3 |
| `missing X-Gateward-App-Id header` (curl directo al Core) | los endpoints de usuario piden el header con el `app_id` | `-H "X-Gateward-App-Id: <app_id>"` |
| `email not verified` (403) al hacer login tras registrar; `forbidden` antes del Core 0.5.0 | el usuario no está verificado | `pnpm verify-user <email>` (o `make verify-user EMAIL=<email>` en el Core) |
| `user_id does not belong to the caller's identity pool` en `/api/send-event` | el `userId` no es de un usuario de esta app | usa el `sub` de un login de esta app |
| `not found` en `/api/broadcast` | la lista no existe en el Core | crea la lista (ver "Acceso, listas y formulario") |

## Qué ejercita

| Browser (`GatewardAuth`) | Server (`GatewardServer`, API key) |
|---|---|
| register (detecta auto-login), login, refresh, logout | `verifyToken` vía JWKS, también con `requireMfa` |
| `getUser`, `updateProfile`, `changePassword` | `sendEvent` |
| `listSessions`, `revokeAllSessions`, `listMyApps` | `updateUserMetadata` |
| `onCaptcha` con `turnstile()` | |
| `createWebStorage`: la sesión sobrevive a una recarga; `<GatewardProvider>` y `useAuth` de `@gateward/sdk/react` | |
| `onAuthStateChange` → todo evento al log | `listMembers`, `setMemberRole` (ROLE-001) |
| `EmailCodeRequiredError`, `confirmLogin`, `MfaRequiredError`, `enrollMfa`, `confirmMfa`, `verifyMfa`, `replaceRecoveryCodes`, `disableMfa` | `createInvitations`, `releaseWaitlist`, `broadcast` |
| Tarjetas Access, Mailing list, Contact form (ver abajo) | `listWaitlist` con `updatedSince`, `getWaitlistEntry`, `exportWaitlist` |

El log muestra los eventos de sesión aunque no los dispare un botón: un refresh
token muerto o un logout en otra pestaña aparecen igual.

## Flujo de prueba

1. **register** → 202 (el Core exige verificar email antes de login).
2. Marca el usuario verificado (no hay SMTP local; el email es el mismo del register):
   ```bash
   pnpm verify-user demo@example.com
   ```
3. **login** → guarda tokens y muestra los claims. **refresh** los rota. **sessions** lista
   las propias. **me** vuelve a leer el perfil; **update profile** escribe su metadata. Recarga la página: la sesión sigue. Si la cierras
   en otra pestaña, esta también sale.
4. **verify token (server)** → el backend del demo valida el JWT vía JWKS (ES256).
5. **send event (server)** → emite `app.demo.button_clicked` con la API key.
6. **revoke others** cierra las demás sesiones sin tocar esta.
7. **list members (server)** lista el padrón de la app con la API key. Pide ser `app_admin`: a un miembro le responde 403.
8. **logout** → limpia la sesión.

## Estructura

- `src/session.tsx` — el `<GatewardProvider>` de la página, con la configuración del cliente y dónde guarda la sesión.
- `src/App.tsx` — UI + uso de `useAuth()` y del cliente (browser).
- `src/Access.tsx` — tarjetas Access, Mailing list y Contact form.
- `src/SecondFactor.tsx` — tarjeta Second factor.
- `src/log.ts` — la tarjeta Activity y `run`, que envuelve cada llamada.
- `src/api.ts` — cliente de las rutas `/api/*` del propio demo.
- `server/plugin.ts` — plugin de Vite con `GatewardServer`, en `pnpm dev` y en `pnpm preview`: comprueba quién llama antes de usar la API key.
- `server/routes.ts` — las rutas `/api/*` y quién puede pedir cada una.
- `server/http.ts` — lectura del cuerpo, con tope de 64 KB.
- `vite.config.ts` — separa env de browser (`VITE_*`) del de servidor (API key).
- `scripts/verify-user.mjs` — helper dev para marcar un usuario verificado. El contenedor, el usuario y la base se cambian con `PG_CONTAINER`, `PG_USER` y `PG_DATABASE`.
- `scripts/provision.mjs` — helper dev (`pnpm provision`): crea ecosystem, pool, app y API key en un Core local y llena el `.env` (`scripts/env-file.mjs`: agrega lo que falte y lo deja en modo `0600`).

## Quién puede usar la API key

La API key puede actuar sobre cualquier persona de la app, así que el backend decide en cada ruta quién la puede pedir. Es la parte que hay que
copiar al integrar:

- Toda ruta de `/api/*` pide `Authorization: Bearer <access_token>` y lo verifica. Sin sesión responde 401.
- `verify`, `verify-mfa`, `send-event` y `set-metadata` son para cualquier persona con sesión, y solo sobre su propia cuenta: el id sale del token, no de lo que mande el navegador.
- Las demás (`members`, `set-role`, `invite`, `release-waitlist`, `waitlist`, `export-waitlist`, `broadcast`) piden el permiso `app:user_manage`, que lleva el token de un `app_admin`. A los demás les responde 403.
- La app sale de la configuración del servidor, nunca de la petición. Tampoco decide la petición si hace falta un segundo factor: lo dice la ruta
  (`verify-mfa`), y sin él responde 403.
- Un campo que falta es un 400 aquí mismo, y el navegador no lee por qué falló la API key: eso queda en la terminal del servidor.
- `broadcast` lleva una clave que pone quien lo pide: con un doble clic o un reintento nadie recibe el correo dos veces.

El navegador firma con `auth.createFetch({ origins: [location.origin] })` (`src/api.ts`), que además renueva el token cuando vence.

## Lo que cada botón espera que sepas

- **ready / App config** corre solo al cargar. Con `VITE_GATEWARD_EXPECT_ENV=test` en el
  `.env`, el SDK se niega a registrar o loguear si la app apunta a otro environment: es la
  guarda que evita que un build de QA cree usuarios en producción.
- **list members / make me app_admin** y los botones *(server)* de Access y Mailing list necesitan `app:user_manage`. Un miembro normal recibe
  403 (así se ve en el log). El primer `app_admin` lo promueve un platform admin desde el
  dashboard; después ese admin puede promover a otros.
- **change password** pide una contraseña distinta a la actual: escríbela en "new password".
- **change email** manda el token a la dirección **nueva**. Sin SMTP, el Core lo escribe en
  su log como `email_change_token`; pégalo en el input y **verify email change** lo confirma.
  Confirmar revoca todas las sesiones: hay que volver a loguear con el email nuevo.
- **delete account** es irreversible y pide el password. Da de baja la membership de esta app;
  la identidad se anonimiza solo si no queda en ninguna otra app del pool. El último `app_admin` recibe
  409: antes hay que nombrar a otra persona.

## Segundo factor

La app tiene que permitirlo: `mfa_policy` en `optional` o `required`, desde el dashboard o con `PATCH /v1/apps/{id}`.

1. **set up** muestra la clave para la app de autenticación. Un producto real dibuja un QR con `otpauth_uri`.
2. Con el código de seis dígitos, **confirm** lo activa y enseña los códigos de recuperación una sola vez.
3. En el siguiente **login**, el SDK lanza `MfaRequiredError`; escribe el código y **finish sign-in** termina de entrar.
4. **is this session MFA? (server)** lo comprueba en el backend con `requireMfa`: es lo que protege una ruta delicada.

Con `required`, quien aún no lo tiene lo activa a mitad del login, y **turn off** responde 403.

## Código por correo

Con *Ask for a code by email* encendido en la configuración de la app, un **login** que no parece del dueño lanza `EmailCodeRequiredError` y
aparece una tarjeta para escribir los seis dígitos. La app necesita un proveedor de correo. Para provocarlo hace falta un riesgo alto,
por ejemplo un dispositivo y un país nuevos: desde la misma máquina no pasa.

## Reto contra bots

Si la app lo tiene encendido, el Core lo pide y el widget de Cloudflare aparece solo en la tarjeta de arriba (`#captcha`): la llamada
espera a que se resuelva y sigue. Es una línea, `onCaptcha: turnstile("#captcha")` en `src/App.tsx`, y sirve para todos los botones.

Para verlo en local, en la pestaña *Captcha* de la app en el dashboard usa las
[llaves de prueba de Cloudflare](https://developers.cloudflare.com/turnstile/troubleshooting/testing/). Pide SDK 0.4.0 y Core 0.9.0.

## Acceso, listas y formulario de contacto

Tres tarjetas ejercitan lo que el SDK trae para acceso controlado; la interfaz es del propio demo
(el SDK no trae UI). Diseño en `ACCESS_AND_NOTIFICATIONS.md` del Core (`docs/FEATURES`).

| Tarjeta | Qué hace | Prepara en el Core |
|---|---|---|
| **Access** | muestra `registration_mode`; registra con un código (`inviteToken`); entra y confirma la lista de espera; "invite this email", "release 1", "list changes" y "export CSV" desde el servidor | `PATCH /v1/apps/{id}` con `registration_mode`; la API key con `invitations:write` y `waitlist:manage` |
| **Mailing list** | suscribe y confirma, baja por token, preferencias del usuario con sesión y difusión desde el servidor | una lista (`POST /v1/apps/{id}/lists`); la key con `notifications:send` |
| **Contact form** | `getForm` y dibuja los campos que describe, `submitForm` con campo trampa y hora de muestra, y los errores por campo de `GatewardError.fieldErrors` | un formulario (`PUT /v1/apps/{id}/forms/contact`) |

Los códigos de confirmación salen en el log del Core (`waitlist_token`, `list_token`) cuando no hay
SMTP; el dashboard permite crear todo lo de la columna derecha sin `curl`.

## Cómo se trabaja

Setup, gate, flujo de ramas y reglas de CI: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). Índice de docs: [docs/README.md](docs/README.md).
