import { test } from "node:test";
import assert from "node:assert/strict";
import { maakStartWacht } from "../Ipad/src/startwacht.js";

test("Start lukt meteen: niets bij te sturen", () => {
  const w = maakStartWacht();
  w.verstuurd(true, 0);
  assert.equal(w.naVerbinden(100), false);
});

test("Start viel weg (verbinding even weg): bij het opnieuw verbinden alsnog sturen, één keer", () => {
  const w = maakStartWacht();
  w.verstuurd(false, 0);
  assert.equal(w.naVerbinden(2500), true);
  assert.equal(w.naVerbinden(2600), false);
});

test("te lang geleden: niet meer sturen (het kind is al verder)", () => {
  const w = maakStartWacht();
  w.verstuurd(false, 0);
  assert.equal(w.naVerbinden(6000), false);
});
