import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { LEVELS, gatenVan } from "../src/levels/levels.js";
import { HOUDING, houdtHouding } from "../src/levels/obstakels.js";
import {
  maakSamenbrug,
  stapSamenbrug,
  wieMoet,
  maakAf,
  vol,
  stuk,
  HELFT_DUUR,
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

const nieuweBrug = () => maakSamenbrug(gatenVan(LEVEL)[0]);
const RECHT = 0;
const SCHUIN = -30;
const OMLAAG = null;
const LANG = HELFT_DUUR + 300;

beforeEach(() => {
  gebaren.forEach((staat) => leesGebaren(staat, null));
  nu += 10000;
});

test("het samenwerklevel heeft één lang gat tussen twee platformen", () => {
  assert.equal(LEVEL.ground.length, 2);
  const gaten = gatenVan(LEVEL);
  assert.equal(gaten.length, 1);
  assert.ok(gaten[0].rechts - gaten[0].links >= 400);
});

test("speler 1 bouwt van links met rechte armen, speler 2 van rechts met schuine armen", () => {
  const [een, twee] = nieuweBrug().delen;
  assert.deepEqual([een.speler, een.van, een.houding], [0, 0, HOUDING.recht]);
  assert.deepEqual([twee.speler, twee.van, twee.houding], [1, 1, HOUDING.schuin]);
});

test("beide spelers moeten meedoen", () => {
  assert.deepEqual(wieMoet(nieuweBrug()), [0, 1]);
});

test("elke speler bouwt alleen zijn eigen helft", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LANG);
  assert.equal(vol(brug.delen[0]), 1);
  assert.equal(vol(brug.delen[1]), 0);
  assert.deepEqual(stuk(brug.delen[0]), [0, 0.5]);
});

test("de houding van de ene speler bouwt nooit de helft van de andere", () => {
  const brug = nieuweBrug();
  speel(brug, [SCHUIN, RECHT], LANG);
  assert.equal(brug.delen[0].vast, 0);
  assert.equal(brug.delen[1].vast, 0);
});

test("de helft van speler 2 groeit van rechts naar het midden", () => {
  const brug = nieuweBrug();
  speel(brug, [OMLAAG, SCHUIN], HELFT_DUUR / 2);
  const [van, tot] = stuk(brug.delen[1]);
  assert.equal(tot, 1);
  assert.ok(van > 0.5 && van < 1);
});

test("één helft alleen maakt de brug niet af", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], 4000);
  assert.equal(brug.fase, "bouwen");
});

test("na elkaar is niet genoeg: wie loslaat, ziet zijn helft zakken", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LANG);
  const fasen = speel(brug, [OMLAAG, SCHUIN], LANG);
  assert.deepEqual(fasen, []);
  assert.ok(vol(brug.delen[0]) < 1);
});

test("samen vasthouden tot de helften elkaar raken maakt de brug af", () => {
  const brug = nieuweBrug();
  const fasen = speel(brug, [RECHT, SCHUIN], LANG);
  assert.deepEqual(fasen, ["klaar"]);
  assert.deepEqual(brug.houdt, [true, true]);
});

test("wie eerst klaar is, wacht met de armen omhoog op de ander", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LANG);
  const fasen = speel(brug, [RECHT, SCHUIN], LANG);
  assert.deepEqual(fasen, ["klaar"]);
});

test("even uit beeld gaan breekt het spel niet", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, SCHUIN], HELFT_DUUR / 2);
  speel(brug, [RECHT, undefined], 600);
  assert.equal(brug.fase, "bouwen");
  const fasen = speel(brug, [RECHT, SCHUIN], LANG);
  assert.deepEqual(fasen, ["klaar"]);
});

test("met één speler blijft een volle helft staan, en doet die alles alleen", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT], LANG, true);
  assert.equal(vol(brug.delen[0]), 1);
  const fasen = speel(brug, [SCHUIN], LANG, true);
  assert.deepEqual(fasen, ["klaar"]);
});

test("overslaan maakt de hele brug af", () => {
  const brug = nieuweBrug();
  maakAf(brug);
  assert.equal(brug.fase, "klaar");
  assert.ok(brug.delen.every((deel) => vol(deel) === 1));
});
