import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  lichter,
  ankerKleur,
  ankerSpelers,
  leesAnkers,
  koppelAnkers,
} from "../src/levels/ankers.js";
import { ALLEEN, SAMEN } from "../src/levels/obstakels.js";

test("solo: beide ankers blauw (speler 1)", () => {
  assert.deepEqual(ankerSpelers({ soort: "gat", speler: ALLEEN }), [0, 0]);
});

test("met twee: de ankers in de kleur van wie aan de beurt is", () => {
  assert.deepEqual(ankerSpelers({ soort: "gat", speler: 1 }), [1, 1]);
  assert.deepEqual(ankerSpelers({ soort: "ladder", speler: 0 }), [0, 0]);
});

test("samen: links speler 1, rechts speler 2", () => {
  assert.deepEqual(ankerSpelers({ soort: "samenbrug", speler: SAMEN }), [0, 1]);
});

test("rand in de spelerkleur, binnen lichter", () => {
  const blauw = ankerKleur(0);
  assert.equal(blauw.buiten, 0x5398ff);
  assert.equal(ankerKleur(1).buiten, 0xff7a45);
  assert.equal(lichter(0x000000, 0.5), 0x808080);
  assert.ok((blauw.binnen & 0xff) >= (blauw.buiten & 0xff));
  assert.notEqual(blauw.binnen, blauw.buiten);
});

test("leest de ankers uit het design op 1920-maat", () => {
  const svg = readFileSync(new URL("../wereld-export/levels/02-anchors.svg", import.meta.url), "utf8");
  const ankers = leesAnkers(svg, { breedte: 9600, vb: [4096, 460.8] });
  assert.equal(ankers.length, 18);
  assert.ok(ankers.some(({ x, y }) => Math.round(x) === 570 && Math.round(y) === 887));
});

test("elk anker hoort bij het dichtste obstakel, van links naar rechts", () => {
  const gat = { links: 100, rechts: 200 };
  const ladder = { links: 400, rechts: 440 };
  const kaart = koppelAnkers(
    [{ x: 200 }, { x: 100 }, { x: 395 }, { x: 445 }, { x: 900 }],
    [gat, ladder],
    60,
  );
  assert.deepEqual(kaart.get(gat).map((a) => a.x), [100, 200]);
  assert.deepEqual(kaart.get(ladder).map((a) => a.x), [395, 445]);
});
