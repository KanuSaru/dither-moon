// Moonrise and moonset where the clocks change, and a winter day far north when the Moon never sets.
// Checked against astronomy-engine. Its own file, because the time zone is fixed per process.
process.env.TZ = "Europe/Madrid";

import { test } from "node:test";
import assert from "node:assert/strict";
import { moonTimes, moonInfo } from "../src/index.js";

const minutesApart = (a, b) => Math.abs(a.getTime() - new Date(b).getTime()) / 60_000;
const MADRID = [40.42, -3.7];

test("the days the clocks change (23 and 25 hours long)", () => {
  let t = moonTimes("2026-03-29", ...MADRID);
  assert.ok(minutesApart(t.set, "2026-03-29T04:21:14Z") < 2, t.set.toISOString());
  assert.ok(minutesApart(t.rise, "2026-03-29T15:01:05Z") < 2, t.rise.toISOString());
  t = moonTimes("2026-10-25", ...MADRID);
  assert.ok(minutesApart(t.set, "2026-10-25T05:44:15Z") < 2, t.set.toISOString());
  assert.ok(minutesApart(t.rise, "2026-10-25T16:39:51Z") < 2, t.rise.toISOString());
});

test("a date written as YYYY-MM-DD is that day here, not in UTC", () => {
  process.env.TZ = "America/Bogota"; // west of Greenwich, where UTC midnight is still the day before
  try {
    const t = moonTimes("2026-12-24", 4.71, -74.07);
    assert.ok(minutesApart(t.set, "2026-12-24T11:31:36Z") < 2, t.set.toISOString());
    assert.equal(moonInfo("2026-12-24", "en", { latitude: 4.71, longitude: -74.07 }).times, moonInfo(new Date(2026, 11, 24, 12), "en", { latitude: 4.71, longitude: -74.07 }).times);
  } finally {
    process.env.TZ = "Europe/Madrid";
  }
});

test("far north in winter, around the full moon, it stays up all day", () => {
  process.env.TZ = "Europe/Oslo";
  try {
    assert.deepEqual(moonTimes("2026-12-24", 69.65, 18.96), { rise: null, set: null, alwaysUp: true, alwaysDown: false });
    assert.equal(moonInfo("2026-12-24", "es", { latitude: 69.65, longitude: 18.96 }).times, "Visible todo el día");
  } finally {
    process.env.TZ = "Europe/Madrid";
  }
});

test("an impossible day is refused, not rolled over", () => {
  assert.throws(() => moonTimes("2026-13-01", ...MADRID), TypeError);
  assert.throws(() => moonTimes("2026-02-30", ...MADRID), TypeError);
});

test("a language tag the browser can't read falls back to English times", () => {
  assert.match(moonInfo("2026-12-24", "en_US", { latitude: 40.42, longitude: -3.7 }).times, /^(Rises|Sets) /);
});
