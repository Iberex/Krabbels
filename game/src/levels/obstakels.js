import { gebaren, houdtHoek } from "../beweging/gebaren.js";
import { pagina } from "./levels.js";

const HOEK_MARGE = 25;
const SPRONG_GELDIG = 900;
const LOSLATEN = 0.6;

export const SAMEN = "samen";
export const ALLEEN = "alleen";

export const LIJN_DUUR = { gat: 1400, ladder: 1800 };

export const HOUDING = {
  recht: { hoek: 0, marge: 20 },
  // De brug met twee: allebei gewoon armen wijd, met meer ruimte dan een gewone houding.
  brug: { hoek: 0, marge: 35 },
};

export function houdtHouding(speler, houding, nu = performance.now()) {
  return houdtHoek(gebaren[speler], houding.hoek, houding.marge, nu);
}

export const OBSTAKEL_TOETS = {
  gat: "B",
  ladder: "L",
  muur: "UP",
  plafond: "DOWN",
};
export const OBSTAKEL_GELUID = {
  muur: "sprong",
  plafond: "buk",
  gat: "vullen",
  ladder: "vullen",
};

export function verdeelBeurten(obstakels, aantalSpelers = 2) {
  obstakels.forEach((obstakel, i) => {
    const vorige = obstakels[i - 1];
    obstakel.deel = vorige?.level === obstakel.level ? vorige.deel + 1 : 0;
    if (aantalSpelers < 2) obstakel.speler = ALLEEN;
    else if (obstakel.soort === "samenbrug") obstakel.speler = SAMEN;
    else if (pagina(obstakel.level).samen === obstakel.deel) obstakel.speler = SAMEN;
    else obstakel.speler = obstakel.deel % 2;
  });
}

export function spelersVan(obstakel) {
  const beide = obstakel.speler === SAMEN || obstakel.speler === ALLEEN;
  return beide ? [0, 1] : [obstakel.speler];
}

// Wie alleen speelt en zijn hand opstak, speelt: iemand anders in beeld telt dan niet mee.
// Staat er niemand meer in dat slot (geen rusthouding), dan telt opnieuw iedereen, zodat het spel nooit vastloopt.
let vastSlot = null;
export function zetVasteSpeler(slot) {
  vastSlot = slot;
}

function gedaan(obstakel, doet) {
  const eenSpeler = obstakel.speler === ALLEEN && vastSlot !== null && gebaren[vastSlot].normaal !== null;
  const spelers = eenSpeler ? [vastSlot] : spelersVan(obstakel);
  return obstakel.speler === ALLEEN ? spelers.some(doet) : spelers.every(doet);
}

export function brugHoek(gat) {
  const hoek = Math.atan2(gat.van - gat.naar, gat.rechts - gat.links);
  return (hoek * 180) / Math.PI;
}

export function gebaarGelukt(obstakel, nu) {
  return gedaan(obstakel, (s) => {
    if (obstakel.soort === "muur") return nu - gebaren[s].springAt < SPRONG_GELDIG;
    return gebaren[s].bukt;
  });
}

export function houdtVast(obstakel, nu = performance.now()) {
  return gedaan(obstakel, (s) => {
    const staat = gebaren[s];
    if (obstakel.soort === "ladder") return staat.ladder;
    return houdtHoek(staat, brugHoek(obstakel), HOEK_MARGE, nu);
  });
}

export function vulLijn(vast, houdt, ms) {
  return houdt ? vast + ms : Math.max(0, vast - ms * LOSLATEN);
}
