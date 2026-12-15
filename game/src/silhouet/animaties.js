// De voordoe-animaties in de ballon boven Puntje: de pictogram-tijdlijnen uit silhouet-lab 2
// (BAP-DEMO/demo/lib/silhouet-lab/anims.js), dezelfde rig en dezelfde silhouet.json als het spel.
// Per obstakel: brug = armen wijd, helling = armen schuin, ladder = armen omhoog,
// muur = springen, plafond = bukken (met de balk erboven), samenbrug = twee figuren naast elkaar, armen wijd.
// Een houding die je moet vasthouden (blijf) doet het figuur één keer voor en houdt ze dan aan: in een lus
// dachten kinderen dat ze moesten flapperen. Springen en bukken herhalen wel, met een rustpauze ertussen.

const P = (o) => ({ b: 0, n: 0, sR: 0, eR: 0, sL: 0, eL: 0, hR: 0, kR: 0, hL: 0, kL: 0, lift: 0, ...o });
const STAND = P({ sR: -65, eR: -10, sL: 65, eL: 10, hR: 10, hL: -10 });
const WIJD = (a) => P({ sR: a, sL: a, hR: 12, hL: -12 });
const OP = (s, e) => P({ sR: s, eR: e, sL: -s, eL: -e, hR: 10, hL: -10 });
const HURK = (h, k, armen = -50, el = -30) =>
  P({ sR: armen, eR: el, sL: -armen, eL: -el, hR: h, kR: -k, hL: -h, kL: k });

export const ANIMATIE = {
  verbinden: (a = 0) =>
    Math.abs(a) < 3
      ? {
          dur: 2.8,
          hold: [0.42, 0.84],
          blijf: true,
          keys: [[0, STAND], [0.12, STAND], [0.34, WIJD(6)], [0.42, WIJD(0)], [0.84, WIJD(0)], [1, STAND]],
        }
      : {
          dur: 3.2,
          hold: [0.54, 0.86],
          blijf: true,
          keys: [
            [0, STAND], [0.1, STAND], [0.3, WIJD(0)], [0.36, WIJD(0)],
            [0.48, WIJD(a * 1.12)], [0.54, WIJD(a)], [0.86, WIJD(a)], [1, STAND],
          ],
        },
  ladder: () => ({
    dur: 2.8,
    hold: [0.47, 0.84],
    blijf: true,
    keys: [[0, STAND], [0.12, STAND], [0.28, OP(28, 28)], [0.4, OP(66, 16)], [0.47, OP(60, 20)], [0.84, OP(60, 20)], [1, STAND]],
  }),
  springen: () => ({
    dur: 2.8,
    rust: 1.2,
    hold: null,
    keys: [
      [0, STAND], [0.12, STAND],
      [0.3, HURK(32, 66, -55, -35)],
      [0.4, P({ sR: 40, eR: 10, sL: -40, eL: -10, hR: 6, kR: -6, hL: -6, kL: 6, lift: 70 })],
      [0.52, P({ sR: 62, eR: 15, sL: -62, eL: -15, hR: 18, kR: -34, hL: -18, kL: 34, lift: 150 })],
      [0.66, P({ sR: 20, eR: 0, sL: -20, eL: 0, hR: 8, kR: -10, hL: -8, kL: 10, lift: 40 })],
      [0.74, HURK(26, 52, -20, -10)],
      [0.84, HURK(10, 14, -55, -12)],
      [0.92, STAND],
    ],
  }),
  bukken: () => ({
    dur: 3.4,
    rust: 1,
    hold: [0.46, 0.82],
    keys: [
      [0, STAND], [0.12, STAND], [0.3, HURK(48, 92, -30, -12)], [0.4, HURK(64, 122, -18, -16)],
      [0.46, HURK(60, 115, -20, -15)], [0.82, HURK(60, 115, -20, -15)], [0.94, HURK(8, 14, -60, -10)], [1, STAND],
    ],
  }),
};

