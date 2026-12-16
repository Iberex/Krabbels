import { SIZE, RESOLUTION, KAAL, KAAL_KLEUR } from "../config.js";
import { meet } from "../meten.js";
import { LEVELS, TUTORIAL, samenSpelen } from "./levels.js";
import { leesAnkers, ankerKleur } from "./ankers.js";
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
import soloGeometrie from "../../wereld-export/solo/geometrie.json";
import soloObstakels from "../../wereld-export/solo/06-obstakels.svg?raw";
import soloGrond from "../../wereld-export/solo/05-grond.svg?raw";
import soloGras from "../../wereld-export/solo/04-gras.svg?raw";
import soloLijnen from "../../wereld-export/solo/03-tekenlijnen.svg?raw";
import soloAnkers from "../../wereld-export/solo/02-anchors.svg?raw";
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
};
const SOLO_SVG = {
  "06-obstakels.svg": soloObstakels,
  "05-grond.svg": soloGrond,
  "04-gras.svg": soloGras,
};
// De ankers zijn geen vaste afbeelding meer: ze worden per obstakel getekend, in de kleur van de speler (maakAnkers).
const ANKERLAAG = lagen.find((laag) => laag.bestand === "02-anchors.svg");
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
const GEEN_PLEK = { dx: 0, dy: 0, spiegel: false, naam: "" };
const ANKER_ONDER = 5;
const ANKER = { straal: 14, rand: 8, binnen: 0xffe482, buiten: 0xff821c, schaduw: 0.16, schaduwY: 6 };
const TUTORIAL_X = -(TUTORIAL.length + 1) * SIZE.width;
const TUTORIAL_DIEPTE = -7.6;
const SPIEGEL_Y = [-1080, 1080];
const TUTORIAL_LAGEN = tutorialLagen
  .filter((laag) => laag.bestand in TUTORIAL_SVG)
  .map((laag) => ({
    ...laag,
    naam: `tutorial_${laag.bestand}`,
    svg: TUTORIAL_SVG[laag.bestand],
    x: TUTORIAL_X,
    midden: TUTORIAL_X / 2,
    diepte: TUTORIAL_DIEPTE - laag.stap / 100,
    tutorial: true,
  }));
const BEWAAR = { naam: "krabbels-achtergrond-1", pad: "/achtergrond/", tegelijk: 3 };
meet("achtergrond-cache lezen begint");
const bewaard = await leesBewaard();
meet("achtergrond-cache gelezen");
const teBewaren = [];
let bezigMetBewaren = 0;

async function leesBewaard() {
  const kaart = new Map();
  if (!("caches" in window)) return kaart;
  try {
    const cache = await caches.open(BEWAAR.naam);
    await Promise.all(
      (await cache.keys()).map(async (vraag) => {
        const antwoord = await cache.match(vraag);
        const code = decodeURIComponent(new URL(vraag.url).pathname.split("/").pop());
        kaart.set(code, URL.createObjectURL(await antwoord.blob()));
      }),
    );
  } catch {
    kaart.clear();
  }
  return kaart;
}

// Meteen bewaren (een paar tegelijk), zodat een snelle herlaad de tegels al uit de cache haalt.
function bewaar(scene, naam, code, vak) {
  if (!("caches" in window)) return;
  teBewaren.push(async () => {
    if (!scene.textures.exists(naam)) return;
    const doek = new OffscreenCanvas(vak.breedte, vak.hoogte);
    doek.getContext("2d").drawImage(scene.textures.get(naam).getSourceImage(), 0, 0);
    const blob = await doek.convertToBlob({ type: "image/webp", quality: 0.92 });
    const cache = await caches.open(BEWAAR.naam);
    await cache.put(BEWAAR.pad + encodeURIComponent(code), new Response(blob));
  });
  bewaarVolgende();
}

function bewaarVolgende() {
  while (bezigMetBewaren < BEWAAR.tegelijk && teBewaren.length > 0) {
    bezigMetBewaren += 1;
    teBewaren
      .shift()()
      .catch(() => {})
      .finally(() => {
        bezigMetBewaren -= 1;
        bewaarVolgende();
      });
  }
}

