import { useState } from "react";
import type { GatewardAuth, MfaEnrollment, MfaRequiredError } from "@gateward/sdk";
import { apiPost } from "./api.js";

interface Props {
  auth: GatewardAuth;
  run: (label: string, fn: () => Promise<string | void>) => Promise<void>;
  password: string;
  /** The sign-in that stopped at the second factor, if one did. */
  challenge: MfaRequiredError | null;
  onSignedIn: () => Promise<unknown>;
}

/** A real app draws a QR from `otpauth_uri`. The demo shows the key as text. */
export function SecondFactor({ auth, run, password, challenge, onSignedIn }: Props) {
  const [code, setCode] = useState("");
  const [enrollment, setEnrollment] = useState<MfaEnrollment | null>(null);
  const [recovery, setRecovery] = useState<string[]>([]);
  const owed = challenge ? { mfaToken: challenge.mfaToken } : {};

  const once = (codes: string[]) => {
    setRecovery(codes);
    setEnrollment(null);
    setCode("");
    return `${codes.length} recovery codes, shown only now`;
  };

  return (
    <section className="card">
      <h2>Second factor{challenge ? " · this sign-in is waiting for it" : ""}</h2>
      <p className="sub">
        The app's <code>mfa_policy</code> must be <code>optional</code> or <code>required</code>. With{" "}
        {challenge && !challenge.enrolled ? "no factor yet, set it up to finish signing in." : "a factor, login stops until the code arrives."}
      </p>
      <div className="row wrap">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit or recovery code" autoComplete="one-time-code" />
        <button disabled={!challenge?.enrolled} onClick={() => run("verifyMfa", async () => { await auth.verifyMfa(challenge!.mfaToken, code); setCode(""); await onSignedIn(); return "signed in"; })}>
          finish sign-in
        </button>
        <button onClick={() => run("enrollMfa", async () => { setEnrollment(await auth.enrollMfa(challenge ? owed : { password })); return "add the key to an authenticator app, then confirm with a code"; })}>
          set up
        </button>
        <button disabled={!enrollment} onClick={() => run("confirmMfa", async () => { const said = once(await auth.confirmMfa(code, owed)); await onSignedIn(); return said; })}>
          confirm
        </button>
      </div>
      <div className="row wrap">
        <button onClick={() => run("getMfaStatus", async () => JSON.stringify(await auth.getMfaStatus()))}>
          status
        </button>
        <button onClick={() => run("replaceRecoveryCodes", async () => once(await auth.replaceRecoveryCodes(code)))}>
          new recovery codes
        </button>
        <button className="danger" onClick={() => run("disableMfa", async () => { await auth.disableMfa(code); setCode(""); setRecovery([]); return "off (403 when the app requires it)"; })}>
          turn off
        </button>
        <button onClick={() => run("verifyToken requireMfa (server)", async () => { await apiPost("/api/verify", { token: await auth.getAccessToken(), requireMfa: true }); return "this session passed a second factor"; })}>
          is this session MFA? (server)
        </button>
      </div>
      {enrollment && <pre>{enrollment.secret}</pre>}
      {recovery.length > 0 && <pre>{recovery.join("\n")}</pre>}
    </section>
  );
}
