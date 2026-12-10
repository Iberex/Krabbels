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

// Laadt alles vooraf als blob: Safari speelt geen audio van een server zonder range requests
// (de relay-server van de iPad), wel van een blob.
export function laadStem() {
  return Promise.all(
    Object.keys(ZINNEN).map(async (id) => {
      const audio = geluid(id);
      try {
        const blob = await fetch(`stem/${id}.m4a`).then((r) => r.blob());
        audio.src = URL.createObjectURL(blob);
      } catch {
        // dan blijft het gewone adres staan
      }
    }),
  );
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

// De gedeelde AudioContext (ook voor het gebrabbel van de Krabbel, zie krabbelstem.js).
export function audioContext() {
  maakContext();
  return context;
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
