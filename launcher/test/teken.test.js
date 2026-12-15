import { test } from "node:test";
import assert from "node:assert/strict";
import {
  naarBeeld,
  naarScherm,
  binnen,
  vormOnder,
  voegToeAanPad,
  kopie,
  kopieDiepte,
  orden,
  netteDiepte,
  legeDiepte,
  meter,
  dieptebereik,
  dichtsteBij,
} from "../teken.js";

const VAK = { left: 100, top: 50, width: 800, height: 450 };
const VIERKANT = [
  [0.2, 0.2],
  [0.4, 0.2],
  [0.4, 0.4],
  [0.2, 0.4],
];

test("een klik op het beeld wordt een punt tussen 0 en 1", () => {
  assert.deepEqual(naarBeeld(100, 50, VAK), [0, 0]);
  assert.deepEqual(naarBeeld(900, 500, VAK), [1, 1]);
  assert.deepEqual(naarBeeld(500, 275, VAK), [0.5, 0.5]);
});

test("klikken buiten het beeld blijft op de rand", () => {
  assert.deepEqual(naarBeeld(0, 600, VAK), [0, 1]);
});

test("heen en terug geeft dezelfde plek, ook bij een ander formaat", () => {
  const punt = naarBeeld(321, 222, VAK);
  const [x, y] = naarScherm(punt, VAK.width, VAK.height);
  assert.ok(Math.abs(x + VAK.left - 321) < 0.1);
  assert.ok(Math.abs(y + VAK.top - 222) < 0.1);
  const [x2] = naarScherm(punt, 1600, 900);
  assert.ok(Math.abs(x2 - (321 - VAK.left) * 2) < 0.2);
});

test("binnen een vorm", () => {
  assert.equal(binnen([0.3, 0.3], VIERKANT), true);
  assert.equal(binnen([0.5, 0.3], VIERKANT), false);
});

test("de gum vindt de vorm onder de muis, ook vlak bij de rand", () => {
  const vormen = [[VIERKANT], []];
  assert.deepEqual(vormOnder(vormen, [0.3, 0.3], 800, 450, 10), { speler: 0, index: 0 });
  assert.deepEqual(vormOnder(vormen, [0.405, 0.2], 800, 450, 10), { speler: 0, index: 0 });
  assert.equal(vormOnder(vormen, [0.8, 0.8], 800, 450, 10), null);
});

test("slepen voegt alleen punten toe die ver genoeg uit elkaar liggen", () => {
  const pad = [];
  voegToeAanPad(pad, [0.1, 0.1], 800, 450, 6);
  voegToeAanPad(pad, [0.101, 0.1], 800, 450, 6);
  voegToeAanPad(pad, [0.2, 0.1], 800, 450, 6);
  assert.equal(pad.length, 2);
});

test("kopie deelt geen punten", () => {
  const vormen = [[VIERKANT], []];
  const nieuw = kopie(vormen);
  nieuw[0][0][0][0] = 0.9;
  assert.equal(VIERKANT[0][0], 0.2);
});

test("diepte: kopie is los van het origineel", () => {
  const diepte = [[{ mm: 1500, punt: [0.5, 0.8] }, null], [null, null]];
  const kopieer = kopieDiepte(diepte);
  kopieer[0][0].punt[0] = 0.1;
  assert.equal(diepte[0][0].punt[0], 0.5);
});

test("diepte: voor verder dan achter wordt omgedraaid", () => {
  const [voor, achter] = orden([{ mm: 3000 }, { mm: 1200 }]);
  assert.equal(voor.mm, 1200);
  assert.equal(achter.mm, 3000);
  assert.deepEqual(orden([{ mm: 1200 }, null]), [{ mm: 1200 }, null]);
});

test("diepte: kapotte data van de brug wordt leeg", () => {
  assert.deepEqual(netteDiepte(undefined), legeDiepte());
  assert.deepEqual(netteDiepte([[{ mm: 1500, punt: [0.1, 0.2] }], "x"]), [
    [{ mm: 1500, punt: [0.1, 0.2] }, null],
    [null, null],
  ]);
});

test("diepte: tekst in meter", () => {
  assert.equal(meter(1500), "1,50 m");
  assert.equal(dieptebereik([{ mm: 1500 }, { mm: 2800 }]), "1,50 m tot 2,80 m");
  assert.equal(dieptebereik([null, { mm: 2800 }]), "tot 2,80 m");
  assert.equal(dieptebereik([null, null]), "geen dieptegrens");
});

test("diepte: dichtste persoon binnen de marge", () => {
  const punten = [[0.5, 0.5], null, [0.52, 0.5]];
  assert.equal(dichtsteBij(punten, [0.53, 0.5], 1000, 500, 25), 2);
  assert.equal(dichtsteBij(punten, [0.9, 0.9], 1000, 500, 25), null);
});
