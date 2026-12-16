import { test } from "node:test";
import assert from "node:assert/strict";

// config.js leest het venster en de url: genoeg om femto.js zonder browser (en zonder brug) te laden.
globalThis.window ??= { innerWidth: 800, innerHeight: 450, devicePixelRatio: 1 };
globalThis.location ??= { search: "?bron=toetsen" };
globalThis.localStorage ??= { getItem: () => null };

const { zetSpelers } = await import("../src/beweging/femto.js");
const { gebaren } = await import("../src/beweging/gebaren.js");

function speler(id) {
  return {
    id,
    gewrichten: {
      hoofd: [0, -250],
      nek: [0, -40],
      bekken: [0, 460],
      schouder_links: [-200, 0],
      schouder_rechts: [200, 0],
      pols_links: [-220, 300],
      pols_rechts: [220, 300],
    },
    onzeker: [],
  };
}

test("een ander kind op dezelfde plek (handvraag) begint met een schone ijking", () => {
  let nu = 0;
  for (let i = 0; i < 40; i++) zetSpelers([speler(1), null], (nu += 33));
  gebaren[0].herstelTot = 1e9; // toestand van het eerste kind
  gebaren[0].anker = "oud";
  zetSpelers([speler(7), null], (nu += 33));
  assert.equal(gebaren[0].herstelTot, -Infinity);
  assert.notEqual(gebaren[0].anker, "oud");
});

test("hetzelfde kind houdt zijn ijking", () => {
  let nu = 10000;
  zetSpelers([speler(3), null], (nu += 33));
  zetSpelers([speler(3), null], (nu += 33));
  gebaren[0].herstelTot = 1e9;
  zetSpelers([speler(3), null], (nu += 33));
  assert.equal(gebaren[0].herstelTot, 1e9);
});
