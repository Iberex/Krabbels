import { test } from "node:test";
import assert from "node:assert/strict";
import { maakStilteWacht, STIL_NA } from "../Ipad/src/stilte.js";

test("zolang de server iets laat horen is de verbinding in orde", () => {
  const wacht = maakStilteWacht();
  wacht.gehoord(1000);
  assert.equal(wacht.isStil(1000 + STIL_NA - 1), false);
});

test("blijft het stil, dan is de verbinding dood (ook al zegt de browser OPEN)", () => {
  const wacht = maakStilteWacht();
  wacht.gehoord(1000);
  assert.equal(wacht.isStil(1000 + STIL_NA), true);
});

test("een verse verbinding krijgt de tijd om iets te horen", () => {
  const wacht = maakStilteWacht();
  wacht.gehoord(50000);
  assert.equal(wacht.isStil(50000 + 100), false);
});

test("de stiltegrens is groter dan de hartslag van de server (3 s)", () => {
  assert.ok(STIL_NA >= 6000);
});

test("een vastgelopen pagina (level laden) denkt niet dat de server weg is", () => {
  const wacht = maakStilteWacht();
  wacht.gehoord(1000);
  wacht.isStil(2000);
  // de hoofdthread stond 12 s vast: de berichten van de server staan nog in de wachtrij
  assert.equal(wacht.isStil(14000), false);
  // daarna telt echte stilte weer
  let stil = false;
  for (let nu = 15000; nu <= 14000 + STIL_NA; nu += 1000) stil = wacht.isStil(nu);
  assert.equal(stil, true);
});
