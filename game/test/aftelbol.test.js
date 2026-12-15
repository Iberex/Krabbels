import { test } from "node:test";
import assert from "node:assert/strict";
import { AFTEL, aftelSchaal, aftelCijfers } from "../src/aftelbol.js";

test("het aftellen is 3, 2, 1, 0 met 0,8 s per cijfer (zoals Senne)", () => {
  assert.deepEqual(aftelCijfers(), [3, 2, 1, 0]);
  assert.equal(AFTEL.stap, 800);
});

test("elk cijfer popt op, veert even na en krimpt weg op het einde", () => {
  assert.equal(aftelSchaal(0), 0);
  assert.ok(aftelSchaal(0.2) > 1.05, "veert voorbij 1");
  assert.ok(Math.abs(aftelSchaal(0.5) - 1) < 0.03, "staat stil op 1");
  assert.equal(aftelSchaal(0.8), 0);
});
