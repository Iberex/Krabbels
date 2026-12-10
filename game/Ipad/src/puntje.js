// Puntje op de iPad: dezelfde rig en stem als op het grote scherm (game/src/onboarding),
// via de relay-server bereikbaar onder /ipad/onboarding/ en /ipad/stem/.
import { maakRig } from "../onboarding/rig.js";
import { laadStem, speel, stopStem } from "../onboarding/stem.js";
import { ZINNEN, GROEPEN } from "../onboarding/script.js";
import { laadKrabbelStem } from "../onboarding/krabbelstem.js";

const houder = document.getElementById("puntje");
const rig = maakRig(houder);
laadStem();
laadKrabbelStem();

// wie er op een zin van Puntje antwoordt (de levende Krabbel, zie ipad.js), of null
let antwoorder = null;
export function zetAntwoorder(nieuw) {
  antwoorder = nieuw;
}

let beurt = 0;
let binnen = false;

// Puntje vliegt binnen (na "Wacht, ik kom naar jou!" op het grote scherm) of weer weg.
export function kom() {
  binnen = true;
  houder.classList.add("binnen");
}

export function ga() {
  binnen = false;
  zwijg();
  houder.classList.remove("binnen");
}

// Puntje vliegt samen met de Krabbel naar boven het scherm uit (1D).
export function draagWeg() {
  binnen = false;
  houder.classList.add("weg");
}

// Na het versturen: Puntje meteen (zonder animatie) terug buiten beeld, klaar voor het volgende kind.
export function zetTerug() {
  houder.style.transition = "none";
  houder.classList.remove("binnen", "weg");
  houder.offsetWidth;
  houder.style.transition = "";
}

export function zwijg() {
  beurt += 1;
  stopStem();
  rig.houding("rust");
}

// Zegt de zinnen van een groep na elkaar. Een nieuwe zeg() onderbreekt de vorige.
// bijZin(id) wordt opgeroepen telkens een zin begint (bv. om iets mee te laten bewegen).
export async function zeg(groep, bijZin) {
  if (!binnen) return false;
  const mijn = ++beurt;
  stopStem();
  for (const id of GROEPEN[groep]) {
    rig.houding(ZINNEN[id].houding);
    bijZin?.(id);
    await speel(id);
    if (mijn !== beurt) return false;
    if (ZINNEN[id].krabbel && antwoorder) {
      rig.houding("rust");
      await new Promise((r) => setTimeout(r, 120));
      await antwoorder(ZINNEN[id].krabbel);
      if (mijn !== beurt) return false;
    }
    await new Promise((r) => setTimeout(r, ZINNEN[id].pauze ?? 250));
    if (mijn !== beurt) return false;
  }
  rig.houding("rust");
  return true;
}
