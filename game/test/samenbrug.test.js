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
const RUIM = 30; // binnen de marge van 35° van de brug
const SCHUIN = -60; // te ver weg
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

test("beide spelers doen gewoon armen wijd: speler 1 bouwt van links, speler 2 van rechts", () => {
  const [een, twee] = nieuweBrug().delen;
  assert.deepEqual([een.speler, een.van, een.houding], [0, 0, HOUDING.brug]);
  assert.deepEqual([twee.speler, twee.van, twee.houding], [1, 1, HOUDING.brug]);
  assert.equal(HOUDING.brug.hoek, 0);
  assert.ok(HOUDING.brug.marge >= 35);
});

test("armen wijd lukt voor allebei, ook als ze een beetje scheef staan", () => {
  const brug = nieuweBrug();
  const fasen = speel(brug, [RECHT, RECHT], LANG);
  assert.deepEqual(fasen, ["klaar"]);
  const ruim = nieuweBrug();
  assert.deepEqual(speel(ruim, [RUIM, -RUIM], LANG), ["klaar"]);
});

test("te schuine armen bouwen niets", () => {
  const brug = nieuweBrug();
  speel(brug, [SCHUIN, SCHUIN], LANG);
  assert.equal(brug.delen[0].vast, 0);
  assert.equal(brug.delen[1].vast, 0);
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

test("de helft van speler 2 groeit van rechts naar het midden", () => {
  const brug = nieuweBrug();
  speel(brug, [OMLAAG, RECHT], HELFT_DUUR / 2);
  const [van, tot] = stuk(brug.delen[1]);
  assert.equal(tot, 1);
  assert.ok(van > 0.5 && van < 1);
});

test("één helft alleen maakt de brug niet af", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], 4000);
  assert.equal(brug.fase, "bouwen");
});

test("een volle helft blijft vol, ook als dat kind loslaat: ze hoeven niet tegelijk klaar te zijn", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LANG);
  const fasen = speel(brug, [OMLAAG, RECHT], LANG);
  assert.equal(vol(brug.delen[0]), 1);
  assert.deepEqual(fasen, ["klaar"]);
});

test("een halve helft zakt wel terug als het kind loslaat", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], HELFT_DUUR / 2);
  const half = vol(brug.delen[0]);
  speel(brug, [OMLAAG, OMLAAG], HELFT_DUUR);
  assert.ok(vol(brug.delen[0]) < half);
});

test("samen vasthouden tot de helften elkaar raken maakt de brug af", () => {
  const brug = nieuweBrug();
  const fasen = speel(brug, [RECHT, RECHT], LANG);
  assert.deepEqual(fasen, ["klaar"]);
  assert.deepEqual(brug.houdt, [true, true]);
});

test("wie eerst klaar is, wacht met de armen omhoog op de ander", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, OMLAAG], LANG);
  const fasen = speel(brug, [RECHT, RECHT], LANG);
  assert.deepEqual(fasen, ["klaar"]);
});

test("even uit beeld gaan breekt het spel niet", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT, RECHT], HELFT_DUUR / 2);
  speel(brug, [RECHT, undefined], 600);
  assert.equal(brug.fase, "bouwen");
  const fasen = speel(brug, [RECHT, RECHT], LANG);
  assert.deepEqual(fasen, ["klaar"]);
});

test("met één speler bouwt die beide helften tegelijk met dezelfde armen", () => {
  const brug = nieuweBrug();
  assert.deepEqual(speel(brug, [RECHT], LANG, true), ["klaar"]);
  assert.ok(brug.delen.every((deel) => vol(deel) === 1));
});

test("met één speler blijft een volle helft staan als die even loslaat", () => {
  const brug = nieuweBrug();
  speel(brug, [RECHT], HELFT_DUUR * 0.75, true);
  speel(brug, [OMLAAG], 800, true);
  const fasen = speel(brug, [RECHT], LANG, true);
  assert.deepEqual(fasen, ["klaar"]);
});

test("overslaan maakt de hele brug af", () => {
  const brug = nieuweBrug();
  maakAf(brug);
  assert.equal(brug.fase, "klaar");
  assert.ok(brug.delen.every((deel) => vol(deel) === 1));
});
