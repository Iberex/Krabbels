import { test } from "node:test";
import assert from "node:assert/strict";
import { maakHandvraag, stap } from "../src/onboarding/handvraag.js";

// Speelt de vraag af in stapjes van 50 ms; Puntje praat 2,5 s per zin. wereld(nu) geeft aanwezig en hand.
function speel(aantal, wereld) {
  const staat = maakHandvraag(aantal);
  const gezegd = [];
  const gekoppeld = [];
  let praatTot = -1;
  let nu = 0;
  for (; nu < 90000 && !staat.klaar; nu += 50) {
    const uit = stap(staat, { ...wereld(nu, staat), spreekt: nu < praatTot, nu });
    if (uit.zeg) {
      gezegd.push(uit.zeg);
      praatTot = nu + 2500;
    }
    if (uit.slot !== undefined) gekoppeld.push([uit.krabbel, uit.slot]);
  }
  return { gezegd, gekoppeld, nu, klaar: staat.klaar };
}

test("alleen: één hand volstaat, ook als er nog iemand in beeld staat", () => {
  const r = speel(1, (nu) => ({ aanwezig: [true, true], hand: [false, nu > 2000] }));
  assert.deepEqual(r.gezegd, ["k1", "k3"]);
  assert.deepEqual(r.gekoppeld, [[0, 1]]);
});

test("met twee: elke Krabbel krijgt een andere speler, in de volgorde van de handen", () => {
  const r = speel(2, (nu, { vraag }) => ({ aanwezig: [true, true], hand: [vraag === 1, vraag === 0] }));
  assert.deepEqual(r.gezegd, ["k1", "k3", "k2", "k3"]);
  assert.deepEqual(r.gekoppeld, [[0, 1], [1, 0]]);
});

test("allebei tegelijk een hand omhoog: toch elk een eigen Krabbel", () => {
  const r = speel(2, () => ({ aanwezig: [true, true], hand: [true, true] }));
  assert.deepEqual(r.gekoppeld, [[0, 0], [1, 1]]);
});

test("geen hand: Puntje herinnert één keer en gaat daarna verder", () => {
  const r = speel(1, () => ({ aanwezig: [true, false], hand: [false, false] }));
  assert.deepEqual(r.gezegd, ["k1", "k4"]);
  assert.deepEqual(r.gekoppeld, []);
  assert.ok(r.klaar && r.nu < 14000, `${r.nu}`);
});

test("twee Krabbels maar één kind: de tweede vraag blijft niet hangen", () => {
  const r = speel(2, () => ({ aanwezig: [true, false], hand: [true, false] }));
  assert.deepEqual(r.gekoppeld, [[0, 0]]);
  assert.ok(r.klaar && r.nu < 12000, `${r.nu}`);
});

test("zonder Krabbels wordt er niets gevraagd", () => {
  assert.equal(maakHandvraag(0).klaar, true);
});
