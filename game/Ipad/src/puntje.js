// Puntje op de iPad: dezelfde rig en stem als op het grote scherm (game/src/onboarding),
// via de relay-server bereikbaar onder /ipad/onboarding/ en /ipad/stem/.
import { maakRig } from "../onboarding/rig.js";
import { laadStem, speel, stopStem } from "../onboarding/stem.js";
import { ZINNEN, GROEPEN } from "../onboarding/script.js";
import { laadKrabbelStem } from "../onboarding/krabbelstem.js";

const houder = document.getElementById("puntje");
const rig = maakRig(houder);
laadStem(GROEPEN.ipadStart);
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
const GROET = ["i1", "i2", "i3"];
const GROET_GROEP = "ipadGroet";
const SAMEN_START = 20000;
const MAX_WACHTEN = 8000;
const VOORRANG = 200;
const VERGETEN = 12000;
const GEEN_ANTWOORD = 1000;
const GEEN_BEURT = 1500;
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

let praatAan = false;

function meld(aan, groep, af = false) {
  praatAan = aan;
  melder?.({ type: "praat", aan, groep, af });
}

// Praat Puntje nu? (dan telt de iPad de stilte niet: het kind luistert)
export function praatNu() {
  return praatAan;
}

function anderPraat() {
  return ander.praat && performance.now() - ander.sinds < VERGETEN;
}

function vraagServer(mijn) {
  return new Promise((klaar) => {
    if (serverBeurten === false) {
      klaar(null);
      return;
    }
    wachtOpServer.set(mijn, klaar);
    const verstuurd = melder?.({ type: "beurt", vraag: mijn });
    if (!verstuurd) {
      wachtOpServer.delete(mijn);
      klaar(null);
      return;
    }
    // Geen beurt, maar de andere iPad praat ook niet: dan hangt de beurt vast, dus toch praten.
    const begin = performance.now();
    const kijk = () => {
      if (!wachtOpServer.has(mijn)) return;
      if ((serverBeurten && !anderPraat()) || performance.now() - begin > MAX_WACHTEN) {
        wachtOpServer.delete(mijn);
        klaar(true);
        return;
      }
      setTimeout(kijk, 500);
    };
    setTimeout(kijk, GEEN_BEURT);
    if (serverBeurten) return;
    setTimeout(() => {
      if (!wachtOpServer.has(mijn) || serverBeurten) return;
      wachtOpServer.delete(mijn);
      serverBeurten = false;
      klaar(null);
    }, GEEN_ANTWOORD);
  });
}

async function wachtZonderServer(mijn) {
  if (mijnSpeler > 1) await new Promise((r) => setTimeout(r, VOORRANG));
  const tot = performance.now() + MAX_WACHTEN;
  while (anderPraat() && performance.now() < tot) {
    await new Promise((r) => setTimeout(r, 100));
    if (mijn !== beurt) return false;
  }
  return mijn === beurt;
}

async function wachtOpBeurt(mijn) {
  const antwoord = await vraagServer(mijn);
  if (antwoord === null) return wachtZonderServer(mijn);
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

// "Ben je er nog?": Puntje komt groot naar voren, en gaat daarna terug naar zijn plek.
export function naarVoren(aan) {
  houder.classList.toggle("voren", aan);
}

// Na het versturen: Puntje meteen (zonder animatie) terug buiten beeld, klaar voor het volgende kind.
export function zetTerug() {
  houder.style.transition = "none";
  houder.classList.remove("binnen", "weg", "voren");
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

function groetGehoord() {
  const anderZei = ander.gezegd.get(GROET_GROEP) ?? -Infinity;
  return performance.now() - anderZei < SAMEN_START;
}

// Zegt de zinnen van een groep na elkaar. Een nieuwe zeg() onderbreekt de vorige.
// bijZin(id) wordt opgeroepen telkens een zin begint (bv. om iets mee te laten bewegen).
export async function zeg(groep, bijZin, geldig) {
  if (!binnen) return false;
  geefBeurtTerug(beurt);
  const mijn = ++beurt;
  stopStem();
  if (!(await wachtOpBeurt(mijn))) {
    if (mijn === beurt) meld(false);
    return false;
  }
  if (geldig && !geldig()) {
    geefBeurtTerug(mijn);
    meld(false);
    return false;
  }
  const ids = groetGehoord()
    ? GROEPEN[groep].filter((id) => !GROET.includes(id))
    : GROEPEN[groep];
  meld(true, groep);
  const gezegd = await zegZinnen(mijn, ids, bijZin);
  if (mijn === beurt) meld(false, groep, gezegd);
  geefBeurtTerug(mijn);
  return gezegd;
}

export function zegNu(ids, bijZin) {
  geefBeurtTerug(beurt);
  const mijn = ++beurt;
  stopStem();
  meld(false);
  return zegZinnen(mijn, ids, bijZin);
}

async function zegZinnen(mijn, ids, bijZin) {
  for (const id of ids) {
    rig.houding(ZINNEN[id].houding);
    bijZin?.(id);
    await speel(id);
    if (mijn !== beurt) return false;
    if (id === GROET.at(-1)) melder?.({ type: "praat", aan: true, groep: GROET_GROEP, af: true });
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
