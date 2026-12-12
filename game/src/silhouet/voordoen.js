import { STAND, metHoogte } from "./pose.js";
import { brugHoek, spelersVan, ALLEEN } from "../levels/obstakels.js";
import { deelVan, wieMoet } from "../levels/samenbrug.js";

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

export function voordoenPose(obstakel, speler = 0) {
  if (obstakel.soort === "samenbrug") {
    return armenOp(deelVan(obstakel.brug, speler).houding.hoek);
  }
  return POSE[obstakel.soort](obstakel);
}

export function isAlleen(obstakel) {
  return obstakel.speler === ALLEEN;
}

export function wieIsAanDeBeurt(obstakel) {
  if (obstakel.soort === "samenbrug") return wieMoet(obstakel.brug);
  return spelersVan(obstakel);
}
