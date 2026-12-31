import { useEffect, useState, type ReactNode } from "react";
import { GatewardAuth, createWebStorage, turnstile, type AppEnvironment } from "@gateward/sdk";
import { GatewardProvider } from "@gateward/sdk/react";

export const BASE_URL = import.meta.env.VITE_GATEWARD_URL ?? "http://localhost:8080";
export const APP_ID = import.meta.env.VITE_GATEWARD_APP_ID ?? "";
// APP-CONFIG-001: declare what this build expects and the SDK refuses to sign
// anyone up if the app id points elsewhere (a test build aimed at production).
const EXPECT_ENV = import.meta.env.VITE_GATEWARD_EXPECT_ENV as AppEnvironment | undefined;

function createClient() {
  return new GatewardAuth({
    baseUrl: BASE_URL,
    appId: APP_ID,
    timeoutMs: 10_000,
    // Survives a reload, and a logout in another tab reaches this one.
    storage: createWebStorage(),
    // Drawn only when the Core asks for it; the call then goes on by itself.
    onCaptcha: turnstile("#captcha"),
    ...(EXPECT_ENV ? { expectEnvironment: EXPECT_ENV } : {}),
  });
}

/** One client for the whole page, and `useAuth()` for everything inside. Made in an effect because it
 *  listens to `window`: whatever mounts it has to be able to let go of it. */
export function Session({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<GatewardAuth | null>(null);
  useEffect(() => {
    const client = createClient();
    setAuth(client);
    return () => client.dispose();
  }, []);
  return auth && <GatewardProvider auth={auth}>{children}</GatewardProvider>;
}
