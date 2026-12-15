// Ziet de Femto niemand meer? 0-5 s: stil tellen. 5-15 s: "Ben je er nog?" op de TV.
// Na 15 s: terug naar het begin (wachtscherm). Iemand gezien = teller op 0, vraag weg.
// In het begin lopen de kinderen nog van de iPad naar de TV: dan telt het pas als er iemand gezien is,
// of (komt er nooit iemand) vanaf `aankomst` ms na de start.
export const AFWEZIG = { vraag: 5000, terug: 15000, aankomst: 30000 };

export function maakAfwezig() {
  let begin = null;
  let gezien = false;
  let sinds = null;
  return {
    // iemand: ziet de Femto iemand? nu: ms. Geeft "er", "stil", "vraag" of "terug".
    stap(iemand, nu) {
      begin ??= nu;
      if (iemand) {
        gezien = true;
        sinds = null;
        return "er";
      }
      if (!gezien) {
        if (nu - begin < AFWEZIG.aankomst) return "stil";
        sinds ??= begin + AFWEZIG.aankomst;
      }
      sinds ??= nu;
      const weg = nu - sinds;
      if (weg >= AFWEZIG.terug) return "terug";
      if (weg >= AFWEZIG.vraag) return "vraag";
      return "stil";
    },
    reset() {
      begin = null;
      gezien = false;
      sinds = null;
    },
  };
}
