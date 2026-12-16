// De ronde ankers aan het begin en einde van een te tekenen lijn, in de kleur van wie daar tekent.
// Solo altijd blauw; met twee de kleur van wie aan de beurt is; samen: links speler 1, rechts speler 2.
import { spelerVan, alsGetal } from "../silhouet/spelers.js";
import { ALLEEN, SAMEN } from "./obstakels.js";

export const LICHTER = 0.55; // binnen = spelerkleur, voor 55% naar wit

// In het design hebben ook muren en plafonds een paar ankers (links en rechts van het obstakel).
export const MET_ANKERS = ["gat", "ladder", "samenbrug", "muur", "plafond"];

export function lichter(kleur, deel = LICHTER) {
  const kanaal = (schuif) => {
    const c = (kleur >> schuif) & 0xff;
    return Math.round(c + (255 - c) * deel) << schuif;
  };
  return kanaal(16) | kanaal(8) | kanaal(0);
}

export function ankerKleur(speler) {
  const buiten = alsGetal(spelerVan(speler).kleur);
  return { binnen: lichter(buiten), buiten };
}

// Wie tekent bij het linker en bij het rechter anker van dit obstakel.
export function ankerSpelers(obstakel) {
  const { speler } = obstakel;
  if (speler === ALLEEN || speler === undefined || speler === null) return [0, 0];
  if (speler === SAMEN) return [0, 1];
  return [speler, speler];
}

// De ankers uit de ankerlaag van het design (02-anchors.svg), in 1920×1080-maat.
export function leesAnkers(svg, { breedte, vb }) {
  const kx = breedte / vb[0];
  const ky = 1080 / vb[1];
  return [...svg.matchAll(/<circle\b[^>]*>/g)].map(([tag]) => ({
    x: Number(tag.match(/\bcx="([\d.]+)"/)[1]) * kx,
    y: Number(tag.match(/\bcy="([\d.]+)"/)[1]) * ky,
  }));
}

// Elk anker hoort bij het obstakel waar het het dichtst bij ligt (binnen marge van de randen).
// Geeft per obstakel zijn ankers, van links naar rechts.
export function koppelAnkers(ankers, obstakels, marge) {
  const kaart = new Map();
  ankers.forEach((anker) => {
    let beste = null;
    let afstand = marge;
    obstakels.forEach((o) => {
      const buiten = Math.max(o.links - anker.x, anker.x - o.rechts, 0);
      if (buiten <= afstand) {
        beste = o;
        afstand = buiten;
      }
    });
    if (!beste) return;
    if (!kaart.has(beste)) kaart.set(beste, []);
    kaart.get(beste).push(anker);
  });
  kaart.forEach((lijst) => lijst.sort((a, b) => a.x - b.x));
  return kaart;
}
