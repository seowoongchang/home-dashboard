// Saves whichever private code you just copied. It reads the clipboard once and never shows the code.
import { execFileSync } from "node:child_process";
import Anthropic from "@anthropic-ai/sdk";
import { readEnv, saveEnv } from "./settings.mjs";

// "npm run connect family" or "npm run connect homework" saves an extra calendar link.
const extra = { family: "FAMILY_CALENDAR_URL", homework: "HOMEWORK_CALENDAR_URL" }[process.argv[2]];
const copied = execFileSync("pbpaste", { encoding: "utf8" }).trim();
const KINDS = [
  ["ANTHROPIC_API_KEY", /^sk-ant-(?!admin)\S{20,}$/, "Claude key"],
  ["GOOGLE_CLIENT_ID", /^[\w-]+\.apps\.googleusercontent\.com$/, "Google client ID"],
  ["GOOGLE_CLIENT_SECRET", /^GOCSPX-\S{10,}$/, "Google client secret"],
  ["CALENDAR_URL", /^https:\/\/calendar\.google\.com\/calendar\/ical\/\S+\/private-[^/\s]+\/basic\.ics$/, "calendar link"],
];
const kind = KINDS.find(([, re]) => re.test(copied));
if (!kind) {
  console.log("Not saved. What you copied isn't a Claude key, Google client ID, Google client secret, or calendar link. Copy it again, then run this again.");
  process.exit(1);
}
if (kind[0] === "ANTHROPIC_API_KEY") {
  try { await new Anthropic({ apiKey: copied, timeout: 20_000 }).models.retrieve("claude-sonnet-5-6"); }
  catch (e) {
    console.log(e instanceof Anthropic.AuthenticationError ? "Not saved. Claude says that key doesn't work. Copy it again or make a new one." : "Not saved. I couldn't check the key: " + e.message);
    process.exit(1);
  }
}
const key = kind[0] === "CALENDAR_URL" && extra ? extra : kind[0];
saveEnv(key, copied);
console.log(`Saved your ${kind[2]}!`);
const env = readEnv();
if (kind[0].startsWith("GOOGLE")) console.log(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? "Next: open http://localhost:4180/connect-gmail" : "One more to go: copy the other Google code and run this again.");
