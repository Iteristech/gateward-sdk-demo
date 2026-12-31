import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { updateEnvFile, upsert } from "../scripts/env-file.mjs";

let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "gateward-demo-"));
});
afterEach(() => rmSync(dir, { recursive: true }));

const mode = (path) => statSync(path).mode & 0o777;

it("replaces a variable where it is and adds the ones that are missing", () => {
  expect(upsert("# note\nA=1\nB=2", { A: "x", C: "3" })).toBe("# note\nA=x\nB=2\nC=3\n");
  expect(upsert("", { A: "1" })).toBe("A=1\n");
  expect(upsert("MY_A=1\n#A=old\n", { A: "2" })).toBe("MY_A=1\n#A=old\nA=2\n");
  expect(upsert("A=1\n", { A: "$& $1" })).toBe("A=$& $1\n");
});

it("leaves the file readable only by its owner, new or not", () => {
  const [path, template] = [join(dir, ".env"), join(dir, ".env.example")];
  writeFileSync(template, "A=<a>\nKEY=<key>\n");
  updateEnvFile(path, template, { KEY: "k1" });
  expect(readFileSync(path, "utf8")).toBe("A=<a>\nKEY=k1\n");
  expect(mode(path)).toBe(0o600);

  writeFileSync(template, "A=<a>\n", { mode: 0o644 });
  writeFileSync(join(dir, "old"), "MINE=1\n", { mode: 0o644 });
  updateEnvFile(join(dir, "old"), template, { KEY: "k2" });
  expect(readFileSync(join(dir, "old"), "utf8")).toBe("MINE=1\nKEY=k2\n");
  expect(mode(join(dir, "old"))).toBe(0o600);
});
