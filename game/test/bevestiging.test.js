import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BEVESTIGING,
  maakBevestiging,
  werkBij,
  isKlaar,
  vastSlot,
  statusVan,
} from "../src/beweging/bevestiging.js";

const T = BEVESTIGING.handTijd;

test("een korte hand bevestigt niet", () => {
  const b = maakBevestiging();
  werkBij(b, [true, false], [true, false], 0);
  werkBij(b, [true, false], [true, false], T - 50);
  assert.equal(b.bevestigd[0], false);
});

test("een hand die lang genoeg omhoog blijft bevestigt", () => {
  const b = maakBevestiging();
  werkBij(b, [true, false], [true, false], 0);
  werkBij(b, [true, false], [true, false], T);
  assert.equal(b.bevestigd[0], true);
  assert.equal(vastSlot(b), 0);
  assert.equal(isKlaar(b, [true, false], T), true);
});

test("hand omlaag halverwege begint opnieuw", () => {
  const b = maakBevestiging();
  werkBij(b, [true, false], [true, false], 0);
  werkBij(b, [true, false], [false, false], 200);
  werkBij(b, [true, false], [true, false], 300);
  werkBij(b, [true, false], [true, false], 300 + T - 10);
  assert.equal(b.bevestigd[0], false);
});

test("de hand van slot 1 bevestigt slot 2 niet", () => {
  const b = maakBevestiging();
  const aanwezig = [true, true];
  werkBij(b, aanwezig, [true, false], 0);
  werkBij(b, aanwezig, [true, false], T);
  assert.deepEqual(b.bevestigd, [true, false]);
  assert.equal(isKlaar(b, aanwezig, T), false);
  assert.equal(statusVan(b, 1, aanwezig, T), "wacht");
});

test("niemand in beeld: niet klaar, geen bevestiging", () => {
  const b = maakBevestiging();
  werkBij(b, [false, false], [true, true], 0);
  werkBij(b, [false, false], [true, true], T * 2);
  assert.deepEqual(b.bevestigd, [false, false]);
  assert.equal(isKlaar(b, [false, false], T * 2), false);
  assert.equal(vastSlot(b), null);
});

test("de check blokkeert nooit: na de time-out is hij klaar", () => {
  const b = maakBevestiging();
  const aanwezig = [true, true];
  werkBij(b, aanwezig, [false, false], 0);
  assert.equal(isKlaar(b, aanwezig, BEVESTIGING.max - 1), false);
  assert.equal(isKlaar(b, aanwezig, BEVESTIGING.max), true);
  assert.equal(statusVan(b, 0, aanwezig, BEVESTIGING.max), "time-out");
});

test("wie wegloopt verliest zijn bevestiging", () => {
  const b = maakBevestiging();
  werkBij(b, [true, false], [true, false], 0);
  werkBij(b, [true, false], [true, false], T);
  werkBij(b, [false, false], [false, false], T + 10);
  assert.equal(b.bevestigd[0], false);
});

test("na het intro blijft de status niet op wacht staan", () => {
  const b = maakBevestiging();
  werkBij(b, [true, false], [false, false], 0);
  b.afgesloten = true;
  assert.equal(statusVan(b, 0, [true, false], 100), "time-out");
});
