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
