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
