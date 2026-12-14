// Moonrise and moonset, checked against a high-precision ephemeris (astronomy-engine).
// The day runs midnight to midnight where the device is, so this file fixes the time zone.
process.env.TZ = "America/Bogota";

import { test } from "node:test";
import assert from "node:assert/strict";
import { moonTimes, moonInfo } from "../src/index.js";

const minutesApart = (a, b) => Math.abs(a.getTime() - new Date(b).getTime()) / 60_000;
const BOGOTA = [4.71, -74.07];

test("rise and set within two minutes of the ephemeris", () => {
  let t = moonTimes(new Date(2026, 11, 15, 9), ...BOGOTA);
  assert.ok(minutesApart(t.rise, "2026-12-15T15:50:20Z") < 2, t.rise.toISOString());
  assert.ok(minutesApart(t.set, "2026-12-16T04:05:30Z") < 2, t.set.toISOString());
  // full moon: it sets in the morning and rises at night
  t = moonTimes("2026-12-24T12:00:00-05:00", ...BOGOTA);
  assert.ok(minutesApart(t.set, "2026-12-24T11:31:36Z") < 2, t.set.toISOString());
  assert.ok(minutesApart(t.rise, "2026-12-24T23:47:03Z") < 2, t.rise.toISOString());
  assert.equal(t.alwaysUp || t.alwaysDown, false);
});

test("far north, some days have no rise or set", () => {
  const t = moonTimes(new Date(2026, 11, 7), 69.65, 18.96); // Tromsø
  assert.deepEqual([t.rise, t.set, t.alwaysUp, t.alwaysDown], [null, null, false, true]);
});

test("refuses places that aren't on Earth", () => {
  assert.throws(() => moonTimes(null, 91, 0), /not a place on Earth/);
  assert.throws(() => moonTimes(null, 0, "east"), /not a place on Earth/);
});

test("the caption says it in order, in English and Spanish", () => {
  const place = { latitude: BOGOTA[0], longitude: BOGOTA[1] };
  const en = moonInfo("2026-12-24T12:00:00-05:00", "en", place).times;
  assert.match(en, /^Sets 6:3\d\sAM · rises 6:4\d\sPM$/);
  const es = moonInfo("2026-12-24T12:00:00-05:00", "es", place).times;
  assert.match(es, /^Se pone 6:3\d · sale 18:4\d$/, "on a 24-hour clock");
  assert.equal(moonInfo("2026-12-07T12:00:00-05:00", "en", { latitude: 69.65, longitude: 18.96 }).times, "Below the horizon all day");
  assert.equal(moonInfo("2026-12-24T12:00:00-05:00", "en").times, undefined, "only with a place");
});
