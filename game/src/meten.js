// Laadtijd meten: open het spel met ?meten en kijk in de console (of window.__metingen).
// Elke stap is de tijd in ms sinds de pagina begon te laden.
const AAN = new URLSearchParams(location.search).has("meten");
const metingen = (window.__metingen ??= { stappen: {}, klaar: false });

export function meet(stap) {
  if (!AAN || stap in metingen.stappen) return;
  metingen.stappen[stap] = Math.round(performance.now());
}

export function meetKlaar() {
  if (!AAN || metingen.klaar) return;
  metingen.klaar = true;
  console.table(metingen.stappen);
}
