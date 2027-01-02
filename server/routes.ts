import type { GatewardClaims, MembershipRole } from "@gateward/sdk";
import type { GatewardServer } from "@gateward/sdk/server";
import { HttpError, text } from "./http.js";

export interface Call {
  server: GatewardServer;
  /** From this server's own config. Never from the request: the API key may reach other apps. */
  appId: string;
  /** Who is asking, from their verified token. */
  caller: GatewardClaims;
  body: Record<string, unknown>;
}

interface Route {
  /** `admin` also asks for `app:user_manage`, which only an `app_admin` token carries. */
  who: "signed-in" | "admin";
  /** Asks for a session that passed a second factor. Decided here: the request can't waive it. */
  mfa?: true;
  run: (call: Call) => Promise<unknown>;
}

/** The API key can do all of this for anyone, so each route says who may ask for it. */
export const routes: Record<string, Route> = {
  // The caller's id comes from the token: a `userId` in the body could be anyone's.
  "/api/verify": {
    who: "signed-in",
    run: async ({ caller }) => ({ claims: caller }),
  },
  "/api/verify-mfa": {
    who: "signed-in",
    mfa: true,
    run: async ({ caller }) => ({ claims: caller }),
  },
  "/api/send-event": {
    who: "signed-in",
    run: async ({ server, caller, body }) => {
      await server.sendEvent({
        eventType: "app.demo.button_clicked",
        userId: caller.sub,
        metadata: { button: text(body, "button") },
      });
      return { ok: true };
    },
  },
  "/api/set-metadata": {
    who: "signed-in",
    // The values are this backend's decision too, or people would pick their own tier.
    run: async ({ server, caller }) => ({
      metadata: await server.updateUserMetadata(caller.sub, {
        tier: "gold",
        lastSeenFromDemo: new Date().toISOString(),
      }),
    }),
  },
  "/api/members": {
    who: "admin",
    run: ({ server, appId }) => server.listMembers(appId, { limit: 20 }),
  },
  "/api/set-role": {
    who: "admin",
    run: async ({ server, appId, body }) => ({
      member: await server.setMemberRole(appId, text(body, "userId"), roleOf(body)),
    }),
  },
  // Needs `invitations:write` on the key.
  "/api/invite": {
    who: "admin",
    run: async ({ server, appId, body }) => ({
      invitations: await server.createInvitations(appId, [{ email: text(body, "email") }], {
        sendEmail: body.sendEmail !== false,
      }),
    }),
  },
  // Needs `waitlist:manage`. The codes come back because the demo does not mail them.
  "/api/release-waitlist": {
    who: "admin",
    run: async ({ server, appId, body }) => ({
      released: await server.releaseWaitlist(appId, { count: countOf(body), sendEmail: false }),
    }),
  },
  "/api/waitlist": {
    who: "admin",
    run: async ({ server, appId, body }) => {
      const minutes = minutesOf(body);
      const updatedSince = minutes ? new Date(Date.now() - minutes * 60_000) : undefined;
      const entries = await server.listWaitlist(appId, { updatedSince, limit: 20 });
      // The same row again, asked for by id: what a webhook handler does.
      const newest = entries[0] ? await server.getWaitlistEntry(appId, entries[0].id) : null;
      return { entries, newest };
    },
  },
  "/api/export-waitlist": {
    who: "admin",
    run: async ({ server, appId }) => ({ csv: await server.exportWaitlist(appId) }),
  },
  // Needs `notifications:send`. With the key, asking twice mails nobody twice.
  "/api/broadcast": {
    who: "admin",
    run: async ({ server, appId, body }) => ({
      queued: await server.broadcast(appId, text(body, "list"), {
        subject: text(body, "subject"),
        text: text(body, "text"),
        idempotencyKey: text(body, "key"),
      }),
    }),
  },
};

function roleOf({ role }: Call["body"]): MembershipRole {
  if (role === "member" || role === "app_admin") return role;
  throw new HttpError(400, "role is member or app_admin");
}

const MAX_MINUTES = 365 * 24 * 60;

function minutesOf({ sinceMinutes }: Call["body"]): number | undefined {
  if (sinceMinutes === undefined) return undefined;
  const whole = typeof sinceMinutes === "number" && Number.isInteger(sinceMinutes);
  if (whole && sinceMinutes > 0 && sinceMinutes <= MAX_MINUTES) return sinceMinutes;
  throw new HttpError(400, `sinceMinutes is a whole number from 1 to ${MAX_MINUTES}`);
}

function countOf({ count = 1 }: Call["body"]): number {
  if (typeof count === "number" && Number.isInteger(count) && count > 0) return count;
  throw new HttpError(400, "count is a whole number above zero");
}
