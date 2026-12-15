// De voordoe-animaties in de ballon boven Puntje: de pictogram-tijdlijnen uit silhouet-lab 2
// (BAP-DEMO/demo/lib/silhouet-lab/anims.js), dezelfde rig en dezelfde silhouet.json als het spel.
// Per obstakel: brug = armen wijd, helling = armen schuin, ladder = armen omhoog,
// muur = springen, plafond = bukken (met de balk erboven), samenbrug = twee figuren naast elkaar, armen wijd.
// Een houding die je moet vasthouden, houdt het figuur enkele seconden stil aan voor het opnieuw begint (houdTijd):
// in een snelle lus dachten kinderen dat ze moesten flapperen. Met houding "blijft" doet het ze maar één keer voor. Springen en bukken herhalen wel, met een rustpauze ertussen.
// Alle getallen om bij te regelen staan in instellingen.js.
import { BALLON } from "./instellingen.js";

const P = (o) => ({ b: 0, n: 0, sR: 0, eR: 0, sL: 0, eL: 0, hR: 0, kR: 0, hL: 0, kL: 0, lift: 0, ...o });
const stand = (i) => P({ sR: -i.rustArmen, eR: -10, sL: i.rustArmen, eL: 10, hR: 10, hL: -10 });
// a = kanteling (helling), i.wijdHoek = beide armen hoger of lager dan horizontaal
const wijd = (a, i) =>
  P({
    sR: a + i.wijdHoek, eR: i.wijdElleboog, sL: a - i.wijdHoek, eL: -i.wijdElleboog,
    hR: i.wijdBenen, hL: -i.wijdBenen,
  });
const OP = (s, e) => P({ sR: s, eR: e, sL: -s, eL: -e, hR: 10, hL: -10 });
const HURK = (h, k, armen = -50, el = -30) =>
  P({ sR: armen, eR: el, sL: -armen, eL: -el, hR: h, kR: -k, hL: -h, kL: k });

const houding = (i) => ({ blijf: i.houding === "blijft", houd: i.houdTijd, rust: i.houdRust });

