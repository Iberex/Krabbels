import { ZINNEN, GROEPEN } from "./script.js";
import { speel, stopStem } from "./stem.js";
import { TEST } from "../config.js";

const PAUZE = 250;

let beurt = 0;
let rig = null;
let muziek = null;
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

export function zetMuziek(nieuw) {
  muziek = nieuw;
}

function volume(waarde) {
  if (muziek && !muziek.pendingRemove && muziek.manager) muziek.setVolume(waarde);
}

export async function zeg(groep) {
  const ids = GROEPEN[groep] ?? [groep];
  const mijn = ++beurt;
  verteller.bezig = true;
  volume(0.12);
  for (const id of ids) {
    if (mijn !== beurt) return false;
    const zin = ZINNEN[id];
    rig?.houding(zin.houding);
    ondertitel(zin.tekst);
    await speel(id);
    if (mijn !== beurt) return false;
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
