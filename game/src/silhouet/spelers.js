export const SPELERS = [
  { naam: "SPELER 1", nummer: "1", kleur: "#5398ff", licht: "#bcd6ff" },
  { naam: "SPELER 2", nummer: "2", kleur: "#ff7a45", licht: "#ffc9ae" },
];
export const SAMEN_KLEUR = { kleur: "#ffd447", licht: "#fff1b8" };
export const INKT = "#333333";
export const PAPIER = "#fffdf6";

export function spelerVan(speler) {
  return SPELERS[speler === 1 ? 1 : 0];
}

export function alsGetal(kleur) {
  return parseInt(kleur.slice(1), 16);
}

export function silhouetSpelers(aantalTekeningen) {
  return aantalTekeningen === 2 ? [0, 1] : [null];
}

export function kiesSpeler(spelers, vast) {
  if (vast !== null) return vast;
  return !spelers[0] && spelers[1] ? 1 : 0;
}
