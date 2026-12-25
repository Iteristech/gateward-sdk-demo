import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { GatewardServer } from "@gateward/sdk/server";
import { GatewardError } from "@gateward/sdk";

export interface GatewardApiOptions {
  baseUrl: string;
  /** Service-account API key — stays server-side, never shipped to the browser. */
  apiKey: string;
  appId?: string;
  issuer: string;
}

/** Vite dev-server plugin exposing the server-to-server half of the SDK under
 *  `/api/*`. The API key lives only here (Node), so the browser never sees it —
 *  the same split a real backend would use. */
export function gatewardApi(opts: GatewardApiOptions): Plugin {
  const server = new GatewardServer({
    baseUrl: opts.baseUrl,
    apiKey: opts.apiKey,
    ...(opts.appId ? { appId: opts.appId } : {}),
    issuer: opts.issuer,
  });

  return {
    name: "gateward-api",
    configureServer(vite) {
      vite.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith("/api/")) return next();
        try {
          const body = await readJson(req);
          if (req.url === "/api/send-event" && req.method === "POST") {
            await server.sendEvent(body);
            return json(res, 202, { ok: true });
          }
          if (req.url === "/api/verify" && req.method === "POST") {
            const claims = await server.verifyToken(body.token, {
              audience: opts.appId,
              requireMfa: body.requireMfa === true,
            });
            return json(res, 200, { claims });
          }
          if (req.url === "/api/members" && req.method === "POST") {
            // ROLE-001: an app backend manages roles with its own key
            // (app:user_manage), no platform-admin token needed.
            const page = await server.listMembers(body.appId, { limit: 20 });
            return json(res, 200, page);
          }
          if (req.url === "/api/set-role" && req.method === "POST") {
            const member = await server.setMemberRole(
              body.appId,
              body.userId,
              body.role,
            );
            return json(res, 200, { member });
          }
          if (req.url === "/api/invite" && req.method === "POST") {
            // ACCESS-001: needs invitations:write on the key.
            const invitations = await server.createInvitations(
              opts.appId ?? "",
              [{ email: body.email }],
              { sendEmail: body.sendEmail ?? true },
            );
            return json(res, 200, { invitations });
          }
          if (req.url === "/api/release-waitlist" && req.method === "POST") {
            // WAITLIST-001: needs waitlist:manage. Codes come back because the
            // demo does not mail them.
            const released = await server.releaseWaitlist(opts.appId ?? "", {
              count: body.count ?? 1,
              sendEmail: false,
            });
            return json(res, 200, { released });
          }
          if (req.url === "/api/waitlist" && req.method === "POST") {
            const updatedSince = body.sinceMinutes
              ? new Date(Date.now() - body.sinceMinutes * 60_000)
              : undefined;
            const entries = await server.listWaitlist(opts.appId ?? "", { updatedSince, limit: 20 });
            // The same row again, asked for by id: what a webhook handler does.
            const newest = entries[0] ? await server.getWaitlistEntry(opts.appId ?? "", entries[0].id) : null;
            return json(res, 200, { entries, newest });
          }
          if (req.url === "/api/export-waitlist" && req.method === "POST") {
            return json(res, 200, { csv: await server.exportWaitlist(opts.appId ?? "") });
          }
          if (req.url === "/api/broadcast" && req.method === "POST") {
            // LIST-001: needs notifications:send.
            const queued = await server.broadcast(opts.appId ?? "", body.list, {
              subject: body.subject,
              text: body.text,
            });
            return json(res, 200, { queued });
          }
          if (req.url === "/api/set-metadata" && req.method === "POST") {
            // Per-app user metadata (needs users:write_app on the API key).
            const metadata = await server.updateUserMetadata(
              body.userId,
              body.metadata,
            );
            return json(res, 200, { metadata });
          }
          return next();
        } catch (err) {
          const status = err instanceof GatewardError ? err.status || 500 : isBadToken(err) ? 401 : 500;
          const detail =
            err instanceof GatewardError ? err.body : String(err);
          return json(res, status, { error: detail });
        }
      });
    },
  };
}

/** A token that is not good is the caller's problem; keys that cannot be
 *  fetched are not, and stay a 500. */
function isBadToken(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === "string" && /^ERR_(JWT|JWS|JWKS_NO_MATCHING_KEY)/.test(code);
}

function readJson(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function json(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(payload));
}
