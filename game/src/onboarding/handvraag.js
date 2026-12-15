// "Van wie is deze Krabbel? Steek je hand op!" Puntje vraagt het per Krabbel; wie zijn hand opsteekt, hoort erbij.
// Pure logica (test/handvraag.test.js): GameScene voert uit wat stap() teruggeeft. Blokkeert nooit: zonder
// antwoord gaat het vanzelf verder. Hoe lang een hand omhoog moet, staat in beweging/bevestiging.js.
import { maakBevestiging, werkBij } from "../beweging/bevestiging.js";

export const HANDVRAAG = {
  vanaf: 1200, // zo lang na het begin van de vraag tellen handen mee (niet wie toevallig nog zwaaide)
  herinner: 4500, // zo lang na de vraag: "Ik zie nog geen hand"
  max: 10000, // zo lang na de vraag gaat het toch verder
  niemand: 3000, // staat er niemand (meer) die kan antwoorden
  vast: 20000, // noodrem, ook als de stem blijft hangen
  antwoord: 900, // minstens zo lang "Aha, jij bent het!"
};

export function maakHandvraag(aantal) {
  return { aantal, vraag: 0, fase: "begin", slots: [], klaar: aantal < 1 };
}

function volgende(staat) {
  staat.vraag += 1;
  staat.fase = "begin";
  staat.klaar = staat.vraag >= staat.aantal;
}

// aanwezig[s] en hand[s] per slot van de Femto; spreekt = Puntje is nog bezig.
// Geeft terug wat er moet gebeuren: { zeg } en/of { krabbel, slot } (die Krabbel hoort bij dat slot).
export function stap(staat, { aanwezig, hand, spreekt, nu }) {
  if (staat.klaar) return {};
  if (staat.fase === "begin") {
    Object.assign(staat, { fase: "vraagt", sinds: nu, stilSinds: null, herinnerd: false, handen: maakBevestiging() });
    return { zeg: staat.vraag === 0 ? "k1" : "k2" };
  }
  if (staat.fase === "antwoord") {
    const uitgepraat = !spreekt && nu - staat.sinds >= HANDVRAAG.antwoord;
    if (uitgepraat || nu - staat.sinds >= HANDVRAAG.vast) volgende(staat);
    return {};
  }

  const vrij = aanwezig.map((er, s) => Boolean(er) && !staat.slots.includes(s));
  if (nu - staat.sinds >= HANDVRAAG.vanaf) {
    werkBij(staat.handen, vrij, hand, nu);
    const wie = [staat.vraag, 1 - staat.vraag].find((s) => staat.handen.bevestigd[s]);
    if (wie !== undefined) {
      staat.slots[staat.vraag] = wie;
      staat.fase = "antwoord";
      staat.sinds = nu;
      return { zeg: "k3", krabbel: staat.vraag, slot: wie };
    }
  }
  if (!spreekt) staat.stilSinds ??= nu;
  const stil = staat.stilSinds === null ? 0 : nu - staat.stilSinds;
  const iemand = vrij.some(Boolean);
  if (stil >= (iemand ? HANDVRAAG.max : HANDVRAAG.niemand) || nu - staat.sinds >= HANDVRAAG.vast) {
    volgende(staat);
    return {};
  }
  if (iemand && !staat.herinnerd && stil >= HANDVRAAG.herinner) {
    staat.herinnerd = true;
    return { zeg: "k4" };
  }
  return {};
}
