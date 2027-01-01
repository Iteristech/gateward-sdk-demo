import type { ReactNode } from "react";
import { createWebStorage, turnstile, type AppEnvironment } from "@gateward/sdk";
import { GatewardProvider } from "@gateward/sdk/react";

export const BASE_URL = import.meta.env.VITE_GATEWARD_URL ?? "http://localhost:8080";
export const APP_ID = import.meta.env.VITE_GATEWARD_APP_ID ?? "";
// APP-CONFIG-001: declare what this build expects and the SDK refuses to sign
// anyone up if the app id points elsewhere (a test build aimed at production).
const EXPECT_ENV = import.meta.env.VITE_GATEWARD_EXPECT_ENV as AppEnvironment | undefined;

/** One client for the whole page, and `useAuth()` for everything inside. The provider builds it from
 *  `config` once, and lets go of `window` when it leaves the page. */
export function Session({ children }: { children: ReactNode }) {
  return (
    <GatewardProvider
      config={{
        baseUrl: BASE_URL,
        appId: APP_ID,
        // Survives a reload, and a logout in another tab reaches this one.
        storage: createWebStorage(),
        // Drawn only when the Core asks for it; the call then goes on by itself.
        onCaptcha: turnstile("#captcha"),
        ...(EXPECT_ENV ? { expectEnvironment: EXPECT_ENV } : {}),
      }}
    >
      {children}
    </GatewardProvider>
  );
}
