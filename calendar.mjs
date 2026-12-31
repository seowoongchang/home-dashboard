import { createHash } from "node:crypto";
import ICAL from "ical.js";

// "due to weather" is not a deadline.
const DUE = /\b(due(?!\s+to\b)|deadline)\b/i;
const NO_SCHOOL = /\b(no school|vacation|student holiday|school holiday|staff holiday|staff development|professional learning day|(winter|spring|summer|fall|thanksgiving) break)\b/i;

// Turns one calendar file into plain events that overlap [from, to).
export function parseCalendar(text, from, to) {
  const root = new ICAL.Component(ICAL.parse(text));
  for (const z of root.getAllSubcomponents("vtimezone")) {
    const zone = new ICAL.Timezone(z);
    if (!ICAL.TimezoneService.has(zone.tzid)) ICAL.TimezoneService.register(zone);
  }
  const all = root.getAllSubcomponents("vevent").map((c) => new ICAL.Event(c, { exceptions: [] }));

  // Edited or cancelled copies of a repeating event replace the original on that date.
  const replaced = new Set();
  for (const e of all) if (e.recurrenceId) replaced.add(e.uid + e.recurrenceId.toJSDate().getTime());

  const out = [];
  const add = (e, start, end) => {
    const s = start.toJSDate(), f = end.toJSDate();
    if (String(e.component.getFirstPropertyValue("status")).toUpperCase() === "CANCELLED") return;
    if (s >= to || (f <= from && s < from)) return;
    out.push({ title: (e.summary || "Untitled").trim(), start: s, end: f, allDay: start.isDate, location: (e.location || "").trim(), description: (e.description || "").trim() });
  };
  for (const e of all) {
    if (!e.startDate) continue;
    if (e.recurrenceId || !e.isRecurring()) { add(e, e.startDate, e.endDate); continue; }
    const it = e.iterator();
    for (let t = it.next(); t && t.toJSDate() < to; t = it.next()) {
      if (replaced.has(e.uid + t.toJSDate().getTime())) continue;
      const end = t.clone();
      end.addDuration(e.duration);
      add(e, t, end);
    }
  }
  return out;
}

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const plain = (s) => (s || "").replace(/<[^>]+>|&nbsp;|https?:\S+/gi, " ");
const isWeekday = (d) => d.getDay() > 0 && d.getDay() < 6;
export const windowFor = (now) => [addDays(now, 0), addDays(now, 8)];

function locationNote(loc) {
  if (!loc) return [];
  if (/^https?:|zoom|meet\.google|teams/i.test(loc)) return [{ icon: "videocam", text: "Online" }];
  return [{ icon: "location_on", text: loc.split(/[,\n]/)[0].trim() }];
}

// Shapes events for the screen. Each event carries `homework` if it came from that calendar.
export function buildDays(events, now) {
  const seen = new Set();
  const list = events.filter((e) => {
    const k = e.title.toLowerCase() + e.start.getTime();
    return !seen.has(k) && seen.add(k);
  }).sort((a, b) => a.start - b.start);
  const byTitle = (e) => e.homework || DUE.test(e.title);
  const isDue = (e) => byTitle(e) || DUE.test(plain(e.description));
  // A timed event that only mentions a deadline in its description, like a club meeting, also stays on the schedule.
  const onlyDue = (e) => byTitle(e) || (e.allDay && isDue(e));
  const on = (e, day) => e.start < addDays(day, 1) && (e.end > day || +e.start === +day);

  const dayList = (day) => {
    const mins = (d) => d <= day ? 0 : d >= addDays(day, 1) ? 1440 : d.getHours() * 60 + d.getMinutes();
    return list.filter((e) => on(e, day) && !onlyDue(e)).map((e) => ({
      id: createHash("sha1").update([e.title, +e.start, e.location, e.description].join("|")).digest("hex").slice(0, 10), location: e.location, description: e.description,
      title: e.title, allDay: e.allDay || (e.start <= day && e.end >= addDays(day, 1)),
      start: mins(e.start), end: mins(e.end), notes: locationNote(e.location),
    })).sort((a, b) => b.allDay - a.allDay || a.start - b.start);
  };
  const today = addDays(now, 0), tomorrow = addDays(now, 1);
  const due = list.filter((e) => isDue(e) && (e.allDay ? e.start >= today : e.start >= now))
    .filter((e, i, a) => a.findIndex((x) => x.title === e.title) === i).map((e) => ({
    title: e.title.replace(/\s+due$/i, ""),
    day: +addDays(e.start, 0) === +today ? "Today" : +addDays(e.start, 0) === +tomorrow ? "Tomorrow" : e.start.toLocaleDateString("en-US", { weekday: "short" }),
  }));
  return {
    today: dayList(today), tomorrow: dayList(tomorrow), due,
    schoolDay: isWeekday(today) && !list.some((e) => on(e, today) && NO_SCHOOL.test(e.title)),
  };
}
