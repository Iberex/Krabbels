// De pratende Puntje: de SVG van Ibe (puntje.svg), met armen, ogen en mond die apart bewegen.
// De mond gaat open op het volume van de stem (stem.js). De open mond is een placeholder tot de echte
// mondstanden getekend zijn.
// Gewone fetch i.p.v. Vite's ?raw, zodat de iPad-pagina (zonder Vite) dit bestand ook kan laden.
const bron = await fetch(new URL("./puntje.svg", import.meta.url)).then((r) =>
  r.text(),
);
import { niveau, praat as praatNu } from "./stem.js";

const D = Math.PI / 180;
const ARM = { boven: 94.2, onder: 50.2, hand: 16 };
const SCHOUDER = { L: [636, 358], R: [771, 358] };
const MIDDEN = [705, 400];
const VIEWBOX = { x: 570, y: 20, w: 270, h: 620 };
const PUNT = { x: 705, y: 612 };
// Ogen: middelpunt per oog (pupillen kijken vanuit daar), ooglid = rect die van boven zakt.
const OOG = { kijk: 9, lidTop: 250, dicht: 52 };
const OOGMIDDEN = [
  [676, 278],
  [733, 280],
];
const MOND_DICHT = "M692,309 C686,311 680,314 683,318 C695,325 711,324 723,321";

// armen: [hoek bovenarm, extra hoek onderarm]; 0 = recht omlaag, + = naar buiten en omhoog
// ogen: 0 = dicht, 1 = wijd open; brauw: hoeveel de wenkbrauwen omhoog gaan; kijk: vaste blik [x, y]
const HOUDINGEN = {
  rust: { L: [19, -13], R: [19, -13], ogen: 0.75, brauw: 0 },
  zweven: { L: [35, 25], R: [35, 25], ogen: 0.8, brauw: 0 },
  zwaaien: { L: [19, -13], R: [150, 30], zwaai: "R", ogen: 1, brauw: 6 },
  wijzen: { L: [19, -13], R: [80, 5], ogen: 0.9, brauw: 3, kijk: [1, 0] },
  "hand-op": { L: [19, -13], R: [168, 4], ogen: 1, brauw: 6 },
  juichen: {
    L: [140, 25],
    R: [140, 25],
    zwaai: "LR",
    hop: 0.5,
    ogen: 1,
    brauw: 8,
  },
  "armen-wijd": { L: [90, 0], R: [90, 0], ogen: 1, brauw: 4 },
  "armen-omhoog": {
    L: [165, 5],
    R: [165, 5],
    ogen: 1,
    brauw: 6,
    kijk: [0, -1],
  },
  springen: { L: [130, 20], R: [130, 20], hop: 1, ogen: 1, brauw: 8 },
  bukken: { L: [60, 60], R: [60, 60], buk: 0.72, ogen: 0.45, brauw: -3 },
};

