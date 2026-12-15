import { ipads, stuur } from "./verbinding.js";

// Wat het tweede scherm toont: "wachten", "zwart", "krabbelland" of "einde" (zie wereld/fase.js).
// Valt de verbinding weg, dan sturen we de fase opnieuw zodra ze terug is.
let fase = null;
let gestuurd = null;

function verstuur() {
  if (!ipads.verbonden) {
    gestuurd = null;
    return;
  }
  if (!fase || gestuurd === fase) return;
  stuur({ type: "wereldfase", fase });
  gestuurd = fase;
}

export function zetWereldfase(nieuw) {
  fase = nieuw;
  verstuur();
}

setInterval(verstuur, 500);
