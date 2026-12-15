// Wat het spel naar de server stuurt, mag niet stil verdwijnen terwijl de verbinding even weg is
// (herverbinden duurt tot ~11 s). Zonder dit raakten de score en de Krabbels van een ronde kwijt,
// en dacht de server na een herverbinding dat het spel niet bezig was.
const STAND = new Set(["status", "uitnodiging", "wereldfase"]); // laatste waarde telt, wordt hersteld
const BEWAAR = new Set(["wereld", "fout"]); // eenmalig, moet aankomen
const MAX_WACHTRIJ = 20;

export function maakUitgaand() {
  const stand = new Map();
  let wachtrij = [];
  return {
    // true = nu versturen; false = niet (en eventueel bewaard)
    stuur(bericht, open) {
      if (STAND.has(bericht.type)) stand.set(bericht.type, bericht);
      if (open) return true;
      if (BEWAAR.has(bericht.type)) {
        wachtrij.push(bericht);
        if (wachtrij.length > MAX_WACHTRIJ) wachtrij.shift();
      }
      return false;
    },
    // Wat na "hallo" nog moet: eerst de bewaarde berichten, dan de laatste stand.
    naVerbinden() {
      const eerst = wachtrij;
      wachtrij = [];
      return [...eerst, ...stand.values()];
    },
  };
}
