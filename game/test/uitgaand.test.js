import { test } from "node:test";
import assert from "node:assert/strict";
import { maakUitgaand } from "../src/uitgaand.js";

test("met verbinding gaat alles meteen weg", () => {
  const uit = maakUitgaand();
  assert.equal(uit.stuur({ type: "status", bezig: true }, true), true);
  assert.deepEqual(uit.naVerbinden().map((b) => b.type), ["status"]);
});

test("zonder verbinding gaat de wereld-tekening (met score) niet verloren", () => {
  const uit = maakUitgaand();
  const wereld = { type: "wereld", tekeningen: [{ speler: 1 }], tijd: 41000 };
  assert.equal(uit.stuur(wereld, false), false);
  assert.deepEqual(uit.naVerbinden(), [wereld]);
  assert.deepEqual(uit.naVerbinden(), [], "maar wel maar één keer");
});

test("de laatste stand (status, uitnodiging, wereldfase) wordt na herverbinden hersteld", () => {
  const uit = maakUitgaand();
  uit.stuur({ type: "status", bezig: false }, false);
  uit.stuur({ type: "status", bezig: true }, false);
  uit.stuur({ type: "wereldfase", fase: "zwart" }, false);
  uit.stuur({ type: "uitnodiging", aan: false }, false);
  const bericht = uit.naVerbinden();
  assert.deepEqual(bericht.find((b) => b.type === "status"), { type: "status", bezig: true });
  assert.deepEqual(bericht.find((b) => b.type === "wereldfase"), { type: "wereldfase", fase: "zwart" });
  assert.deepEqual(bericht.find((b) => b.type === "uitnodiging"), { type: "uitnodiging", aan: false });
  assert.equal(bericht.length, 3);
});

test("de stand blijft ook na een herverbinding nog onthouden (tweede keer weer)", () => {
  const uit = maakUitgaand();
  uit.stuur({ type: "status", bezig: true }, true);
  assert.equal(uit.naVerbinden().length, 1);
  assert.equal(uit.naVerbinden().length, 1);
});

test("de wachtrij loopt niet eindeloos vol", () => {
  const uit = maakUitgaand();
  for (let i = 0; i < 500; i++) uit.stuur({ type: "wereld", tijd: i }, false);
  assert.ok(uit.naVerbinden().length <= 20);
});

test("wegwerp-berichten (stand) worden zonder verbinding laten vallen", () => {
  const uit = maakUitgaand();
  assert.equal(uit.stuur({ type: "stand", scene: "x" }, false), false);
  assert.deepEqual(uit.naVerbinden(), []);
});
