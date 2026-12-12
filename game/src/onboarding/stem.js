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

function ontgrendel() {
  maakContext();
  if (context.state === "running") return;
  context.resume();
  const stil = context.createBufferSource();
  stil.buffer = context.createBuffer(1, 1, context.sampleRate);
  stil.connect(context.destination);
  stil.start();
}

ONTGRENDEL.forEach((soort) =>
  window.addEventListener(soort, ontgrendel, { capture: true }),
);

function laad(id) {
  maakContext();
  if (!buffers.has(id)) {
    const belofte = fetch(`stem/${id}.m4a`)
      .then((r) => r.arrayBuffer())
      .then((ruw) => context.decodeAudioData(ruw))
      .catch(() => {
        buffers.delete(id);
        return null;
      });
    buffers.set(id, belofte);
  }
  return buffers.get(id);
}

export function laadStem() {
  return Promise.all(Object.keys(ZINNEN).map(laad));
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
  if (context.state !== "running") context.resume();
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
