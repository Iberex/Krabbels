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
let melder = null;
let mijnSpeler = 1;
const ander = { praat: false, sinds: 0, gezegd: new Map() };
const GEDEELD = new Set(["ipadStart", "ipadLijf", "ipadGezicht", "ipadKlaar"]);
const OVERSLAAN = new Set(["ipadMooi", "ipadKleur", "ipadKlaar"]);
const SAMEN_START = 20000;
const MAX_WACHTEN = 8000;
const VOORRANG = 200;
const VERGETEN = 12000;
const GEEN_ANTWOORD = 1000;
const wachtOpServer = new Map();
let serverBeurten = null;

export function zetMelder(nieuw, speler) {
  melder = nieuw;
  mijnSpeler = speler;
}

export function hoorAnder(bericht) {
  ander.praat = bericht.aan;
  ander.sinds = performance.now();
  if (bericht.af && bericht.groep) ander.gezegd.set(bericht.groep, performance.now());
}

export function hoorBeurt({ id, krijg, rij }) {
  serverBeurten = true;
  if (rij !== undefined) return;
  const klaar = wachtOpServer.get(id);
  if (!klaar) {
    if (krijg) melder?.({ type: "beurt", klaar: id });
    return;
  }
  wachtOpServer.delete(id);
  klaar(krijg);
}

export function verbindingWeg() {
  serverBeurten = null;
  [...wachtOpServer.values()].forEach((klaar) => klaar(null));
  wachtOpServer.clear();
}

function meld(aan, groep, af = false) {
  melder?.({ type: "praat", aan, groep, af });
}

function anderPraat() {
  return ander.praat && performance.now() - ander.sinds < VERGETEN;
}

function vraagServer(mijn, groep) {
  return new Promise((klaar) => {
    if (serverBeurten === false) {
      klaar(null);
      return;
    }
    wachtOpServer.set(mijn, klaar);
    const verstuurd = melder?.({ type: "beurt", vraag: mijn, overslaan: OVERSLAAN.has(groep) });
    if (!verstuurd) {
      wachtOpServer.delete(mijn);
      klaar(null);
      return;
    }
    if (serverBeurten) return;
    setTimeout(() => {
      if (!wachtOpServer.has(mijn) || serverBeurten) return;
      wachtOpServer.delete(mijn);
      serverBeurten = false;
      klaar(null);
    }, GEEN_ANTWOORD);
  });
}

async function wachtZonderServer(mijn, groep) {
  if (mijnSpeler > 1) await new Promise((r) => setTimeout(r, VOORRANG));
  if (OVERSLAAN.has(groep)) return !anderPraat() && mijn === beurt;
  const tot = performance.now() + MAX_WACHTEN;
  while (anderPraat() && performance.now() < tot) {
    await new Promise((r) => setTimeout(r, 100));
    if (mijn !== beurt) return false;
  }
  return mijn === beurt;
}

async function wachtOpBeurt(mijn, groep) {
  const antwoord = await vraagServer(mijn, groep);
  if (antwoord === null) return wachtZonderServer(mijn, groep);
  if (antwoord && mijn !== beurt) {
    geefBeurtTerug(mijn);
    return false;
  }
  return antwoord && mijn === beurt;
}

function geefBeurtTerug(mijn) {
  if (wachtOpServer.has(mijn)) {
    wachtOpServer.get(mijn)(false);
    wachtOpServer.delete(mijn);
  }
  melder?.({ type: "beurt", klaar: mijn });
}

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
  geefBeurtTerug(beurt);
  beurt += 1;
  meld(false);
  stopStem();
  rig.houding("rust");
}

// Zegt de zinnen van een groep na elkaar. Een nieuwe zeg() onderbreekt de vorige.
// bijZin(id) wordt opgeroepen telkens een zin begint (bv. om iets mee te laten bewegen).
export async function zeg(groep, bijZin) {
  if (!binnen) return false;
  geefBeurtTerug(beurt);
  const mijn = ++beurt;
  stopStem();
  if (!(await wachtOpBeurt(mijn, groep))) {
    if (mijn === beurt) meld(false);
    return false;
  }
  const anderZei = ander.gezegd.get(groep) ?? -Infinity;
  if (GEDEELD.has(groep) && performance.now() - anderZei < SAMEN_START) {
    geefBeurtTerug(mijn);
    return false;
  }
  const ids = GROEPEN[groep];
  meld(true, groep);
  const gezegd = await zegZinnen(mijn, ids, bijZin);
  if (mijn === beurt) meld(false, groep, gezegd);
  geefBeurtTerug(mijn);
  return gezegd;
}

async function zegZinnen(mijn, ids, bijZin) {
  for (const id of ids) {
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
