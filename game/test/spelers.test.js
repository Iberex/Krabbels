import { test } from "node:test";
import assert from "node:assert/strict";
import {
  silhouetSpelers,
  kiesSpeler,
  spelerVan,
  alsGetal,
  SPELERS,
} from "../src/silhouet/spelers.js";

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

test("de twee spelers hebben elk een eigen kleur", () => {
  assert.notEqual(SPELERS[0].kleur, SPELERS[1].kleur);
  assert.notEqual(SPELERS[0].nummer, SPELERS[1].nummer);
});

test("speler 1 houdt het blauw van het oude silhouet", () => {
  assert.equal(spelerVan(0).kleur, "#5398ff");
  assert.equal(spelerVan(1).kleur, SPELERS[1].kleur);
});

test("een alleenspeler krijgt de kleur van speler 1", () => {
  assert.equal(spelerVan(null), SPELERS[0]);
});

test("een kleur wordt een getal voor Phaser", () => {
  assert.equal(alsGetal("#ff7a45"), 0xff7a45);
});
