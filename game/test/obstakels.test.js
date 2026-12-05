import { test } from "node:test";
import assert from "node:assert/strict";
import { brugHoek, gebaarGelukt } from "../src/levels/obstakels.js";
import { gebaren } from "../src/beweging/gebaren.js";

test("een vlakke brug heeft een hoek van 0°", () => {
  assert.equal(brugHoek({ links: 0, rechts: 100, van: 300, naar: 300 }), 0);
});

test("een brug die stijgt, heeft een positieve hoek", () => {
  assert.equal(brugHoek({ links: 0, rechts: 100, van: 300, naar: 200 }), 45);
});

test("de ladder moet je even vasthouden", () => {
  gebaren.ladder = true;
  const ladder = { soort: "ladder" };
  assert.equal(gebaarGelukt(ladder, 1000), false);
  assert.equal(gebaarGelukt(ladder, 1250), true);
});
