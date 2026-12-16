import { test } from "node:test";
import assert from "node:assert/strict";
import { vanVandaag, verwijderKrabbel } from "../beheer.js";

const nu = new Date(2026, 11, 16, 15, 0);
const vandaag = new Date(2026, 11, 16, 10, 0).getTime();
const gisteren = new Date(2026, 11, 15, 10, 0).getTime();

test("enkel de Krabbels van vandaag, met hun tekening en tijdstip", () => {
  const lijst = [
    { id: `${gisteren}-1`, png: "a" },
    { id: `${vandaag}-1`, png: "b" },
    { id: `${vandaag}-2`, png: "c" },
    { id: "kapot", png: "d" },
  ];
  assert.deepEqual(vanVandaag(lijst, nu), [
    { id: `${vandaag}-1`, png: "b", tijd: vandaag },
    { id: `${vandaag}-2`, png: "c", tijd: vandaag },
  ]);
});

test("verwijderen haalt de Krabbel uit de wereld", () => {
  const { bewoners } = verwijderKrabbel("x", { bewoners: [{ id: "x" }, { id: "y" }], scores: [] });
  assert.deepEqual(bewoners, [{ id: "y" }]);
});

test("een score van twee houdt de andere Krabbel", () => {
  const scores = [{ id: "x", tijd: 5, krabbels: [{ id: "x" }, { id: "y" }] }];
  const na = verwijderKrabbel("x", { bewoners: [], scores });
  assert.deepEqual(na.scores, [{ id: "x", tijd: 5, krabbels: [{ id: "y" }] }]);
});

test("een score zonder Krabbels meer verdwijnt; andere scores blijven", () => {
  const scores = [
    { id: "x", tijd: 5, krabbels: [{ id: "x" }] },
    { id: "z", tijd: 7 },
  ];
  assert.deepEqual(verwijderKrabbel("x", { bewoners: [], scores }).scores, [{ id: "z", tijd: 7 }]);
});
