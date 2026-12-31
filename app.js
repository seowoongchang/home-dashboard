const $ = (id) => document.getElementById(id);
// Live data by default. Add ?demo to the address for the made-up preview.
const DEMO = new URLSearchParams(location.search).has("demo");
let DATA = DEMO ? SAMPLE : null;

// Small DOM helper. Text always goes in as text, never as HTML.
function el(tag, cls, ...kids) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.append(...kids.filter((k) => k != null));
  return n;
}
const icon = (name, cls = "") => {
  const i = el("span", "icon " + cls, name);
  i.setAttribute("aria-hidden", "true");
  return i;
};
const svg = (tag, attrs) => {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
};
function clock12(min) {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return { t: `${h % 12 || 12}:${String(m).padStart(2, "0")}`, p: h % 24 < 12 ? "AM" : "PM" };
}
const time = (min) => { const c = clock12(min); return `${c.t} ${c.p}`; };
/* ---------- Clock ---------- */
let hands;
function buildClock() {
  const c = $("clock"), pts = [];
  for (let i = 0; i <= 720; i++) {
    const a = (i / 720) * Math.PI * 2, r = 282 + 13 * Math.cos(12 * a);
    pts.push(`${(r * Math.sin(a)).toFixed(1)},${(-r * Math.cos(a)).toFixed(1)}`);
  }
  c.append(svg("polygon", { points: pts.join(" "), class: "face" }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, x = 206 * Math.sin(a), y = -206 * Math.cos(a);
    if (i % 3) c.append(svg("circle", { cx: x, cy: y, r: 7, class: "mark" }));
    else {
      const t = svg("text", { x, y, class: "num" });
      t.textContent = i || 12;
      c.append(t);
    }
  }
  const hand = (cls, y) => svg("line", { x1: 0, y1: 0, x2: 0, y2: y, class: cls });
  hands = { h: hand("hour", -112), m: hand("minute", -160), s: svg("circle", { cx: 0, cy: -254, r: 11, class: "second" }) };
  c.append(hands.h, hands.m, hands.s, svg("circle", { r: 10, class: "pin" }));
}
function setClock(sec) {
  hands.s.setAttribute("transform", `rotate(${(sec % 60) * 6})`);
  hands.m.setAttribute("transform", `rotate(${(sec / 3600 % 1) * 360})`);
  hands.h.setAttribute("transform", `rotate(${(sec / 43200 % 1) * 360})`);
}

/* ---------- Panels ---------- */
const notes = (e) => e.notes.map((n) => el("p", "note", icon(n.icon), el("span", "", n.text)));

function mainList(title, events, now) {
  const more = events.length - 5;
  const rows = events.slice(0, 5).map((e) => {
    const s = clock12(e.start), on = !e.allDay && e.start <= now && e.end > now;
    return el("li", "event" + (on ? " on" : ""),
      e.allDay ? el("div", "when", "All day") : el("div", "when", s.t, el("small", "", s.p)),
      el("div", "what", el("h3", "", e.title), ...notes(e)));
  });
  return [el("h2", "", more > 0 ? `${title}, plus ${more} more later` : title), rows.length ? el("ul", "events", ...rows) : el("p", "empty", "Nothing scheduled"), DATA.notice ? el("p", "notice", DATA.notice) : null].filter(Boolean);
}
// Shows the first 3 and says how many more there are.
function sideList(title, rows, empty = "Nothing left", max = 3) {
  const more = rows.length - max;
  rows = rows.slice(0, max);
  return [el("h2", "", more > 0 ? `${title}, plus ${more} more` : title), rows.length ? el("ul", "", ...rows) : el("p", "empty", empty)];
}
// Shows as many rows as fit. The title, or a small line at the bottom, says how many are left out.
function fill(box, title, rows, empty, max = rows.length, moreLine) {
  for (let n = Math.min(max, rows.length); ; n--) {
    const more = rows.length - n;
    box.replaceChildren(...sideList(title, moreLine ? rows.slice(0, n) : rows, empty, n), ...(moreLine && more ? [el("p", "more", moreLine(more))] : []));
    if (n <= 1 || box.scrollHeight <= box.clientHeight + 1) return;
  }
}
const sideEvent = (e) => el("li", "row", el("span", "grow", e.title), el("span", "end", e.allDay ? "All day" : time(e.start)));

// Is `now` between two times? The range can cross midnight.
const between = (now, r) => !!r && (r[0] <= r[1] ? now >= r[0] && now < r[1] : now >= r[0] || now < r[1]);

function render(now) {
  const W = DATA.weather, { sleep, away, night: nightFrom } = DATA.screen, night = now >= nightFrom;
  const black = between(now, sleep) || (DATA.schoolDay && between(now, away));
  const dark = night || now < (sleep ? (sleep[1] + 60) % 1440 : at(6)); // stays dark for an hour after waking up
  const dim = sleep && between(now, [(sleep[0] + 1380) % 1440, sleep[0]]); // the hour before the screen goes black
  document.body.className = [black && "black", dark && "dark", dim && "dim"].filter(Boolean).join(" ");

  const day = new Date(DATA.date + "T12:00");
  $("weekday").textContent = day.toLocaleDateString("en-US", { weekday: "long" });
  $("date").textContent = day.toLocaleDateString("en-US", { month: "long", day: "numeric" });

  if (W) {
  const h = Math.floor(now / 60), sun = now > W.sunrise && now < W.sunset, day2 = night ? W.tomorrow : W;
  const hours = night ? [6, 8, 16, 19] : [6, 8, 16, 19, 21, 23].filter((x) => x > h).slice(0, 4);
  $("weather").replaceChildren(
    el("div", "nowtemp", icon(W.icon || (sun ? "sunny" : "clear_night")), el("strong", "", `${W.now ?? W.temps[h]}°`),
      el("p", "", el("b", "", now >= at(12) && W.tipLater || W.tip), `${night ? "Tomorrow" : "High"} ${day2.high}°, low ${day2.low}°, ${day2.rain}% rain`)),
    ...(hours.length > 1 ? [el("ul", "hours", ...hours.map((x) => el("li", "", el("span", "", `${x % 12 || 12} ${x < 12 ? "AM" : "PM"}`), el("b", "", `${day2.temps[x]}°`))))] : []));
  } else $("weather").replaceChildren(el("p", "empty", "Weather isn’t loading"));

  const left = DATA.today.filter((e) => e.end > now);
  $("main").replaceChildren(...(night ? mainList("Tomorrow", DATA.tomorrow, -1) : mainList("Today", left, now)));
  $("aside").replaceChildren(...(night ? sideList("Tonight", left.map(sideEvent)) : sideList("Tomorrow", DATA.tomorrow.map(sideEvent), "Nothing scheduled")));
  // Bigger text when everything still fits in half the screen.
  const due = $("due"), half = due.parentElement.clientHeight / 2;
  for (const roomy of [true, false]) {
    due.classList.toggle("roomy", roomy);
    fill(due, "Due soon", DATA.due.map((d) => el("li", "row", el("span", "grow", d.title), el("span", "end", d.day))), "Nothing in the next 7 days");
    if (due.clientHeight <= half) break;
  }
  fill($("mail"), "From your email", (DATA.mail || []).map((m) => el("li", "mail", icon(m.icon), el("p", "", el("b", "", m.who), m.text))), DATA.mail ? "Nothing important right now" : DATA.mailStatus || "Not connected yet", 3,
    (n) => n === 1 ? "1 more email needs your attention" : `${n} more emails need your attention`);
  const q = DATA.quote;
  $("quote").replaceChildren(...(!q ? [el("p", "", "Time to add new quotes")] : [el("p", q.text.length > 90 ? "long" : "", `“${q.text}”`), el("cite", "", q.who)]));
}

/* ---------- Time and preview controls ---------- */
const SCENES = [["Wake up", at(5, 45)], ["Getting ready", at(6, 50)], ["After school", at(15, 50)], ["Night", at(21)], ["Asleep", at(2)]];
let offset = 0;
const realSec = () => { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); };
const nowSec = () => (((realSec() + offset) % 86400) + 86400) % 86400;
let lastMin = -1;
function tick(force) {
  const s = nowSec(), m = Math.floor(s / 60);
  setClock(s);
  const c = clock12(Math.floor(s / 60));
  $("digital").replaceChildren(`${c.t}:${String(s % 60).padStart(2, "0")}`, el("small", "", c.p));
  if (!force && m === lastMin) return;
  lastMin = m;
  if (DATA) render(m);
  if (!DEMO) refresh();
}
async function refresh() {
  try {
    const r = await fetch("/api/data");
    if (!r.ok) throw new Error(r.status);
    DATA = await r.json();
    render(Math.floor(nowSec() / 60));
  } catch (e) { console.warn("Update failed, keeping the last data:", e.message); }
}
function scene(i) {
  offset = SCENES[i][1] * 60 - realSec();
  [...$("preview").children].forEach((b, j) => b.setAttribute("aria-pressed", i === j));
  tick(true);
}
if (DEMO) SCENES.forEach(([name], i) => {
  const b = el("button", "", name);
  b.onclick = () => scene(i);
  $("preview").append(b);
});
addEventListener("keydown", (e) => { if (DEMO && SCENES[e.key - 1]) scene(e.key - 1); });
let hide;
addEventListener("mousemove", () => {
  document.documentElement.classList.add("mouse");
  clearTimeout(hide);
  hide = setTimeout(() => document.documentElement.classList.remove("mouse"), 2500);
});

buildClock();
if (DEMO) scene(Math.max(0, Math.min(4, (new URLSearchParams(location.search).get("scene") || 2) - 1)));
else tick();
setInterval(() => tick(), 1000);
