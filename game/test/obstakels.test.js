import { test } from "node:test";
import assert from "node:assert/strict";
import { brugHoek, houdtVast, vulLijn } from "../src/levels/obstakels.js";
import { gebaren } from "../src/beweging/gebaren.js";

test("een vlakke brug heeft een hoek van 0°", () => {
  assert.equal(brugHoek({ links: 0, rechts: 100, van: 300, naar: 300 }), 0);
});

test("een brug die stijgt, heeft een positieve hoek", () => {
  assert.equal(brugHoek({ links: 0, rechts: 100, van: 300, naar: 200 }), 45);
});

test("de ladderhouding telt als vasthouden", () => {
  gebaren[0].ladder = true;
  assert.equal(houdtVast({ soort: "ladder" }), true);
  gebaren[0].ladder = false;
  assert.equal(houdtVast({ soort: "ladder" }), false);
});

test("vasthouden vult de lijn", () => {
  assert.equal(vulLijn(0, true, 100), 100);
});

test("loslaten maakt de lijn trager weer leeg, tot nul", () => {
  assert.equal(vulLijn(100, false, 100), 40);
  assert.equal(vulLijn(40, false, 100), 0);
});
