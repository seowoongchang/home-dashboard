// Reads and writes private settings in .env. Values are never printed.
import { readFileSync, writeFileSync } from "node:fs";
const file = new URL(".env", import.meta.url);
const read = () => { try { return readFileSync(file, "utf8"); } catch { return ""; } };

export function readEnv() {
  return Object.fromEntries(read().split("\n").map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*["']?(.*?)["']?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
}
export function saveEnv(key, value) {
  const text = read(), line = `${key}=${value}`, re = new RegExp(`^${key}=.*$`, "m");
  writeFileSync(file, re.test(text) ? text.replace(re, () => line) : text.replace(/\n*$/, "\n") + line + "\n", { mode: 0o600 });
}
