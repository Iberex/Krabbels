// Spreekt de zinnen van Puntje in met ElevenLabs en zet ze klaar als public/stem/<id>.m4a (zoals het spel ze verwacht).
// De zinnen komen uit src/onboarding/script.js, dus pas je daar een zin aan, dan draai je dit opnieuw.
//
//   npm run stem                 alle zinnen
//   npm run stem -- a1 a2 r_gat  alleen deze zinnen
//   npm run stem -- --droog      enkel tonen wat er zou gebeuren (geen API, geen kosten)
//
// De API-sleutel staat in .env (ELEVENLABS_API_KEY; npm run stem laadt dat bestand). Nooit in de code of in git.
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ZINNEN } from "../src/onboarding/script.js";

// Jan - Gentle Children's Storyteller (Vlaams)
const STEM = "dSPqR7aIUDP4AvcVHLlr";
const MODEL = "eleven_v4";
const INSTELLINGEN = { stability: 0.5, similarityBoost: 0.75 };
const STILTE = 0.01; // alles stiller dan dit (van 1) vooraan en achteraan wordt weggeknipt
const MARGE = 0.03; // maar laat 30 ms staan, zodat het niet afgehakt klinkt

const MAP = fileURLToPath(new URL("../public/stem/", import.meta.url));
const args = process.argv.slice(2);
const droog = args.includes("--droog");
const gevraagd = args.filter((a) => !a.startsWith("--"));
const opnames = Object.fromEntries(
  Object.entries(ZINNEN).flatMap(([id, zin]) =>
    zin.samen
      ? [
          [id, zin.tekst],
          [`${id}_samen`, zin.samen],
        ]
      : [[id, zin.tekst]],
  ),
);
const onbekend = gevraagd.filter((id) => !opnames[id]);
if (onbekend.length) {
  console.error(`Onbekende id's: ${onbekend.join(", ")}`);
  process.exit(1);
}
const ids = gevraagd.length ? gevraagd : Object.keys(opnames);
const tekens = ids.reduce((som, id) => som + opnames[id].length, 0);
console.log(
  `${ids.length} zinnen, ${tekens} tekens, stem Jan (${STEM}), model ${MODEL}`,
);
if (droog) {
  ids.forEach((id) => console.log(`  ${id.padEnd(10)} ${opnames[id]}`));
  process.exit(0);
}

const SR = 24000; // pcm_24000: ruwe 16-bit mono PCM (dat mag op elk plan; WAV en 44,1 kHz vragen Pro)

// Knipt de stilte vooraan en achteraan uit ruwe 16-bit mono PCM, en maakt er een WAV-bestand van.
function naarWav(pcm) {
  const aantal = Math.floor(pcm.length / 2);
  const luid = (i) => Math.abs(pcm.readInt16LE(i * 2)) / 32768 > STILTE;
  let van = 0;
  while (van < aantal && !luid(van)) van += 1;
  let tot = aantal - 1;
  while (tot > van && !luid(tot)) tot -= 1;
  if (van >= tot) [van, tot] = [0, aantal - 1];
  const marge = Math.round(MARGE * SR);
  van = Math.max(0, van - marge);
  tot = Math.min(aantal - 1, tot + marge);
  const stuk = pcm.subarray(van * 2, (tot + 1) * 2);
  const kop = Buffer.alloc(44);
  kop.write("RIFF", 0, "ascii");
  kop.writeUInt32LE(36 + stuk.length, 4);
  kop.write("WAVEfmt ", 8, "ascii");
  kop.writeUInt32LE(16, 16); // grootte van het fmt-blok
  kop.writeUInt16LE(1, 20); // PCM
  kop.writeUInt16LE(1, 22); // mono
  kop.writeUInt32LE(SR, 24);
  kop.writeUInt32LE(SR * 2, 28);
  kop.writeUInt16LE(2, 32);
  kop.writeUInt16LE(16, 34);
  kop.write("data", 36, "ascii");
  kop.writeUInt32LE(stuk.length, 40);
  return Buffer.concat([kop, stuk]);
}

const client = new ElevenLabsClient();
const werk = mkdtempSync(join(tmpdir(), "krabbels-stem-"));
let mislukt = 0;
try {
  for (const id of ids) {
    try {
      const audio = await client.textToSpeech.convert(STEM, {
        text: opnames[id],
        modelId: MODEL,
        languageCode: "nl",
        outputFormat: "pcm_24000",
        voiceSettings: INSTELLINGEN,
      });
      const wav = naarWav(Buffer.from(await new Response(audio).arrayBuffer()));
      const tijdelijk = join(werk, `${id}.wav`);
      writeFileSync(tijdelijk, wav);
      // m4a (AAC) met afconvert, dat standaard op macOS staat
      execFileSync("afconvert", [
        "-f",
        "m4af",
        "-d",
        "aac",
        tijdelijk,
        join(MAP, `${id}.m4a`),
      ]);
      console.log(`  ✓ ${id.padEnd(10)} ${opnames[id]}`);
    } catch (fout) {
      mislukt += 1;
      const code = fout?.statusCode ?? "";
      const reden =
        code === 402
          ? "deze stem vraagt een betaald ElevenLabs-plan"
          : (fout?.message ?? fout);
      console.error(`  ✗ ${id.padEnd(10)} ${code} ${reden}`);
      if (code === 401 || code === 402) break; // dan lukt de rest ook niet
    }
  }
} finally {
  rmSync(werk, { recursive: true, force: true });
}
if (mislukt) process.exit(1);
console.log(
  "Klaar. De vorige opnames haal je terug met: git checkout public/stem",
);
