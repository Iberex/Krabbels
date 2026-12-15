import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hoofdkleur, ledKleur, lichtVoor, kleurVanTekening, LICHT } from "../licht.js";
import { meestZichtbaar } from "../Ipad/src/kleurtelling.js";

const lijn = (kleur, lengte) => ({ soort: "lijn", kleur, punten: [[0, 0], [lengte, 0]] });
const ROOD = ledKleur([0xff, 0x6b, 0x5b]);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

test("de kleur met de langste lijnen wint, niet de meeste lijnen", () => {
  const lijnen = [lijn("#3c6fd8", 50), lijn("#3c6fd8", 50), lijn("#ff6b5b", 300)];
  assert.equal(hoofdkleur(lijnen), ROOD);
});

test("lengte telt elk stukje van een lijn", () => {
  const zigzag = { soort: "lijn", kleur: "#2fbf8f", punten: [[0, 0], [100, 0], [100, 100], [0, 100]] };
  assert.equal(hoofdkleur([zigzag, lijn("#ffd54a", 250)]), ledKleur([0x2f, 0xbf, 0x8f]));
});

test("vooral zwart getekend: donkerblauw licht", () => {
  assert.equal(hoofdkleur([lijn("#2b2e3f", 900), lijn("#ffd54a", 20)]), LICHT.zwart);
  assert.equal(hoofdkleur([lijn("#2b2e3f", 400)]), LICHT.zwart);
  const [r, g, b] = rgb(LICHT.zwart);
  assert.ok(b > 150 && r < 40 && g < 40, "donkerblauw");
  assert.notEqual(LICHT.zwart, ledKleur(rgb("#3c6fd8")), "anders dan de blauwe pen");
});

test("de zichtbare kleur van de iPad wint van de lijnlengte", () => {
  // rood lang getekend maar weggegumd: de iPad ziet groen
  const lijnen = [lijn("#ff6b5b", 900), lijn("gom", 900), lijn("#2fbf8f", 200)];
  assert.equal(kleurVanTekening({ kleur: "#2fbf8f", lijnen }), ledKleur(rgb("#2fbf8f")));
  assert.equal(kleurVanTekening({ kleur: "#2b2e3f", lijnen }), LICHT.zwart);
});

test("zonder zichtbare kleur: terugvallen op de lijnen", () => {
  const lijnen = [lijn("#ff6b5b", 900)];
  assert.equal(kleurVanTekening({ lijnen }), ROOD);
  assert.equal(kleurVanTekening({ kleur: null, lijnen }), ROOD);
  assert.equal(kleurVanTekening({ kleur: "regenboog", lijnen: [] }), LICHT.oker);
  assert.equal(kleurVanTekening({}), LICHT.oker);
});

test("vooral rood met wat zwart: rood licht", () => {
  assert.equal(hoofdkleur([lijn("#2b2e3f", 200), lijn("#ff6b5b", 600)]), ROOD);
});

test("gom en regenboog tellen niet mee", () => {
  assert.equal(hoofdkleur([lijn("gom", 900), lijn("regenboog", 900), lijn("#cc5486", 10)]), ledKleur([0xcc, 0x54, 0x86]));
});

test("niets bruikbaars getekend: okergeel", () => {
  assert.equal(hoofdkleur([lijn("regenboog", 400)]), LICHT.oker);
  assert.equal(hoofdkleur([]), LICHT.oker);
  assert.equal(hoofdkleur(undefined), LICHT.oker);
});

test("ledkleur: fel en verzadigd, dezelfde tint", () => {
  const [r, g, b] = rgb(ROOD);
  assert.equal(r, 255);
  assert.ok(g < 80 && b < 80, `rood ${ROOD} is nog te roze`);
  const [r2, g2, b2] = rgb(ledKleur([0x3c, 0x6f, 0xd8])); // blauw blijft blauw
  assert.ok(b2 === 255 && b2 > g2 && g2 > r2);
});

