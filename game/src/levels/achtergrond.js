import { SIZE } from "../config.js";
import { LEVELS } from "./levels.js";
import lagen from "../../wereld-export/levels/lagen.json";
import geometrie from "../../wereld-export/geometrie.json";
import backdrop from "../../wereld-export/levels/12-backdrop.svg?raw";
import laag4 from "../../wereld-export/levels/11-bg-layer-4.svg?raw";
import laag3 from "../../wereld-export/levels/10-bg-layer-3.svg?raw";
import laag2 from "../../wereld-export/levels/09-bg-layer-2.svg?raw";
import laag1 from "../../wereld-export/levels/08-bg-layer-1.svg?raw";
import overig from "../../wereld-export/levels/07-overige-foreground.svg?raw";
import obstakels from "../../wereld-export/levels/06-obstakels.svg?raw";
import grond from "../../wereld-export/levels/05-grond.svg?raw";
import gras from "../../wereld-export/levels/04-gras.svg?raw";
import lijnen from "../../wereld-export/levels/03-tekenlijnen.svg?raw";
import ankers from "../../wereld-export/levels/02-anchors.svg?raw";

const SVG = {
  "12-backdrop.svg": backdrop,
  "11-bg-layer-4.svg": laag4,
  "10-bg-layer-3.svg": laag3,
  "09-bg-layer-2.svg": laag2,
  "08-bg-layer-1.svg": laag1,
  "07-overige-foreground.svg": overig,
  "06-obstakels.svg": obstakels,
  "05-grond.svg": grond,
  "04-gras.svg": gras,
  "02-anchors.svg": ankers,
};
const SCHAAL = SIZE.height / 1080;
const TEGEL = 1920;
const RAND = { breedte: 300, aantal: 6 };
const DOORTREKKEN = ["05-grond.svg", "04-gras.svg"];
const LIJNLAAG = lagen.find((laag) => laag.bestand === "03-tekenlijnen.svg");
const LIJNRUIMTE = 70;
const STUKKEN = 6;
const STUK_DUUR = 120;
const PAUZE = 30;
const FADE = { stroken: 24, duur: 280, stap: 45 };
const BOOG_BOVENOP = 12;
const LIJNEN = geometrie.levels.tekenlijnen.map(lijnVak);
const LAGEN = lagen.filter((laag) => laag.bestand in SVG);

function aantalTegels(laag) {
  return Math.ceil(laag.breedte / TEGEL);
}

function sleutel(laag, i) {
  return `${laag.bestand}_${i}`;
}

function lijnVak(lijn) {
  const xs = lijn.x ?? [lijn.van[0], lijn.tot[0]];
  const ys =
    lijn.soort === "ladder"
      ? [lijn.boven, lijn.onder]
      : [lijn.van[1] - (lijn.boog ?? 0), lijn.van[1], lijn.tot[1]];
  const x = Math.min(...xs) - LIJNRUIMTE;
  const y = Math.min(...ys) - LIJNRUIMTE;
  return {
    x,
    y,
    breedte: Math.max(...xs) + LIJNRUIMTE - x,
    hoogte: Math.max(...ys) + LIJNRUIMTE - y,
  };
}

function laadUitsnede(scene, naam, tekening, laag, vak) {
  if (scene.textures.exists(naam)) return;
  const kx = laag.vb[0] / laag.breedte;
  const ky = laag.vb[1] / 1080;
  const tekst = tekening
    .replace(/width="[^"]*"/, `width="${vak.breedte}"`)
    .replace(/height="[^"]*"/, `height="${vak.hoogte}"`)
    .replace(
      /viewBox="[^"]*"/,
      `viewBox="${vak.x * kx} ${vak.y * ky} ${vak.breedte * kx} ${vak.hoogte * ky}"`,
    );
  const blob = new Blob([tekst], { type: "image/svg+xml" });
  scene.load.svg(naam, URL.createObjectURL(blob), {
    width: vak.breedte,
    height: vak.hoogte,
  });
}

export function laadAchtergrond(scene) {
  LAGEN.forEach((laag) => {
    for (let i = 0; i < aantalTegels(laag); i++) {
      laadUitsnede(scene, sleutel(laag, i), SVG[laag.bestand], laag, {
        x: i * TEGEL,
        y: 0,
        breedte: Math.min(TEGEL, laag.breedte - i * TEGEL),
        hoogte: 1080,
      });
    }
  });
  LIJNEN.forEach((vak, i) => {
    laadUitsnede(scene, `lijn_${i}`, lijnen, LIJNLAAG, vak);
  });
}

function vindLijn(links, rechts) {
  return LIJNEN.findIndex((vak) => {
    const midden = (vak.x + vak.breedte / 2) * SCHAAL;
    return midden > links && midden < rechts;
  });
}

