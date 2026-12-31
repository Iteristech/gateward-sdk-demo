// @vitest-environment jsdom
import { act, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useAuth } from "@gateward/sdk/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Session } from "../src/session.js";

const KEY = "gateward.tokens";
const tokens = () => JSON.stringify({ accessToken: "a", refreshToken: "f.r", expiresAt: Date.now() + 600_000 });

/** Node has a `localStorage` of its own in some versions, and it hides the one of the page. */
function area() {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
}

let root: Root;
let listening: Set<unknown>;
const page = () => document.body.textContent;

function Who() {
  const { status, user } = useAuth();
  return <p>{`${status} ${user?.email ?? ""}`}</p>;
}
async function open() {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(<StrictMode><Session><Who /></Session></StrictMode>));
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("localStorage", area());
  vi.stubGlobal("fetch", async () => Response.json({ user_id: "u1", email: "ana@example.com", metadata: {} }));
  listening = new Set();
  const { addEventListener, removeEventListener } = window;
  vi.spyOn(window, "addEventListener").mockImplementation((type: string, fn: unknown, ...rest: unknown[]) => {
    if (type === "storage") listening.add(fn);
    return Reflect.apply(addEventListener, window, [type, fn, ...rest]);
  });
  vi.spyOn(window, "removeEventListener").mockImplementation((type: string, fn: unknown, ...rest: unknown[]) => {
    listening.delete(fn);
    return Reflect.apply(removeEventListener, window, [type, fn, ...rest]);
  });
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("is still there after a reload, and leaves with a logout in another tab", async () => {
  localStorage.setItem(KEY, tokens());
  await open();
  expect(page()).toBe("authenticated ana@example.com");

  const before = localStorage.getItem(KEY);
  localStorage.removeItem(KEY);
  await act(async () => void window.dispatchEvent(new StorageEvent("storage", { key: KEY, oldValue: before, newValue: null })));
  expect(page()).toBe("unauthenticated ");
  await act(async () => root.unmount());
});

it("listens once while it is on the page, and not after", async () => {
  await open();
  expect(page()).toBe("unauthenticated ");
  expect(listening.size).toBe(1);
  await act(async () => root.unmount());
  expect(listening.size).toBe(0);
});