// Monotone kubische curve door de sleutels, per kanaal, in een lus (zoals rig.js / anims.js).
function curve(ks, u, ch) {
  const n = ks.length;
  const at = (j) => {
    const w = Math.floor(j / n);
    const [x, v] = ks[((j % n) + n) % n];
    return [x + w, v[ch]];
  };
  let i = n - 1;
  for (let k = 0; k < n; k++) if (ks[k][0] > u) { i = k - 1; break; }
  const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
  const helling = (a, b) => (b[1] - a[1]) / (b[0] - a[0] || 1);
  const raak = (a, b, c) => {
    const d0 = helling(a, b), d1 = helling(b, c), h0 = b[0] - a[0], h1 = c[0] - b[0];
    return d0 * d1 <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
  };
  const h = p2[0] - p1[0] || 1;
  const f = Math.min(1, Math.max(0, (u - p1[0]) / h));
  const m1 = raak(p0, p1, p2) * h, m2 = raak(p1, p2, p3) * h, f2 = f * f, f3 = f2 * f;
  return (2 * f3 - 3 * f2 + 1) * p1[1] + (f3 - 2 * f2 + f) * m1 + (-2 * f3 + 3 * f2) * p2[1] + (f3 - f2) * m2;
}

// Plaats in de tijdlijn (0..1) op tijdstip t, met t = 0 als de ballon verschijnt.
function plaats(tl, t) {
  if (tl.blijf) return Math.min(tl.hold[0], Math.max(0, t / tl.dur));
  const ronde = tl.dur + (tl.rust ?? 0);
  return Math.min(1, (((t % ronde) + ronde) % ronde) / tl.dur);
}

function ruwePose(tl, t) {
  const ks = tl.keys;
  const u = plaats(tl, t);
  const r = {};
  for (const ch in ks[0][1]) r[ch] = curve(ks, u, ch);
  if (tl.blijf) {
    // rustig ademen zolang de houding aangehouden wordt; de armen blijven stil
    const w = Math.min(1, Math.max(0, t - tl.hold[0] * tl.dur));
    r.lift += (0.5 - 0.5 * Math.cos(t * 2.4)) * 3 * w;
  } else if (tl.hold && u > tl.hold[0] && u < tl.hold[1]) {
    // ademen terwijl een houding vastgehouden wordt
    const w = Math.sin(((u - tl.hold[0]) / (tl.hold[1] - tl.hold[0])) * Math.PI) ** 2;
    const s = Math.sin(t * 2.6) * w;
    r.sR += s * 2.2; r.sL -= s * 2.2; r.eR += s * 1.5; r.eL -= s * 1.5;
    r.lift += (0.5 - 0.5 * Math.cos(t * 5.2)) * 4 * w;
  }
  return r;
}

// naslepen: onderarmen volgen de bovenarmen, het hoofd volgt het lijf, wat rek bij snelle bewegingen
export function poseOp(tl, t) {
  const nu = ruwePose(tl, t), laat = ruwePose(tl, t - 0.07), e = 0.03;
  const vLift = (ruwePose(tl, t + e).lift - ruwePose(tl, t - e).lift) / (2 * e);
  return {
    ...nu,
    eR: laat.eR + (laat.sR - nu.sR) * 0.35,
    eL: laat.eL + (laat.sL - nu.sL) * 0.35,
    head: Math.max(-14, Math.min(14, (nu.lift - laat.lift) * 0.3)),
    stretch: Math.min(0.08, Math.abs(vLift) * 0.00008),
  };
}

const hoekVan = (gat) => (Math.atan2(gat.van - gat.naar, gat.rechts - gat.links) * 180) / Math.PI;

// Wat de ballon toont, t seconden nadat hij verscheen: figuren (pose, kant -1/0/1, speler) en de balk (0..1).
export function voordoenFiguren(obstakel, t, speler = 0) {
  if (obstakel.soort === "samenbrug") {
    const pose = poseOp(ANIMATIE.verbinden(0), t);
    return {
      figuren: [
        { pose, kant: -1, speler: 0 },
        { pose, kant: 1, speler: 1 },
      ],
      balk: 0,
    };
  }
  const tl = {
    gat: () => ANIMATIE.verbinden(hoekVan(obstakel)),
    ladder: () => ANIMATIE.ladder(),
    muur: () => ANIMATIE.springen(),
    plafond: () => ANIMATIE.bukken(),
  }[obstakel.soort]();
  return {
    figuren: [{ pose: poseOp(tl, t), kant: 0, speler }],
    balk: obstakel.soort === "plafond" ? 1 : 0,
  };
}
