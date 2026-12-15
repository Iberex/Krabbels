import { test } from "node:test";
import assert from "node:assert/strict";
import {
  tijdTekst,
  taartPad,
  minuutDeel,
  isNieuwRecord,
  staatVan,
  leesRecord,
  bewaarRecord,
  RECORD_SLEUTEL,
} from "../src/hud.js";

const nepOpslag = () => {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
  };
};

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

test("record: enkel sneller wordt bewaard", () => {
  const opslag = nepOpslag();
  assert.equal(leesRecord(opslag), null);
  assert.equal(bewaarRecord(200_000, opslag), true);
  assert.equal(bewaarRecord(250_000, opslag), false);
  assert.equal(leesRecord(opslag), 200_000);
  assert.equal(bewaarRecord(150_000, opslag), true);
  assert.equal(opslag.getItem(RECORD_SLEUTEL), "150000");
  assert.equal(isNieuwRecord(0, null), false);
  assert.equal(isNieuwRecord(NaN, null), false);
});
