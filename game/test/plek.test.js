import { test } from "node:test";
import assert from "node:assert/strict";
import { klemPlekken, RAND, TUSSEN } from "../src/silhouet/plek.js";

test("solo: een silhouet links buiten beeld schuift het beeld in", () => {
  assert.deepEqual(klemPlekken([-28], 0, 800), [RAND]);
});

test("solo: rechts buiten beeld schuift ook terug", () => {
  assert.deepEqual(klemPlekken([790], 0, 800), [800 - RAND]);
});

test("solo: in beeld blijft het waar het is", () => {
  assert.deepEqual(klemPlekken([300], 0, 800), [300]);
});

test("met twee: speler 1 blijft links van speler 2, zonder overlap", () => {
  const [een, twee] = klemPlekken([-33, 147], 0, 800);
  assert.equal(een, RAND);
  assert.ok(twee - een >= TUSSEN);
});

test("met twee aan de linkerrand: speler 2 wordt mee opzij geduwd", () => {
  const [een, twee] = klemPlekken([-60, 40], 0, 800);
  assert.equal(een, RAND);
  assert.equal(twee, RAND + TUSSEN);
});

test("met twee aan de rechterrand: speler 1 wijkt naar links", () => {
  const [een, twee] = klemPlekken([760, 790], 0, 800);
  assert.equal(twee, 800 - RAND);
  assert.equal(een, 800 - RAND - TUSSEN);
});

test("werkt met de randen van een latere pagina", () => {
  assert.deepEqual(klemPlekken([1580, 1800], 1600, 2400), [1600 + RAND, 1800]);
});
