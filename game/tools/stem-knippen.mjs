// Knipt één lange opname van het hele script (alle zinnen na elkaar, bv. gemaakt op de website van ElevenLabs)
// in losse zinnen: public/stem/<id>.m4a, zoals het spel ze verwacht.
//
//   npm run stem:knip -- pad/naar/opname.mp3            knippen en opslaan
//   npm run stem:knip -- pad/naar/opname.mp3 --droog    enkel tonen waar geknipt zou worden
//
// Hoe: ElevenLabs' forced alignment legt de tekst van script.js op de opname en geeft per letter het tijdstip.
// Zo weten we waar elke zin begint en eindigt, ook als de pauzes binnen een zin even lang zijn als ertussen.
// Daarna schuift elke knip naar de stilste plek in de pauze, en blijft er 40 ms adem rond elke zin.
// De zinnen in de opname moeten in dezelfde volgorde staan als in script.js (zie script-puntje.txt).
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { execFileSync } from "node:child_process";
import {
  createReadStream,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ZINNEN } from "../src/onboarding/script.js";

const ADEM = 0.04; // seconden stilte die rond elke zin blijft staan
const MAP = fileURLToPath(new URL("../public/stem/", import.meta.url));
const args = process.argv.slice(2);
const droog = args.includes("--droog");
const bron = args.find((a) => !a.startsWith("--"));
if (!bron) {
  console.error("Geef de opname mee: npm run stem:knip -- pad/naar/opname.mp3");
  process.exit(1);
}

const ids = Object.keys(ZINNEN);
const zinnen = ids.map((id) => ZINNEN[id].tekst);
const tekst = zinnen.join("\n\n");

// 16-bit WAV lezen/schrijven (afconvert zet de mp3 om)
function leesWav(buffer) {
  let p = 12;
  let fmt = null;
  let data = null;
  while (p + 8 <= buffer.length) {
    const naam = buffer.toString("ascii", p, p + 4);
    const lengte = buffer.readUInt32LE(p + 4);
    if (naam === "fmt ") fmt = p + 8;
    if (naam === "data") data = buffer.subarray(p + 8, p + 8 + lengte);
    p += 8 + lengte + (lengte % 2);
  }
  const kanalen = buffer.readUInt16LE(fmt + 2);
  const sr = buffer.readUInt32LE(fmt + 4);
  const n = Math.floor(data.length / (2 * kanalen));
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i += 1)
    mono[i] = data.readInt16LE(i * 2 * kanalen) / 32768;
  return { sr, mono };
}

function schrijfWav(pad, sr, stuk) {
  const kop = Buffer.alloc(44);
  kop.write("RIFF", 0, "ascii");
  kop.writeUInt32LE(36 + stuk.length * 2, 4);
  kop.write("WAVEfmt ", 8, "ascii");
  kop.writeUInt32LE(16, 16);
  kop.writeUInt16LE(1, 20);
  kop.writeUInt16LE(1, 22);
  kop.writeUInt32LE(sr, 24);
  kop.writeUInt32LE(sr * 2, 28);
  kop.writeUInt16LE(2, 32);
  kop.writeUInt16LE(16, 34);
  kop.write("data", 36, "ascii");
  kop.writeUInt32LE(stuk.length * 2, 40);
  const pcm = Buffer.alloc(stuk.length * 2);
  stuk.forEach((v, i) =>
    pcm.writeInt16LE(
      Math.max(-32768, Math.min(32767, Math.round(v * 32767))),
      i * 2,
    ),
  );
  writeFileSync(pad, Buffer.concat([kop, pcm]));
}

