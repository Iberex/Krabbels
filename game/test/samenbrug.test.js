import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { LEVELS, gatenVan } from "../src/levels/levels.js";
import { HOUDING, LIJN_DUUR, houdtHouding } from "../src/levels/obstakels.js";
import {
  maakSamenbrug,
  stapSamenbrug,
  wieMoet,
  maakAf,
  KNOOP_DUUR,
} from "../src/levels/samenbrug.js";
import { gebaren, leesGebaren } from "../src/beweging/gebaren.js";

const LEVEL = LEVELS.find((level) => level.samenbrug);
const STAP = 50;
let nu = 0;

function lichaam(hoek) {
  const gewrichten = {
    hoofd: [0, -250],
    schouder_links: [-200, 0],
    schouder_rechts: [200, 0],
  };
  if (hoek === null) {
    gewrichten.pols_links = [-230, 550];
    gewrichten.pols_rechts = [230, 550];
  } else {
    const r = (hoek * Math.PI) / 180;
    const dx = 800 * Math.cos(r);
    const dy = 800 * Math.sin(r);
    gewrichten.pols_links = [-dx, dy];
    gewrichten.pols_rechts = [dx, -dy];
  }
  return { gewrichten, onzeker: [] };
}

const echt = (s, deel) => houdtHouding(s, deel.houding, nu);

function speel(brug, houdingen, ms, alleen = false) {
  const fasen = [];
  const einde = nu + ms;
  while (nu < einde) {
    nu += STAP;
    houdingen.forEach((hoek, s) => {
      leesGebaren(gebaren[s], hoek === undefined ? null : lichaam(hoek), nu);
    });
    const nieuw = stapSamenbrug(brug, echt, STAP, alleen);
    if (nieuw) fasen.push(nieuw);
  }
  return fasen;
}

const nieuweBrug = () => maakSamenbrug(gatenVan(LEVEL));
const RECHT = 0;
const SCHUIN = -30;
const OMLAAG = null;

beforeEach(() => {
  gebaren.forEach((staat) => leesGebaren(staat, null));
  nu += 10000;
});

test("het samenwerklevel is één lange brug in twee delen", () => {
  const brug = nieuweBrug();
  assert.equal(brug.delen.length, 2);
  assert.ok(brug.delen[0].rechts < brug.delen[1].links);
});

test("deel 1 is voor speler 1 (recht), deel 2 voor speler 2 (schuin)", () => {
  const [een, twee] = nieuweBrug().delen;
  assert.equal(een.speler, 0);
  assert.equal(een.houding, HOUDING.recht);
  assert.equal(twee.speler, 1);
  assert.equal(twee.houding, HOUDING.schuin);
});

test("eerst is speler 1 aan de beurt", () => {
  assert.deepEqual(wieMoet(nieuweBrug(), false), [0]);
});

test("speler 2 kan het deel van speler 1 niet bouwen", () => {
  const brug = nieuweBrug();
  speel(brug, [OMLAAG, RECHT], 3000);
  assert.equal(brug.delen[0].vast, 0);
  assert.equal(brug.beurt, 0);
});

test("speler 1 bouwt deel 1 met rechte armen, dan is speler 2 aan de beurt", () => {
  const brug = nieuweBrug();
  const fasen = speel(brug, [RECHT, OMLAAG], LIJN_DUUR.gat + 200);
  assert.deepEqual(fasen, ["deel"]);
  assert.equal(brug.delen[0].klaar, true);
  assert.deepEqual(wieMoet(brug, false), [1]);
});

test("speler 1 met schuine armen bouwt deel 1 niet", () => {
  const brug = nieuweBrug();
  speel(brug, [SCHUIN, OMLAAG], 3000);
  assert.equal(brug.delen[0].klaar, false);
});

test("speler 1 kan het deel van speler 2 niet bouwen", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LIJN_DUUR.gat + 200);
  speel(brug, [SCHUIN, OMLAAG], 3000);
  assert.equal(brug.delen[1].vast, 0);
});

test("na beide delen moeten ze samen vasthouden", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LIJN_DUUR.gat + 200);
  const fasen = speel(brug, [OMLAAG, SCHUIN], LIJN_DUUR.gat + 200);
  assert.deepEqual(fasen, ["samen"]);
  assert.deepEqual(wieMoet(brug, false), [0, 1]);
});

test("alleen speler 1 of alleen speler 2 maakt de brug niet af", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LIJN_DUUR.gat + 200);
  speel(brug, [OMLAAG, SCHUIN], LIJN_DUUR.gat + 200);
  speel(brug, [RECHT, OMLAAG], 3000);
  assert.equal(brug.fase, "samen");
  speel(brug, [OMLAAG, SCHUIN], 3000);
  assert.equal(brug.fase, "samen");
});

test("samen vasthouden maakt de brug af", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LIJN_DUUR.gat + 200);
  speel(brug, [OMLAAG, SCHUIN], LIJN_DUUR.gat + 200);
  const fasen = speel(brug, [RECHT, SCHUIN], KNOOP_DUUR + 200);
  assert.deepEqual(fasen, ["klaar"]);
  assert.deepEqual(brug.houdt, [true, true]);
});

test("loslaten tijdens samen laat de knoop weer zakken", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LIJN_DUUR.gat + 200);
  speel(brug, [OMLAAG, SCHUIN], LIJN_DUUR.gat + 200);
  speel(brug, [RECHT, SCHUIN], KNOOP_DUUR / 2);
  const half = brug.knoop;
  speel(brug, [RECHT, OMLAAG], 1200);
  assert.ok(brug.knoop < half);
});

test("uit beeld gaan en terugkomen breekt het spel niet", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LIJN_DUUR.gat + 200);
  speel(brug, [OMLAAG, SCHUIN], LIJN_DUUR.gat + 200);
  speel(brug, [undefined, SCHUIN], 2000);
  assert.equal(brug.fase, "samen");
  assert.equal(brug.delen[0].klaar, true);
  const fasen = speel(brug, [RECHT, SCHUIN], KNOOP_DUUR + 200);
  assert.deepEqual(fasen, ["klaar"]);
});

test("een gebouwd deel blijft staan als de speler loslaat", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LIJN_DUUR.gat + 200);
  speel(brug, [undefined, undefined], 3000);
  assert.equal(brug.delen[0].klaar, true);
  assert.equal(brug.delen[0].vast, LIJN_DUUR.gat);
});

test("met één speler mag die alles alleen doen, zonder samen-stap", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT], LIJN_DUUR.gat + 200, true);
  const fasen = speel(brug, [SCHUIN], LIJN_DUUR.gat + 200, true);
  assert.deepEqual(fasen, ["klaar"]);
  assert.equal(brug.knoop, KNOOP_DUUR);
});

test("overslaan maakt de hele brug af", () => {
  const brug = nieuweBrug();
  maakAf(brug);
  assert.equal(brug.fase, "klaar");
  assert.ok(brug.delen.every((deel) => deel.klaar));
});
