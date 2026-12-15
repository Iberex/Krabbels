import { HOUDING, vulLijn } from "./obstakels.js";

export const HELFT_DUUR = 1600;

export function maakSamenbrug(gat) {
  return {
    gat,
    delen: [
      { speler: 0, houding: HOUDING.brug, vast: 0, van: 0, tot: 0.5 },
      { speler: 1, houding: HOUDING.brug, vast: 0, van: 1, tot: 0.5 },
    ],
    fase: "bouwen",
    houdt: [false, false],
  };
}

export function vol(deel) {
  return deel.vast / HELFT_DUUR;
}

export function stuk(deel) {
  const lengte = (deel.tot - deel.van) * vol(deel);
  return [deel.van, deel.van + lengte].sort((a, b) => a - b);
}

export function deelVan(brug, speler) {
  return brug.delen.find((deel) => deel.speler === speler) ?? brug.delen[0];
}

export function wieMoet(brug) {
  return brug.fase === "klaar" ? [] : brug.delen.map((deel) => deel.speler);
}

export function stapSamenbrug(brug, houdt, ms, alleen = false) {
  if (brug.fase === "klaar") return null;
  brug.houdt = [0, 1].map((s) => houdt(s, deelVan(brug, s)));
  brug.delen.forEach((deel) => {
    // Een volle helft blijft vol: de twee kinderen hoeven niet tegelijk klaar te zijn.
    if (deel.vast >= HELFT_DUUR) return;
    const doet = alleen ? [0, 1].some((s) => houdt(s, deel)) : houdt(deel.speler, deel);
    deel.vast = Math.min(HELFT_DUUR, vulLijn(deel.vast, doet, ms));
  });
  if (!brug.delen.every((deel) => deel.vast >= HELFT_DUUR)) return null;
  brug.fase = "klaar";
  return "klaar";
}

export function maakAf(brug) {
  brug.delen.forEach((deel) => (deel.vast = HELFT_DUUR));
  brug.fase = "klaar";
}