const werk = mkdtempSync(join(tmpdir(), "krabbels-knip-"));
try {
  const wavPad = join(werk, "vol.wav");
  execFileSync("afconvert", ["-f", "WAVE", "-d", "LEI16", bron, wavPad]);
  const { sr, mono } = leesWav(readFileSync(wavPad));

  // volume per 10 ms, om de stilste plek in een pauze te vinden
  const F = Math.round(sr * 0.01);
  const rms = [];
  for (let f = 0; f * F < mono.length; f += 1) {
    let som = 0;
    const eind = Math.min(mono.length, (f + 1) * F);
    for (let i = f * F; i < eind; i += 1) som += mono[i] * mono[i];
    rms.push(Math.sqrt(som / (eind - f * F)));
  }
  const stilste = (van, tot) => {
    const a = Math.max(0, Math.floor(van * 100));
    const b = Math.min(rms.length - 1, Math.max(a, Math.ceil(tot * 100)));
    let beste = a;
    for (let f = a; f <= b; f += 1) if (rms[f] < rms[beste]) beste = f;
    return beste / 100;
  };
  // waar een zin echt begint/eindigt: het eerste/laatste stukje boven de ruis
  const ruis = [...rms].sort((a, b) => a - b)[Math.floor(rms.length * 0.1)];
  const drempel = Math.max(0.006, ruis * 3);

  console.log(
    `Opname: ${(mono.length / sr).toFixed(1)} s. Tekst op de opname leggen (forced alignment)...`,
  );
  // de uitlijning wordt naast de opname bewaard (<opname>.uitlijning.json), zodat opnieuw knippen niets kost
  const cache = `${bron}.uitlijning.json`;
  let uitlijning;
  if (existsSync(cache)) uitlijning = JSON.parse(readFileSync(cache, "utf8"));
  else {
    const client = new ElevenLabsClient();
    uitlijning = await client.forcedAlignment.create({
      file: createReadStream(bron),
      text: tekst,
    });
    writeFileSync(cache, JSON.stringify(uitlijning));
  }
  // ElevenLabs maakt van regeleindes \r\n; daarom tellen we alleen de letters zonder spaties of regeleindes
  const letters = uitlijning.characters.filter((l) => l.text.trim());
  const nodig = zinnen.reduce(
    (som, zin) => som + zin.replace(/\s/g, "").length,
    0,
  );
  if (letters.length !== nodig) {
    console.error(
      `De opname past niet op het script (${letters.length} letters gevonden, ${nodig} verwacht).`,
    );
    console.error(
      "Staan de zinnen in dezelfde volgorde als script-puntje.txt, zonder extra of ontbrekende zinnen?",
    );
    process.exit(1);
  }

  // per zin: begin van de eerste en einde van de laatste letter
  let pos = 0;
  const stukken = zinnen.map((zin, i) => {
    const deel = letters.slice(pos, pos + zin.replace(/\s/g, "").length);
    pos += deel.length;
    return {
      id: ids[i],
      zin,
      begin: deel[0].start,
      einde: deel[deel.length - 1].end,
    };
  });
  // knippen in de stilste plek tussen twee zinnen, en de randen bijwerken tot waar het geluid echt stopt
  const knippen = stukken
    .slice(1)
    .map((s, i) => stilste(stukken[i].einde, s.begin));
  const totaal = mono.length / sr;
  stukken.forEach((s, i) => {
    const links = i === 0 ? 0 : knippen[i - 1];
    const rechts = i === stukken.length - 1 ? totaal : knippen[i];
    let a = Math.floor(links * 100);
    while (a < rms.length - 1 && rms[a] < drempel && a / 100 < s.begin) a += 1;
    let b = Math.ceil(rechts * 100) - 1;
    while (b > a && rms[b] < drempel && b / 100 > s.einde) b -= 1;
    s.van = Math.max(links, a / 100 - ADEM);
    s.tot = Math.min(rechts, (b + 1) / 100 + ADEM);
  });

  for (const s of stukken) {
    console.log(
      `  ${s.id.padEnd(10)} ${s.van.toFixed(2).padStart(6)} - ${s.tot.toFixed(2).padStart(6)}  (${(s.tot - s.van).toFixed(2)} s)  ${s.zin}`,
    );
    if (droog) continue;
    const stuk = mono.slice(Math.floor(s.van * sr), Math.ceil(s.tot * sr));
    // 10 ms in- en uitfaden: geen klikje als een knip niet helemaal in stilte valt
    const fade = Math.min(Math.round(sr * 0.01), Math.floor(stuk.length / 2));
    for (let i = 0; i < fade; i += 1) {
      stuk[i] *= i / fade;
      stuk[stuk.length - 1 - i] *= i / fade;
    }
    const pad = join(werk, `${s.id}.wav`);
    schrijfWav(pad, sr, stuk);
    execFileSync("afconvert", [
      "-f",
      "m4af",
      "-d",
      "aac",
      pad,
      join(MAP, `${s.id}.m4a`),
    ]);
  }
  console.log(
    droog
      ? "Droog: niets opgeslagen."
      : `Klaar: ${stukken.length} zinnen in public/stem/. Terugdraaien: git checkout public/stem`,
  );
} finally {
  rmSync(werk, { recursive: true, force: true });
}
