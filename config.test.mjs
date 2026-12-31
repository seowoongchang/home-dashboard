import { test } from "node:test";
import assert from "node:assert/strict";
import { readTime } from "./setup.mjs";
import { readConfig } from "./config.mjs";
import { shapeWeather } from "./weather.mjs";

test("understands the ways people type times", () => {
  for (const [a, b] of [["11 PM", "23:00"], ["11:30pm", "23:30"], ["12 am", "00:00"], ["12:45 AM", "00:45"], ["12 p.m.", "12:00"], ["6", "06:00"], ["23:15", "23:15"]]) assert.equal(readTime(a), b, a);
  for (const bad of ["", "25:00", "13 PM", "0 AM", "6:75", "late"]) assert.equal(readTime(bad), null, bad);
});
test("turns config times into minutes and rejects bad ones", () => {
  const c = { screen: { sleep: ["23:00", "06:00"], away: null, nightFrom: "20:00" }, emailChecks: ["18:00", "06:00"] };
  const r = readConfig(JSON.stringify(c));
  assert.deepEqual(r.screen, { sleep: [1380, 360], away: null, night: 1200 });
  assert.deepEqual(r.emailChecks, [360, 1080]);
  assert.throws(() => readConfig(JSON.stringify({ ...c, emailChecks: ["6pm"] })));
});
test("Celsius changes the numbers but not the advice", () => {
  const w = { current: { temperature_2m: 50, weather_code: 0, is_day: 1 }, hourly: { temperature_2m: Array(48).fill(50), precipitation_probability: Array(48).fill(0) },
    daily: { temperature_2m_max: [59, 59], temperature_2m_min: [41, 41], precipitation_probability_max: [0, 0], sunrise: ["2027-01-12T07:00"], sunset: ["2027-01-12T18:00"] } };
  const now = new Date(2027, 0, 12, 9), c = shapeWeather(w, now, "celsius"), f = shapeWeather(w, now);
  assert.deepEqual([c.now, c.high, c.low, c.temps[0], c.tomorrow.high], [10, 15, 5, 10, 15]);
  assert.deepEqual([f.now, f.high, f.tip], [50, 59, c.tip]);
});