const VARIANTEN = {
  samen: maakVariant("", {}, lijnen, geometrie, ankers),
  solo: maakVariant("solo_", SOLO_SVG, soloLijnen, soloGeometrie, soloAnkers),
};

function maakVariant(voor, eigen, lijnSvg, geo, ankerSvg) {
  const levelLagen = lagen
    .filter((laag) => laag.bestand in SVG)
    .map((laag) => ({
      ...laag,
      naam: laag.bestand in eigen ? voor + laag.bestand : laag.bestand,
      svg: eigen[laag.bestand] ?? SVG[laag.bestand],
      x: 0,
      midden: ((LEVELS.length - 1) * SIZE.width) / 2,
      diepte: -parseInt(laag.bestand, 10),
      tutorial: false,
    }));
  return {
    voor,
    lijnSvg,
    ankers: leesAnkers(ankerSvg, ANKERLAAG),
    vormen: geo.levels.tekenlijnen,
    vakken: geo.levels.tekenlijnen.map(lijnVak),
    lagen: [...levelLagen, ...TUTORIAL_LAGEN],
  };
}

function variant() {
  return samenSpelen() ? VARIANTEN.samen : VARIANTEN.solo;
}

function lijnSleutel(i) {
  return `${variant().voor}lijn_${i}`;
}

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
  const code = `${naam}-${tekening.length}-${vak.x}-${vak.y}-${vak.breedte}-${vak.hoogte}`;
  if (bewaard.has(code)) {
    scene.load.image(naam, bewaard.get(code));
    return;
  }
  scene.load.once(`filecomplete-svg-${naam}`, () => bewaar(scene, naam, code, vak));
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

// Het wachtscherm toont alleen de brug: die tegel eerst, de rest kan daarna.
export function laadWachtAchtergrond(scene) {
  if (KAAL) return;
  Object.values(VARIANTEN).forEach(({ vormen, vakken, lijnSvg, voor }) => {
    const i = vormen.findIndex((vorm) => vorm.soort === "brug");
    laadUitsnede(scene, `${voor}lijn_${i}`, lijnSvg, LIJNLAAG, vakken[i]);
  });
}

export function laadAchtergrond(scene) {
  if (KAAL) return;
  Object.values(VARIANTEN).forEach(({ lagen: alleLagen, vakken, lijnSvg, voor }) => {
    alleLagen.forEach((laag) => {
      for (let i = 0; i < aantalTegels(laag); i++) {
        laadUitsnede(scene, sleutel(laag, i), laag.svg, laag, {
          x: i * TEGEL,
          y: 0,
          breedte: Math.min(TEGEL, laag.breedte - i * TEGEL),
          hoogte: 1080,
        });
      }
    });
    vakken.forEach((vak, i) => {
      laadUitsnede(scene, `${voor}lijn_${i}`, lijnSvg, LIJNLAAG, vak);
    });
  });
}

function vindLijn(links, rechts) {
  return variant().vakken.findIndex((vak) => {
    const midden = (vak.x + vak.breedte / 2) * SCHAAL;
    return midden > links && midden < rechts;
  });
}

export function boogHoogte(links, rechts, tutorial) {
  if (KAAL) return 0;
  const boog = tutorial
    ? tutorialVorm(tutorial).vorm.boog
    : variant().vormen[vindLijn(links, rechts)]?.boog;
  return boog ? (boog + BOOG_BOVENOP) * SCHAAL : 0;
}

function maakLadder(scene, i, vak, plek = GEEN_PLEK) {
  const beeld = scene.add
    .image(vak.x * SCHAAL + plek.dx, vak.y * SCHAAL + plek.dy, lijnSleutel(i))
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
      lijn.y = (vak.y + rand + (d < 1 ? 0 : LIJNRUIMTE)) * SCHAAL + plek.dy;
    },
  };
  return lijn;
}

