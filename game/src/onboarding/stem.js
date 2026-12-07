import { ZINNEN } from "./script.js";

const geluiden = new Map();
let context = null;
let analyser = null;
let data = null;
let huidig = null;

function maakContext() {
  if (context) return;
  context = new AudioContext();
  analyser = context.createAnalyser();
  analyser.fftSize = 512;
  data = new Uint8Array(analyser.fftSize);
  analyser.connect(context.destination);
}

["pointerdown", "keydown"].forEach((soort) =>
  window.addEventListener(soort, () => {
    maakContext();
    context.resume();
  }),
);

function geluid(id) {
  let audio = geluiden.get(id);
  if (audio) return audio;
  audio = new Audio(`stem/${id}.m4a`);
  audio.preload = "auto";
  geluiden.set(id, audio);
  return audio;
}

export function laadStem() {
  Object.keys(ZINNEN).forEach(geluid);
}

export function speel(id) {
  maakContext();
  const audio = geluid(id);
  if (!audio.verbonden) {
    context.createMediaElementSource(audio).connect(analyser);
    audio.verbonden = true;
  }
  stopStem();
  huidig = audio;
  audio.currentTime = 0;
  return new Promise((klaar) => {
    audio.onended = klaar;
    audio.onerror = klaar;
    audio.onpause = klaar;
    audio.play().catch(klaar);
  });
}

export function stopStem() {
  if (huidig && !huidig.paused) huidig.pause();
  huidig = null;
}

export function praat() {
  return huidig !== null && !huidig.paused;
}

export function niveau() {
  if (!praat() || !analyser) return 0;
  analyser.getByteTimeDomainData(data);
  let som = 0;
  for (const waarde of data) som += ((waarde - 128) / 128) ** 2;
  return Math.min(1, Math.sqrt(som / data.length) * 5);
}
