import { HOUDING, LIJN_DUUR, brugHoek, vulLijn } from "./obstakels.js";

export const KNOOP_DUUR = 1600;
const VLAK = 8;

export function houdingVoor(deel) {
  const hoek = brugHoek(deel);
  if (Math.abs(hoek) < VLAK) return HOUDING.recht;
  return hoek < 0 ? HOUDING.schuin : { ...HOUDING.schuin, hoek: -HOUDING.schuin.hoek };
}

export function maakSamenbrug(gaten) {
  return {
    delen: gaten.map((gat, i) => ({
      ...gat,
      speler: i % 2,
      houding: houdingVoor(gat),
      vast: 0,
      klaar: false,
    })),
    beurt: 0,
    knoop: 0,
    fase: "deel",
    houdt: [false, false],
  };
}

export function actiefDeel(brug) {
  return brug.fase === "deel" ? brug.delen[brug.beurt] : null;
}

export function wieMoet(brug, alleen) {
  if (brug.fase === "klaar") return [];
  if (alleen) return [0, 1];
  if (brug.fase === "samen") return brug.delen.map((deel) => deel.speler);
  return [actiefDeel(brug).speler];
}

export function stapSamenbrug(brug, houdt, ms, alleen = false) {
  brug.houdt = [0, 1].map((s) => brug.delen.some((deel) => deel.speler === s && houdt(s, deel)));
  if (brug.fase === "deel") {
    const deel = actiefDeel(brug);
    const doet = alleen ? [0, 1].some((s) => houdt(s, deel)) : houdt(deel.speler, deel);
    deel.vast = vulLijn(deel.vast, doet, ms);
    if (deel.vast < LIJN_DUUR.gat) return null;
    deel.vast = LIJN_DUUR.gat;
    deel.klaar = true;
    brug.beurt += 1;
    if (brug.beurt < brug.delen.length) return "deel";
    brug.fase = alleen ? "klaar" : "samen";
    if (alleen) brug.knoop = KNOOP_DUUR;
    return brug.fase;
  }
  if (brug.fase === "samen") {
    const samen = brug.delen.every((deel) => houdt(deel.speler, deel));
    brug.knoop = vulLijn(brug.knoop, samen, ms);
    if (brug.knoop < KNOOP_DUUR) return null;
    brug.knoop = KNOOP_DUUR;
    brug.fase = "klaar";
    return "klaar";
  }
  return null;
}

export function maakAf(brug) {
  brug.delen.forEach((deel) => {
    deel.vast = LIJN_DUUR.gat;
    deel.klaar = true;
  });
  brug.beurt = brug.delen.length;
  brug.knoop = KNOOP_DUUR;
  brug.fase = "klaar";
}
