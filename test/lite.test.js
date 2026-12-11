// dist/dither-moon.lite.js: the script-tag build without NASA's map. It's a third of the
// size, and its default surface is the procedural moon, with no warning about a missing map.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fakeCanvas, tick } from "./dom.js";

const read = (f) => fs.readFileSync(new URL(`../dist/${f}`, import.meta.url), "utf8");

test("the lite build leaves the map out and draws the procedural moon in its place", async () => {
  const full = read("dither-moon.js");
  const lite = read("dither-moon.lite.js");
  assert.match(full, /data:image\/jpeg/, "the full build carries the map");
  assert.doesNotMatch(lite, /data:image/, "the lite one doesn't");
  assert.ok(lite.length < full.length / 2, `${lite.length} bytes against ${full.length}`);

  fakeCanvas();
  const warnings = [];
  const warn = console.warn;
  console.warn = (...a) => warnings.push(a.join(" "));
  try {
    new Function(lite)(); // what a <script src> does
    assert.ok(window.DitherMoon && customElements.get("dither-moon"), "registers the tag and window.DitherMoon");
    document.body.innerHTML = `<dither-moon date="2026-12-24T12:00:00Z" info></dither-moon>`; // surface defaults to nasa
    const el = document.querySelector("dither-moon");
    await tick(50);
    assert.ok(el.shadowRoot.querySelector("canvas"), "draws");
    assert.deepEqual(warnings, [], "no warning about a missing map");
    el.remove();
  } finally {
    console.warn = warn;
  }
});
