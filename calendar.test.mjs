process.env.TZ = "America/Chicago";
const { test } = await import("node:test");
const assert = (await import("node:assert/strict")).default;
const { parseCalendar, buildDays, windowFor } = await import("./calendar.mjs");

const TZ = `BEGIN:VTIMEZONE
TZID:America/Chicago
BEGIN:DAYLIGHT
TZOFFSETFROM:-0600
TZOFFSETTO:-0500
DTSTART:19700308T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:-0500
TZOFFSETTO:-0600
DTSTART:19701101T020000
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
END:STANDARD
END:VTIMEZONE`;
let n = 0;
const ev = (title, lines) => `BEGIN:VEVENT\nUID:${lines.includes("UID:") ? "" : "u" + n++}${lines.includes("UID:") ? "x\n" + lines : "\n" + lines}\nSUMMARY:${title}\nEND:VEVENT`.replace("UID:x\n", "");
const run = (now, ...evs) => {
  const d = new Date(now), text = ["BEGIN:VCALENDAR\nVERSION:2.0", TZ, ...evs, "END:VCALENDAR"].join("\n").replace(/\n/g, "\r\n");
  return buildDays(parseCalendar(text, ...windowFor(d)), d);
};
const L = (k, t) => `${k};TZID=America/Chicago:${t}`;

test("UTC and local times land on the right local day", () => {
  const r = run("2027-01-12T07:00", ev("A", "DTSTART:20270113T010000Z\nDTEND:20270113T020000Z"), ev("B", L("DTSTART", "20270113T161500") + "\n" + L("DTEND", "20270113T170000")));
  assert.deepEqual(r.today.map((e) => [e.title, e.start]), [["A", 19 * 60]]);
  assert.deepEqual(r.tomorrow.map((e) => [e.title, e.start]), [["B", 975]]);
});
test("weekly repeats keep their time after daylight saving starts, and skipped dates stay skipped", () => {
  const e = ev("Club", L("DTSTART", "20270105T160000") + "\n" + L("DTEND", "20270105T170000") + "\nRRULE:FREQ=WEEKLY;BYDAY=TU\n" + L("EXDATE", "20270112T160000"));
  assert.equal(run("2027-01-12T07:00", e).today.length, 0);
  assert.equal(run("2027-03-16T07:00", e).today[0].start, 960);
});
test("a moved meeting shows only at its new time, even from far away", () => {
  const m = ev("Club", "UID:club\n" + L("DTSTART", "20270105T160000") + "\n" + L("DTEND", "20270105T170000") + "\nRRULE:FREQ=WEEKLY");
  const o = (from, to) => ev("Club", "UID:club\n" + L("RECURRENCE-ID", from) + "\n" + L("DTSTART", to) + "\n" + L("DTEND", to.replace(/T../, "T23")));
  assert.deepEqual(run("2027-01-12T07:00", m, o("20270112T160000", "20270112T180000")).today.map((e) => e.start), [1080]);
  assert.deepEqual(run("2027-01-13T07:00", m, o("20270302T160000", "20270113T090000")).today.map((e) => e.start), [540]);
});
test("all-day events cover only their own days", () => {
  const e = ev("Spirit day", "DTSTART;VALUE=DATE:20270112\nDTEND;VALUE=DATE:20270113");
  const r = run("2027-01-12T07:00", e);
  assert.equal(r.today[0].allDay, true);
  assert.equal(r.tomorrow.length, 0);
});
test("deadlines go to Due soon, cancelled events disappear, breaks turn off school mode", () => {
  const r = run("2027-01-12T07:00", ev("Essay due", "DTSTART;VALUE=DATE:20270113\nDTEND;VALUE=DATE:20270114"),
    ev("Gone", "STATUS:CANCELLED\nDTSTART:20270112T200000Z\nDTEND:20270112T210000Z"));
  assert.deepEqual(r.due, [{ title: "Essay", day: "Tomorrow" }]);
  assert.equal(r.today.length + r.tomorrow.length, 0);
  assert.equal(r.schoolDay, true);
  assert.equal(run("2027-01-12T07:00", ev("No school", "DTSTART;VALUE=DATE:20270112\nDTEND;VALUE=DATE:20270113")).schoolDay, false);
  assert.equal(run("2027-01-16T07:00").schoolDay, false);
});
test("a weekly deadline is listed once", () => {
  const r = run("2027-01-12T07:00", ev("Khan due", "DTSTART;VALUE=DATE:20270112\nDTEND;VALUE=DATE:20270113\nRRULE:FREQ=WEEKLY"));
  assert.deepEqual(r.due, [{ title: "Khan", day: "Today" }]);
});

test("due or deadline in the description counts too", () => {
  const all = "DTSTART;VALUE=DATE:20270113\nDTEND;VALUE=DATE:20270114\nDESCRIPTION:";
  const r = run("2027-01-12T07:00", ev("Vocab set", all + "Due date: <b>Wednesday</b>"), ev("Lab report", all + "deadline"),
    ev("Game", all + "Moved due to weather"), ev("Outline", all + "Opens for past-due work. Turn it in"),
    ev("Club meeting", "DTSTART:20270113T220000Z\nDTEND:20270113T230000Z\nDESCRIPTION:Dues due by this meeting"));
  assert.deepEqual(r.due.map((d) => d.title), ["Vocab set", "Lab report", "Outline", "Club meeting"]);
  assert.deepEqual(r.tomorrow.map((e) => e.title), ["Game", "Club meeting"]);
});
