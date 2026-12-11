export function silhouetSpelers(aantalTekeningen) {
  return aantalTekeningen === 2 ? [0, 1] : [null];
}

export function kiesSpeler(spelers, vast) {
  if (vast !== null) return vast;
  return !spelers[0] && spelers[1] ? 1 : 0;
}
