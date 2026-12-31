// Asks a few questions and saves the answers in config.json. Press Return to accept the answer in [brackets].
import { createInterface } from "node:readline";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Understands "11 PM", "11:30pm" and "23:30". Returns "23:30", or null.
export function readTime(s) {
  const m = /^(\d{1,2})(?::(\d\d))?\s*([ap])?\.?m?\.?$/i.exec(s.trim());
  if (!m) return null;
  let h = +m[1]; const min = +(m[2] || 0), half = m[3]?.toLowerCase();
  if (min > 59 || h > 23 || (half && (h < 1 || h > 12))) return null;
  if (half) h = (h % 12) + (half === "p" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

async function main() {
  const lines = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
  const ask = async (q) => {
    process.stdout.write(q + " ");
    const { value, done } = await lines.next();
    if (done) { console.log("\nSetup stopped before it finished. Nothing was saved."); process.exit(1); }
    return value.trim();
  };
  const askTime = async (q, normal) => {
    for (;;) {
      const a = await ask(`${q} [${normal}]`), t = readTime(a || normal);
      if (t) return t;
      console.log("Type a time like 11 PM or 6:30 AM.");
    }
  };
  const yes = async (q) => /^y/i.test(await ask(`${q} (y/n) [n]`));

  console.log("\nLet's set up your dashboard. Press Return to accept the answer in [brackets].\n");
  let place;
  while (!place) {
    const name = await ask("What city or ZIP code are you in? (for the weather)");
    if (!name) continue;
    let found;
    try {
      const r = await fetch("https://geocoding-api.open-meteo.com/v1/search?" + new URLSearchParams({ name, count: 5 }), { signal: AbortSignal.timeout(15_000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      found = (await r.json()).results || [];
    } catch (e) { console.log(`I couldn't look that up (${e.message}). Check your internet and try again.`); continue; }
    if (!found.length) { console.log("I couldn't find that. Try just the city name."); continue; }
    found.forEach((f, i) => console.log(`  ${i + 1}. ${[f.name, f.admin1, f.country].filter(Boolean).join(", ")}`));
    const n = await ask("Which one? Type its number, or 0 to search again. [1]");
    place = found[(n === "" ? 1 : +n) - 1];
  }
  const units = /^c/i.test(await ask("Fahrenheit or Celsius? (f/c) [f]")) ? "celsius" : "fahrenheit";
  const off = await askTime("When should the screen go black at night?", "11 PM");
  const on = await askTime("When should it come back on?", "6 AM");
  let away = null;
  if (await yes("Turn it black on school or work days while you're out?"))
    away = [await askTime("When do you leave?", "8 AM"), await askTime("When are you back?", "3 PM")];

  const config = {
    timezone: place.timezone, units,
    weather: { latitude: place.latitude, longitude: place.longitude },
    screen: { sleep: [off, on], away, nightFrom: "20:00" },
    emailChecks: [on, "18:00"],
    publicCalendars: [],
  };
  writeFileSync(new URL("config.json", import.meta.url), JSON.stringify(config, null, 2) + "\n", { mode: 0o600 });
  console.log("\nSaved your answers.\n");
  process.exit(0);
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) await main();