export function boogHoogte(links, rechts) {
  const boog = geometrie.levels.tekenlijnen[vindLijn(links, rechts)]?.boog;
  return boog ? (boog + BOOG_BOVENOP) * SCHAAL : 0;
}

function stukkenHalen(vak) {
  return Array.from({ length: STUKKEN }, (_, i) => ({
    uitsnede: [
      (i * vak.breedte) / STUKKEN,
      0,
      vak.breedte / STUKKEN,
      vak.hoogte,
    ],
    wacht: i * (STUK_DUUR + PAUZE),
    duur: STUK_DUUR,
    voor: STUK_DUUR,
    teken: (beeld, [x, y, breedte, hoogte], deel) =>
      beeld.setCrop(x, y, breedte * deel, hoogte),
  }));
}

function fadeHalen(vak) {
  return Array.from({ length: FADE.stroken }, (_, i) => ({
    uitsnede: [
      0,
      vak.hoogte - ((i + 1) * vak.hoogte) / FADE.stroken,
      vak.breedte,
      vak.hoogte / FADE.stroken,
    ],
    wacht: i * FADE.stap,
    duur: FADE.duur,
    voor: FADE.stap,
    teken: (beeld, uitsnede, deel) => beeld.setCrop(...uitsnede).setAlpha(deel),
  }));
}

export function maakLijn(scene, links, rechts) {
  const i = vindLijn(links, rechts);
  if (i === -1) return { voor: 1, zet() {} };
  const vak = LIJNEN[i];
  const lijn = geometrie.levels.tekenlijnen[i];
  const maakBeeld = () =>
    scene.add
      .image(vak.x * SCHAAL, vak.y * SCHAAL, `lijn_${i}`)
      .setOrigin(0)
      .setScale(SCHAAL)
      .setDepth(-parseInt(LIJNLAAG.bestand, 10));
  const halen = lijn.soort === "ladder" ? fadeHalen(vak) : stukkenHalen(vak);
  const beelden = halen.map(() => maakBeeld().setVisible(false));
  const einde = Math.max(...halen.map((haal) => haal.wacht + haal.duur));
  const voorEinde = Math.max(...halen.map((haal) => haal.wacht + haal.voor));
  let af = false;
  return {
    voor: 0,
    zet(deel) {
      if (af) return;
      const tijd = Math.min(1, deel) * einde;
      this.voor = Math.min(1, tijd / voorEinde);
      halen.forEach((haal, k) => {
        const stuk = Math.min(1, Math.max(0, (tijd - haal.wacht) / haal.duur));
        haal.teken(beelden[k].setVisible(stuk > 0), haal.uitsnede, stuk);
      });
      if (deel < 1) return;
      af = true;
      maakBeeld();
      beelden.forEach((beeld) => beeld.destroy());
    },
  };
}

function verlengRanden(scene, laag, container) {
  const laatste = aantalTegels(laag) - 1;
  const eindTegel = laag.breedte - laatste * TEGEL;
  [
    { i: 0, uitsnede: 0, plek: (k) => -k * RAND.breedte },
    {
      i: laatste,
      uitsnede: eindTegel - RAND.breedte,
      plek: (k) => laag.breedte + (k - 1) * RAND.breedte,
    },
  ].forEach(({ i, uitsnede, plek }) => {
    const textuur = scene.textures.get(sleutel(laag, i));
    if (!textuur.has("rand")) {
      textuur.add("rand", 0, uitsnede, 0, RAND.breedte, 1080);
    }
    for (let k = 1; k <= RAND.aantal; k++) {
      container.add(
        scene.add
          .image(plek(k), 0, sleutel(laag, i), "rand")
          .setOrigin(0)
          .setFlipX(k % 2 === 1),
      );
    }
  });
}

export function toonAchtergrond(scene) {
  const midden = ((LEVELS.length - 1) * SIZE.width) / 2;
  const lagenInBeeld = LAGEN.map((laag) => {
    const container = scene.add
      .container(-laag.extra * SCHAAL, 0)
      .setScale(SCHAAL)
      .setDepth(-parseInt(laag.bestand, 10));
    for (let i = 0; i < aantalTegels(laag); i++) {
      container.add(
        scene.add
          .image(i * TEGEL, 0, sleutel(laag, i), "__BASE")
          .setOrigin(0),
      );
    }
    if (DOORTREKKEN.includes(laag.bestand)) {
      verlengRanden(scene, laag, container);
    }
    return { laag, container };
  });

  return () => {
    const camera = scene.cameras.main;
    const links = camera.scrollX + camera.width / 2 - SIZE.width / 2;
    lagenInBeeld.forEach(({ laag, container }) => {
      const f = 1 - 0.08 * laag.stap;
      container.x = -laag.extra * SCHAAL + (1 - f) * (links - midden);
    });
  };
}
