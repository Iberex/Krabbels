export const VASTHOUDEN = 600;

export function maakVasthouder(aantal = 2, duur = VASTHOUDEN) {
  const laatst = Array.from({ length: aantal }, () => null);
  return function houdVast(spelers, nu) {
    return laatst.map((vorige, s) => {
      const speler = spelers?.[s] ?? null;
      if (speler) {
        laatst[s] = { speler, gezien: nu };
        return { speler, vers: true };
      }
      if (vorige && nu - vorige.gezien <= duur) {
        return { speler: vorige.speler, vers: false };
      }
      laatst[s] = null;
      return { speler: null, vers: true };
    });
  };
}
