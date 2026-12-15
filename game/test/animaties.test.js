import { test } from "node:test";
import assert from "node:assert/strict";
import { voordoenFiguren, ANIMATIE } from "../src/silhouet/animaties.js";
import { BALLON } from "../src/silhouet/instellingen.js";

const gat = (van, naar) => ({ soort: "gat", links: 0, rechts: 120, van, naar });

test("elke beweging heeft een animatie uit het silhouet-lab", () => {
  assert.deepEqual(Object.keys(ANIMATIE).sort(), ["bukken", "hand", "ladder", "springen", "verbinden"]);
});

test("een brug doet armen wijd, een helling armen schuin", () => {
  const vlak = voordoenFiguren(gat(300, 300), 1.3);
  assert.equal(vlak.figuren.length, 1);
  assert.ok(Math.abs(vlak.figuren[0].pose.sR) < 8, "armen horizontaal");
  const schuin = voordoenFiguren(gat(350, 300), 1.6);
  assert.ok(Math.abs(schuin.figuren[0].pose.sR) > 8, "armen schuin");
});

test("muur = springen (komt los van de grond), plafond = bukken met balk", () => {
  const sprong = voordoenFiguren({ soort: "muur" }, 2.8 * 0.52);
  assert.ok(sprong.figuren[0].pose.lift > 100);
  const buk = voordoenFiguren({ soort: "plafond" }, 3.4 * 0.6);
  assert.ok(buk.balk > 0.9);
  assert.ok(buk.figuren[0].pose.kL > 80, "knieën gebogen");
});

test("ladder = armen omhoog, samenbrug = twee figuren met de armen wijd", () => {
  const ladder = voordoenFiguren({ soort: "ladder" }, 2.8 * 0.6);
  assert.ok(ladder.figuren[0].pose.sR > 50);
  const samen = voordoenFiguren({ soort: "samenbrug" }, 3 * 0.6);
  assert.equal(samen.figuren.length, 2);
  assert.deepEqual(samen.figuren.map((f) => f.speler), [0, 1]);
  samen.figuren.forEach(({ pose }) => {
    assert.ok(Math.abs(pose.sR) < 3 && Math.abs(pose.sL) < 3, "allebei armen horizontaal");
  });
});

test("herhaalt: de houding wordt lang genoeg stil aangehouden en begint dan opnieuw", () => {
  const inst = { ...BALLON, houding: "herhaalt", houdTijd: 3 };
  const arm = (t) => voordoenFiguren({ soort: "samenbrug" }, t, 0, inst).figuren[0].pose.sR;
  const bereikt = 0.42 * inst.wijdDuur;
  for (let t = bereikt; t < bereikt + 3; t += 0.1) assert.ok(Math.abs(arm(t)) < 3, `${t}: ${arm(t)}`);
  const ronde = 0.58 * inst.wijdDuur + 3 + inst.houdRust;
  assert.ok(arm(ronde) < -60, "terug in rust");
});

test("blijft: de houding blijft staan, ze gaat niet terug naar rust", () => {
  const inst = { ...BALLON, houding: "blijft" };
  for (const obstakel of [gat(300, 300), gat(350, 300), { soort: "ladder" }, { soort: "samenbrug" }]) {
    const armen = [2, 3, 5, 10, 30].map((t) => voordoenFiguren(obstakel, t, 0, inst).figuren[0].pose.sR);
    assert.ok(Math.max(...armen) - Math.min(...armen) < 0.5, `${obstakel.soort}: ${armen}`);
  }
});

test("na een sprong staat het figuur even stil voor het opnieuw springt", () => {
  for (const t of [2.9, 3.4, 3.9]) {
    assert.ok(voordoenFiguren({ soort: "muur" }, t).figuren[0].pose.lift < 1);
  }
});
