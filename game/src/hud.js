// Wereld-HUD (Figma JEF26-DESIGN, "Frame 163"): levelbalk + klok met record.
// Enkel zichtbaar in de echte wereld (level >= 1), niet in het intro.

export const RECORD_SLEUTEL = "krabbels-record";
const TAART = { cx: 39.2274, cy: 41, r: 41 };

export function tijdTekst(ms) {
  const seconden = Math.max(0, Math.floor(ms / 1000));
  const rest = String(seconden % 60).padStart(2, "0");
  return `${Math.floor(seconden / 60)}:${rest}`;
}

// Taartpunt vanaf 12 uur met de klok mee; deel 0..1.
export function taartPad(deel, { cx, cy, r } = TAART) {
  if (deel <= 0) return "";
  if (deel >= 1) {
    return `M${cx} ${cy - r}A${r} ${r} 0 1 1 ${cx} ${cy + r}A${r} ${r} 0 1 1 ${cx} ${cy - r}Z`;
  }
  const hoek = deel * 2 * Math.PI;
  const x = cx + r * Math.sin(hoek);
  const y = cy - r * Math.cos(hoek);
  const groot = deel > 0.5 ? 1 : 0;
  return `M${cx} ${cy}V${cy - r}A${r} ${r} 0 ${groot} 1 ${x.toFixed(3)} ${y.toFixed(3)}Z`;
}

// Taartpunt = seconden van de lopende minuut.
export function minuutDeel(ms) {
  return (Math.max(0, Math.floor(ms / 1000)) % 60) / 60;
}

export function isNieuwRecord(ms, record) {
  return Number.isFinite(ms) && ms > 0 && (record === null || ms < record);
}

export function staatVan(bol, level) {
  if (bol < level) return "gehaald";
  return bol === level ? "nu" : "open";
}

export function leesRecord(opslag = globalThis.localStorage) {
  const waarde = Number(opslag?.getItem(RECORD_SLEUTEL));
  return waarde > 0 ? waarde : null;
}

export function bewaarRecord(ms, opslag = globalThis.localStorage) {
  if (!isNieuwRecord(ms, leesRecord(opslag))) return false;
  opslag.setItem(RECORD_SLEUTEL, String(Math.round(ms)));
  return true;
}

const $ = (id) => document.getElementById(id);

export function toonHud(aan) {
  document.body.classList.toggle("wereld", aan);
}

export function zetLevel(level) {
  document.querySelectorAll("#levelbalk .bol").forEach((bol, i) => {
    bol.dataset.staat = staatVan(i + 1, level);
  });
  document.querySelectorAll("#levelbalk .verbinding").forEach((lijn, i) => {
    lijn.classList.toggle("gehaald", i + 2 <= level);
  });
}

let laatsteTekst = null;
export function zetTijd(ms) {
  const tekst = tijdTekst(ms);
  if (tekst === laatsteTekst) return;
  laatsteTekst = tekst;
  $("klok-tijd").textContent = tekst;
  const pad = taartPad(minuutDeel(ms));
  document.querySelectorAll("#klok .taart").forEach((p) => p.setAttribute("d", pad));
}

export function zetRecord(ms) {
  $("klok").classList.toggle("zonder-record", ms === null);
  $("klok-record").textContent = ms === null ? "" : tijdTekst(ms);
}
