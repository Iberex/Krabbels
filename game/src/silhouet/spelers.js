export const SPELERS = [{ kleur: "#5398ff" }, { kleur: "#ff7a45" }];
export const SAMEN_KLEUR = { kleur: "#ffd447" };
export const INKT = "#333333";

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
