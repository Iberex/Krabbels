import { test } from "node:test";
import assert from "node:assert/strict";
import { maakVasthouder } from "../src/beweging/vasthouden.js";

const iemand = { gewrichten: {} };

test("een speler die even wegvalt blijft staan", () => {
  const houd = maakVasthouder(2, 600);
  houd([iemand, null], 0);
  const [speler] = houd([null, null], 300);
  assert.equal(speler.speler, iemand);
  assert.equal(speler.vers, false);
});

test("een speler die echt weg is verdwijnt na de wachttijd", () => {
  const houd = maakVasthouder(2, 600);
  houd([iemand, null], 0);
  const [speler] = houd([null, null], 700);
  assert.equal(speler.speler, null);
  assert.equal(speler.vers, true);
});

test("terugkomen na een korte val gaat verder met het nieuwe beeld", () => {
  const houd = maakVasthouder(2, 600);
  const later = { gewrichten: {} };
  houd([iemand, null], 0);
  houd([null, null], 200);
  const [speler] = houd([later, null], 400);
  assert.equal(speler.speler, later);
  assert.equal(speler.vers, true);
});

test("na de wachttijd begint het wachten niet opnieuw", () => {
  const houd = maakVasthouder(2, 600);
  houd([iemand, null], 0);
  houd([null, null], 700);
  const [speler] = houd([null, null], 750);
  assert.equal(speler.speler, null);
});

test("de spelers worden elk apart vastgehouden", () => {
  const houd = maakVasthouder(2, 600);
  const twee = { gewrichten: {} };
  houd([iemand, twee], 0);
  const [een, ander] = houd([iemand, null], 300);
  assert.equal(een.vers, true);
  assert.equal(ander.speler, twee);
});
