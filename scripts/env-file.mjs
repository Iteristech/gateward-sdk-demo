import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";

/** Sets each variable where it already is, or at the end. */
export function upsert(text, values) {
  let env = text;
  for (const [name, value] of Object.entries(values)) {
    const line = `${name}=${value}`;
    const there = new RegExp(`^${name}=.*$`, "m");
    if (there.test(env)) env = env.replace(there, () => line);
    else env = `${env}${env && !env.endsWith("\n") ? "\n" : ""}${line}\n`;
  }
  return env;
}

/** It holds an API key: only its owner may read it, also when the file was already there. */
export function updateEnvFile(path, template, values) {
  const isNew = !existsSync(path);
  if (!isNew) chmodSync(path, 0o600);
  writeFileSync(path, upsert(readFileSync(isNew ? template : path, "utf8"), values), { mode: 0o600 });
}
