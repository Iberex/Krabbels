// De voordoe-animaties in de ballon boven Puntje: de pictogram-tijdlijnen uit silhouet-lab 2
// (BAP-DEMO/demo/lib/silhouet-lab/anims.js), dezelfde rig en dezelfde silhouet.json als het spel.
// Per obstakel: brug = armen wijd, helling = armen schuin, ladder = armen omhoog,
// muur = springen, plafond = bukken (met de balk erboven), samenbrug = twee figuren hand in hand.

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
          keys: [[0, STAND], [0.12, STAND], [0.34, WIJD(6)], [0.42, WIJD(0)], [0.84, WIJD(0)], [1, STAND]],
        }
      : {
          dur: 3.2,
          hold: [0.52, 0.86],
          keys: [
            [0, STAND], [0.1, STAND], [0.3, WIJD(0)], [0.36, WIJD(0)],
            [0.48, WIJD(a * 1.12)], [0.54, WIJD(a)], [0.86, WIJD(a)], [1, STAND],
          ],
        },
  ladder: () => ({
    dur: 2.8,
    hold: [0.46, 0.84],
    keys: [[0, STAND], [0.12, STAND], [0.28, OP(28, 28)], [0.4, OP(66, 16)], [0.47, OP(60, 20)], [0.84, OP(60, 20)], [1, STAND]],
  }),
  springen: () => ({
    dur: 2.4,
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
    dur: 2.8,
    hold: [0.44, 0.82],
    keys: [
      [0, STAND], [0.12, STAND], [0.3, HURK(48, 92, -30, -12)], [0.4, HURK(64, 122, -18, -16)],
      [0.46, HURK(60, 115, -20, -15)], [0.82, HURK(60, 115, -20, -15)], [0.94, HURK(8, 14, -60, -10)], [1, STAND],
    ],
  }),
  duo: (a = 0) => {
    const reikA = P({ sR: -40, sL: 30, hR: 10, hL: -10 });
    const reikB = P({ sR: -30, sL: 40, hR: 10, hL: -10 });
    const handA = P({ sR: -30, sL: a, hR: 12, hL: -12 });
    const handB = P({ sR: a, sL: 30, hR: 12, hL: -12 });
    return {
      dur: 3,
      hold: [0.5, 0.84],
      keys: [
        [0, [STAND, STAND]], [0.12, [STAND, STAND]], [0.32, [reikA, reikB]],
        [0.44, [P({ sR: -26, sL: a + 4, hR: 12, hL: -12 }), P({ sR: a + 4, sL: 26, hR: 12, hL: -12 })]],
        [0.5, [handA, handB]], [0.84, [handA, handB]], [1, [STAND, STAND]],
      ],
    };
  },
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

function ruwePose(tl, t, kies) {
  const neem = (v) => (kies == null ? v : v[kies]);
  const ks = tl.keys.map(([u, v]) => [u, neem(v)]);
  const u = (((t / tl.dur) % 1) + 1) % 1;
  const r = {};
  for (const ch in ks[0][1]) r[ch] = curve(ks, u, ch);
  if (tl.hold && u > tl.hold[0] && u < tl.hold[1]) {
    // ademen terwijl een houding vastgehouden wordt
    const w = Math.sin(((u - tl.hold[0]) / (tl.hold[1] - tl.hold[0])) * Math.PI) ** 2;
    const s = Math.sin(t * 2.6) * w;
    r.sR += s * 2.2; r.sL -= s * 2.2; r.eR += s * 1.5; r.eL -= s * 1.5;
    r.lift += (0.5 - 0.5 * Math.cos(t * 5.2)) * 4 * w;
  }
  return r;
}

// naslepen: onderarmen volgen de bovenarmen, het hoofd volgt het lijf, wat rek bij snelle bewegingen
export function poseOp(tl, t, kies = null) {
  const nu = ruwePose(tl, t, kies), laat = ruwePose(tl, t - 0.07, kies), e = 0.03;
  const vLift = (ruwePose(tl, t + e, kies).lift - ruwePose(tl, t - e, kies).lift) / (2 * e);
  return {
    ...nu,
    eR: laat.eR + (laat.sR - nu.sR) * 0.35,
    eL: laat.eL + (laat.sL - nu.sL) * 0.35,
    head: Math.max(-14, Math.min(14, (nu.lift - laat.lift) * 0.3)),
    stretch: Math.min(0.08, Math.abs(vLift) * 0.00008),
  };
}

const hoekVan = (gat) => (Math.atan2(gat.van - gat.naar, gat.rechts - gat.links) * 180) / Math.PI;

// Wat de ballon toont op tijdstip t (seconden): figuren (pose, kant -1/0/1, speler) en de balk (0..1).
export function voordoenFiguren(obstakel, t, speler = 0) {
  if (obstakel.soort === "samenbrug") {
    const tl = ANIMATIE.duo(0);
    return {
      figuren: [
        { pose: poseOp(tl, t, 0), kant: -1, speler: 0 },
        { pose: poseOp(tl, t, 1), kant: 1, speler: 1 },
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
