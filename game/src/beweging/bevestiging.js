// Kalibratiecheck in het intro ("Zwaai eens naar je Krabbel!"): een speler is pas zeker de
// echte speler als die een hand omhoog steekt. Wie buiten de zones staat krijgt van de brug
// nooit een slot, dus die komt hier niet eens voor. De check blokkeert nooit: na `max` ms
// gaat alles gewoon verder met de slots zoals ze zijn.
export const BEVESTIGING = {
  handTijd: 400, // zo lang moet de hand omhoog blijven
  max: 10000, // daarna is de check voorbij, bevestigd of niet
};

export function maakBevestiging() {
  return { start: null, afgesloten: false, handSinds: [null, null], bevestigd: [false, false] };
}

// aanwezig[s]: staat er iemand in slot s; hand[s]: heeft die een hand omhoog.
export function werkBij(staat, aanwezig, hand, nu) {
  staat.start ??= nu;
  [0, 1].forEach((s) => {
    if (!aanwezig[s]) {
      staat.handSinds[s] = null;
      staat.bevestigd[s] = false;
      return;
    }
    staat.handSinds[s] = hand[s] ? (staat.handSinds[s] ?? nu) : null;
    if (staat.handSinds[s] !== null && nu - staat.handSinds[s] >= BEVESTIGING.handTijd) {
      staat.bevestigd[s] = true;
    }
  });
}

export function isKlaar(staat, aanwezig, nu) {
  if (staat.afgesloten) return true; // het intro is voorbij, de check telt niet meer
  if (staat.start === null) return false;
  if (nu - staat.start >= BEVESTIGING.max) return true;
  const wie = [0, 1].filter((s) => aanwezig[s]);
  return wie.length > 0 && wie.every((s) => staat.bevestigd[s]);
}

// Het slot waar het silhouet aan vastgezet wordt (1-speler-modus), of null.
export function vastSlot(staat) {
  const s = staat.bevestigd.indexOf(true);
  return s === -1 ? null : s;
}

export function statusVan(staat, s, aanwezig, nu) {
  if (!aanwezig[s]) return "-";
  if (staat.bevestigd[s]) return "bevestigd";
  return isKlaar(staat, aanwezig, nu) ? "time-out" : "wacht";
}
