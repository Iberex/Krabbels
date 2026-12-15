import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { leesGebaren, gebaren, houdtHoek } from "../src/beweging/gebaren.js";
import { HOUDING, houdtHouding } from "../src/levels/obstakels.js";

const SCHUIN = { hoek: -30, marge: 20 };

let nu = 0;

function lichaam(polsL, polsR, onzeker = []) {
  return {
    gewrichten: {
      hoofd: [0, -250],
      schouder_links: [-200, 0],
      schouder_rechts: [200, 0],
      pols_links: polsL,
      pols_rechts: polsR,
    },
    onzeker,
  };
}

function armen(hoek, onzeker = []) {
  const r = (hoek * Math.PI) / 180;
  const half = 800;
  const dx = half * Math.cos(r);
  const dy = half * Math.sin(r);
  return lichaam([-dx, dy], [dx, -dy], onzeker);
}

const ARMEN_OMLAAG = lichaam([-230, 550], [230, 550]);

function houd(s, lichaam, ms) {
  const einde = nu + ms;
  while (nu < einde) {
    nu += 50;
    leesGebaren(gebaren[s], lichaam, nu);
  }
}

beforeEach(() => {
  gebaren.forEach((staat) => leesGebaren(staat, null));
  nu += 10000;
});

test("armen recht opzij geeft een hoek van 0°", () => {
  houd(0, armen(0), 200);
  assert.ok(Math.abs(gebaren[0].armen) < 1);
  assert.equal(houdtHouding(0, HOUDING.recht, nu), true);
  assert.equal(houdtHouding(0, SCHUIN, nu), false);
});

test("armen schuin naar rechts omlaag is de schuine houding", () => {
  houd(1, armen(-30), 200);
  assert.ok(Math.abs(gebaren[1].armen + 30) < 1);
  assert.equal(houdtHouding(1, SCHUIN, nu), true);
  assert.equal(houdtHouding(1, HOUDING.recht, nu), false);
});

test("een kind hoeft niet perfect te zijn: 15° ernaast telt nog", () => {
  houd(0, armen(15), 200);
  assert.equal(houdtHouding(0, HOUDING.recht, nu), true);
  houd(1, armen(-45), 200);
  assert.equal(houdtHouding(1, SCHUIN, nu), true);
});

test("te ver ernaast telt niet", () => {
  houd(0, armen(30), 200);
  assert.equal(houdtHouding(0, HOUDING.recht, nu), false);
  houd(1, armen(-60), 200);
  assert.equal(houdtHouding(1, SCHUIN, nu), false);
});

test("armen langs het lichaam is geen brug", () => {
  houd(0, ARMEN_OMLAAG, 200);
  assert.equal(gebaren[0].armen, null);
  assert.equal(houdtHouding(0, HOUDING.recht, nu), false);
  assert.equal(houdtHouding(0, SCHUIN, nu), false);
});

test("geraden polsen (allebei onzeker) tellen niet", () => {
  houd(0, armen(0, ["pols_links", "pols_rechts"]), 200);
  assert.equal(gebaren[0].armen, null);
  assert.equal(houdtHouding(0, HOUDING.recht, nu), false);
});

test("één onzekere pols mag nog", () => {
  houd(0, armen(0, ["pols_links"]), 200);
  assert.equal(houdtHouding(0, HOUDING.recht, nu), true);
});

test("een korte hapering van de camera breekt het vasthouden niet", () => {
  houd(0, armen(0), 200);
  houd(0, ARMEN_OMLAAG, 150);
  assert.equal(houdtHouding(0, HOUDING.recht, nu), true);
});

test("echt loslaten stopt het vasthouden na een halve tel", () => {
  houd(0, armen(0), 200);
  houd(0, ARMEN_OMLAAG, 500);
  assert.equal(houdtHouding(0, HOUDING.recht, nu), false);
});

test("uit beeld gaan stopt het vasthouden meteen", () => {
  houd(0, armen(0), 200);
  leesGebaren(gebaren[0], null);
  assert.equal(houdtHouding(0, HOUDING.recht, nu), false);
});

test("de houding van speler 1 telt nooit voor speler 2", () => {
  houd(0, armen(0), 200);
  houd(1, ARMEN_OMLAAG, 200);
  assert.equal(houdtHouding(0, HOUDING.recht, nu), true);
  assert.equal(houdtHouding(1, HOUDING.recht, nu), false);
});

test("houdtHoek rekent rond 180° goed", () => {
  const staat = { armen: 175, armenAt: nu, armenLaatst: 175 };
  assert.equal(houdtHoek(staat, -175, 20, nu), true);
});

function omhoog(hoek) {
  const r = (hoek * Math.PI) / 180;
  const dx = 600 * Math.cos(r);
  const dy = 600 * Math.sin(r);
  return lichaam([-200 - dx, -dy], [200 + dx, -dy]);
}

test("armen omhoog wordt een ladder", () => {
  houd(0, omhoog(60), 200);
  assert.equal(gebaren[0].ladder, true);
});

test("een ladder flikkert niet uit als de armen net onder de grens zakken", () => {
  houd(0, omhoog(60), 200);
  houd(0, omhoog(45), 200);
  assert.equal(gebaren[0].ladder, true);
});

test("armen ver genoeg laten zakken stopt de ladder", () => {
  houd(0, omhoog(60), 200);
  houd(0, omhoog(30), 100);
  assert.equal(gebaren[0].ladder, false);
});

test("vanuit rust is 45 graden nog geen ladder", () => {
  houd(0, ARMEN_OMLAAG, 200);
  houd(0, omhoog(45), 200);
  assert.equal(gebaren[0].ladder, false);
});
