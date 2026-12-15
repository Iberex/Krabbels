import { test } from "node:test";
import assert from "node:assert/strict";
import {
  brugHoek,
  houdtVast,
  vulLijn,
  verdeelBeurten,
  gebaarGelukt,
  zetVasteSpeler,
  ALLEEN,
} from "../src/levels/obstakels.js";
import { gebaren } from "../src/beweging/gebaren.js";

test("een vlakke brug heeft een hoek van 0°", () => {
  assert.equal(brugHoek({ links: 0, rechts: 100, van: 300, naar: 300 }), 0);
});

test("een brug die stijgt, heeft een positieve hoek", () => {
  assert.equal(brugHoek({ links: 0, rechts: 100, van: 300, naar: 200 }), 45);
});

test("de ladderhouding telt als vasthouden", () => {
  gebaren[0].ladder = true;
  assert.equal(houdtVast({ soort: "ladder", speler: 0 }), true);
  gebaren[0].ladder = false;
  assert.equal(houdtVast({ soort: "ladder", speler: 0 }), false);
});

test("vasthouden vult de lijn", () => {
  assert.equal(vulLijn(0, true, 100), 100);
});

test("loslaten maakt de lijn trager weer leeg, tot nul", () => {
  assert.equal(vulLijn(100, false, 100), 40);
  assert.equal(vulLijn(40, false, 100), 0);
});

test("deel 1 is voor speler 1, deel 2 voor speler 2", () => {
  const obstakels = [{ level: 1 }, { level: 1 }, { level: 2 }, { level: 2 }];
  verdeelBeurten(obstakels);
  assert.deepEqual(obstakels.map((o) => o.speler), [0, 1, 0, 1]);
});

test("de ladder van speler 2 telt niet voor speler 1", () => {
  gebaren[1].ladder = true;
  assert.equal(houdtVast({ soort: "ladder", speler: 0 }), false);
  assert.equal(houdtVast({ soort: "ladder", speler: 1 }), true);
  gebaren[1].ladder = false;
});

test("alleen spelen: elk obstakel luistert naar wie er staat, links of rechts", () => {
  const obstakels = [
    { soort: "ladder", level: 1 },
    { soort: "ladder", level: 1 },
  ];
  verdeelBeurten(obstakels, 1);
  for (const s of [0, 1]) {
    gebaren[s].ladder = true;
    assert.deepEqual(obstakels.map((o) => houdtVast(o)), [true, true]);
    gebaren[s].ladder = false;
  }
  assert.equal(houdtVast(obstakels[0]), false);
});

test("alleen spelen: bukken van een van beide kanten telt", () => {
  const obstakels = [{ soort: "plafond", level: 1 }];
  verdeelBeurten(obstakels, 1);
  gebaren[1].bukt = true;
  assert.equal(gebaarGelukt(obstakels[0], 0), true);
  gebaren[1].bukt = false;
  assert.equal(gebaarGelukt(obstakels[0], 0), false);
});

test("de samenwerkbrug is van beide spelers samen", () => {
  const obstakels = [{ level: 3 }, { level: 4, soort: "samenbrug" }, { level: 5 }, { level: 5 }];
  verdeelBeurten(obstakels);
  assert.deepEqual(obstakels.map((o) => o.speler), [0, "samen", 0, 1]);
});

test("met één speler is ook de samenwerkbrug voor die ene speler", () => {
  const obstakels = [{ level: 4, soort: "samenbrug" }];
  verdeelBeurten(obstakels, 1);
  assert.equal(obstakels[0].speler, "alleen");
});

test("alleen: na de handvraag telt enkel nog wie zijn hand opstak, tot die weg is", () => {
  const ladder = { soort: "ladder", speler: ALLEEN };
  gebaren[0].normaal = 100;
  gebaren[1].ladder = true;
  zetVasteSpeler(0);
  assert.equal(houdtVast(ladder), false, "iemand anders in beeld telt niet mee");
  gebaren[0].normaal = null;
  assert.equal(houdtVast(ladder), true, "de vaste speler is weg: iedereen telt weer");
  zetVasteSpeler(null);
  gebaren[0].normaal = 100;
  assert.equal(houdtVast(ladder), true);
  gebaren[0].normaal = null;
  gebaren[1].ladder = false;
});