function maakBrug(scene, i, vak, { van, tot, boog = 0 }, plek = GEEN_PLEK) {
  const punt = (t) => [
    van[0] + (tot[0] - van[0]) * t,
    van[1] + (tot[1] - van[1]) * t - boog * Math.sin(Math.PI * t),
  ];
  const opScherm = ([x, y]) => [
    plek.dx + SCHAAL * (plek.spiegel ? 2 * vak.x + vak.breedte - x : x),
    plek.dy + SCHAAL * y,
  ];
  const vanaf = (t) => (plek.spiegel ? 1 - t : t);
  const sleutelDoek = `${variant().voor}lijn_doek_${i}${plek.naam}`;
  if (scene.textures.exists(sleutelDoek)) scene.textures.remove(sleutelDoek);
  const doek = scene.textures.createCanvas(
    sleutelDoek,
    vak.breedte,
    vak.hoogte,
  );
  const ctx = doek.getContext();
  const svg = scene.textures.get(lijnSleutel(i)).getSourceImage();
  const beeld = scene.add
    .image(vak.x * SCHAAL + plek.dx, vak.y * SCHAAL + plek.dy, sleutelDoek)
    .setOrigin(0)
    .setScale(SCHAAL)
    .setFlipX(plek.spiegel)
    .setDepth(-parseInt(LIJNLAAG.bestand, 10));
  const begrens = (t) => Math.min(1, Math.max(0, t));
  const lijn = {
    punt(t) {
      const [x, y] = opScherm(punt(vanaf(begrens(t))));
      return { x, y };
    },
    padTussen(van, tot, stappen = PENSEEL_STAPPEN) {
      return Array.from({ length: stappen + 1 }, (_, k) =>
        lijn.punt(van + ((tot - van) * k) / stappen),
      );
    },
    pad(deel, stappen = PENSEEL_STAPPEN) {
      return lijn.padTussen(0, begrens(deel), stappen);
    },
    zet(deel) {
      const d = begrens(deel);
      lijn.zetStukken([[0, d]]);
      ({ x: lijn.x, y: lijn.y } = lijn.punt(d));
    },
    zetStukken(stukken) {
      const zien = stukken.filter(([a, b]) => b > a);
      const lengte = zien.reduce((som, [a, b]) => som + b - a, 0);
      beeld.setVisible(lengte > 0);
      ctx.clearRect(0, 0, vak.breedte, vak.hoogte);
      if (lengte < 1) {
        ctx.globalCompositeOperation = "source-over";
        ctx.lineCap = ctx.lineJoin = "round";
        ctx.lineWidth = PENSEEL_BREEDTE;
        zien.forEach(([a, b]) => {
          ctx.beginPath();
          const stappen = Math.max(1, Math.ceil((b - a) * PENSEEL_STAPPEN));
          for (let k = 0; k <= stappen; k++) {
            const [x, y] = punt(vanaf(a + ((b - a) * k) / stappen));
            ctx.lineTo(x - vak.x, y - vak.y);
          }
          ctx.stroke();
        });
        ctx.globalCompositeOperation = "source-in";
      }
      ctx.drawImage(svg, 0, 0, vak.breedte, vak.hoogte);
      ctx.globalCompositeOperation = "source-over";
      doek.refresh();
    },
  };
  return lijn;
}

function tutorialVorm({ van, naar, lang }) {
  const { vormen } = variant();
  const breedte = (l) => Math.abs(l.tot[0] - l.van[0]);
  const soort = lang || van === naar ? "brug" : "helling";
  const passend = vormen.filter((l) => l.soort === soort);
  // De lange samenbrug (twee spelers) = de breedste brug uit het design.
  const vorm = lang
    ? passend.reduce((a, b) => (breedte(b) > breedte(a) ? b : a))
    : passend[0];
  const i = vormen.indexOf(vorm);
  // Spiegelen als de vorm de andere kant op loopt dan het gat (vorm zakt, gat stijgt of omgekeerd).
  const zakt = vorm.tot[1] > vorm.van[1];
  const spiegel = zakt ? naar < van : naar > van;
  return { i, vorm, spiegel };
}

