import { generateKeyPairSync, sign } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApi } from "../server/plugin.js";
import { routes } from "../server/routes.js";

const APP = "app-1";
const keys = generateKeyPairSync("ec", { namedCurve: "P-256" });
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

function token(claims: Record<string, unknown> = {}) {
  const exp = Math.floor(Date.now() / 1000) + 900;
  const data = `${b64({ alg: "ES256", kid: "k1" })}.${b64({ iss: "test", aud: APP, app_id: APP, sub: "ana", scopes: [], exp, ...claims })}`;
  return `${data}.${sign("sha256", Buffer.from(data), { key: keys.privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
}
const member = () => token();
const admin = () => token({ sub: "root", scopes: ["app:user_manage"] });

/** Stands in for the Core: publishes the key and writes down what the API key was used for. */
const used: { route: string; body: unknown }[] = [];
const core = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  res.setHeader("content-type", "application/json");
  if (req.url === "/.well-known/jwks.json") {
    const jwk = { ...keys.publicKey.export({ format: "jwk" }), kid: "k1", alg: "ES256" };
    return res.end(JSON.stringify({ keys: [jwk] }));
  }
  used.push({ route: `${req.method} ${req.url!.split("?")[0]}`, body: raw && JSON.parse(raw) });
  if (refuse) return res.writeHead(refuse).end(JSON.stringify({ error: "secret detail" }));
  res.end(JSON.stringify(req.method === "GET" ? [] : { metadata: {} }));
});
/** Status the Core answers with instead of doing it. */
let refuse = 0;
let demo: Server;
let url: string;

const listen = (server: Server) =>
  new Promise<string>((done) =>
    server.listen(0, "127.0.0.1", () => done(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)),
  );
const post = (path: string, bearer?: string, body: unknown = {}) =>
  fetch(url + path, {
    method: "POST",
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeAll(async () => {
  const api = createApi({ baseUrl: await listen(core), apiKey: "key", appId: APP, issuer: "test" });
  const notFound = (res: ServerResponse) => () => void res.writeHead(404).end();
  demo = createServer((req: IncomingMessage, res) => void api(req, res, notFound(res)));
  url = await listen(demo);
});
afterAll(() => {
  core.close();
  demo.close();
});
beforeEach(() => {
  used.splice(0);
  refuse = 0;
});

describe("who may use the API key", () => {
  it.each(Object.keys(routes))("%s answers 401 to someone who is not signed in", async (path) => {
    expect((await post(path)).status).toBe(401);
    expect((await post(path, "x")).status).toBe(401);
    expect((await post(path, token({ aud: "another-app" }))).status).toBe(401);
    expect((await post(path, token({ exp: 1 }))).status).toBe(401);
    expect(used).toEqual([]);
  });

  const forAdmins = Object.keys(routes).filter((path) => routes[path]!.who === "admin");
  it.each(forAdmins)("%s answers 403 to a plain member", async (path) => {
    expect((await post(path, member())).status).toBe(403);
    expect(used).toEqual([]);
  });

  it("leaves to any member only what touches their own account", () => {
    const forMembers = Object.keys(routes).filter((path) => !forAdmins.includes(path));
    expect(forMembers).toEqual(["/api/verify", "/api/verify-mfa", "/api/send-event", "/api/set-metadata"]);
  });
});

describe("what the request can choose", () => {
  it("not the app", async () => {
    expect((await post("/api/members", admin(), { appId: "another-app" })).status).toBe(200);
    await post("/api/set-role", admin(), { appId: "another-app", userId: "ana", role: "member" });
    expect(used.map((u) => u.route)).toEqual([
      `GET /v1/apps/${APP}/members`,
      expect.stringMatching(new RegExp(`^\\w+ /v1/apps/${APP}/members/ana`)),
    ]);
  });

  it("not whose account it is, nor the values this backend decides", async () => {
    await post("/api/set-metadata", member(), { userId: "bob", metadata: { tier: "owner" } });
    await post("/api/send-event", member(), { userId: "bob", eventType: "app.demo.other", button: "x" });
    expect(used[0]!.route).toContain("ana");
    expect(JSON.stringify(used)).not.toMatch(/bob|owner|app\.demo\.other/);
    expect(used[1]!.body).toMatchObject({ user_id: "ana", event_type: "app.demo.button_clicked" });
  });
});

it("asks for the second factor where the route says so, whatever the request says", async () => {
  expect((await post("/api/verify-mfa", member(), { requireMfa: false })).status).toBe(403);
  const res = await post("/api/verify-mfa", token({ amr: ["pwd", "mfa"] }));
  expect(await res.json()).toMatchObject({ claims: { sub: "ana" } });
});

it.each([
  ["/api/set-role", { role: "member" }, "userId is required"],
  ["/api/set-role", { userId: "ana", role: "owner" }, "role is member or app_admin"],
  ["/api/invite", {}, "email is required"],
  ["/api/release-waitlist", { count: "all" }, "count is a whole number above zero"],
  ["/api/broadcast", { list: "news", subject: "Hi", text: "Hello" }, "key is required"],
])("%s with %j is refused here, before the Core", async (path, body, error) => {
  const res = await post(path, admin(), body);
  expect([res.status, await res.json()]).toEqual([400, { error }]);
  expect(used).toEqual([]);
});

it.each([1e20, 525_601, 0, -5, 1.5, "60", null])("/api/waitlist since %j minutes is refused here", async (sinceMinutes) => {
  const res = await post("/api/waitlist", admin(), { sinceMinutes });
  expect([res.status, await res.json()]).toEqual([400, { error: "sinceMinutes is a whole number from 1 to 525600" }]);
  expect(used).toEqual([]);
});

it("asks for the waiting list since then, or for all of it", async () => {
  expect((await post("/api/waitlist", admin(), { sinceMinutes: 60 })).status).toBe(200);
  expect((await post("/api/waitlist", admin())).status).toBe(200);
  expect(used.map((u) => u.route)).toEqual(Array(2).fill(`GET /v1/apps/${APP}/waitlist`));
});

it("sends a broadcast with the key that keeps it from going out twice", async () => {
  await post("/api/broadcast", admin(), { key: "k-1", list: "news", subject: "Hi", text: "Hello" });
  expect(used[0]!.body).toMatchObject({ idempotency_key: "k-1" });
});

it.each([401, 403, 500])("keeps to itself why the Core answered %i", async (status) => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  refuse = status;
  const res = await post("/api/members", admin());
  expect(res.status).toBe(502);
  expect(await res.text()).not.toContain("secret detail");
  expect(log).toHaveBeenCalledOnce();
  log.mockRestore();
});

it("refuses a body that is too large, or is not a JSON object", async () => {
  expect((await post("/api/verify", member(), { pad: "x".repeat(70_000) })).status).toBe(413);
  for (const body of ["{", "[]", "null", "1"]) {
    expect((await post("/api/verify", member(), body)).status).toBe(400);
  }
});

it("leaves every other request to Vite", async () => {
  expect((await fetch(`${url}/api/members`)).status).toBe(404);
  expect((await post("/index.html")).status).toBe(404);
  expect((await post("/constructor", member())).status).toBe(404);
});
