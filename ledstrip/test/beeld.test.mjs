// node --test test  (in de map ledstrip)
import { test } from "node:test";
import assert from "node:assert/strict";
import { tekenBeeld, helderheden, kopPositie, TOTAAL, STRIPS, WLED } from "../beeld.mjs";

const OKER = [204, 119, 34];
const n = STRIPS[0];
const beeldOp = (t, lichtjes) => { const p = Buffer.alloc(TOTAAL * 3); tekenBeeld(p, lichtjes, t); return p; };
const licht = (extra = {}) => ({ strip: 0, richting: "in", t0: 0, ms: 2000, kleur: OKER, ...extra });

test("bij de start en het einde is alles uit: geen plots aan- of uitspringen", () => {
  for (const u of [0, 1, -0.5, 1.5]) assert.ok(helderheden(n, u).every((h) => h === 0), `u=${u}`);
  assert.ok(beeldOp(2000, [licht()]).every((b) => b === 0));
});

const DT = 1000 / 30; // 30 beelden per seconde, zoals de zender

test("de kop loopt gelijkmatig vooruit, ±3 leds per beeld", () => {
  let vorige = kopPositie(0, n);
  for (let t = DT; t <= 2000; t += DT) {
    const kop = kopPositie(t / 2000, n);
    assert.ok(kop > vorige, `t=${t}`);
    assert.ok(kop - vorige < 3.5, `stap van ${(kop - vorige).toFixed(2)} leds op t=${t}`);
    vorige = kop;
  }
});

test("geen harde randen: tussen twee beelden springt geen led van uit naar vol", () => {
  let vorige = helderheden(n, 0);
  for (let t = DT; t <= 2000; t += DT) {
    const nu = helderheden(n, t / 2000);
    const sprong = Math.max(...nu.map((h, i) => Math.abs(h - vorige[i])));
    assert.ok(sprong < 0.9, `sprong ${sprong.toFixed(2)} op t=${t}`);
    vorige = nu;
  }
});

test("zacht in en uit: in het begin en op het einde zwakker dan in het midden", () => {
  const max = (u) => Math.max(...helderheden(n, u));
  assert.ok(max(0.03) < 0.5 * max(0.5));
  assert.ok(max(0.97) < 0.5 * max(0.5));
  assert.ok(max(0.5) > 0.9);
});

test("een korte staart: maar een handvol leds tegelijk aan", () => {
  const aan = helderheden(n, 0.5).filter((h) => h > 0.01).length;
  assert.ok(aan > 5 && aan < 30, `${aan} leds aan`);
});

test('"uit" is het spiegelbeeld van "in"', () => {
  const heen = beeldOp(700, [licht()]);
  const terug = beeldOp(700, [licht({ richting: "uit" })]);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) assert.equal(terug[(n - 1 - i) * 3 + j], heen[i * 3 + j]);
  }
});

test("enkel de tijd telt: hetzelfde moment geeft hetzelfde beeld, ook met een andere t0", () => {
  assert.deepEqual(beeldOp(900, [licht()]), beeldOp(900, [licht()]));
  assert.deepEqual(beeldOp(1400, [licht({ t0: 500 })]), beeldOp(900, [licht()]));
});

test("strip 2 begint waar WLED hem laat beginnen, en strip 1 blijft dan donker", () => {
  const p = beeldOp(1000, [licht({ strip: 1 })]);
  assert.ok(p.subarray(0, WLED[0] * 3).every((b) => b === 0));
  assert.ok(p.subarray(WLED[0] * 3).some((b) => b > 0));
});

test("de kleur is okergeel op de kop", () => {
  const p = beeldOp(1000, [licht()]);
  let fel = 0;
  for (let i = 1; i < n; i++) if (p[i * 3] > p[fel * 3]) fel = i;
  assert.deepEqual([...p.subarray(fel * 3, fel * 3 + 3)].map((c, j) => Math.abs(c - OKER[j]) <= 25), [true, true, true]);
});
