// Lopende lichtjes op de ledstrips via WLED, over de usb-kabel (Adalight), zonder wifi.
// Van Senne (github.com/senne-debacker/BAP-DEMO, ledstrip/). In Krabbels:
// - beeld.mjs rekent uit hoe het lichtje eruitziet (enkel op basis van de verstreken tijd);
// - zender.mjs (een worker-thread) houdt de usb-poort open en stuurt de beelden;
// - dit bestand neemt de opdrachten aan, één lichtje per strip tegelijk.
import { Worker } from "node:worker_threads";
import { STRIPS } from "./beeld.mjs";
import { zoekPoort } from "./poort.mjs";

export { STRIPS };
const KLEUR = [224, 160, 16]; // okergeel (#e0a010), zoals LICHT.oker in game/licht.js

export let poort = null;
const bezigTot = STRIPS.map(() => 0);
let zender = null;

function startZender() {
  zender = new Worker(new URL("./zender.mjs", import.meta.url));
  zender.unref();
  zender.on("error", (fout) => { console.error("ledstrip-zender:", fout.message); zender = null; });
  zender.on("exit", () => { zender = null; bezigTot.fill(0); });
}

// De poort zelf houdt de zender open (een COM-poort kan maar één keer open), hier kijken we enkel of hij er is.
export function verbonden() {
  poort = zoekPoort();
  return poort !== null;
}

// Kleur als "#ff821c" of [255, 130, 28].
function leesKleur(k) {
  if (Array.isArray(k) && k.length === 3) return k.map(c => Math.max(0, Math.min(255, Number(c) || 0)));
  const m = /^#?([0-9a-f]{6})$/i.exec(String(k ?? ""));
  return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : KLEUR;
}

// strip: 0 of 1 · richting: "in" (van het begin van de strip naar het einde) of "uit" (terug) · ms: duur · kleur
// Loopt er op die strip nog een lichtje, dan wordt dit genegeerd (dubbel drukken). Geeft true als het vertrekt.
export function lichtje(strip, richting = "in", ms = 1500, kleur = KLEUR) {
  if (!(strip in STRIPS)) return false;
  const nu = Date.now();
  if (nu < bezigTot[strip]) return false;
  bezigTot[strip] = nu + ms + 50;
  if (!zender) startZender();
  zender.postMessage({ strip, richting, ms, kleur: leesKleur(kleur) });
  return true;
}

startZender();
