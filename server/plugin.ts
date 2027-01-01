import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin, PreviewServer, ViteDevServer } from "vite";
import { GatewardError } from "@gateward/sdk";
import { GatewardServer } from "@gateward/sdk/server";
import { HttpError, json, readJson } from "./http.js";
import { routes } from "./routes.js";

export interface GatewardApiOptions {
  baseUrl: string;
  /** Service-account API key: stays server-side, never shipped to the browser. */
  apiKey: string;
  appId?: string;
  issuer: string;
}

/** Vite plugin exposing the server-to-server half of the SDK under `/api/*`, in `pnpm dev` and
 *  `pnpm preview`: the same split a real backend would use. */
export function gatewardApi(opts: GatewardApiOptions): Plugin {
  const serve = (vite: ViteDevServer | PreviewServer) => void vite.middlewares.use(createApi(opts));
  return { name: "gateward-api", configureServer: serve, configurePreviewServer: serve };
}

export function createApi({ appId = "", ...opts }: GatewardApiOptions) {
  const server = new GatewardServer({ ...opts, appId });

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const route = routes[(req.url ?? "").split("?")[0] ?? ""];
    if (!route || req.method !== "POST") return next();
    try {
      const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? "")?.[1];
      if (!token) throw new HttpError(401, "sign in first");
      const body = await readJson(req);
      // Checked here, without asking the Core, so a closed session still passes until its token
      // expires (15 minutes at most).
      const caller = await server.verifyToken(token, {
        audience: appId,
        requireMfa: route.mfa === true,
      });
      if (route.who === "admin" && !caller.scopes?.includes("app:user_manage")) {
        throw new HttpError(403, "only an app_admin can do this");
      }
      return json(res, 200, await route.run({ server, appId, caller, body }));
    } catch (err) {
      const [status, error] = answerTo(err);
      return json(res, status, { error });
    }
  };
}

/** What the browser may read. Anything else stays in this terminal: it can name what only this
 *  server should know. */
function answerTo(err: unknown): [status: number, text: string] {
  if (err instanceof HttpError) return [err.status, err.message];
  if ((err as { claim?: unknown } | null)?.claim === "amr") {
    return [403, "this needs a session with a second factor"];
  }
  if (isBadToken(err)) return [401, "sign in again"];
  if (err instanceof GatewardError && err.status >= 400 && err.status < 500) {
    // The API key was refused, not the person: a 401 would make the browser renew a good session.
    if (err.status !== 401 && err.status !== 403) return [err.status, err.message];
  }
  console.error("[gateward-api]", err);
  return [502, "the server could not do it: its terminal says why"];
}

/** A token that is not good is the caller's problem; keys that cannot be fetched are not. */
function isBadToken(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === "string" && /^ERR_(JWT|JWS|JWKS_NO_MATCHING_KEY)/.test(code);
}
