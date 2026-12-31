// Reads config.json, which setup creates. Times are written like "23:00".
import { readFileSync } from "node:fs";
const minutes = (t) => {
  const m = /^(\d{1,2}):(\d\d)$/.exec(t);
  if (!m || +m[1] > 23 || +m[2] > 59) throw new Error(`config.json has a time I can't read: ${t}`);
  return +m[1] * 60 + +m[2];
};
export function readConfig(text) {
  const c = JSON.parse(text), range = (r) => (r ? r.map(minutes) : null);
  return { ...c, screen: { sleep: range(c.screen.sleep), away: range(c.screen.away), night: minutes(c.screen.nightFrom) }, emailChecks: c.emailChecks.map(minutes).sort((a, b) => a - b) };
}
export function loadConfig() {
  let text;
  try { text = readFileSync(new URL("config.json", import.meta.url), "utf8"); }
  catch { console.error("There's no config.json yet. Run: bash mac/setup.sh"); process.exit(1); }
  return readConfig(text);
}
