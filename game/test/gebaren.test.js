import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { leesGebaren, gebaren } from "../src/beweging/gebaren.js";

const staat = gebaren[0];
let nu = 0;

// romp (nek tot bekken) = 500
function lichaam(schouders, { half = 200, x = 0, onzeker = [], bekken = schouders + 460 } = {}) {
  return {
    gewrichten: {
      hoofd: [x, schouders - 250],
      nek: [x, schouders - 40],
      bekken: [x, bekken],
      schouder_links: [x - half, schouders],
      schouder_rechts: [x + half, schouders],
      pols_links: [x - half - 20, schouders + 300],
      pols_rechts: [x + half + 20, schouders + 300],
    },
    onzeker,
  };
}

function houd(schouders, ms, opties) {
  const einde = nu + ms;
  let gebeurd = false;
  while (nu < einde) {
    nu += 33;
    leesGebaren(staat, lichaam(schouders, opties), nu);
    gebeurd ||= staat.springt || staat.bukt;
  }
  return gebeurd;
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
  houd(-140, 100);
  assert.equal(staat.springt, true);
  assert.equal(staat.bukt, false);
});

test("lang laag blijven is bukken", () => {
  houd(300, 700);
  assert.equal(staat.bukt, true);
  assert.equal(staat.springt, false);
});

test("bukken telt binnen 300 ms", () => {
  houd(300, 450);
  assert.equal(staat.bukt, true);
});

test("heel even door de knieën is nog geen buk", () => {
  houd(300, 150);
  houd(0, 300);
  assert.equal(staat.bukt, false);
});

test("landen na een sprong is geen buk", () => {
  houd(-140, 200);
  houd(300, 700);
  assert.equal(staat.bukt, false);
});

test("5,5 seconden stil staan telt als stil", () => {
  houd(0, 5600);
  assert.ok(nu - staat.stilSinds >= 5500);
});

test("bewegen zet stil staan terug op nul", () => {
  houd(0, 5600);
  houd(-140, 100);
  assert.ok(nu - staat.stilSinds < 5500);
});

test("na bukken rechtop staan stopt het bukken meteen", () => {
  houd(300, 700);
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

test("stilstaan met ruis triggert niets", () => {
  let gebeurd = false;
  for (let i = 0; i < 200; i++) gebeurd = houd((i % 5) * 16 - 32, 33) || gebeurd;
  assert.equal(gebeurd, false);
});

test("wiegen en wat door de knieën veren triggert niets", () => {
  let gebeurd = false;
  for (let i = 0; i < 100; i++) {
    gebeurd = houd(Math.round(Math.sin(i / 8) * 80), 66, { x: Math.sin(i / 11) * 120 }) || gebeurd;
  }
  assert.equal(gebeurd, false);
});

test("zijwaarts draaien triggert niets", () => {
  assert.equal(houd(30, 1500, { half: 40 }), false);
});

test("één uitschieter is geen sprong", () => {
  assert.equal(houd(-200, 33), false);
  assert.equal(houd(0, 500), false);
});

test("onzekere schouders triggeren niets", () => {
  const onzeker = ["schouder_links", "schouder_rechts"];
  assert.equal(houd(-200, 500, { onzeker }), false);
  assert.equal(houd(350, 800, { onzeker }), false);
});

test("in beeld komen is geen sprong of buk", () => {
  leesGebaren(staat, null);
  let gebeurd = false;
  for (let s = 400; s > 0; s -= 20) gebeurd = houd(s, 33) || gebeurd;
  gebeurd = houd(0, 1500) || gebeurd;
  assert.equal(gebeurd, false);
  assert.equal(houd(-140, 200), true);
});

test("meteen na een sprong springt hij niet opnieuw", () => {
  houd(-140, 200);
  houd(0, 100);
  assert.equal(houd(-140, 200), false);
  houd(0, 800);
  assert.equal(houd(-140, 200), true);
});

// Gemeten met de echte Femto: in een diepe buk lijkt de romp tot 80% korter (het bekken is dan onbetrouwbaar).
test("een diepe buk met een sterk verkorte romp telt gewoon als buk", () => {
  houd(300, 700, { bekken: 300 + 100 });
  assert.equal(staat.bukt, true);
});

test("na een diepe buk snel overeind komen is geen sprong", () => {
  houd(700, 800); // diepe buk (hoogte -1,4), zoals gemeten
  assert.equal(staat.bukt, true);
  let sprong = false;
  // gemeten verloop: in 0,2 s van -1,4 naar -0,8, dan 0,3 s later rechtop
  for (const [hoogte, ms] of [[420, 150], [250, 150], [100, 150], [0, 150], [0, 1500]]) {
    const einde = nu + ms;
    while (nu < einde) {
      nu += 33;
      leesGebaren(staat, lichaam(hoogte), nu);
      sprong ||= staat.springt;
    }
  }
  assert.equal(sprong, false, "opstaan werd gezien als sprong");
});

test("een echte sprong kort na een buk telt wel weer, als de rusthoogte terug is", () => {
  houd(300, 700);
  houd(0, 2500);
  assert.equal(houd(-140, 100), true);
});

test("schouders en bekken samen omlaag blijft bukken", () => {
  houd(300, 700);
  assert.equal(staat.bukt, true);
});
