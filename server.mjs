// Runs the dashboard on this computer only. Calendar links stay in .env and are never sent to the page.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { loadConfig } from "./config.mjs";
import { readFile } from "node:fs/promises";
import { parseCalendar, buildDays, windowFor } from "./calendar.mjs";
import { fileURLToPath } from "node:url";
import { briefing, checkIn, wake } from "./briefing.mjs";
import { finishSignIn, startSignIn } from "./gmail.mjs";
import { readEnv, saveEnv } from "./settings.mjs";
import { quoteFor } from "./quotes.mjs";
import { shapeWeather, weatherUrl } from "./weather.mjs";

const PORT = +process.env.PORT || 4180, MIN = 60_000;
const here = (f) => new URL(f, import.meta.url);
const config = loadConfig();
process.env.TZ = config.timezone;
const { quotes } = JSON.parse(readFileSync(here("quotes.json"), "utf8"));

// Keeps the last good copy, and retries a failure after a minute.
const cache = new Map();
async function load(name, url, ttl) {
  const c = cache.get(url) || { next: 0 };
  if (Date.now() >= c.next) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15_000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      Object.assign(c, { text: await r.text(), next: Date.now() + ttl, error: null });
    } catch (e) {
      Object.assign(c, { next: Date.now() + MIN, error: e.message });
      console.error(`${name}: ${e.message}`); // never print the link itself
    }
    cache.set(url, c);
  }
  return c.text;
}

function calendars() {
  const env = readEnv(), list = [];
  for (const [key, name] of [["CALENDAR_URL", "Personal"], ["FAMILY_CALENDAR_URL", "Family"], ["HOMEWORK_CALENDAR_URL", "Homework"]]) {
    if (!env[key]) continue;
    const ok = /^https:\/\/calendar\.google\.com\/calendar\/ical\/\S+\.ics$/.test(env[key]);
    list.push({ name, url: ok ? env[key] : null, ttl: 5 * MIN, homework: name === "Homework" });
  }
  for (const c of config.publicCalendars)
    list.push({ name: c.name, url: `https://calendar.google.com/calendar/ical/${encodeURIComponent(c.id)}/public/basic.ics`, ttl: 15 * MIN });
  return list;
}

async function loadDays(now, extra = []) {
  const [from, to] = windowFor(now), problems = [], events = [...extra];
  const cals = calendars();
  await Promise.all(cals.map(async (c) => {
    try {
      const text = c.url && await load(c.name, c.url, c.ttl);
      if (!text) throw new Error("no data");
      events.push(...parseCalendar(text, from, to).map((e) => ({ ...e, homework: c.homework })));
    } catch { problems.push(c.name); }
  }));
  return { cals, problems, days: buildDays(events, now) };
}

const plain = (s) => s.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ").slice(0, 2000);
// Only events with details go to Claude.
async function eventsForClaude() {
  const { days } = await loadDays(new Date());
  const pick = (list, day) => list.filter((e) => e.description || e.location).map((e) => ({ event_id: e.id, day, title: e.title, location: e.location, description: plain(e.description) }));
  return [...pick(days.today, "today"), ...pick(days.tomorrow, "tomorrow")];
}

async function dashboard() {
  const now = new Date(), brief = briefing();
  const extra = brief.deadlines.map((d) => { const s = new Date(d.date + "T00:00"); return { title: d.title, start: s, end: new Date(s.getFullYear(), s.getMonth(), s.getDate() + 1), allDay: true, homework: true, location: "", description: "" }; });
  const { cals, problems, days } = await loadDays(now, extra);
  const tidy = (list) => list.map(({ id, location, description, notes, ...e }) => ({ ...e, notes: brief.notes[id] || notes }));
  let weather = null;
  try { weather = shapeWeather(JSON.parse(await load("Weather", weatherUrl(config.weather, config.timezone), 15 * MIN)), now, config.units); }
  catch (e) { console.error("Weather: " + e.message); }

  const notice = !cals.some((c) => c.name === "Personal") ? "Your own calendar isn’t connected yet"
    : problems.length ? `Can’t read calendar: ${problems.join(", ")}` : null;
  const p = (n) => String(n).padStart(2, "0");
  const date = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
  let quote = null;
  try { quote = quoteFor(date, quotes); }
  catch (e) { console.error("Quote: " + e.message); }
  return { date, screen: config.screen, ...days, today: tidy(days.today), tomorrow: tidy(days.tomorrow), weather, notice, quote, mail: brief.mail, mailStatus: brief.status };
}

const FILES = {
  "/": ["index.html", "text/html"], "/styles.css": ["styles.css", "text/css"],
  "/app.js": ["app.js", "text/javascript"], "/sample-data.js": ["sample-data.js", "text/javascript"],
};
createServer(async (req, res) => {
  const send = (code, type, body) => res.writeHead(code, { "content-type": type + "; charset=utf-8", "cache-control": "no-store" }).end(body);
  // Only answer to this computer's own address, so other websites can't read the data.
  if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(req.headers.host)) return send(403, "text/plain", "Forbidden");
  const path = req.url.split("?")[0];
  try {
    if (path === "/api/data") return send(200, "application/json", JSON.stringify(await dashboard()));
    const back = `http://localhost:${PORT}/oauth/callback`;
    if (path === "/connect-gmail") {
      const env = readEnv();
      if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return send(200, "text/plain", "Save your Google client ID and client secret first, then open this page again.");
      return res.writeHead(302, { location: startSignIn(env.GOOGLE_CLIENT_ID, back) }).end();
    }
    if (path === "/oauth/callback") {
      try { saveEnv("GOOGLE_REFRESH_TOKEN", await finishSignIn(readEnv(), new URL(req.url, back).searchParams)); }
      catch (e) { return send(200, "text/plain", `Gmail wasn’t connected: ${e.message}. Open http://localhost:${PORT}/connect-gmail to try again.`); }
      wake();
      checkIn(eventsForClaude, config.emailChecks);
      return send(200, "text/plain", "Gmail is connected! You can close this tab.");
    }
    const f = FILES[path];
    return f ? send(200, f[1], await readFile(here(f[0]))) : send(404, "text/plain", "Not found");
  } catch (e) {
    console.error(e.message);
    send(500, "text/plain", "Error");
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Dashboard: http://localhost:${PORT}`));

// Look every 30 seconds for a check that is due.
setInterval(() => checkIn(eventsForClaude, config.emailChecks), 30_000);
checkIn(eventsForClaude, config.emailChecks);
