// Runs the Claude check on schedule and remembers the result.
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { askClaude, lastSlot } from "./ai.mjs";
import { recentEmails } from "./gmail.mjs";
import { readEnv } from "./settings.mjs";

const file = new URL("briefing.json", import.meta.url);
const DAILY_LIMIT = 6; // stops a bug or a restart loop from running up the bill
let state = { mail: null, notes: {}, deadlines: [], slot: 0, setup: "", calls: {}, retryAt: 0, error: null };
try { state = { ...state, ...JSON.parse(readFileSync(file, "utf8")) }; } catch (e) { if (e.code !== "ENOENT") console.error("briefing.json: " + e.message); }
function save() {
  const tmp = new URL("briefing.json.tmp", import.meta.url);
  writeFileSync(tmp, JSON.stringify(state, null, 1), { mode: 0o600 });
  renameSync(tmp, file);
}

let busy = false;
export async function checkIn(getEvents, checks, now = new Date()) {
  const env = readEnv(), gmail = !!env.GOOGLE_REFRESH_TOKEN, setup = `claude${gmail ? "+gmail" : ""}`;
  if (busy || !env.ANTHROPIC_API_KEY || now < state.retryAt) return;
  const slot = lastSlot(now, checks), day = now.toDateString();
  if (state.slot >= slot && state.setup === setup) return;
  if ((state.calls[day] || 0) >= DAILY_LIMIT) return;
  busy = true;
  try {
    const events = await getEvents(), emails = gmail ? await recentEmails(env) : [];
    if (emails.length || events.length) {
      state.calls = { [day]: (state.calls[day] || 0) + 1 };
      save();
      const { mail, notes, deadlines, usage } = await askClaude(env.ANTHROPIC_API_KEY, { now, emails, events });
      Object.assign(state, { mail: gmail ? mail : null, notes, deadlines });
      console.log(`Claude check done: ${emails.length} emails, ${events.length} events, ${usage.input} tokens in, ${usage.output} out`);
    } else Object.assign(state, { mail: gmail ? [] : null, notes: {}, deadlines: [] });
    Object.assign(state, { slot, setup, error: null, retryAt: 0 });
  } catch (e) {
    state.error = e.status === 401 ? "Claude key isn’t working" : /invalid_grant/.test(e.message) ? "Gmail needs to be reconnected" : "Last email check failed";
    state.retryAt = +now + 15 * 60_000;
    console.error("Claude check: " + e.message);
  } finally { busy = false; save(); }
}
export function briefing() {
  const env = readEnv();
  const status = !env.ANTHROPIC_API_KEY ? "Claude isn’t connected yet" : !env.GOOGLE_REFRESH_TOKEN ? "Gmail isn’t connected yet" : state.mail ? null : state.error || "Checking your email";
  return { mail: state.mail, notes: state.notes, deadlines: state.deadlines, status: status || state.error };
}
// Try again right away after something was just connected.
export const wake = () => { state.retryAt = 0; };
