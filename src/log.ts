import { useCallback, useRef, useState } from "react";
import { GatewardError } from "@gateward/sdk";

interface LogLine {
  id: number;
  ok: boolean;
  text: string;
}

/** Does something and writes in the Activity card how it went: the text it resolves to, or the error. */
export type Run = (label: string, fn: () => Promise<unknown>) => Promise<void>;

export function useLog() {
  const [log, setLog] = useState<LogLine[]>([]);
  const last = useRef(0);

  const say = useCallback((ok: boolean, text: string) => {
    const id = ++last.current;
    setLog((lines) => [{ id, ok, text }, ...lines].slice(0, 40));
  }, []);

  const run: Run = useCallback(
    async (label, fn) => {
      try {
        const said = await fn();
        say(true, typeof said === "string" ? `${label} — ${said}` : label);
      } catch (err) {
        const detail =
          err instanceof GatewardError
            ? `${err.status} ${err.body === undefined ? err.message : JSON.stringify(err.body)}`
            : String(err);
        say(false, `${label} failed — ${detail}`);
      }
    },
    [say],
  );

  return { log, say, run };
}
