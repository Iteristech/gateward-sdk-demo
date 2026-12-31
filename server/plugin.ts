import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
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

/** Vite dev-server plugin exposing the server-to-server half of the SDK under `/api/*`: the same
 *  split a real backend would use. */
export function gatewardApi(opts: GatewardApiOptions): Plugin {
  return {
    name: "gateward-api",
    configureServer: (vite) => void vite.middlewares.use(createApi(opts)),
  };
}

export function createApi({ appId = "", ...opts }: GatewardApiOptions) {
  const server = new GatewardServer({ timeoutMs: 10_000, ...opts, appId });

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
        requireMfa: body.requireMfa === true,
      });
      if (route.who === "admin" && !caller.scopes?.includes("app:user_manage")) {
        throw new HttpError(403, "only an app_admin can do this");
      }
      return json(res, 200, await route.run({ server, appId, caller, body }));
    } catch (err) {
      return json(res, statusOf(err), { error: detailOf(err) });
    }
  };
}

function statusOf(err: unknown): number {
  if (err instanceof HttpError) return err.status;
  if (err instanceof GatewardError) return err.status || 502;
  return isBadToken(err) ? 401 : 500;
}

function detailOf(err: unknown): unknown {
  if (err instanceof GatewardError) return err.body ?? err.message;
  return err instanceof HttpError ? err.message : String(err);
}

/** A token that is not good is the caller's problem; keys that cannot be
 *  fetched are not, and stay a 500. */
function isBadToken(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === "string" && /^ERR_(JWT|JWS|JWKS_NO_MATCHING_KEY)/.test(code);
}
