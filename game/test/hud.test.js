import { test } from "node:test";
import assert from "node:assert/strict";
import {
  tijdTekst,
  taartPad,
  minuutDeel,
  staatVan,
  recordVan,
} from "../src/hud.js";

test("tijd als m:ss", () => {
  assert.equal(tijdTekst(0), "0:00");
  assert.equal(tijdTekst(42_999), "0:42");
  assert.equal(tijdTekst(233_000), "3:53");
  assert.equal(tijdTekst(-5), "0:00");
});

test("taartpunt = seconden van de lopende minuut", () => {
  assert.equal(minuutDeel(0), 0);
  assert.equal(minuutDeel(42_000), 0.7);
  assert.equal(minuutDeel(61_000), 1 / 60);
});

test("taartpad: leeg, half, vol", () => {
  assert.equal(taartPad(0), "");
  const half = taartPad(0.5, { cx: 0, cy: 0, r: 10 });
  assert.match(half, /^M0 0V-10A10 10 0 0 1 0\.000 10\.000Z$/);
  assert.match(taartPad(0.75, { cx: 0, cy: 0, r: 10 }), /A10 10 0 1 1 -10\.000/);
  assert.match(taartPad(1), /^M.*A.*A.*Z$/);
});

test("levelbalk: gehaald, nu, open", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((bol) => staatVan(bol, 3)),
    ["gehaald", "gehaald", "nu", "open", "open"],
  );
});

test("record: de snelste tijd van het scorebord", () => {
  assert.equal(recordVan(null), null);
  assert.equal(recordVan({ top: [] }), null);
  assert.equal(recordVan({ top: [{ tijd: 150_000 }, { tijd: 200_000 }] }), 150_000);
  assert.equal(recordVan({ top: [{ tijd: 0 }] }), null);
});
