import { STAND, metHoogte } from "./pose.js";
import { brugHoek, spelersVan, SAMEN, ALLEEN } from "../levels/obstakels.js";
import { actiefDeel, wieMoet } from "../levels/samenbrug.js";

const VLAK = 8;

export function meng(van, naar, deel) {
  const pose = { ...van };
  for (const [naam, waarde] of Object.entries(naar)) {
    const begin = van[naam] ?? 0;
    pose[naam] = begin + (waarde - begin) * deel;
  }
  return pose;
}

const armenOp = (hoek) => ({ ...STAND, sR: hoek, eR: 0, sL: hoek, eL: 0 });

const POSE = {
  muur: () => ({ ...STAND, lift: 220 }),
  plafond: () => metHoogte(STAND, -1, false, true),
  gat: (gat) => armenOp(brugHoek(gat)),
  ladder: () => ({ ...STAND, sR: 75, eR: 0, sL: -75, eL: 0 }),
};

const WOORD = {
  muur: () => "SPRING!",
  plafond: () => "BUK!",
  gat: (gat) => armenWoord(brugHoek(gat)),
  ladder: () => "ARMEN OMHOOG!",
};

function armenWoord(hoek) {
  return Math.abs(hoek) < VLAK ? "ARMEN RECHT!" : "ARMEN SCHUIN!";
}

function deelVan(obstakel, speler) {
  const { brug } = obstakel;
  return actiefDeel(brug) ?? brug.delen.find((deel) => deel.speler === speler);
}

export function voordoenPose(obstakel, speler = 0) {
  if (obstakel.soort === "samenbrug") return armenOp(deelVan(obstakel, speler).houding.hoek);
  return POSE[obstakel.soort](obstakel);
}

export function voordoenWoord(obstakel, speler = 0) {
  if (obstakel.soort === "samenbrug") return armenWoord(deelVan(obstakel, speler).houding.hoek);
  return WOORD[obstakel.soort](obstakel);
}

export function isAlleen(obstakel) {
  return obstakel.speler === ALLEEN;
}

export function wieIsAanDeBeurt(obstakel) {
  if (obstakel.soort === "samenbrug") return wieMoet(obstakel.brug, isAlleen(obstakel));
  return spelersVan(obstakel);
}

export function moetSamen(obstakel) {
  if (obstakel.soort === "samenbrug") return obstakel.brug.fase === "samen";
  return obstakel.speler === SAMEN;
}