function tekenAnker(scene, x, y) {
  const anker = {
    x,
    y,
    g: scene.add
      .graphics()
      .setPosition(x, y)
      .setDepth(-parseInt(LIJNLAAG.bestand, 10) + 1),
  };
  vulAnker(anker, ANKER);
  return anker;
}

function vulAnker({ g }, { binnen, buiten }) {
  const straal = ANKER.straal * SCHAAL;
  g.clear()
    // zachte schaduw eronder, zoals de schaduw in het design (02-anchors.svg)
    .fillStyle(0x000000, ANKER.schaduw)
    .fillCircle(0, ANKER.schaduwY * SCHAAL, straal + (ANKER.rand / 2 + 2) * SCHAAL)
    .fillStyle(binnen)
    .lineStyle(ANKER.rand * SCHAAL, buiten)
    .fillCircle(0, 0, straal)
    .strokeCircle(0, 0, straal);
}

// Kleur van wie bij dit anker tekent (0 = speler 1/blauw, 1 = speler 2/oranje).
export function kleurAnker(anker, speler) {
  vulAnker(anker, ankerKleur(speler));
}

// Alle ankers van de levels (uit het design), op hun plek in de wereld, nog in de standaardkleur.
export function maakAnkers(scene) {
  if (KAAL) return [];
  return variant().ankers.map(({ x, y }) => tekenAnker(scene, x * SCHAAL, y * SCHAAL));
}

function maakTutorialBrug(scene, links, rechts, gat) {
  const { i, vorm, spiegel } = tutorialVorm(gat);
  const vak = variant().vakken[i];
  const begin = spiegel ? vorm.tot : vorm.van;
  const onder = ANKER_ONDER * SCHAAL;
  const plek = {
    spiegel,
    naam: `_tutorial_${links}`,
    dx:
      links -
      SCHAAL * (spiegel ? 2 * vak.x + vak.breedte - begin[0] : begin[0]),
    dy: gat.van + onder - SCHAAL * begin[1],
  };
  const ankers = [
    tekenAnker(scene, links, gat.van + onder),
    tekenAnker(scene, rechts, gat.naar + onder),
  ];
  const lijn = maakBrug(scene, i, vak, vorm, plek);
  lijn.ankers = ankers;
  lijn.zet(0);
  return lijn;
}

// Ladder in het intro: de ladder uit het design, verschoven naar de plek van de ladder in het intro.
// Zelfde hoogte (LOW naar HIGH) als de ladder in level 2, dus enkel horizontaal verschuiven.
function maakTutorialLadder(scene, ladder) {
  const { vormen, vakken } = variant();
  const i = vormen.findIndex((l) => l.soort === "ladder");
  const vorm = vormen[i];
  const midden = ((vorm.x[0] + vorm.x[1]) / 2) * SCHAAL;
  const plek = { dx: (ladder.links + ladder.rechts) / 2 - midden, dy: 0 };
  const lijn = maakLadder(scene, i, vakken[i], plek);
  lijn.zet(0);
  return lijn;
}

export function maakLijn(scene, links, rechts, tutorial, obstakel) {
  if (KAAL && obstakel) return kaleLijn(scene, obstakel);
  if (tutorial && obstakel?.soort === "ladder") return maakTutorialLadder(scene, obstakel);
  if (tutorial) return maakTutorialBrug(scene, links, rechts, tutorial);
  const i = vindLijn(links, rechts);
  if (i === -1) {
    return { x: links, y: null, zet() {}, zetStukken() {}, pad: () => [], padTussen: () => [], punt: () => ({ x: links, y: null }) };
  }
  const { vormen, vakken } = variant();
  const vorm = vormen[i];
  const lijn =
    vorm.soort === "ladder"
      ? maakLadder(scene, i, vakken[i])
      : maakBrug(scene, i, vakken[i], vorm);
  lijn.zet(0);
  return lijn;
}

