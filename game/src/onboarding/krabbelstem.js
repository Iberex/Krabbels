// De stem van de Krabbel: gebrabbel, opgebouwd uit korte klankjes per letter.
// Hoe het werkt: public/stem/animalese.wav bevat 26 korte klanken, één per letter (A tot Z, elk 0,15 s, 8-bit, 44,1 kHz).
// Voor elke letter van de tekst spelen we 0,075 s van die klank, sneller afgespeeld = hogere stem. Zo klinkt elke zin
// als een eigen brabbeltje. Met intonatie (een vraag gaat omhoog, blij is hoger, "oei" zakt), een
// klein beetje toevalsvariatie per woord, en zachte randen per letter (minder klikjes).
import { audioContext } from "./stem.js";

const SR = 44100;
const LETTER_BRON = Math.floor(0.15 * SR); // samples per letter in het bestand
const LETTER = 0.075; // seconden per letter in het gebrabbel
const RAND = Math.floor(0.004 * SR); // in- en uitfaden per letter

let bibliotheek = null;
let laden = null;

// Het klankbestand één keer laden (relatief tegenover de pagina: stem/ werkt op het grote scherm én op de iPad).
export function laadKrabbelStem() {
  laden ??= fetch("stem/animalese.wav")
    .then((r) => r.arrayBuffer())
    .then((buffer) => {
      bibliotheek = new Uint8Array(buffer);
    })
    .catch(() => {
      laden = null;
    });
  return laden;
}

// "Dag lieve Krabbel" -> "Dg Le Kl": elk woord wordt eerste + laatste letter.
// Daardoor klinkt het als gebrabbel en niet als een voorgelezen zin.
function kort(tekst) {
  return tekst
    .replace(/[^a-z]/gi, " ")
    .split(" ")
    .map((woord) =>
      woord.length > 1 ? woord[0] + woord[woord.length - 1] : woord,
    )
    .join(" ")
    .replace(/ +/g, " ")
    .trim();
}

// toonhoogte doorheen de zin: k = 0..1 (begin tot einde)
const STEMMING = {
  blij: (k) => 1.08 + 0.1 * Math.sin(k * Math.PI),
  vraag: (k) => (k < 0.6 ? 1 : 1 + (k - 0.6) * 0.9),
  oei: (k) => 0.95 - k * 0.22,
  wow: (k) => 1.15 + 0.15 * Math.sin(k * Math.PI * 2),
  gewoon: () => 1,
};

// Maakt het geluid van één zin. toon = de eigen stemhoogte van deze Krabbel (1 = origineel, hoger = piepiger).
function maakBuffer(context, tekst, toon, stemming) {
  const letters = kort(tekst).toUpperCase();
  const perLetter = Math.floor(LETTER * SR);
  const buffer = context.createBuffer(
    1,
    Math.max(1, letters.length * perLetter),
    SR,
  );
  const uit = buffer.getChannelData(0);
  const kromme = STEMMING[stemming] ?? STEMMING.gewoon;
  let woordToon = 1;
  for (let i = 0; i < letters.length; i += 1) {
    const c = letters.charCodeAt(i) - 65;
    if (c < 0 || c > 25) {
      woordToon = 0.96 + Math.random() * 0.08; // elk woord een tikje anders
      continue;
    }
    const begin = 44 + c * LETTER_BRON;
    const snelheid =
      toon * kromme(i / Math.max(1, letters.length - 1)) * woordToon;
    for (let j = 0; j < perLetter; j += 1) {
      const bron = begin + Math.floor(j * snelheid);
      if (bron >= begin + LETTER_BRON) break;
      const rand = Math.min(1, j / RAND, (perLetter - j) / RAND);
      uit[i * perLetter + j] = ((bibliotheek[bron] - 128) / 128) * rand;
    }
  }
  return { buffer, letters };
}

// Laat de Krabbel iets zeggen. Geeft { klaar, puls } terug:
// klaar = Promise die afloopt als hij uitgepraat is, puls() = 0..1 op het ritme van de lettergrepen (om mee te bewegen).
export function brabbel(
  tekst,
  { toon = 1.4, stemming = "gewoon", volume = 0.55 } = {},
) {
  const context = audioContext();
  if (!bibliotheek || !context) {
    laadKrabbelStem();
    return { klaar: Promise.resolve(), puls: () => 0 };
  }
  const { buffer, letters } = maakBuffer(context, tekst, toon, stemming);
  const bron = context.createBufferSource();
  const luid = context.createGain();
  bron.buffer = buffer;
  luid.gain.value = volume;
  bron.connect(luid).connect(context.destination);
  const start = context.currentTime + 0.02;
  bron.start(start);
  if (context.state !== "running") context.resume();
  const klaar = new Promise((af) => {
    bron.onended = af;
    setTimeout(af, buffer.duration * 1000 + 300);
  });
  const puls = () => {
    const t = (context.currentTime - start) / LETTER;
    if (t < 0 || t >= letters.length) return 0;
    const i = Math.floor(t);
    if (letters[i] === " ") return 0;
    return Math.sin((t - i) * Math.PI);
  };
  return { klaar, puls };
}

// Een eigen stemhoogte per Krabbel: korte beentjes piepen hoger, lange benen zijn wat lager; speler 2 klinkt net anders.
export function toonVoor(benen, speler = 1) {
  const basis = { kort: 1.55, poten: 1.4, lang: 1.2 }[benen] ?? 1.4;
  return basis + (Number(speler) === 2 ? 0.12 : 0);
}
