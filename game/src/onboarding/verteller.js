import { ZINNEN, GROEPEN } from "./script.js";
import { kies, speel, stopStem } from "./stem.js";
import { TEST } from "../config.js";

const PAUZE = 250;

let beurt = 0;
let rig = null;
let muziek = null;
// wie er op een zin van Puntje antwoordt (GameScene zet dit), of null
let antwoorder = null;
export const verteller = { bezig: false };

const wacht = (ms) => new Promise((klaar) => setTimeout(klaar, ms));

function ondertitel(tekst) {
  const element = document.getElementById("ondertitel");
  if (!element) return;
  element.textContent = TEST ? tekst : "";
}

export function zetRig(nieuw) {
  rig = nieuw;
}

// antwoord(krabbel) => Promise: laat de Krabbel(s) iets terugbrabbelen. null = niemand luistert.
export function zetAntwoorder(nieuw) {
  antwoorder = nieuw;
}

export function zetMuziek(nieuw) {
  muziek = nieuw;
}

function volume(waarde) {
  if (muziek && !muziek.pendingRemove && muziek.manager) muziek.setVolume(waarde);
}

export async function zeg(groep, bijZin) {
  const ids = GROEPEN[groep] ?? [groep];
  const mijn = ++beurt;
  verteller.bezig = true;
  volume(0.12);
  for (const id of ids) {
    if (mijn !== beurt) return false;
    const zin = ZINNEN[id];
    rig?.houding(zin.houding);
    const keuze = await kies(id);
    if (mijn !== beurt) return false;
    bijZin?.(id);
    ondertitel(keuze.tekst);
    await speel(keuze.naam);
    if (mijn !== beurt) return false;
    if (zin.krabbel && antwoorder) {
      rig?.houding("rust");
      await wacht(120);
      // tijdens het wachten kan de scene gestopt zijn (zwijg + zetAntwoorder(null))
      if (mijn !== beurt || !antwoorder) return false;
      await antwoorder(zin.krabbel);
      if (mijn !== beurt) return false;
    }
    await wacht(PAUZE);
  }
  if (mijn !== beurt) return false;
  verteller.bezig = false;
  ondertitel("");
  volume(0.4);
  rig?.houding("rust");
  return true;
}

export function zwijg() {
  beurt += 1;
  stopStem();
  verteller.bezig = false;
  ondertitel("");
  volume(0.4);
}
