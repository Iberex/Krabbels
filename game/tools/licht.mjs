// Test een lichtje zonder te spelen. De ledserver moet draaien (knop "Ledstrip" of: node ledstrip/server.mjs).
//   node tools/licht.mjs start 1             Puntje: groot scherm → iPad 1 (okergeel)
//   node tools/licht.mjs tekening 2 #ff6b5b  Krabbel: iPad 2 → groot scherm, in de kleur van de Krabbel (hier rood)
//   node tools/licht.mjs tekening 1 #2b2e3f  vooral zwart getekend → donkerblauw licht
import { stuurLicht, lichtVoor, hoofdkleur } from "../licht.js";

const [moment = "start", speler = "1", pen] = process.argv.slice(2);
// Een penkleur van de iPad omzetten zoals het spel het doet (zwart → wit, kleuren feller).
const kleur = pen ? hoofdkleur([{ kleur: pen, punten: [[0, 0], [1, 0]] }]) : undefined;
if (!["start", "tekening"].includes(moment)) {
  console.log("Moment moet start of tekening zijn (naar Kladland geeft bewust geen licht).");
  process.exit(1);
}
const licht = lichtVoor(moment, Number(speler), kleur);
if (!licht) {
  console.log(`Speler ${speler} heeft geen strip (enkel 1 of 2).`);
  process.exit(1);
}
const ok = await stuurLicht(moment, Number(speler), kleur);
console.log(
  ok
    ? `Lichtje verstuurd: strip ${licht.strips[0] + 1}, richting "${licht.richting}", ${licht.kleur}, ${licht.ms} ms`
    : "Ledserver niet bereikbaar op poort 8090. Start de knop Ledstrip in de Krabbels Console.",
);
