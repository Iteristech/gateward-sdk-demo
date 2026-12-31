import type { GatewardAuth } from "@gateward/sdk";

/** Calls the demo's own `/api/*` routes, signed with the session: that backend holds the API key and
 *  has to know who is asking. `origins` keeps the token from going to any other site. */
export async function apiPost<T>(auth: GatewardAuth, path: string, body: unknown = {}): Promise<T> {
  const res = await auth.createFetch({ origins: [location.origin] })(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (data as { error?: unknown }).error;
    throw new Error(typeof e === "string" ? e : JSON.stringify(e ?? data));
  }
  return data as T;
}
