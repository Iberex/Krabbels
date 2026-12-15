// Rekenwerk voor het tekenen op het camerabeeld. Een punt is [u, v]:
// 0..1 van links naar rechts en van boven naar onder, net als in de brug.

const DECIMALEN = 1e4;

function rond(getal) {
  return Math.round(Math.min(1, Math.max(0, getal)) * DECIMALEN) / DECIMALEN;
}

export function naarBeeld(x, y, vak) {
  return [rond((x - vak.left) / vak.width), rond((y - vak.top) / vak.height)];
}

export function naarScherm([u, v], breedte, hoogte) {
  return [u * breedte, v * hoogte];
}

export function schermAfstand(a, b, breedte, hoogte) {
  return Math.hypot((a[0] - b[0]) * breedte, (a[1] - b[1]) * hoogte);
}

export function binnen([u, v], vorm) {
  let binnenkant = false;
  for (let i = 0, j = vorm.length - 1; i < vorm.length; j = i++) {
    const [ui, vi] = vorm[i];
    const [uj, vj] = vorm[j];
    const kruist = vi > v !== vj > v && u < ((uj - ui) * (v - vi)) / (vj - vi) + ui;
    if (kruist) binnenkant = !binnenkant;
  }
  return binnenkant;
}

export function vormOnder(vormen, punt, breedte, hoogte, marge) {
  for (let speler = vormen.length - 1; speler >= 0; speler--) {
    for (let index = vormen[speler].length - 1; index >= 0; index--) {
      const vorm = vormen[speler][index];
      const dichtbij = vorm.some((p) => schermAfstand(p, punt, breedte, hoogte) < marge);
      if (dichtbij || binnen(punt, vorm)) return { speler, index };
    }
  }
  return null;
}

export function voegToeAanPad(pad, punt, breedte, hoogte, minAfstand) {
  const laatste = pad.at(-1);
  if (!laatste || schermAfstand(laatste, punt, breedte, hoogte) >= minAfstand) pad.push(punt);
  return pad;
}

export function kopie(vormen) {
  return vormen.map((speler) => speler.map((vorm) => vorm.map((punt) => [...punt])));
}

// ---------- dieptegrenzen: per speler [voor, achter], elk null of { mm, punt } ----------

export function legeDiepte() {
  return [
    [null, null],
    [null, null],
  ];
}

export function kopieDiepte(diepte) {
  return diepte.map((speler) => speler.map((grens) => grens && { ...grens, punt: grens.punt && [...grens.punt] }));
}

// Een kapotte of ontbrekende diepte van de brug wordt leeg, zodat de launcher altijd [[v, a], [v, a]] heeft.
export function netteDiepte(diepte) {
  const nieuw = legeDiepte();
  if (!Array.isArray(diepte)) return nieuw;
  diepte.slice(0, 2).forEach((speler, p) => {
    if (!Array.isArray(speler)) return;
    speler.slice(0, 2).forEach((grens, kant) => {
      if (grens && typeof grens === "object") nieuw[p][kant] = { mm: grens.mm ?? null, punt: grens.punt ?? null };
    });
  });
  return nieuw;
}

// Staat de voorgrens verder dan de achtergrens, dan wisselen ze: de brug doet hetzelfde.
export function orden([voor, achter]) {
  if (voor?.mm != null && achter?.mm != null && voor.mm > achter.mm) return [achter, voor];
  return [voor, achter];
}

export function meter(mm) {
  return mm == null ? "meten…" : `${(mm / 1000).toFixed(2).replace(".", ",")} m`;
}

export function dieptebereik([voor, achter]) {
  const v = voor?.mm ?? null;
  const a = achter?.mm ?? null;
  if (v == null && a == null) return "geen dieptegrens";
  if (a == null) return `vanaf ${meter(v)}`;
  if (v == null) return `tot ${meter(a)}`;
  return `${meter(v)} tot ${meter(a)}`;
}

// Het dichtstbijzijnde punt binnen marge (schermpixels), of null.
export function dichtsteBij(punten, punt, breedte, hoogte, marge) {
  let beste = null;
  let afstand = marge;
  punten.forEach((ander, index) => {
    if (!ander) return;
    const d = schermAfstand(ander, punt, breedte, hoogte);
    if (d < afstand) {
      afstand = d;
      beste = index;
    }
  });
  return beste;
}
