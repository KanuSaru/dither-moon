// Moon phase from the positions of the Sun and the Moon.
//
// Uses the standard low-precision series: the Sun's equation of center and the
// largest periodic terms of the Moon's longitude, latitude and distance.
// New and full moons come out within a few minutes for dates around the
// present century, which is far more than a phase widget needs.

const DEG = Math.PI / 180;
const AU_KM = 149597870.7;
const DAY_MS = 86_400_000;

/** Average length of a lunar cycle, in days. */
export const SYNODIC_MONTH = 29.530588853;

/** English names, in order of `phaseIndex`. */
export const PHASE_NAMES = [
  "New moon",
  "Waxing crescent",
  "First quarter",
  "Waxing gibbous",
  "Full moon",
  "Waning gibbous",
  "Last quarter",
  "Waning crescent",
];

const sin = (deg) => Math.sin(deg * DEG);
const cos = (deg) => Math.cos(deg * DEG);
const wrap360 = (deg) => ((deg % 360) + 360) % 360;

function toDate(value) {
  if (value == null) return new Date();
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) throw new TypeError(`dither-moon: not a valid date: ${value}`);
  return d;
}

/** Julian centuries since J2000.0 */
function centuries(ms) {
  return (ms / DAY_MS + 2440587.5 - 2451545.0) / 36525;
}

function positions(T) {
  // Sun
  const M = 357.5291092 + 35999.0502909 * T; // mean anomaly
  const L0 = 280.46646 + 36000.76983 * T; // mean longitude
  const C =
    (1.914602 - 0.004817 * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
  const sunLon = wrap360(L0 + C);
  const sunKm = (1.000140 - 0.016708 * cos(M) - 0.000141 * cos(2 * M)) * AU_KM;

  // Moon
  const Lm = 218.3164477 + 481267.88123421 * T; // mean longitude
  const D = 297.8501921 + 445267.1114034 * T; // mean elongation
  const Mm = 134.9633964 + 477198.8675055 * T; // mean anomaly
  const F = 93.272095 + 483202.0175233 * T; // argument of latitude
  const E = 1 - 0.002516 * T; // Earth's orbit eccentricity factor

  const moonLon = wrap360(
    Lm +
      6.288774 * sin(Mm) +
      1.274027 * sin(2 * D - Mm) +
      0.658314 * sin(2 * D) +
      0.213618 * sin(2 * Mm) -
      0.186116 * E * sin(M) -
      0.114332 * sin(2 * F) +
      0.058793 * sin(2 * D - 2 * Mm) +
      0.057066 * E * sin(2 * D - M - Mm) +
      0.053322 * sin(2 * D + Mm) +
      0.045758 * E * sin(2 * D - M) -
      0.040923 * E * sin(M - Mm) -
      0.03472 * sin(D) -
      0.030383 * E * sin(M + Mm),
  );
  const moonLat =
    5.128122 * sin(F) +
    0.280602 * sin(Mm + F) +
    0.277693 * sin(Mm - F) +
    0.173237 * sin(2 * D - F) +
    0.055413 * sin(2 * D - Mm + F) +
    0.046271 * sin(2 * D - Mm - F);
  const moonKm =
    385000.56 - 20905.355 * cos(Mm) - 3699.111 * cos(2 * D - Mm) - 2955.968 * cos(2 * D) - 569.925 * cos(2 * Mm);

  return { sunLon, sunKm, moonLon, moonLat, moonKm };
}

/**
 * New, first quarter, full and last quarter are moments, so their names only
 * apply within about a day of them; the four in-between names cover the rest.
 */
const MAIN_PHASE_WINDOW = 1 / SYNODIC_MONTH; // ±1 day, as a fraction of the cycle
function phaseIndexOf(cycle) {
  const near = (at) => Math.abs(((((cycle - at + 0.5) % 1) + 1) % 1) - 0.5) < MAIN_PHASE_WINDOW;
  if (near(0)) return 0;
  if (near(0.25)) return 2;
  if (near(0.5)) return 4;
  if (near(0.75)) return 6;
  return cycle < 0.25 ? 1 : cycle < 0.5 ? 3 : cycle < 0.75 ? 5 : 7;
}

/** Where the Moon is in its cycle at a moment: 0 = new, 0.5 = full. */
function cycleAt(ms) {
  const p = positions(centuries(ms));
  return wrap360(p.moonLon - p.sunLon) / 360;
}

/**
 * The Moon's phase at a moment (default: now).
 * @param {Date | string | number} [date]
 */
export function moonPhase(date) {
  const d = toDate(date);
  const p = positions(centuries(d.getTime()));
  const separation = wrap360(p.moonLon - p.sunLon);
  // elongation from the Sun, then the Sun–Moon–Earth phase angle
  const psi = Math.acos(Math.min(1, Math.max(-1, cos(p.moonLat) * cos(separation))));
  const phaseAngle = Math.atan2(p.sunKm * Math.sin(psi), p.moonKm - p.sunKm * Math.cos(psi));
  const cycle = separation / 360;
  const phaseIndex = phaseIndexOf(cycle);
  return {
    date: d,
    /** 0 = new, 0.25 = first quarter, 0.5 = full, 0.75 = last quarter */
    cycle,
    /** fraction of the visible disc that is lit, 0 to 1 */
    illumination: (1 + Math.cos(phaseAngle)) / 2,
    /** Sun–Moon–Earth angle in degrees: 180 at new moon, 0 at full */
    phaseAngle: phaseAngle / DEG,
    phaseIndex,
    phaseName: PHASE_NAMES[phaseIndex],
    waxing: cycle < 0.5,
    /** approximate days since the last new moon */
    age: cycle * SYNODIC_MONTH,
    distanceKm: p.moonKm,
  };
}

/**
 * The next moment the Moon reaches a point in its cycle
 * (0 = new, 0.25 = first quarter, 0.5 = full, 0.75 = last quarter).
 * @param {number} cycle
 * @param {Date | string | number} [after]
 */
export function nextPhase(cycle, after) {
  const start = toDate(after).getTime();
  const target = ((cycle % 1) + 1) % 1;
  let t = start + (((target - cycleAt(start)) % 1) + 1) % 1 * SYNODIC_MONTH * DAY_MS;
  for (let i = 0; i < 12; i++) {
    const off = ((((target - cycleAt(t)) % 1) + 1.5) % 1) - 0.5; // shortest way round, -0.5..0.5
    const step = off * SYNODIC_MONTH * DAY_MS;
    t += step;
    if (Math.abs(step) < 1000) break;
  }
  return new Date(t);
}

/** @param {Date | string | number} [after] */
export const nextFullMoon = (after) => nextPhase(0.5, after);
/** @param {Date | string | number} [after] */
export const nextNewMoon = (after) => nextPhase(0, after);

// ---- moonrise and moonset

/** Days since J2000.0 */
const daysJ2000 = (ms) => ms / DAY_MS + 2440587.5 - 2451545.0;

/**
 * How high the Moon's upper edge is over the horizon, in degrees, seen from a place at a
 * moment, counting the air's bending of light (34′) and the Moon's size and parallax.
 */
function moonHeight(ms, lat, lon) {
  const T = centuries(ms);
  const p = positions(T);
  const eps = 23.439291 - 0.0130042 * T; // tilt of Earth's axis
  // ecliptic to equatorial
  const ra = Math.atan2(sin(p.moonLon) * cos(eps) - Math.tan(p.moonLat * DEG) * sin(eps), cos(p.moonLon)) / DEG;
  const dec = Math.asin(sin(p.moonLat) * cos(eps) + cos(p.moonLat) * sin(eps) * sin(p.moonLon)) / DEG;
  const sidereal = wrap360(280.46061837 + 360.98564736629 * daysJ2000(ms) + lon);
  const hourAngle = sidereal - ra;
  const alt = Math.asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(hourAngle)) / DEG;
  const parallax = Math.asin(6378.14 / p.moonKm) / DEG;
  const radius = 0.2725 * parallax; // the Moon's apparent radius
  // the standard rise/set altitude: parallax lowers the Moon, refraction and its upper edge raise it
  return alt - parallax * Math.cos(alt * DEG) + radius + 34 / 60;
}

