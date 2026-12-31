import type { GatewardClaims, MembershipRole } from "@gateward/sdk";
import type { GatewardServer } from "@gateward/sdk/server";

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
  run: (call: Call) => Promise<unknown>;
}

/** The API key can do all of this for anyone, so each route says who may ask for it. */
export const routes: Record<string, Route> = {
  // The caller's id comes from the token: a `userId` in the body could be anyone's.
  "/api/verify": {
    who: "signed-in",
    run: async ({ caller }) => ({ claims: caller }),
  },
  "/api/send-event": {
    who: "signed-in",
    run: async ({ server, caller, body }) => {
      await server.sendEvent({
        eventType: "app.demo.button_clicked",
        userId: caller.sub,
        metadata: { button: String(body.button ?? "") },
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
      member: await server.setMemberRole(appId, String(body.userId), body.role as MembershipRole),
    }),
  },
  // Needs `invitations:write` on the key.
  "/api/invite": {
    who: "admin",
    run: async ({ server, appId, body }) => ({
      invitations: await server.createInvitations(appId, [{ email: String(body.email) }], {
        sendEmail: body.sendEmail !== false,
      }),
    }),
  },
  // Needs `waitlist:manage`. The codes come back because the demo does not mail them.
  "/api/release-waitlist": {
    who: "admin",
    run: async ({ server, appId, body }) => ({
      released: await server.releaseWaitlist(appId, { count: Number(body.count ?? 1), sendEmail: false }),
    }),
  },
  "/api/waitlist": {
    who: "admin",
    run: async ({ server, appId, body }) => {
      const minutes = Number(body.sinceMinutes);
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
  // Needs `notifications:send`.
  "/api/broadcast": {
    who: "admin",
    run: async ({ server, appId, body }) => ({
      queued: await server.broadcast(appId, String(body.list), {
        subject: String(body.subject),
        text: String(body.text),
      }),
    }),
  },
};
