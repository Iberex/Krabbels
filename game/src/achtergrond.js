import { SIZE } from "./config.js";
import { LEVELS } from "./levels.js";
import lagen from "../wereld-export/levels/lagen.json";
import backdrop from "../wereld-export/levels/12-backdrop.svg?raw";
import laag4 from "../wereld-export/levels/11-bg-layer-4.svg?raw";
import laag3 from "../wereld-export/levels/10-bg-layer-3.svg?raw";
import laag2 from "../wereld-export/levels/09-bg-layer-2.svg?raw";
import laag1 from "../wereld-export/levels/08-bg-layer-1.svg?raw";
import overig from "../wereld-export/levels/07-overige-foreground.svg?raw";
import obstakels from "../wereld-export/levels/06-obstakels.svg?raw";
import grond from "../wereld-export/levels/05-grond.svg?raw";
import gras from "../wereld-export/levels/04-gras.svg?raw";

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
};
const SCHAAL = SIZE.height / 1080;
const TEGEL = 1920;
const RAND = { breedte: 300, aantal: 6 };
const DOORTREKKEN = ["05-grond.svg", "04-gras.svg"];
const LAGEN = lagen.filter((laag) => laag.bestand in SVG);

function aantalTegels(laag) {
  return Math.ceil(laag.breedte / TEGEL);
}

function sleutel(laag, i) {
  return `${laag.bestand}_${i}`;
}

export function laadAchtergrond(scene) {
  LAGEN.forEach((laag) => {
    const k = laag.vb[0] / laag.breedte;
    for (let i = 0; i < aantalTegels(laag); i++) {
      if (scene.textures.exists(sleutel(laag, i))) continue;
      const breedte = Math.min(TEGEL, laag.breedte - i * TEGEL);
      const tekst = SVG[laag.bestand]
        .replace(/width="[^"]*"/, `width="${breedte}"`)
        .replace(
          /viewBox="[^"]*"/,
          `viewBox="${i * TEGEL * k} 0 ${breedte * k} ${laag.vb[1]}"`,
        );
      const blob = new Blob([tekst], { type: "image/svg+xml" });
      scene.load.svg(sleutel(laag, i), URL.createObjectURL(blob), {
        width: breedte,
        height: 1080,
      });
    }
  });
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
        scene.add.image(i * TEGEL, 0, sleutel(laag, i)).setOrigin(0),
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
