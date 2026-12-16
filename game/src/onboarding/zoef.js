// "ZOOOEF": een tekening vliegt van de iPad naar het grote scherm. Ruis door een filter dat glijdt, geen bestand nodig.
// Staat in onboarding/ omdat het spel én de iPad het gebruiken (de server deelt deze map met de iPad).
//   aan: op het grote scherm, zwelt aan en piekt als de Krabbel (en het lichtje) aankomt.
//   weg: op de iPad, begint luid en hoog en zakt weg terwijl de Krabbel wegvliegt.
import { audioContext, praat } from "./stem.js";

export const ZOEF = {
  duur: 1.2, // s
  piek: 0.75, // waar in de duur hij het luidst is (aan); bij weg is dat vooraan
  volume: 0.18, // niet te luid naast de muziek
  bijPuntje: 0.5, // zachter als Puntje praat
  laag: 250, // Hz
  hoog: 2600, // Hz
};

let ruis = null;

function maakRuis(context) {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * 2), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// vertraging in seconden: zo valt de piek samen met wat je ziet (bv. het lichtje op de ledstrip).
export function zoef({ richting = "aan", vertraging = 0 } = {}) {
  const context = audioContext();
  if (context.state !== "running") context.resume().catch(() => {});
  if (!ruis || ruis.sampleRate !== context.sampleRate) ruis = maakRuis(context);
  const { duur, volume, laag, hoog } = ZOEF;
  const aan = richting === "aan";
  const piek = aan ? ZOEF.piek : 0.15;
  const luid = volume * (praat() ? ZOEF.bijPuntje : 1);
  const start = context.currentTime + Math.max(0, vertraging);
  const top = start + duur * piek;
  const einde = start + duur;

  const bron = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const sterkte = context.createGain();
  bron.buffer = ruis;
  filter.type = "bandpass";
  filter.Q.value = 1.4;
  // aan: van laag naar hoog naar de piek, dan iets terug; weg: van hoog naar laag
  filter.frequency.setValueAtTime(aan ? laag : hoog, start);
  filter.frequency.exponentialRampToValueAtTime(aan ? hoog : hoog * 0.8, top);
  filter.frequency.exponentialRampToValueAtTime(aan ? hoog * 0.6 : laag, einde);
  sterkte.gain.setValueAtTime(0.0001, start);
  sterkte.gain.exponentialRampToValueAtTime(luid, top);
  sterkte.gain.exponentialRampToValueAtTime(0.0001, einde);
  bron.connect(filter).connect(sterkte).connect(context.destination);
  bron.start(start, Math.random() * 0.5);
  bron.stop(einde + 0.05);
}
