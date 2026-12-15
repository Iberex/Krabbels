// Aftellen 3-2-1-0 bij het begin van level 1, overgenomen uit Senne's demo (BAP-DEMO/demo/wereld/aftellen.js):
// grote papieren rondjes met het cijfer, elk 0,8 s, de 0 is oranje. Geen tekst erbij.
// Elk rondje popt op (gedempte veer), draait een klein beetje (om en om) en krimpt weg op het einde.

export const AFTEL = { van: 3, stap: 800 };
const WEG = 0.12; // s: zo lang krimpt een cijfer weg op het einde van zijn stap

export function aftelCijfers() {
  const lijst = [];
  for (let c = AFTEL.van; c >= 0; c--) lijst.push(c);
  return lijst;
}

// u = seconden sinds het cijfer verscheen (0 .. 0,8)
export function aftelSchaal(u) {
  const stap = AFTEL.stap / 1000;
  const pop = u > 1 ? 1 : 1 - Math.exp(-8 * u) * Math.cos(12 * u);
  const weg = Math.max(0, Math.min(1, (stap - u) / WEG));
  return pop * weg;
}

// Toon cijfer nummer `i` (0 = de 3) in het element; null = niets tonen.
export function toonAftelCijfer(element, cijfer, i) {
  element.replaceChildren();
  if (cijfer === null) return;
  const bol = document.createElement("div");
  bol.className = cijfer === 0 ? "aftel-bol nul" : "aftel-bol";
  bol.textContent = String(cijfer);
  bol.dataset.hoek = String((i % 2 ? 1 : -1) * 0.05);
  element.append(bol);
}

// Elk beeld: zet de schaal van het getoonde cijfer, u = seconden sinds het verscheen (spelklok,
// zoals Senne het elk beeld tekent: hapert het spel, dan loopt de pop gewoon mee).
export function zetAftelStand(element, u) {
  const bol = element.firstElementChild;
  if (!bol) return;
  bol.style.transform = `scale(${aftelSchaal(u).toFixed(4)}) rotate(${bol.dataset.hoek}rad)`;
}
