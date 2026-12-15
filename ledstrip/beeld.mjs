// Hoe een lopend lichtje eruitziet op een bepaald moment. Puur rekenwerk, zonder usb: zo is het te testen.
// Alles hangt af van de verstreken tijd (nu - t0), niet van hoeveel beelden er al verstuurd zijn.

export const STRIPS = [178, 178]; // echte leds per strip (3 m min de afgeknipte), uitgangen GPIO 47 en 48
export const WLED = [180, 180]; // lengtes zoals ingesteld in WLED: bepalen waar strip 2 begint
export const TOTAAL = WLED.reduce((a, b) => a + b, 0);

// Zoals Senne's lichtje (gelijkmatige snelheid, staart die kwadratisch uitdooft), maar zacht:
// de kop glijdt tussen de leds door en het lichtje gaat zacht aan en uit.
const KOP = 5; // zachte voorkant (langer dan de ±3 leds die de kop per beeld opschuift bij 30 fps): zoveel leds vóór de kop gloeit het al op
const STAART = 10; // korte staart die achter de kop uitdooft (Senne: 8)
const IN_UIT = 0.1; // deel van de duur waarin het lichtje zacht aan- en uitgaat
const STALEN = [-0.375, -0.125, 0.125, 0.375]; // 4 metingen per led: de kop glijdt tussen twee leds in

const begrens = (x) => Math.min(1, Math.max(0, x));
const zacht = (x) => { x = begrens(x); return x * x * (3 - 2 * x); }; // smoothstep
const loop = (u) => u; // gelijkmatige snelheid, zoals bij Senne

// Helderheid (0..1) op afstand d achter de kop; negatief = vóór de kop.
function vorm(d) {
  if (d <= -KOP || d >= STAART) return 0;
  if (d < 0) return zacht(1 + d / KOP);
  return (1 - d / STAART) ** 2;
}

// Waar de kop staat (in leds vanaf het begin van de strip), u = 0..1.
// Begint net vóór de eerste led en eindigt als de staart voorbij de laatste is: geen plotse start of stop.
export function kopPositie(u, n) {
  const van = -KOP - 0.5;
  const tot = n - 0.5 + STAART;
  return van + loop(begrens(u)) * (tot - van);
}

function omhulsel(u) {
  return zacht(u / IN_UIT) * zacht((1 - u) / IN_UIT);
}

// Helderheid 0..1 van elke led van één strip (index 0 = begin van de strip), voor richting "in".
export function helderheden(n, u) {
  const kop = kopPositie(u, n);
  const sterkte = omhulsel(u);
  const uit = new Float64Array(n);
  if (sterkte === 0) return uit;
  const laag = Math.max(0, Math.floor(kop - STAART - 1));
  const hoog = Math.min(n - 1, Math.ceil(kop + KOP + 1));
  for (let i = laag; i <= hoog; i++) {
    let som = 0;
    for (const s of STALEN) som += vorm(kop - (i + s));
    uit[i] = sterkte * (som / STALEN.length);
  }
  return uit;
}

// Tekent alle lopende lichtjes in pixels (Buffer, TOTAAL * 3 bytes, al op 0 gezet).
// lichtje = { strip, richting: "in" | "uit", t0, ms, kleur: [r, g, b] }
export function tekenBeeld(pixels, lichtjes, nu) {
  for (const { strip, richting, t0, ms, kleur } of lichtjes) {
    const start = WLED.slice(0, strip).reduce((a, b) => a + b, 0);
    const n = STRIPS[strip];
    const waarden = helderheden(n, (nu - t0) / ms);
    for (let i = 0; i < n; i++) {
      if (waarden[i] === 0) continue;
      const k = waarden[i];
      const led = richting === "in" ? i : n - 1 - i;
      for (let j = 0; j < 3; j++) {
        const p = (start + led) * 3 + j;
        pixels[p] = Math.max(pixels[p], Math.round(kleur[j] * k));
      }
    }
  }
}
