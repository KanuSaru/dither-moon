// The tag and the React component on a stand-in page: they mount, follow changes and clean up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeCanvas, tick } from "./dom.js";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { defineDitherMoon, moonInfo, createMoon } from "../src/index.js";
import { DitherMoon } from "../src/react.js";

fakeCanvas();
defineDitherMoon();
const DATE = "2026-12-24T12:00:00Z";

test("<dither-moon> draws, shows the caption, follows the language and cleans up", async () => {
  document.body.innerHTML = `<dither-moon surface="procedural" date="${DATE}" info></dither-moon>`;
  const el = document.querySelector("dither-moon");
  await tick(20);
  assert.ok(el.shadowRoot.querySelector("canvas"), "draws on a canvas");
  const info = el.shadowRoot.querySelector("[part=info]");
  assert.equal(info.hidden, false);
  assert.equal(info.children[0].textContent, moonInfo(DATE, "en").phase);
  assert.equal(el.phase.date.toISOString(), new Date(DATE).toISOString(), "shows the date it was given");

  el.setAttribute("lang", "es");
  assert.equal(info.children[0].textContent, moonInfo(DATE, "es").phase, "the caption follows lang");
  el.removeAttribute("info");
  assert.equal(info.hidden, true);

  el.remove();
  assert.equal(el.moon, null, "removing it stops the moon");
});

test("<dither-moon> goes back to the default when an attribute is removed", async () => {
  document.body.innerHTML = `<dither-moon surface="procedural" date="${DATE}" seed="7" stars="2" drift="spin"></dither-moon>`;
  const el = document.querySelector("dither-moon");
  await tick(20);
  let sent = {}; // what the element has told the moon since now, added up
  const update = el.moon.update;
  el.moon.update = (o) => update((sent = { ...sent, ...o }, o));
  for (const a of ["seed", "stars", "drift"]) el.removeAttribute(a);
  assert.equal(sent.seed, 0);
  assert.equal(sent.stars, 1);
  assert.equal(sent.drift, "sway");
  assert.equal(sent.surface, "procedural", "the attributes still set are kept");

  sent = {};
  el.moon.update({ relief: 3 }); // set from script, not by an attribute
  sent = {};
  el.setAttribute("speed", "2");
  assert.equal("relief" in sent, false, "an option set from script survives other attribute changes");
  el.remove();
});

test("<DitherMoon> renders the caption, updates with its props and unmounts cleanly", async () => {
  const box = document.createElement("div");
  document.body.append(box);
  const root = createRoot(box);
  await act(() => root.render(createElement(DitherMoon, { surface: "procedural", date: DATE, info: true, lang: "es" })));
  assert.ok(box.querySelector("canvas"));
  assert.equal(box.querySelector(".dither-moon-phase").textContent, moonInfo(DATE, "es").phase);

  await act(() => root.render(createElement(DitherMoon, { surface: "procedural", date: DATE, info: true, lang: "en" })));
  assert.equal(box.querySelector(".dither-moon-phase").textContent, moonInfo(DATE, "en").phase);

  await act(() => root.render(createElement(DitherMoon, { surface: "procedural", date: DATE })));
  assert.equal(box.querySelector(".dither-moon-info"), null, "no caption without info");

  await act(() => root.unmount());
  assert.equal(box.innerHTML, "");
});

test("createMoon takes updates and can be destroyed", async () => {
  const canvas = document.createElement("canvas");
  document.body.append(canvas);
  const moon = createMoon(canvas, { surface: "procedural", date: new Date(DATE) });
  moon.update({ date: new Date("2027-01-01T00:00:00Z"), hemisphere: "south" });
  assert.equal(moon.phase.date.toISOString(), "2027-01-01T00:00:00.000Z");
  moon.destroy();
  canvas.remove();
});

test("with latitude and longitude, the caption says when it rises and sets", async () => {
  const place = { latitude: 4.71, longitude: -74.07 };
  document.body.innerHTML = `<dither-moon surface="procedural" date="${DATE}" info latitude="4.71" longitude="-74.07"></dither-moon>`;
  const el = document.querySelector("dither-moon");
  await tick(20);
  const line = () => el.shadowRoot.querySelector("[part=info]").children[3];
  assert.equal(line().textContent, moonInfo(DATE, "en", place).times);
  assert.match(line().textContent, /^(Rises|Sets) /);
  el.setAttribute("latitude", "north");
  assert.equal(line().textContent, "", "not a place: no line");
  el.remove();

  const box = document.createElement("div");
  document.body.append(box);
  const root = createRoot(box);
  await act(() => root.render(createElement(DitherMoon, { surface: "procedural", date: DATE, info: true, ...place })));
  assert.equal(box.querySelector(".dither-moon-times").textContent, moonInfo(DATE, "en", place).times);
  await act(() => root.render(createElement(DitherMoon, { surface: "procedural", date: DATE, info: true })));
  assert.equal(box.querySelector(".dither-moon-times"), null);
  await act(() => root.unmount());
  box.remove();
});