export function maakRig(houder, { grootte = 1 } = {}) {
  houder.insertAdjacentHTML("beforeend", bron);
  const svg = houder.querySelector("svg:last-of-type");
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.classList.add("praatpuntje");
  const hoogte = 71 * grootte;
  svg.style.cssText = `position:absolute; overflow:visible; height:${hoogte}em; width:${(hoogte * VIEWBOX.w) / VIEWBOX.h}em; transform:translate(-${((PUNT.x - VIEWBOX.x) / VIEWBOX.w) * 100}%, -${((PUNT.y - VIEWBOX.y) / VIEWBOX.h) * 100}%);`;

  const ns = "http://www.w3.org/2000/svg";
  const geheel = document.createElementNS(ns, "g");
  [...svg.children]
    .filter((el) => el.tagName !== "defs")
    .forEach((el) => geheel.appendChild(el));
  svg.appendChild(geheel);

  const armen = {
    L: svg.querySelector("#Arm_Links"),
    R: svg.querySelector("#Arm_Rechts"),
  };
  const pupillen = [...svg.querySelectorAll("[clip-path] circle")];
  const leden = [...svg.querySelectorAll("[clip-path] rect")];
  leden.forEach((lid) => lid.setAttribute("y", OOG.lidTop));
  const mond = svg.querySelector("#Mond path");
  const mondOpen = document.createElementNS(ns, "path");
  mondOpen.setAttribute("fill", "#3a3836");
  mond.before(mondOpen);
  const wenkbrauwen = svg.querySelector("#Wenkbrauwen");

  const huidig = {
    L: [...HOUDINGEN.rust.L],
    R: [...HOUDINGEN.rust.R],
    hop: 0,
    buk: 1,
    ogen: 0.75,
    brauw: 0,
    kijk: [0, 0],
    mond: 0,
  };
  // Waar hij naar kijkt: af en toe een snelle blik opzij, anders naar het kind (recht vooruit).
  let blik = [0, 0];
  let volgendeBlik = 1;
  let doel = HOUDINGEN.rust;
  let volgendKnip = 2;
  let actief = true;

  function zetArm(kant, a, e) {
    const [sx, sy] = SCHOUDER[kant];
    const z = kant === "L" ? -1 : 1;
    const ex = sx + z * Math.sin(a * D) * ARM.boven;
    const ey = sy + Math.cos(a * D) * ARM.boven;
    const b = a + e;
    const wx = ex + z * Math.sin(b * D) * ARM.onder;
    const wy = ey + Math.cos(b * D) * ARM.onder;
    const d = `M${sx},${sy} L${ex},${ey} L${wx},${wy}`;
    armen[kant].querySelectorAll("path").forEach((p) => p.setAttribute("d", d));
    const hand = armen[kant].querySelector("circle");
    hand.setAttribute("cx", wx + z * Math.sin(b * D) * ARM.hand);
    hand.setAttribute("cy", wy + Math.cos(b * D) * ARM.hand);
  }

  function zetMond(open) {
    if (open < 0.05) {
      mondOpen.setAttribute("d", "");
      mond.setAttribute("d", MOND_DICHT);
      return;
    }
    const z = open * 18;
    mond.setAttribute("d", "M683,316 C695,322 711,321 723,318");
    mondOpen.setAttribute(
      "d",
      `M683,316 C695,322 711,321 723,318 C722,${318 + z} 708,${322 + z * 1.3} 696,${321 + z * 1.1} C688,${320 + z} 682,${318 + z * 0.6} 683,316 Z`,
    );
  }

  function frame(ms) {
    if (!actief) return;
    const t = ms / 1000;
    const k = 0.15;
    for (const kant of ["L", "R"]) {
      huidig[kant][0] += (doel[kant][0] - huidig[kant][0]) * k;
      huidig[kant][1] += (doel[kant][1] - huidig[kant][1]) * k;
      const zwaai = doel.zwaai?.includes(kant) ? Math.sin(t * 10) * 18 : 0;
      zetArm(kant, huidig[kant][0], huidig[kant][1] + zwaai);
    }
    huidig.hop += ((doel.hop ?? 0) - huidig.hop) * k;
    huidig.buk += ((doel.buk ?? 1) - huidig.buk) * k;
    const hop = -Math.abs(Math.sin(t * 6)) * 60 * huidig.hop;
    const zweef = Math.sin(t * 2) * 6;
    geheel.setAttribute(
      "transform",
      `translate(0 ${zweef + hop}) translate(${PUNT.x} ${PUNT.y}) scale(${2 - huidig.buk} ${huidig.buk}) translate(${-PUNT.x} ${-PUNT.y}) rotate(${Math.sin(t * 1.3) * 1.5} ${MIDDEN[0]} ${MIDDEN[1]})`,
    );

    let knip = 0;
    if (t > volgendKnip) {
      const f = (t - volgendKnip) / 0.16;
      knip = f < 1 ? Math.sin(f * Math.PI) : 0;
      if (f >= 1) volgendKnip = t + 2 + Math.random() * 3;
    }
    const volume = niveau();
    huidig.mond += (volume - huidig.mond) * (volume > huidig.mond ? 0.55 : 0.25);
    const open = huidig.mond;

    // Ogen: wijder open bij praten en bij grote gebaren, knipperen, rondkijken.
    const doelOgen = Math.min(
      1,
      (doel.ogen ?? 0.75) + (praatNu() ? 0.1 : 0),
    );
    huidig.ogen += (doelOgen - huidig.ogen) * 0.2;
    const lid = (1 - huidig.ogen) * OOG.dicht * 0.6 + knip * OOG.dicht;
    leden.forEach((l) => l.setAttribute("height", Math.min(OOG.dicht, lid)));

    if (t > volgendeBlik) {
      const opzij = !praatNu() && Math.random() < 0.5;
      blik = opzij
        ? [Math.random() * 2 - 1, Math.random() * 0.8 - 0.3]
        : [0, 0.15];
      volgendeBlik = t + 0.8 + Math.random() * 2.5;
    }
    const doelKijk = doel.kijk ?? blik;
    huidig.kijk[0] += (doelKijk[0] - huidig.kijk[0]) * 0.35;
    huidig.kijk[1] += (doelKijk[1] - huidig.kijk[1]) * 0.35;
    pupillen.forEach((p, i) => {
      const [cx, cy] = OOGMIDDEN[i];
      p.setAttribute("cx", cx + huidig.kijk[0] * OOG.kijk);
      p.setAttribute("cy", cy + huidig.kijk[1] * OOG.kijk);
    });

    zetMond(open);
    huidig.brauw += ((doel.brauw ?? 0) + open * 2 - huidig.brauw) * 0.2;
    wenkbrauwen.setAttribute("transform", `translate(0 ${-huidig.brauw})`);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    svg,
    houding(naam) {
      doel = HOUDINGEN[naam] ?? HOUDINGEN.rust;
    },
    weg() {
      actief = false;
      svg.remove();
    },
  };
}
