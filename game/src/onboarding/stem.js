import { ZINNEN } from "./script.js";

const UITLOOP = 300;
const ONTGRENDEL = ["touchend", "click", "keydown", "pointerdown"];

const buffers = new Map();
let context = null;
let analyser = null;
let data = null;
let huidig = null;
let samen = false;

if (navigator.audioSession) navigator.audioSession.type = "playback";

function maakContext() {
  if (context) return;
  context = new AudioContext();
  analyser = context.createAnalyser();
  analyser.fftSize = 512;
  data = new Uint8Array(analyser.fftSize);
  analyser.connect(context.destination);
}

// Op iOS blijft resume() soms eeuwig hangen (na slaapstand of lang stilstaan): dan blijft die iPad stil tot je herlaadt.
// Lukt het niet, dan maakt de volgende tik een nieuwe context. Dat mag alleen tijdens een tik.
const RESUME_GEDULD = 400;
let vastgelopen = false;

function vervangContext() {
  const oud = context;
  context = null;
  vastgelopen = false;
  maakContext();
  oud?.close().catch(() => {});
}

function bewaak(deze) {
  setTimeout(() => {
    if (deze === context && deze.state !== "running") vastgelopen = true;
  }, RESUME_GEDULD);
}

function ontgrendel() {
  maakContext();
  if (context.state === "running") {
    vastgelopen = false;
    return;
  }
  if (vastgelopen || context.state === "closed") vervangContext();
  context.resume().catch(() => {});
  bewaak(context);
  const stil = context.createBufferSource();
  stil.buffer = context.createBuffer(1, 1, context.sampleRate);
  stil.connect(context.destination);
  stil.start();
}

ONTGRENDEL.forEach((soort) =>
  window.addEventListener(soort, ontgrendel, { capture: true }),
);

// iPad Safari zet het geluid op pauze na slaapstand of terugbladeren.
function hervat() {
  if (context && context.state !== "running") context.resume().catch(() => {});
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") hervat();
});
window.addEventListener("pageshow", hervat);

async function haal(id) {
  const antwoord = await fetch(`stem/${id}.m4a`);
  if (!antwoord.ok) throw new Error(`stem ${id}: ${antwoord.status}`);
  return context.decodeAudioData(await antwoord.arrayBuffer());
}

function laad(id) {
  maakContext();
  if (!buffers.has(id)) {
    const belofte = haal(id)
      .catch(() => new Promise((r) => setTimeout(r, 400)).then(() => haal(id)))
      .catch(() => {
        buffers.delete(id);
        return null;
      });
    buffers.set(id, belofte);
  }
  return buffers.get(id);
}

const TEGELIJK = 4;

// Eerst de zinnen die meteen nodig zijn, daarna rustig de rest. speel() laadt zelf wat nog ontbreekt.
export async function laadStem(eerst = []) {
  await Promise.all(eerst.map(laad));
  const rest = Object.keys(ZINNEN).filter((id) => !eerst.includes(id));
  for (let i = 0; i < rest.length; i += TEGELIJK) {
    await Promise.all(rest.slice(i, i + TEGELIJK).map(laad));
  }
}

export function zetSamen(waarde) {
  samen = waarde;
}

export async function kies(id) {
  if (!samen || !ZINNEN[id]?.samen)
    return { naam: id, tekst: ZINNEN[id]?.tekst };
  const naam = `${id}_samen`;
  if (await laad(naam)) return { naam, tekst: ZINNEN[id].samen };
  return { naam: id, tekst: ZINNEN[id].tekst };
}

export async function speel(id) {
  stopStem();
  const mijn = {};
  huidig = mijn;
  const buffer = await laad(id);
  if (huidig !== mijn) return;
  if (!buffer) {
    huidig = null;
    return;
  }
  if (context.state !== "running") {
    // resume() blijft op iOS soms hangen, dus wacht er niet eindeloos op
    await Promise.race([context.resume().catch(() => {}), new Promise((r) => setTimeout(r, 500))]);
    if (huidig !== mijn) return;
    if (context.state !== "running") vastgelopen = true;
  }
  const bron = context.createBufferSource();
  bron.buffer = buffer;
  bron.connect(analyser);
  mijn.bron = bron;
  return new Promise((klaar) => {
    const af = () => {
      clearTimeout(mijn.timer);
      if (huidig === mijn) huidig = null;
      klaar();
    };
    mijn.af = af;
    bron.onended = af;
    mijn.timer = setTimeout(af, buffer.duration * 1000 + UITLOOP);
    bron.start();
  });
}

export function audioContext() {
  maakContext();
  return context;
}

export function stopStem() {
  const oud = huidig;
  huidig = null;
  if (!oud?.bron) return;
  oud.bron.onended = null;
  try {
    oud.bron.stop();
  } catch {
    oud.af?.();
    return;
  }
  oud.af?.();
}

export function praat() {
  return Boolean(huidig?.bron) && context.state === "running";
}

export function niveau() {
  if (!praat()) return 0;
  analyser.getByteTimeDomainData(data);
  let som = 0;
  for (const waarde of data) som += ((waarde - 128) / 128) ** 2;
  return Math.min(1, Math.sqrt(som / data.length) * 5);
}
