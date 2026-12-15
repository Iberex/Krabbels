// Start valt soms weg: een iPad die lang op het startscherm stond, heeft vaak een halfdode verbinding
// die pas na de "close" (+2 s) opnieuw verbindt. Een tik in dat gat ging verloren (geen licht).
// Lukt het versturen niet, dan sturen we Start alsnog zodra de verbinding terug is (als het recent was).
export const START_NOG_GELDIG = 5000;

export function maakStartWacht() {
  let sinds = null;
  return {
    verstuurd(gelukt, nu) {
      sinds = gelukt ? null : nu;
    },
    // true = stuur Start nu (nog eens)
    naVerbinden(nu) {
      const opnieuw = sinds !== null && nu - sinds < START_NOG_GELDIG;
      sinds = null;
      return opnieuw;
    },
  };
}
