// Welke penkleur is het meest te zien op de tekening? (voor het lichtje op de ledstrip)
// Telt de pixels die echt zichtbaar zijn: weggegumd telt niet, overtekend telt niet.

const MIN_DEKKING = 200; // halfdoorzichtige randjes (anti-aliasing) tellen niet mee
const MAX_AFSTAND = 40; // zo ver mag een pixel van een penkleur liggen

function rgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

// data: RGBA-pixels (ImageData.data), palet: ["#3c6fd8", ...]. Geeft de penkleur met de meeste pixels, of null.
export function meestZichtbaar(data, palet) {
  const kleuren = palet.map((hex) => ({ hex, rgb: rgb(hex), aantal: 0 }));
  const max = MAX_AFSTAND * MAX_AFSTAND;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < MIN_DEKKING) continue;
    let beste = null;
    let afstand = max;
    for (const kleur of kleuren) {
      const dr = data[i] - kleur.rgb[0];
      const dg = data[i + 1] - kleur.rgb[1];
      const db = data[i + 2] - kleur.rgb[2];
      const d = dr * dr + dg * dg + db * db;
      if (d <= afstand) {
        afstand = d;
        beste = kleur;
      }
    }
    if (beste) beste.aantal += 1;
  }
  const winnaar = kleuren.reduce((a, b) => (b.aantal > a.aantal ? b : a), { aantal: 0 });
  return winnaar.aantal > 0 ? winnaar.hex : null;
}
