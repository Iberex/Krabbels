import { test } from "node:test";
import assert from "node:assert/strict";
import { PLATFORMS, DEUR, route, kiesPlek, boog } from "../src/wereld/plekken.js";

test("op hetzelfde platform is het gewoon lopen", () => {
  assert.deepEqual(route("rechtsOnder", 1000, "rechtsOnder", 1500), [
    { soort: "loop", platform: "rechtsOnder", x: 1500, y: 799 },
  ]);
});

test("van de deur naar rechtsonder: lopen, springen en weer lopen", () => {
  const stappen = route(DEUR.platform, DEUR.x, "rechtsOnder", 1600);
  assert.equal(stappen.at(-1).x, 1600);
  assert.equal(stappen.at(-1).platform, "rechtsOnder");
  assert.ok(stappen.some((s) => s.soort === "spring"));
  // elke sprong vertrekt waar de vorige stap eindigde
  stappen.forEach((stap, i) => {
    if (stap.soort !== "spring") return;
    assert.equal(stap.van.x, stappen[i - 1].x);
    assert.equal(stap.van.y, stappen[i - 1].y);
  });
});

test("over het water lopen ze over de brug, en van boven naar rechts over de helling", () => {
  const brug = route("linksOnder", 200, "rechtsOnder", 1500);
  const i = brug.findIndex((s) => s.soort === "pad");
  assert.ok(i > 0, "geen brug");
  assert.equal(brug[i].punten[0].x, brug[i - 1].x);
  assert.ok(brug[i].punten.some((p) => p.y < 799 - 40), "de brug gaat omhoog");
  const terug = route("rechtsBoven", 1500, "linksBoven", 400);
  const helling = terug.find((s) => s.soort === "pad");
  assert.ok(helling.punten[0].x > helling.punten.at(-1).x, "terug is van rechts naar links");
});

test("een nieuwe plek ligt op een platform en niet bovenop een ander", () => {
  const bezet = [];
  for (let i = 0; i < 12; i++) {
    const plek = kiesPlek(bezet);
    const { van, tot } = PLATFORMS[plek.platform];
    assert.ok(plek.x >= van && plek.x <= tot);
    bezet.push(plek);
  }
  const op = (p) => bezet.filter((b) => b.platform === p).map((b) => b.x).sort((a, b) => a - b);
  Object.keys(PLATFORMS).forEach((p) => {
    const xs = op(p);
    xs.slice(1).forEach((x, i) => assert.ok(x - xs[i] >= 100, `${p}: te dicht`));
  });
});

test("een sprong begint en eindigt op de grond en gaat erboven", () => {
  const van = { x: 525, y: 799 };
  const naar = { x: 905, y: 799 };
  assert.deepEqual(boog(van, naar, 110, 0), van);
  assert.deepEqual(boog(van, naar, 110, 1), naar);
  assert.ok(Math.abs(boog(van, naar, 110, 0.5).y - (799 - 110)) < 0.001);
});
