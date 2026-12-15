import { spelersVan, ALLEEN } from "../levels/obstakels.js";
import { wieMoet } from "../levels/samenbrug.js";

export function isAlleen(obstakel) {
  return obstakel.speler === ALLEEN;
}

export function wieIsAanDeBeurt(obstakel) {
  if (obstakel.soort === "samenbrug") return wieMoet(obstakel.brug);
  return spelersVan(obstakel);
}
