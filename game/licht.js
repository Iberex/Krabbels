// Lopend lichtje op de ledstrips: telkens een figuur van scherm wisselt.
// De server (server.js) roept stuurLicht op; de ledserver (../ledstrip/server.mjs) stuurt de strips aan.
// Draait de ledserver niet, of zit de ESP32 niet in de usb, dan gebeurt er gewoon niets.

export const LICHT = {
  adres: process.env.LED_URL ?? "http://127.0.0.1:8090/licht",
  ms: 2500, // hoe lang het lichtje over de strip loopt
  // Na Start wacht het lichtje even. Puntje komt op de iPad als de kop het einde bereikt:
  // vertraging + ±95 % van ms (zie PUNTJE_NA in Ipad/src/ipad.js; pas die mee aan).
  startVertraging: 500,
  strip: { 1: 0, 2: 1 }, // iPad 1 → strip 1, iPad 2 → strip 2
  // Richting van het grote scherm naar die iPad. Loopt het lichtje verkeerd? Wissel "in" en "uit".
  naarIpad: { 1: "in", 2: "in" },
  // Het signaal bij Start (en bij een tekening zonder bruikbare kleur). #cc7722 zag er op de strip oranje uit (leds tonen rood sterk),
  // daarom meer groen. Te oranje? Hoger groen. Te geel? Lager groen. Proberen: node tools/licht.mjs start 1 #e0a010
  oker: "#e0a010",
  wit: "#ffffff", // een heel lichte kleur (zit nu niet bij de pennen)
  // Een Krabbel die vooral zwart getekend is: zwart licht bestaat niet, dus donkerblauw (Ibe).
  // Anders dan het blauw van de blauwe pen (dat wordt helderder blauw, zie ledKleur).
  zwart: "#0010c0",
};

// start: Puntje gaat naar de iPad · tekening: de Krabbel komt naar het spel.
// Start is okergeel; tekening krijgt de kleur van de Krabbel (hoofdkleur).
// Als de Krabbel na het spel door de deur naar Kladland gaat, komt er bewust géén lichtje:
// enkel deze momenten geven licht, al de rest (ook "wereld") wordt genegeerd.
const NAAR_IPAD = new Set(["start"]);
const MET_LICHT = new Set(["start", "tekening"]);

function rgb(kleur) {
  const m = /^#([0-9a-f]{6})$/i.exec(kleur ?? "");
  return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null;
}

// Helderheid 0..1: te donker of te wit is op de ledstrip nauwelijks een kleur.
function helderheid([r, g, b]) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function lengte(punten = []) {
  let som = 0;
  for (let i = 1; i < punten.length; i++) {
    som += Math.hypot(punten[i][0] - punten[i - 1][0], punten[i][1] - punten[i - 1][1]);
  }
  return som;
}

// Een penkleur van de iPad als ledkleur. Zwart (de donkere pen) → donkerblauw.
export function alsLed(kleur) {
  const waarden = rgb(kleur);
  if (!waarden) return LICHT.oker;
  if (helderheid(waarden) < 0.25) return LICHT.zwart;
  if (helderheid(waarden) > 0.9) return LICHT.wit;
  return ledKleur(waarden);
}

// Reserve als de iPad geen zichtbare kleur meestuurt (oude iPad-pagina):
// de kleur met de langste lijnen. Telt weggegumde lijnen nog mee.
// Gom en regenboog zijn geen kleur; niets bruikbaars getekend → okergeel.
export function hoofdkleur(lijnen) {
  const totaal = new Map();
  for (const lijn of lijnen ?? []) {
    if (!rgb(lijn?.kleur)) continue;
    const kleur = lijn.kleur.toLowerCase();
    totaal.set(kleur, (totaal.get(kleur) ?? 0) + lengte(lijn.punten));
  }
  if (totaal.size === 0) return LICHT.oker;
  const [kleur] = [...totaal].sort((a, b) => b[1] - a[1])[0];
  return alsLed(kleur);
}

// Het licht voor een binnengekomen tekening: de kleur die de iPad het meest ziet op de tekening
// (zichtbare pixels, weggegumd telt niet). Stuurt de iPad die niet mee, dan de langste lijnen.
export function kleurVanTekening({ kleur, lijnen } = {}) {
  return rgb(kleur) ? alsLed(kleur) : hoofdkleur(lijnen);
}

// Een kleur van de iPad zo fel en verzadigd mogelijk maken: op de strip is #ff6b5b anders eerder zalmroze dan rood.
// Haalt het grijs (een deel van het kleinste kanaal) eruit en trekt dan het felste kanaal op tot 255.
export function ledKleur([r, g, b]) {
  const grijs = 0.6 * Math.min(r, g, b);
  const kale = [r, g, b].map((c) => c - grijs);
  const max = Math.max(...kale);
  if (max <= 0) return LICHT.wit;
  return `#${kale.map((c) => Math.round((c / max) * 255).toString(16).padStart(2, "0")).join("")}`;
}

export function lichtVoor(moment, speler, kleur = LICHT.oker) {
  const strip = LICHT.strip[speler];
  if (strip === undefined || !MET_LICHT.has(moment)) return null;
  const naar = LICHT.naarIpad[speler];
  const richting = NAAR_IPAD.has(moment) ? naar : naar === "in" ? "uit" : "in";
  return { strips: [strip], richting, ms: LICHT.ms, kleur: moment === "start" ? LICHT.oker : kleur };
}

// Geeft nooit een fout: true als de ledserver het lichtje aannam, anders false.
export function stuurLicht(moment, speler, kleur) {
  const licht = lichtVoor(moment, speler, kleur);
  if (!licht) return Promise.resolve(false);
  const wacht = moment === "start" ? LICHT.startVertraging : 0;
  return new Promise((klaar) => setTimeout(klaar, wacht))
    .then(() =>
      fetch(LICHT.adres, {
        method: "POST",
        body: JSON.stringify(licht),
        signal: AbortSignal.timeout(1000),
      }),
    )
    .then(
      (antwoord) => antwoord.ok,
      () => false,
    );
}
