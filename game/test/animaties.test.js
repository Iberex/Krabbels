import { test } from "node:test";
import assert from "node:assert/strict";
import { voordoenFiguren, ANIMATIE } from "../src/silhouet/animaties.js";

const gat = (van, naar) => ({ soort: "gat", links: 0, rechts: 120, van, naar });

test("elke beweging heeft een animatie uit het silhouet-lab", () => {
  assert.deepEqual(Object.keys(ANIMATIE).sort(), ["bukken", "duo", "ladder", "springen", "verbinden"]);
});

test("een brug doet armen wijd, een helling armen schuin", () => {
  const vlak = voordoenFiguren(gat(300, 300), 1.3);
  assert.equal(vlak.figuren.length, 1);
  assert.ok(Math.abs(vlak.figuren[0].pose.sR) < 8, "armen horizontaal");
  const schuin = voordoenFiguren(gat(350, 300), 1.6);
  assert.ok(Math.abs(schuin.figuren[0].pose.sR) > 8, "armen schuin");
});

test("muur = springen (komt los van de grond), plafond = bukken met balk", () => {
  const sprong = voordoenFiguren({ soort: "muur" }, 2.4 * 0.52);
  assert.ok(sprong.figuren[0].pose.lift > 100);
  const buk = voordoenFiguren({ soort: "plafond" }, 2.8 * 0.6);
  assert.ok(buk.balk > 0.9);
  assert.ok(buk.figuren[0].pose.kL > 80, "knieën gebogen");
});

test("ladder = armen omhoog, samenbrug = twee figuren hand in hand", () => {
  const ladder = voordoenFiguren({ soort: "ladder" }, 2.8 * 0.6);
  assert.ok(ladder.figuren[0].pose.sR > 50);
  const samen = voordoenFiguren({ soort: "samenbrug" }, 3 * 0.6);
  assert.equal(samen.figuren.length, 2);
  assert.deepEqual(samen.figuren.map((f) => f.speler), [0, 1]);
});
