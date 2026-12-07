import { test } from "node:test";
import assert from "node:assert/strict";
import { LEVELS, TUTORIAL, EERSTE, pagina } from "../src/levels/levels.js";

test("de tutorial komt voor level 1", () => {
  assert.equal(EERSTE, 1 - TUTORIAL.length);
  assert.equal(pagina(EERSTE), TUTORIAL[0]);
  assert.equal(pagina(0), TUTORIAL[TUTORIAL.length - 1]);
  assert.equal(pagina(1), LEVELS[0]);
  assert.equal(pagina(LEVELS.length), LEVELS[LEVELS.length - 1]);
});
