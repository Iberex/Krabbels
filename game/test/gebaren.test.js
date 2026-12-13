import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { leesGebaren, gebaren } from "../src/beweging/gebaren.js";

const staat = gebaren[0];
let nu = 0;

function lichaam(schouders) {
  return {
    gewrichten: {
      hoofd: [0, schouders - 250],
      schouder_links: [-200, schouders],
      schouder_rechts: [200, schouders],
      pols_links: [-220, schouders + 300],
      pols_rechts: [220, schouders + 300],
    },
  };
}

function houd(schouders, ms) {
  const einde = nu + ms;
  while (nu < einde) {
    nu += 33;
    leesGebaren(staat, lichaam(schouders), nu);
  }
}

beforeEach(() => {
  leesGebaren(staat, null);
  nu += 10000;
  houd(0, 1200);
});

test("rechtop staan is geen sprong en geen buk", () => {
  assert.equal(staat.springt, false);
  assert.equal(staat.bukt, false);
});

test("schouders omhoog is een sprong", () => {
  houd(-80, 100);
  assert.equal(staat.springt, true);
  assert.equal(staat.bukt, false);
});

test("lang laag blijven is bukken", () => {
  houd(200, 700);
  assert.equal(staat.bukt, true);
  assert.equal(staat.springt, false);
});

test("bukken telt binnen 300 ms", () => {
  houd(200, 300);
  assert.equal(staat.bukt, true);
});

test("heel even door de knieën is nog geen buk", () => {
  houd(200, 150);
  houd(0, 300);
  assert.equal(staat.bukt, false);
});

test("landen na een sprong is geen buk", () => {
  houd(-80, 200);
  houd(200, 700);
  assert.equal(staat.bukt, false);
});

test("5,5 seconden stil staan telt als stil", () => {
  houd(0, 5600);
  assert.ok(nu - staat.stilSinds >= 5500);
});

test("bewegen zet stil staan terug op nul", () => {
  houd(0, 5600);
  houd(-80, 100);
  assert.ok(nu - staat.stilSinds < 5500);
});

test("na bukken rechtop staan stopt het bukken meteen", () => {
  houd(200, 700);
  houd(0, 66);
  assert.equal(staat.bukt, false);
});

test("opstaan telt ook als de rustlijn verschoven is", () => {
  houd(320, 700);
  assert.equal(staat.bukt, true);
  houd(180, 66);
  assert.equal(staat.bukt, false);
  houd(180, 1000);
  assert.equal(staat.bukt, false);
  assert.equal(staat.springt, false);
});

test("wat wiebelen in de hurkzit blijft bukken", () => {
  houd(300, 700);
  houd(260, 300);
  assert.equal(staat.bukt, true);
});

test("een schok in een diepe hurkzit is nog geen opstaan", () => {
  houd(400, 700);
  houd(260, 33);
  assert.equal(staat.bukt, true);
});
