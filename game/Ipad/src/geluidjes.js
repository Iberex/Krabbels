// Korte klikjes uit WebAudio, dus geen bestanden om te laden.
import { audioContext, praat } from "../onboarding/stem.js";

function toon(van, naar, duur, volume, golf) {
  const context = audioContext();
  if (context.state !== "running") context.resume();
  const nu = context.currentTime;
  const bron = context.createOscillator();
  const luid = context.createGain();
  bron.type = golf;
  bron.frequency.setValueAtTime(van, nu);
  bron.frequency.exponentialRampToValueAtTime(naar, nu + duur);
  luid.gain.setValueAtTime(volume, nu);
  luid.gain.exponentialRampToValueAtTime(0.001, nu + duur);
  bron.connect(luid).connect(context.destination);
  bron.start(nu);
  bron.stop(nu + duur);
}

export const tik = () => toon(900, 700, 0.05, 0.15, "triangle");
export const plof = () => toon(480, 160, 0.12, 0.35, "sine");

// Potlood: een lusje korrelige ruis door een filter. Er is er nooit meer dan één.
const KRAS = { pen: { toon: 3200, volume: 0.09 }, gom: { toon: 900, volume: 0.07 } };
const BIJ_PUNTJE = 0.3;
let ruis = null;
let krast = null;

function maakRuis(context) {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  const korrel = Math.round(context.sampleRate * 0.006);
  let sterkte = 1;
  for (let i = 0; i < data.length; i++) {
    if (i % korrel === 0) sterkte = 0.35 + Math.random() * 0.65;
    data[i] = (Math.random() * 2 - 1) * sterkte;
  }
  return buffer;
}

export function startKras(soort) {
  stopKras();
  const context = audioContext();
  if (context.state !== "running") context.resume().catch(() => {});
  ruis ??= maakRuis(context);
  const bron = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const luid = context.createGain();
  bron.buffer = ruis;
  bron.loop = true;
  filter.type = "bandpass";
  filter.frequency.value = KRAS[soort].toon;
  filter.Q.value = 0.8;
  luid.gain.value = 0;
  bron.connect(filter).connect(luid).connect(context.destination);
  bron.start(0, Math.random());
  krast = { context, bron, luid, volume: KRAS[soort].volume };
  kras(0.3);
}

// snelheid 0..1: harder bij een snelle haal, bijna stil als het potlood stilstaat.
export function kras(snelheid) {
  if (!krast) return;
  const { context, luid } = krast;
  const volume = krast.volume * (praat() ? BIJ_PUNTJE : 1);
  const nu = context.currentTime;
  luid.gain.cancelScheduledValues(nu);
  luid.gain.setTargetAtTime(volume * (0.4 + 0.6 * Math.min(1, snelheid)), nu, 0.02);
  luid.gain.setTargetAtTime(volume * 0.1, nu + 0.12, 0.08);
}

export function stopKras() {
  if (!krast) return;
  const { context, bron, luid } = krast;
  krast = null;
  const nu = context.currentTime;
  luid.gain.cancelScheduledValues(nu);
  luid.gain.setTargetAtTime(0, nu, 0.02);
  bron.stop(nu + 0.1);
}

// Groter of kleiner: een kort, zacht toontje. Hoger naarmate het onderdeel groter is, en nooit twee tegelijk.
let rek = null;

export function rekToon(schaal, groter) {
  const context = audioContext();
  if (context.state !== "running") context.resume().catch(() => {});
  rek?.stop();
  const nu = context.currentTime;
  const hoogte = 260 + 260 * schaal;
  const bron = context.createOscillator();
  const luid = context.createGain();
  bron.type = "sine";
  bron.frequency.setValueAtTime(hoogte, nu);
  bron.frequency.exponentialRampToValueAtTime(hoogte * (groter ? 1.12 : 0.89), nu + 0.07);
  luid.gain.setValueAtTime(0, nu);
  luid.gain.linearRampToValueAtTime(praat() ? 0.04 : 0.12, nu + 0.01);
  luid.gain.exponentialRampToValueAtTime(0.001, nu + 0.07);
  bron.connect(luid).connect(context.destination);
  bron.start(nu);
  bron.stop(nu + 0.08);
  rek = bron;
}
