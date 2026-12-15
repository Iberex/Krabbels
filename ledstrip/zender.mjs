// Worker-thread die de ledstrips aanstuurt: rekent elk beeld uit en stuurt het via usb naar WLED (Adalight).
// Draait apart van de server, zodat het precieze wachten tussen de usb-stukjes niets anders ophoudt.
import fs from "node:fs";
import { parentPort } from "node:worker_threads";
import { performance } from "node:perf_hooks";
import { TOTAAL, tekenBeeld } from "./beeld.mjs";
import { zoekPoort, openPoort } from "./poort.mjs";

// Timing zoals in Senne's demo: stukjes van 64 bytes, 2 ms pauze, 30 beelden per seconde.
// Verschil: een gewone timer van 2 ms duurt op Windows ±15 ms (dan haal je maar 4 beelden/s),
// daarom wachten we hier zelf op de klok.
const STUK = 64; // de usb-ingang van de ESP32 vangt maar ±256 bytes tegelijk op
const PAUZE_NS = BigInt(Math.round(Math.max(0, Number(process.env.LED_PAUZE_MS ?? 2)) * 1e6));
const BEELD_MS = 1000 / Math.max(1, Number(process.env.LED_FPS ?? 30));

const beeld = Buffer.alloc(6 + TOTAAL * 3);
const n = TOTAAL - 1;
beeld.set([0x41, 0x64, 0x61, n >> 8, n & 0xff, (n >> 8) ^ (n & 0xff) ^ 0x55]); // Adalight-kop
const pixels = beeld.subarray(6);

let fd = null;

function rust() {
  const eind = process.hrtime.bigint() + PAUZE_NS;
  while (process.hrtime.bigint() < eind);
}

// Wacht tot performance.now() >= tot. Grote stukken met een timer, het laatste stukje op de klok.
async function wachtTot(tot) {
  while (tot - performance.now() > 20) await new Promise(r => setTimeout(r, tot - performance.now() - 17));
  while (performance.now() < tot);
}

function verbind() {
  if (fd !== null) return true;
  fd = openPoort(zoekPoort());
  return fd !== null;
}

function stuur() {
  if (!verbind()) return false;
  try {
    for (let i = 0; i < beeld.length; i += STUK) {
      if (i > 0) rust();
      const stuk = beeld.subarray(i, i + STUK);
      let weg = 0;
      while (weg < stuk.length) weg += fs.writeSync(fd, stuk, weg, stuk.length - weg);
    }
    return true;
  } catch {
    try { fs.closeSync(fd); } catch {}
    fd = null; // kabel uitgetrokken: volgende keer opnieuw proberen
    return false;
  }
}

const lopend = [];
let bezig = false;
const volgende = () => new Promise(r => setImmediate(r)); // laat nieuwe berichten binnen tussen twee beelden

async function draai() {
  bezig = true;
  let volgendBeeld = performance.now();
  while (lopend.length) {
    await wachtTot(volgendBeeld);
    // Vaste beeldklok: beelden volgen gelijkmatig. Liep er een beeld uit, dan niet inhalen maar vanaf nu verder.
    volgendBeeld = Math.max(volgendBeeld + BEELD_MS, performance.now());
    const nu = performance.now();
    pixels.fill(0);
    tekenBeeld(pixels, lopend, nu);
    for (const a of [...lopend]) {
      a.beelden++;
      if (nu - a.t0 >= a.ms) {
        lopend.splice(lopend.indexOf(a), 1);
        const fps = Math.round(a.beelden / (a.ms / 1000));
        console.log(`lichtje strip ${a.strip + 1} (${a.richting}): ${a.ms} ms, ${a.beelden} beelden, ~${fps} fps`);
      }
    }
    if (!stuur()) {
      lopend.length = 0; // geen ESP32: niet blijven rekenen
      console.log("lichtje niet getoond: geen ESP32 op usb");
    }
    await volgende();
  }
  pixels.fill(0);
  stuur();
  bezig = false;
}

parentPort.on("message", ({ strip, richting, ms, kleur }) => {
  lopend.push({ strip, richting, ms, kleur, t0: performance.now(), beelden: 0 });
  if (!bezig) draai();
});

verbind(); // poort meteen openen, dan staat het eerste lichtje er zonder vertraging
