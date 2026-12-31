// Read-only Gmail access. The only permission requested is gmail.readonly, so this can't send, change or delete mail.
import { createHash, randomBytes } from "node:crypto";
const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const API = "https://gmail.googleapis.com/gmail/v1/users/me/messages";
// Login codes and password mail never leave this computer.
const PRIVATE = /\b(verification|security|sign-?in|login|one-?time|access) (code|pin|link)\b|\bpassword\b|\bpasscode\b|\b2fa\b|\bOTP\b/i;

let pending = null;
export function startSignIn(clientId, redirect) {
  const verifier = randomBytes(48).toString("base64url"), state = randomBytes(24).toString("base64url");
  pending = { verifier, state, redirect };
  return "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
    client_id: clientId, redirect_uri: redirect, response_type: "code", scope: SCOPE, state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", access_type: "offline", prompt: "consent",
  });
}
async function token(body) {
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams(body), signal: AbortSignal.timeout(15_000) });
  const j = await r.json();
  if (!r.ok) throw new Error("Google sign-in: " + (j.error || r.status));
  return j;
}
export async function finishSignIn(env, query) {
  const p = pending;
  if (!p || query.get("state") !== p.state) throw new Error("sign-in expired, start again");
  pending = null;
  if (query.get("error")) throw new Error(query.get("error"));
  const j = await token({ grant_type: "authorization_code", code: query.get("code"), code_verifier: p.verifier, redirect_uri: p.redirect, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET });
  if (!j.scope?.split(" ").includes(SCOPE)) throw new Error("the Gmail box wasn’t checked");
  return j.refresh_token;
}

const decode = (d) => Buffer.from(d || "", "base64url").toString("utf8");
function find(part, type) {
  if (part.mimeType === type && part.body?.data) return decode(part.body.data);
  for (const p of part.parts || []) { const t = find(p, type); if (t) return t; }
  return "";
}
export function toEmail(m, limit = 1500) {
  const h = (n) => m.payload.headers.find((x) => x.name.toLowerCase() === n)?.value || "";
  const plain = find(m.payload, "text/plain");
  let text = plain || find(m.payload, "text/html").replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"');
  text = text.replace(/https?:\/\/\S+/g, "[link]").replace(/\s+/g, " ").trim();
  if (text.length > limit) text = text.slice(0, limit) + " [rest of email not included]";
  return { from: h("from"), subject: h("subject"), received: new Date(+m.internalDate).toLocaleString("en-US", { dateStyle: "full", timeStyle: "short" }), text };
}
export const isPrivate = (e) => PRIVATE.test(e.subject) || (PRIVATE.test(e.text) && /\b\d{4,8}\b/.test(e.text));

export async function recentEmails(env) {
  const { access_token } = await token({ grant_type: "refresh_token", refresh_token: env.GOOGLE_REFRESH_TOKEN, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET });
  const get = async (url) => {
    const r = await fetch(url, { headers: { authorization: "Bearer " + access_token }, signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error("Gmail HTTP " + r.status);
    return r.json();
  };
  const list = await get(API + "?" + new URLSearchParams({ maxResults: 30, q: "in:inbox newer_than:2d -category:promotions -category:social" }));
  const out = [];
  for (const { id } of list.messages || []) out.push(toEmail(await get(`${API}/${id}?format=full`)));
  return out.filter((e) => !isPrivate(e));
}