/**
 * When the Moon rises and sets on the day of `date` (midnight to midnight in this device's
 * time zone; a "YYYY-MM-DD" string is that day there), seen from a place. Within a couple of
 * minutes of the almanacs.
 * @param {Date | string | number | null} date default: today
 * @param {number} latitude degrees, north positive
 * @param {number} longitude degrees, east positive
 * @returns {{ rise: Date | null, set: Date | null, alwaysUp: boolean, alwaysDown: boolean }}
 */
export function moonTimes(date, latitude, longitude) {
  const lat = Number(latitude), lon = Number(longitude);
  if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) {
    throw new RangeError(`dither-moon: not a place on Earth: ${latitude}, ${longitude}`);
  }
  // "2026-12-24" means that day where the device is (JavaScript would read it as UTC midnight,
  // which is the day before anywhere west of Greenwich)
  const ymd = typeof date === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const day = ymd ? new Date(+ymd[1], +ymd[2] - 1, +ymd[3]) : toDate(date);
  if (ymd && (day.getMonth() !== +ymd[2] - 1 || day.getDate() !== +ymd[3])) throw new TypeError(`dither-moon: not a valid date: ${date}`);
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime(); // 23 or 25 hours when the clocks change
  const h = (t) => moonHeight(t, lat, lon);
  const STEP = 10 * 60_000; // the Moon can't rise and set within ten minutes
  let rise = null, set = null;
  let t0 = start, h0 = h(t0);
  const up = h0 > 0;
  let everUp = up;
  while (t0 < end && (!rise || !set)) {
    const t1 = Math.min(t0 + STEP, end), h1 = h(t1);
    if (h1 > 0) everUp = true;
    if ((h0 <= 0) !== (h1 <= 0)) {
      // halve the step until it's within a second
      let a = t0, b = t1, ha = h0;
      while (b - a > 1000) {
        const m = (a + b) / 2, hm = h(m);
        if ((ha <= 0) === (hm <= 0)) [a, ha] = [m, hm];
        else b = m;
      }
      const at = new Date(Math.round((a + b) / 2));
      if (h0 <= 0 && !rise) rise = at;
      else if (h0 > 0 && !set) set = at;
    }
    t0 = t1;
    h0 = h1;
  }
  return { rise, set, alwaysUp: !rise && !set && up, alwaysDown: !rise && !set && !everUp };
}