function verlengRanden(scene, laag, container, links) {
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
      const rand = scene.add
        .image(plek(k), 0, sleutel(laag, i), "rand")
        .setOrigin(0)
        .setFlipX(k % 2 === 1);
      container.add(rand);
      if (i === 0) links.push(rand);
    }
  });
}

function vulLaag(scene, laag, container) {
  for (let i = 0; i < aantalTegels(laag); i++) {
    container.add(
      scene.add.image(i * TEGEL, 0, sleutel(laag, i), "__BASE").setOrigin(0),
    );
    if (!laag.tutorial) continue;
    SPIEGEL_Y.forEach((y) => {
      container.add(
        scene.add
          .image(i * TEGEL, y, sleutel(laag, i), "__BASE")
          .setOrigin(0)
          .setFlipY(true),
      );
    });
  }
}

function knipRechts(container) {
  container.each((beeld) => {
    const links = container.x + beeld.x * SCHAAL;
    const breedte = beeld.frame.width;
    const vanaf = Math.min(breedte, Math.max(0, -links / SCHAAL));
    beeld.setVisible(vanaf < breedte);
    beeld.setCrop(vanaf, 0, breedte - vanaf, 1080);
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
  if (KAAL) return () => {};
  const randLinks = [];
  const lagenInBeeld = variant().lagen.map((laag) => {
    const container = scene.add
      .container(laag.x - laag.extra * SCHAAL, 0)
      .setScale(SCHAAL)
      .setDepth(laag.diepte);
    vulLaag(scene, laag, container);
    if (DOORTREKKEN.includes(laag.bestand)) {
      verlengRanden(scene, laag, container, randLinks);
    }
    return { laag, container };
  });
  const plaats = (laag, links) => {
    const f = 1 - 0.08 * laag.stap;
    return laag.x - laag.extra * SCHAAL + (1 - f) * (links - laag.midden);
  };

  // Zoals Senne's demo (BAP-DEMO/demo/wereld/lagen-v2.js): grijs en kleur liggen naast elkaar met een naad
  // op x = 0. De tutoriallagen worden rechts van de naad afgeknipt, de levellagen links ervan; tijdens de
  // overgang schuift het grijs zo uit beeld en de kleur ernaast binnen (niets vervaagt).
  return () => {
    const camera = scene.cameras.main;
    const links = camera.scrollX + camera.width / 2 - SIZE.width / 2;
    const tutorial = scene.tutorialInBeeld();
    const levels = scene.level >= 1;
    lagenInBeeld.forEach((stuk) => {
      const { laag, container } = stuk;
      container.x = plaats(laag, links);
      container.setVisible(laag.tutorial ? tutorial : levels);
      if (!container.visible) return;
      if (laag.tutorial) return knipAf(container);
      if (tutorial) knipRechts(container);
      else if (stuk.geknipt) heelLaag(container);
      stuk.geknipt = tutorial;
    });
    randLinks.forEach((rand) => rand.setVisible(!tutorial));
  };
}

function heelLaag(container) {
  container.each((beeld) => {
    beeld.setVisible(true);
    beeld.setCrop();
  });
}

function kaleLijn(scene, o) {
  const tekening = scene.add.graphics().setDepth(2);
  const ladder = o.soort === "ladder";
  const b = ladder ? o.rect.getBounds() : null;
  const van = ladder ? [b.centerX, b.bottom] : [o.links, o.van];
  const tot = ladder ? [b.centerX, b.top] : [o.rechts, o.naar];
  const lijn = {
    zet(deel) {
      const d = Math.min(1, Math.max(0, deel));
      lijn.x = van[0] + (tot[0] - van[0]) * d;
      lijn.y = van[1] + (tot[1] - van[1]) * d;
      tekening.clear();
      if (d <= 0) return;
      tekening
        .lineStyle(6, KAAL_KLEUR.lijn)
        .lineBetween(...van, lijn.x, lijn.y);
    },
  };
  lijn.zet(0);
  return lijn;
}
