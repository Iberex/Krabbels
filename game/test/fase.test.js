import test from "node:test";
import assert from "node:assert/strict";
import { maakFase, BORD_NA, FEEST_DUUR } from "../src/wereld/fase.js";

test("tijdens het spel is het tweede scherm zwart, zonder scorebord", () => {
  const f = maakFase();
  assert.equal(f.stand(0).bord, true);
  f.ontvang("zwart", 1);
  assert.deepEqual(f.stand(2), { fase: "zwart", zwart: true, feest: false, bord: false });
  f.ontvang("krabbelland", 3);
  assert.deepEqual(f.stand(4), { fase: "krabbelland", zwart: false, feest: false, bord: false });
});

test("het scorebord komt pas als hun Krabbel binnen is", () => {
  const f = maakFase();
  f.ontvang("einde", 100);
  assert.equal(f.stand(100 + BORD_NA - 0.1).bord, false);
  assert.equal(f.stand(100 + BORD_NA + 0.1).bord, true);
});

test("het feest loopt door als het grote scherm al wacht, en stopt dan vanzelf", () => {
  const f = maakFase();
  f.ontvang("einde", 100);
  assert.equal(f.ontvang("wachten", 107), false);
  assert.equal(f.stand(108).feest, true);
  assert.equal(f.stand(100 + FEEST_DUUR + 0.1).fase, "wachten");
});

test("een nieuw spel breekt het feest af", () => {
  const f = maakFase();
  f.ontvang("einde", 100);
  assert.equal(f.ontvang("zwart", 109), true);
  assert.equal(f.stand(109).zwart, true);
});
