import { test } from "node:test";
import assert from "node:assert/strict";
import { silhouetSpelers, kiesSpeler } from "../src/silhouet/spelers.js";

const IEMAND = { gewrichten: {} };

test("met twee tekeningen krijgt elke speler een eigen silhouet", () => {
  assert.deepEqual(silhouetSpelers(2), [0, 1]);
});

test("met één tekening of geen is er één silhouet zonder vaste speler", () => {
  assert.deepEqual(silhouetSpelers(1), [null]);
  assert.deepEqual(silhouetSpelers(0), [null]);
});

test("een alleenspeler wordt aan beide kanten gevolgd", () => {
  assert.equal(kiesSpeler([IEMAND, null], null), 0);
  assert.equal(kiesSpeler([null, IEMAND], null), 1);
});

test("een vaste speler neemt de ander niet over", () => {
  assert.equal(kiesSpeler([null, IEMAND], 0), 0);
});
