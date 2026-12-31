import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { askClaude, buildRequest, lastSlot, readReply } from "./ai.mjs";
import { finishSignIn, isPrivate, startSignIn, toEmail } from "./gmail.mjs";

const b64 = (s) => Buffer.from(s).toString("base64url");
const mail = (subject, payload) => toEmail({ internalDate: "1798300000000", payload: { headers: [{ name: "Subject", value: subject }, { name: "From", value: "Coach <c@x.org>" }], ...payload } });
const reply = (o, stop_reason = "end_turn") => ({ stop_reason, content: [{ type: "thinking", thinking: "" }, { type: "text", text: JSON.stringify({ emails: [], event_notes: [], deadlines: [], ...o }) }] });

test("reads plain and HTML emails", () => {
  const plain = mail("Match", { mimeType: "multipart/alternative", parts: [{ mimeType: "text/plain", body: { data: b64("Moved to 10 — see https://x.y/z") } }, { mimeType: "text/html", body: { data: b64("<b>no</b>") } }] });
  assert.equal(plain.text, "Moved to 10 — see [link]");
  assert.equal(mail("x", { mimeType: "text/html", body: { data: b64("<style>a{}</style><p>Hi&nbsp;there</p>") } }).text, "Hi there");
});
test("login codes never get sent", () => {
  const m = (s, t) => isPrivate({ subject: s, text: t });
  assert(m("Your verification code", "x"));
  assert(m("Hello", "Your login code is 482913"));
  assert(m("Reset your password", ""));
  assert(!m("Field trip form", "Due Friday, room 204"));
});
test("bad or surprising replies never reach the screen", () => {
  const ev = [{ event_id: "a" }];
  const r = readReply(reply({ emails: Array(12).fill({ icon: "nope", who: "Coach", text: "Match moved" }), event_notes: [{ event_id: "a", icon: "backpack", text: "Bring laptop" }, { event_id: "zz", icon: "info", text: "x" }, { event_id: "a", icon: "info", text: "https://bad.site" }] }), ev);
  assert.equal(r.mail.length, 10);
  assert.equal(r.mail[0].icon, "info");
  assert.deepEqual(r.notes, { a: [{ icon: "backpack", text: "Bring laptop" }] });
  assert.throws(() => readReply(reply({}, "refusal"), ev));
  assert.throws(() => readReply(reply({}, "schema_enforcement_failed"), ev));
});
test("checks happen at 5:50 AM and 6 PM", () => {
  const at = (h, m) => { const d = new Date(lastSlot(new Date(2027, 0, 12, h, m), [350, 1080])); return [d.getDate(), d.getHours(), d.getMinutes()]; };
  assert.deepEqual(at(5, 49), [11, 18, 0]);
  assert.deepEqual(at(5, 50), [12, 5, 50]);
  assert.deepEqual(at(18, 0), [12, 18, 0]);
});
test("asks for read-only Gmail and rejects a forged return", async () => {
  const u = new URL(startSignIn("id", "http://localhost:4180/oauth/callback"));
  assert.equal(u.searchParams.get("scope"), "https://www.googleapis.com/auth/gmail.readonly");
  await assert.rejects(finishSignIn({}, new URLSearchParams({ state: "wrong", code: "x" })));
});
test("the official client sends the request we expect", async () => {
  let got;
  const s = createServer((req, res) => { let b = ""; req.on("data", (d) => (b += d)).on("end", () => { got = { url: req.url, beta: req.headers["anthropic-beta"], body: JSON.parse(b) }; res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "claude-sonnet-5-6", usage: { input_tokens: 5, output_tokens: 6 }, ...reply({}) })); }); });
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${s.address().port}`;
  const input = { now: new Date(), emails: [], events: [] };
  const r = await askClaude("test", input);
  s.close();
  assert.deepEqual(r.usage, { input: 5, output: 6 });
  assert.match(got.url, /^\/v1\/messages/);
  assert.match(got.beta, /server-side-fallback-2026-07-01/);
  assert.equal(got.body.model, "claude-sonnet-5-6");
  assert.equal(got.body.output_config.effort, "medium");
  assert.equal(buildRequest(input).fallbacks, got.body.fallbacks);
});
