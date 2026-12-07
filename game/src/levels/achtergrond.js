import { SIZE } from "../config.js";
import { LEVELS, TUTORIAL } from "./levels.js";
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
import tutorialLagen from "../../wereld-export/tutorial/lagen.json";
import tutorialBackdrop from "../../wereld-export/tutorial/12-backdrop.svg?raw";
import tutorialLaag3 from "../../wereld-export/tutorial/10-bg-layer-3.svg?raw";
import tutorialLaag2 from "../../wereld-export/tutorial/09-bg-layer-2.svg?raw";
import tutorialLaag1 from "../../wereld-export/tutorial/08-bg-layer-1.svg?raw";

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
const TUTORIAL_SVG = {
  "12-backdrop.svg": tutorialBackdrop,
  "10-bg-layer-3.svg": tutorialLaag3,
  "09-bg-layer-2.svg": tutorialLaag2,
  "08-bg-layer-1.svg": tutorialLaag1,
};
const SCHAAL = SIZE.height / 1080;
const TEGEL = 1920;
const RAND = { breedte: 300, aantal: 6 };
const DOORTREKKEN = ["05-grond.svg", "04-gras.svg"];
const LIJNLAAG = lagen.find((laag) => laag.bestand === "03-tekenlijnen.svg");
const LIJNRUIMTE = 70;
const BOOG_BOVENOP = 12;
const PENSEEL_STAPPEN = 40;
const PENSEEL_BREEDTE = 70;
const STROOK_DIKTE = 12;
const STROOK_KLEUR = 0xf3f2ee;
const STROOK_RAND = 0x333333;
const LIJNEN = geometrie.levels.tekenlijnen.map(lijnVak);
const TUTORIAL_X = -(TUTORIAL.length + 1) * SIZE.width;
const TUTORIAL_DIEPTE = -7.6;
const LAGEN = [
  ...lagen
    .filter((laag) => laag.bestand in SVG)
    .map((laag) => ({
      ...laag,
      naam: laag.bestand,
      svg: SVG[laag.bestand],
      x: 0,
      midden: ((LEVELS.length - 1) * SIZE.width) / 2,
      diepte: -parseInt(laag.bestand, 10),
    })),
  ...tutorialLagen
    .filter((laag) => laag.bestand in TUTORIAL_SVG)
    .map((laag) => ({
      ...laag,
      naam: `tutorial_${laag.bestand}`,
      svg: TUTORIAL_SVG[laag.bestand],
      x: TUTORIAL_X,
      midden: TUTORIAL_X / 2,
      diepte: TUTORIAL_DIEPTE - laag.stap / 100,
      tutorial: true,
    })),
];

function aantalTegels(laag) {
  return Math.ceil(laag.breedte / TEGEL);
}