test("start loopt naar de iPad, de tekening terug naar het grote scherm", () => {
  const naar = LICHT.naarIpad[1];
  const terug = naar === "in" ? "uit" : "in";
  assert.deepEqual(lichtVoor("start", 1), { strips: [0], richting: naar, ms: LICHT.ms, kleur: LICHT.oker });
  assert.equal(lichtVoor("tekening", 1, "#3c6fd8").richting, terug);
  assert.deepEqual(lichtVoor("tekening", 2, "#3c6fd8").strips, [1]);
});

test("door de deur naar Kladland: geen lichtje", () => {
  assert.equal(lichtVoor("wereld", 1, "#3c6fd8"), null);
  assert.equal(lichtVoor("wereld", 2, "#3c6fd8"), null);
  assert.equal(lichtVoor("einde", 1), null);
});

test("start is okergeel, de tekening in de kleur van de Krabbel", () => {
  assert.match(LICHT.oker, /^#[0-9a-f]{6}$/);
  assert.equal(lichtVoor("start", 1).kleur, LICHT.oker);
  assert.equal(lichtVoor("tekening", 2, "#3c6fd8").kleur, "#3c6fd8");
});

test("elke kleur van de iPad geeft een eigen ledkleur, enkel zwart wordt wit", () => {
  const bron = readFileSync(new URL("../Ipad/index.html", import.meta.url), "utf8");
  const kleuren = [...bron.matchAll(/data-kleur="(#[0-9a-f]{6})"/gi)].map((m) => m[1]);
  assert.ok(kleuren.length >= 8);
  for (const kleur of kleuren) {
    const led = hoofdkleur([lijn(kleur, 500), lijn("#3c6fd8", 100)]);
    if (kleur === "#2b2e3f") assert.equal(led, LICHT.zwart);
    else assert.equal(led, ledKleur(rgb(kleur)), `${kleur} wint niet`);
  }
});

test("Puntje komt op de iPad als de kop van het Start-lichtje aan het einde is", async () => {
  const { kopPositie, STRIPS } = await import("../../ledstrip/beeld.mjs");
  const bron = readFileSync(new URL("../Ipad/src/ipad.js", import.meta.url), "utf8");
  const puntjeNa = Number(/const PUNTJE_NA = (\d+);/.exec(bron)[1]);
  let aan = 0;
  while (kopPositie(aan / LICHT.ms, STRIPS[0]) < STRIPS[0] - 1) aan++;
  const verschil = puntjeNa - (LICHT.startVertraging + aan);
  assert.ok(verschil >= 0 && verschil <= 80, `Puntje ${verschil} ms na de kop; pas PUNTJE_NA aan`);
});

const PALET = ["#3c6fd8", "#2b2e3f", "#ff6b5b", "#2fbf8f"];
const pixels = (...stukken) => {
  const data = [];
  for (const [kleur, aantal, dekking = 255] of stukken) {
    for (let i = 0; i < aantal; i++) data.push(...(kleur ? rgb(kleur) : [0, 0, 0]), kleur ? dekking : 0);
  }
  return new Uint8ClampedArray(data);
};

test("iPad: de penkleur met de meeste zichtbare pixels wint", () => {
  assert.equal(meestZichtbaar(pixels(["#ff6b5b", 30], ["#2fbf8f", 50], [null, 500]), PALET), "#2fbf8f");
  assert.equal(meestZichtbaar(pixels(["#2b2e3f", 80], ["#3c6fd8", 20]), PALET), "#2b2e3f");
});

test("iPad: lege, doorzichtige of regenboogpixels tellen niet", () => {
  assert.equal(meestZichtbaar(pixels([null, 100]), PALET), null);
  assert.equal(meestZichtbaar(pixels(["#ff00ff", 100], ["#ff6b5b", 5]), PALET), "#ff6b5b");
  assert.equal(meestZichtbaar(pixels(["#2fbf8f", 100, 80], ["#ff6b5b", 5]), PALET), "#ff6b5b");
});

test("iPad: randpixels die net naast een penkleur liggen tellen voor die kleur", () => {
  const bijna = new Uint8ClampedArray([0xff - 10, 0x6b + 8, 0x5b, 255]);
  assert.equal(meestZichtbaar(bijna, PALET), "#ff6b5b");
});

test("een speler zonder strip geeft geen licht", () => {
  assert.equal(lichtVoor("start", 3), null);
  assert.equal(lichtVoor("start", undefined), null);
});
