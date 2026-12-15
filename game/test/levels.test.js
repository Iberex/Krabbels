import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LEVELS,
  TUTORIAL,
  EERSTE,
  pagina,
  gatenVan,
  kiesSpelers,
  samenSpelen,
} from "../src/levels/levels.js";

test("de tutorial komt voor level 1", () => {
  assert.equal(EERSTE, 1 - TUTORIAL.length);
  assert.equal(pagina(EERSTE), TUTORIAL[0]);
  assert.equal(pagina(0), TUTORIAL[TUTORIAL.length - 1]);
  assert.equal(pagina(1), LEVELS[0]);
  assert.equal(pagina(LEVELS.length), LEVELS[LEVELS.length - 1]);
});

test("alleen speel je level 4 met twee gaten, samen met de lange samenwerkbrug", () => {
  kiesSpelers(1);
  assert.equal(LEVELS[3].samenbrug, undefined);
  assert.equal(gatenVan(LEVELS[3]).length, 2);
  assert.equal(samenSpelen(), false);
  kiesSpelers(2);
  assert.equal(LEVELS[3].samenbrug, true);
  assert.equal(gatenVan(LEVELS[3]).length, 1);
  assert.equal(samenSpelen(), true);
});

function introTelling() {
  const tel = { walls: 0, ceilings: 0, ladders: 0, brug: 0, omhoog: 0, omlaag: 0, samenbrug: 0 };
  for (const pagina of TUTORIAL) {
    for (const soort of ["walls", "ceilings", "ladders"]) tel[soort] += pagina[soort]?.length ?? 0;
    for (const gat of gatenVan(pagina)) {
      if (pagina.samenbrug) tel.samenbrug += 1;
      else if (gat.van === gat.naar) tel.brug += 1;
      else if (gat.naar < gat.van) tel.omhoog += 1;
      else tel.omlaag += 1;
    }
  }
  return tel;
}

test("alleen leert het intro elk obstakel precies één keer", () => {
  kiesSpelers(1);
  assert.deepEqual(introTelling(), { walls: 1, ceilings: 1, ladders: 1, brug: 1, omhoog: 1, omlaag: 1, samenbrug: 0 });
});

test("met twee spelers begint het intro met één lange samenbrug", () => {
  kiesSpelers(2);
  assert.equal(TUTORIAL[0].samenbrug, true);
  assert.deepEqual(introTelling(), { walls: 1, ceilings: 1, ladders: 1, brug: 0, omhoog: 0, omlaag: 1, samenbrug: 1 });
  kiesSpelers(1);
});
