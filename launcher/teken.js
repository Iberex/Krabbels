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