function sleutel(laag, i) {
  return `${laag.naam}_${i}`;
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
      laadUitsnede(scene, sleutel(laag, i), laag.svg, laag, {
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

function maakLadder(scene, i, vak) {
  const beeld = scene.add
    .image(vak.x * SCHAAL, vak.y * SCHAAL, `lijn_${i}`)
    .setOrigin(0)
    .setScale(SCHAAL)
    .setDepth(-parseInt(LIJNLAAG.bestand, 10));
  const binnenH = vak.hoogte - 2 * LIJNRUIMTE;
  const lijn = {
    zet(deel) {
      const d = Math.min(1, Math.max(0, deel));
      beeld.setVisible(d > 0);
      const rand = d < 1 ? vak.hoogte - LIJNRUIMTE - binnenH * d : 0;
      beeld.setCrop(0, rand, vak.breedte, vak.hoogte - rand);
      lijn.y = (vak.y + rand + (d < 1 ? 0 : LIJNRUIMTE)) * SCHAAL;
    },
  };
  return lijn;
}

function maakBrug(scene, i, vak, { van, tot, boog = 0 }) {
  const punt = (t) => [
    van[0] + (tot[0] - van[0]) * t,
    van[1] + (tot[1] - van[1]) * t - boog * Math.sin(Math.PI * t),
  ];
  const sleutelDoek = `lijn_doek_${i}`;
  if (scene.textures.exists(sleutelDoek)) scene.textures.remove(sleutelDoek);
  const doek = scene.textures.createCanvas(
    sleutelDoek,
    vak.breedte,
    vak.hoogte,
  );
  const ctx = doek.getContext();
  const svg = scene.textures.get(`lijn_${i}`).getSourceImage();
  const beeld = scene.add
    .image(vak.x * SCHAAL, vak.y * SCHAAL, sleutelDoek)
    .setOrigin(0)
    .setScale(SCHAAL)
    .setDepth(-parseInt(LIJNLAAG.bestand, 10));
  const lijn = {
    zet(deel) {
      const d = Math.min(1, Math.max(0, deel));
      beeld.setVisible(d > 0);
      [lijn.x, lijn.y] = punt(d).map((waarde) => waarde * SCHAAL);
      ctx.clearRect(0, 0, vak.breedte, vak.hoogte);
      if (d < 1) {
        ctx.globalCompositeOperation = "source-over";
        ctx.lineCap = ctx.lineJoin = "round";
        ctx.lineWidth = PENSEEL_BREEDTE;
        ctx.beginPath();
        const stappen = Math.max(1, Math.ceil(d * PENSEEL_STAPPEN));
        for (let k = 0; k <= stappen; k++) {
          const [x, y] = punt((d * k) / stappen);
          ctx.lineTo(x - vak.x, y - vak.y);
        }
        ctx.stroke();
        ctx.globalCompositeOperation = "source-in";
      }
      ctx.drawImage(svg, 0, 0, vak.breedte, vak.hoogte);
      ctx.globalCompositeOperation = "source-over";
      doek.refresh();
    },
  };
  return lijn;
}

function maakStrook(scene, links, rechts, y) {
  const strook = scene.add
    .graphics()
    .setDepth(-parseInt(LIJNLAAG.bestand, 10));
  const lijn = {
    zet(deel) {
      const d = Math.min(1, Math.max(0, deel));
      lijn.x = links + (rechts - links) * d;
      lijn.y = y;
      strook.clear();
      if (d === 0) return;
      strook.fillStyle(STROOK_KLEUR);
      strook.lineStyle(2, STROOK_RAND);
      strook.fillRect(links, y, lijn.x - links, STROOK_DIKTE);
      strook.strokeRect(links, y, lijn.x - links, STROOK_DIKTE);
    },
  };
  lijn.zet(0);
  return lijn;
}

export function maakLijn(scene, links, rechts, y) {
  const i = vindLijn(links, rechts);
  if (i === -1 && y !== undefined) return maakStrook(scene, links, rechts, y);
  if (i === -1) return { x: links, y: null, zet() {} };
  const vorm = geometrie.levels.tekenlijnen[i];
  const lijn =
    vorm.soort === "ladder"
      ? maakLadder(scene, i, LIJNEN[i])
      : maakBrug(scene, i, LIJNEN[i], vorm);
  lijn.zet(0);
  return lijn;
}

function verlengRanden(scene, laag, container) {
  const laatste = aantalTegels(laag) - 1;
  const eindTegel = laag.breedte - laatste * TEGEL;
  [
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

function knipAf(container) {
  container.each((beeld) => {
    const links = container.x + beeld.x * SCHAAL;
    const breedte = Math.min(beeld.frame.width, -links / SCHAAL);
    beeld.setVisible(breedte > 0);
    beeld.setCrop(0, 0, Math.max(0, breedte), 1080);
  });
}

export function toonAchtergrond(scene) {
  const lagenInBeeld = LAGEN.map((laag) => {
    const container = scene.add
      .container(laag.x - laag.extra * SCHAAL, 0)
      .setScale(SCHAAL)
      .setDepth(laag.diepte);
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
      container.x =
        laag.x - laag.extra * SCHAAL + (1 - f) * (links - laag.midden);
      if (laag.tutorial) knipAf(container);
    });
  };
}