export const ANIMATIE = {
  verbinden: (a = 0, i = BALLON) => {
    const s = stand(i);
    return Math.abs(a) < 3
      ? {
          ...houding(i),
          dur: i.wijdDuur,
          hold: [0.42, 0.84],
          keys: [[0, s], [0.12, s], [0.34, wijd(6, i)], [0.42, wijd(0, i)], [0.84, wijd(0, i)], [1, s]],
        }
      : {
          ...houding(i),
          dur: i.wijdDuur * (3.2 / 2.8),
          hold: [0.54, 0.86],
          keys: [
            [0, s], [0.1, s], [0.3, wijd(0, i)], [0.36, wijd(0, i)],
            [0.48, wijd(a * 1.12, i)], [0.54, wijd(a, i)], [0.86, wijd(a, i)], [1, s],
          ],
        };
  },
  ladder: (i = BALLON) => {
    const s = stand(i);
    const op = OP(i.opHoek, i.opElleboog);
    return {
      ...houding(i),
      dur: i.opDuur,
      hold: [0.47, 0.84],
      keys: [
        [0, s], [0.12, s], [0.28, OP(i.opHoek - 32, i.opElleboog + 8)], [0.4, OP(i.opHoek + 6, i.opElleboog - 4)],
        [0.47, op], [0.84, op], [1, s],
      ],
    };
  },
  // één hand omhoog: "Van wie is deze Krabbel?"
  hand: (i = BALLON) => {
    const s = stand(i);
    const op = (hoek) => ({ ...s, sR: hoek, eR: 6 });
    return {
      ...houding(i),
      dur: i.opDuur,
      hold: [0.47, 0.84],
      keys: [[0, s], [0.12, s], [0.4, op(88)], [0.47, op(82)], [0.84, op(82)], [1, s]],
    };
  },
  springen: (i = BALLON) => {
    const s = stand(i);
    const d = i.springDiep / 100;
    const h = i.springHoogte;
    const a = i.springArmen;
    return {
      dur: i.springDuur,
      rust: i.springRust,
      hold: null,
      keys: [
        [0, s], [0.12, s],
        [0.3, HURK(32 * d, 66 * d, -55, -35)],
        [0.4, P({ sR: a - 22, eR: 10, sL: 22 - a, eL: -10, hR: 6, kR: -6, hL: -6, kL: 6, lift: h * 0.467 })],
        [0.52, P({ sR: a, eR: 15, sL: -a, eL: -15, hR: 18, kR: -34, hL: -18, kL: 34, lift: h })],
        [0.66, P({ sR: a - 42, eR: 0, sL: 42 - a, eL: 0, hR: 8, kR: -10, hL: -8, kL: 10, lift: h * 0.267 })],
        [0.74, HURK(26 * d, 52 * d, -20, -10)],
        [0.84, HURK(10 * d, 14 * d, -55, -12)],
        [0.92, s],
      ],
    };
  },
  bukken: (i = BALLON) => {
    const s = stand(i);
    const d = i.bukDiep / 100;
    const a = -i.bukArmen;
    const laag = HURK(60 * d, 115 * d, a, -15);
    return {
      dur: i.bukDuur,
      houd: i.bukHoud,
      rust: i.bukRust,
      hold: [0.46, 0.82],
      keys: [
        [0, s], [0.12, s], [0.3, HURK(48 * d, 92 * d, a - 10, -12)], [0.4, HURK(64 * d, 122 * d, a + 2, -16)],
        [0.46, laag], [0.82, laag], [0.94, HURK(8 * d, 14 * d, -60, -10)], [1, s],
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

// Plaats in de tijdlijn (0..1) op tijdstip t, met t = 0 als de ballon verschijnt.
function plaats(tl, t) {
  if (tl.blijf) return Math.min(tl.hold[0], Math.max(0, t / tl.dur));
  const { dur, rust = 0 } = tl;
  const [van, tot] = tl.hold ?? [1, 1];
  const aan = van * dur; // de houding is bereikt
  const houd = tl.hold ? tl.houd : 0;
  const ronde = aan + houd + (1 - tot) * dur + rust;
  const nu = ((t % ronde) + ronde) % ronde;
  if (nu < aan) return nu / dur;
  if (nu < aan + houd) return van + ((nu - aan) / houd) * (tot - van);
  return Math.min(1, tot + (nu - aan - houd) / dur);
}

function ruwePose(tl, t, adem) {
  const ks = tl.keys;
  const u = plaats(tl, t);
  const r = {};
  for (const ch in ks[0][1]) r[ch] = curve(ks, u, ch);
  if (tl.blijf) {
    // rustig ademen zolang de houding aangehouden wordt; de armen blijven stil
    const w = Math.min(1, Math.max(0, t - tl.hold[0] * tl.dur));
    r.lift += (0.5 - 0.5 * Math.cos(t * 2.4)) * 3 * w * adem;
  } else if (tl.hold && u > tl.hold[0] && u < tl.hold[1]) {
    // ademen terwijl een houding vastgehouden wordt
    const w = Math.sin(((u - tl.hold[0]) / (tl.hold[1] - tl.hold[0])) * Math.PI) ** 2 * adem;
    const s = Math.sin(t * 2.6) * w;
    r.sR += s * 2.2; r.sL -= s * 2.2; r.eR += s * 1.5; r.eL -= s * 1.5;
    r.lift += (0.5 - 0.5 * Math.cos(t * 5.2)) * 4 * w;
  }
  return r;
}

// naslepen: onderarmen volgen de bovenarmen, het hoofd volgt het lijf, wat rek bij snelle bewegingen
export function poseOp(tl, t, adem = 1) {
  const nu = ruwePose(tl, t, adem), laat = ruwePose(tl, t - 0.07, adem), e = 0.03;
  const vLift = (ruwePose(tl, t + e, adem).lift - ruwePose(tl, t - e, adem).lift) / (2 * e);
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
export function voordoenFiguren(obstakel, t, speler = 0, inst = BALLON) {
  const adem = inst.adem / 100;
  if (obstakel.soort === "samenbrug") {
    const pose = poseOp(ANIMATIE.verbinden(0, inst), t, adem);
    return {
      figuren: [
        { pose, kant: -1, speler: 0 },
        { pose, kant: 1, speler: 1 },
      ],
      balk: 0,
    };
  }
  const tl = {
    gat: () => ANIMATIE.verbinden(hoekVan(obstakel), inst),
    ladder: () => ANIMATIE.ladder(inst),
    hand: () => ANIMATIE.hand(inst),
    muur: () => ANIMATIE.springen(inst),
    plafond: () => ANIMATIE.bukken(inst),
  }[obstakel.soort]();
  return {
    figuren: [{ pose: poseOp(tl, t, adem), kant: 0, speler }],
    balk: obstakel.soort === "plafond" && inst.balk === "ja" ? 1 : 0,
  };
}
