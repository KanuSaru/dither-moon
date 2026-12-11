// Plain-language lines about the Moon at a moment, for the optional caption.

import { moonPhase, moonTimes, nextFullMoon } from "./phase.js";

const TEXT = {
  en: {
    phases: [
      "New moon",
      "Waxing crescent",
      "First quarter",
      "Waxing gibbous",
      "Full moon",
      "Waning gibbous",
      "Last quarter",
      "Waning crescent",
    ],
    lit: (n) => `${n}% lit`,
    fullNow: "Full moon now",
    fullTonight: "Full moon tonight",
    fullTomorrow: "Full moon tomorrow",
    fullIn: (n) => `Full moon in ${n} days`,
    rises: (t) => `Rises ${t}`,
    sets: (t) => `Sets ${t}`,
    then: (a, b) => `${a} · ${b.charAt(0).toLowerCase()}${b.slice(1)}`,
    alwaysUp: "Up all day",
    alwaysDown: "Below the horizon all day",
  },
  es: {
    phases: [
      "Luna nueva",
      "Luna creciente",
      "Cuarto creciente",
      "Gibosa creciente",
      "Luna llena",
      "Gibosa menguante",
      "Cuarto menguante",
      "Luna menguante",
    ],
    lit: (n) => `${n}% iluminada`,
    fullNow: "Luna llena ahora",
    fullTonight: "Luna llena esta noche",
    fullTomorrow: "Luna llena mañana",
    fullIn: (n) => `Luna llena en ${n} días`,
    rises: (t) => `Sale ${t}`,
    sets: (t) => `Se pone ${t}`,
    then: (a, b) => `${a} · ${b.charAt(0).toLowerCase()}${b.slice(1)}`,
    alwaysUp: "Visible todo el día",
    alwaysDown: "Bajo el horizonte todo el día",
  },
};

/** Languages the caption speaks. */
export const INFO_LANGUAGES = Object.keys(TEXT);

/**
 * Short lines describing the Moon: phase, how much is lit, next full moon, and with a
 * place, when it rises and sets that day.
 * @param {Date | string | number} [date] default: now
 * @param {string} [lang] "en" (default) or "es"; "es-CO" etc. also work
 * @param {{ latitude: number, longitude: number }} [place]
 */
export function moonInfo(date, lang = "en", place) {
  const asGiven = date;
  const d = date == null ? new Date() : new Date(date);
  const t = TEXT[String(lang).slice(0, 2).toLowerCase()] ?? TEXT.en;
  const p = moonPhase(d);
  const days = (nextFullMoon(d).getTime() - d.getTime()) / 86_400_000;
  let next;
  if (p.illumination > 0.995 || days > 29.2) next = t.fullNow;
  else if (days < 1) next = t.fullTonight;
  else if (days < 1.5) next = t.fullTomorrow;
  else next = t.fullIn(Math.round(days));
  const out = { phase: t.phases[p.phaseIndex], lit: t.lit(Math.round(p.illumination * 100)), next };
  if (place) out.times = timesLine(asGiven ?? d, t, lang, place);
  return out;
}

function timesLine(d, t, lang, { latitude, longitude }) {
  const m = moonTimes(d, latitude, longitude);
  if (m.alwaysUp) return t.alwaysUp;
  if (m.alwaysDown) return t.alwaysDown;
  const clock = (x) => {
    try {
      return x.toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
    } catch {
      return x.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" }); // a language tag the browser can't read
    }
  };
  // in the order they happen
  const parts = [m.rise && [m.rise, t.rises(clock(m.rise))], m.set && [m.set, t.sets(clock(m.set))]].filter(Boolean).sort((a, b) => a[0] - b[0]);
  return parts.length === 2 ? t.then(parts[0][1], parts[1][1]) : parts[0][1];
}
