// =====================================================================
// Puntje, het potlood dat de bruggen en ladders tekent.
// De animaties komen uit het animatie-lab van de UX-demo (9-website/ux-demo/js/puntje.js,
// https://senne-debacker.github.io/BAP-DEMO/ux-demo/puntje.html): een rig waarvan lijf, gezicht en armen
// apart bewegen. Puntje heeft geen benen: hij ZWEEFT. Het uiterlijk is het ontwerp uit Figma (DESIGN ·
// "01_rust"): geel lijf met drie banen, grijze huls met drie strepen, roze gom met een hap uit, houten
// punt met een grafietpuntje, dunne donkere armpjes, grote witte ogen tegen elkaar.
//
// Eenheden: 1 = 1 px bij schaal 1. Oorsprong = op de grond, onder zijn punt.
// Hoeken in graden. Armen: 0 = recht opzij (naar buiten), + = omhoog.
//   animate(g, "zwaaien", t, x, y, s, { flip })    een animatie uit het lab op tijd t
//   drawPuntje(g, pose, x, y, s, { flip })         een vrije pose ({ ...BASE, ... })
// =====================================================================

// kleuren uit het ontwerp
const K = {
  geelL: "#f2c060", geel: "#ecb143", geelD: "#d79c2d",
  huls: "#afafad", hulsLijn: "#787974",
  gom: "#ec97a0",
  houtL: "#f4d3a5", hout: "#ecc48e", houtD: "#dcab75",
  grafiet: "#575040",
  arm: "#3a3836", wenkbrauw: "#423d39", oogwit: "#fefffa", pupil: "#0a0a0c",
};
const INK = K.arm, SOFT = "#b5b5b5";
// maten: het ontwerp (100 px breed lijf) × 0,4
const R = {
  coneH: 25, bodyW: 40, bodyH: 98, hulsW: 47, hulsH: 24, gomW: 40, gomH: 25,
  shoulderY: 47, // vanaf de bovenkant van het lijf
  upper: 23, lower: 23,
  lw: 4.2, hand: 4.4,
};
const CAP = R.hulsH + R.gomH;
export const CENTER = R.coneH + (R.bodyH + CAP) / 2; // draaien + squash rond het midden van het lijf
export const HOVER = 26; // normale zweefhoogte van zijn punt boven de grond
export const PUNTJE_H = HOVER + R.coneH + R.bodyH + CAP;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const D = Math.PI / 180;

// --- de neutrale pose ----------------------------------------------------------------
export const BASE = {
  x: 0, // opzij
  air: HOVER, // hoogte van zijn punt boven de grond
  lean: 0, // draaiing van het lijf (graden, + = naar rechts)
  sy: 1, // squash & stretch (sy < 1 = platgedrukt)
  turn: 1, // 1 = naar ons, -1 = gespiegeld (voor een pirouette)
  aL: -75, eL: -6, aR: -75, eR: -6, // armen: schouder + elleboog
  handL: 0, handR: 0, // hand: 0 = bolletje, 1 = open (vingers)
  lookX: 0.25, lookY: 0, blink: 0, eyes: 1, // ogen: kijken (-1..1), knipperen 0..1, grootte
  happy: 0, // ^ ^ ogen
  brow: 0, browTilt: 0, // wenkbrauwen: omhoog (-1..1), schuin (+ = bezorgd)
  smile: 0.5, mouth: 0, // mond: lach (-1..1), open (0..1)
  tipDown: 0, // 0..1: 1 = zijn punt rust precies op het papier (tekenen / landen)
  line: null, // [x0, x1]: een lijn op het papier (podiumcoördinaten), wat hij tekent
  prop: null, // "hand" = een potloodje in zijn rechterhand, of { x, y, rot, s } vliegend
};

// Waar zijn punt is (podiumcoördinaten) voor een pose: zo blijft een getekende lijn aan de punt plakken.
export function tipX(p) {
  return p.x - Math.sin(p.lean * D) * CENTER * p.sy;
}

// Sleutelposes interpoleren: list = [[tijd (0..1), {velden}], ...]. Ontbrekende velden houden hun vorige waarde.
export function keys(list, u) {
  u = ((u % 1) + 1) % 1;
  const full = [];
  let acc = { ...BASE };
  for (const [at, f] of list) { acc = { ...acc, ...f }; full.push([at, acc]); }
  let i = full.length - 1;
  for (let k = 0; k < full.length; k++) if (full[k][0] > u) { i = k - 1; break; }
  if (i < 0) return { ...full[0][1] };
  const [t0, a] = full[i], [t1, b] = full[(i + 1) % full.length];
  const span = (i + 1 < full.length ? t1 : t1 + 1) - t0;
  const f = smooth(clamp((u - t0) / (span || 1), 0, 1));
  const out = {};
  for (const k in a) out[k] = typeof a[k] === "number" && typeof b[k] === "number" ? lerp(a[k], b[k], f) : f < 0.5 ? a[k] : b[k];
  return out;
}

// af en toe knipperen
export function blinkAt(t, every = 3.1, off = 0) {
  const p = (t + off) % every;
  return p < 0.13 ? Math.sin((p / 0.13) * Math.PI) : 0;
}
// zweven: langzaam op en neer
export const bob = (t, amp = 4, speed = 2.2) => Math.sin(t * speed) * amp;

// --- tekenen ---------------------------------------------------------------------------
function arm(g, sx, sy, side, a, e, open) {
  const r1 = -a * D, r2 = -(a + e) * D;
  const ex = sx + side * Math.cos(r1) * R.upper, ey = sy + Math.sin(r1) * R.upper;
  const hx = ex + side * Math.cos(r2) * R.lower, hy = ey + Math.sin(r2) * R.lower;
  g.strokeStyle = K.arm; g.lineWidth = R.lw;
  g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.lineTo(hx, hy); g.stroke();
  if (open > 0.5) {
    g.lineWidth = R.lw * 0.75;
    for (const s of [-0.6, 0, 0.6]) { const r = r2 + s; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + side * Math.cos(r) * 7, hy + Math.sin(r) * 7); g.stroke(); }
    g.beginPath(); g.arc(hx, hy, R.hand * 0.75, 0, Math.PI * 2); g.fillStyle = K.arm; g.fill();
  } else { g.beginPath(); g.arc(hx, hy, R.hand, 0, Math.PI * 2); g.fillStyle = K.arm; g.fill(); }
  return [hx, hy];
}

function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// het lijf (lijfruimte: +y = omlaag, voet van de punt op `junction`)
function lijf(g, junction) {
  const W = R.bodyW, top = junction - R.bodyH;
  // houten punt: drie banen, bovenaan geschulpt, met het grafiet
  const tip = junction + R.coneH;
  const kegel = (x0, x1, kleur) => {
    g.save();
    g.beginPath(); g.moveTo(-W / 2, junction - 1); g.lineTo(0, tip); g.lineTo(W / 2, junction - 1); g.closePath(); g.clip();
    g.fillStyle = kleur; g.fillRect(x0, junction - 4, x1 - x0, R.coneH + 6);
    g.restore();
  };
  kegel(-W / 2, -W / 6, K.houtL); kegel(-W / 6, W / 6, K.hout); kegel(W / 6, W / 2, K.houtD);
  g.beginPath(); g.moveTo(-6.3, tip - 7); g.lineTo(0, tip); g.lineTo(6.3, tip - 7);
  g.quadraticCurveTo(0, tip - 8.5, -6.3, tip - 7); g.fillStyle = K.grafiet; g.fill();
  // lijf: drie banen
  g.fillStyle = K.geelL; g.fillRect(-W / 2, top, W * 0.33, R.bodyH + 0.5);
  g.fillStyle = K.geel; g.fillRect(-W / 2 + W * 0.33, top, W * 0.36, R.bodyH + 0.5);
  g.fillStyle = K.geelD; g.fillRect(-W / 2 + W * 0.69, top, W * 0.31, R.bodyH + 0.5);
  // de schulpjes waar het hout begint (over het geel heen)
  for (const [cx, kleur] of [[-W / 3, K.houtL], [0, K.hout], [W / 3, K.houtD]]) {
    g.beginPath(); g.ellipse(cx, junction, W / 6 + 0.4, 3.2, 0, Math.PI, 0); g.fillStyle = kleur; g.fill();
  }
  // gom met een hap uit (rechtsboven)
  const gTop = top - CAP;
  g.save();
  g.beginPath(); g.rect(-R.gomW, gTop - 10, R.gomW * 2, R.gomH + 20); // alles, behalve de hap (evenodd)
  for (const [hx, hy, hr] of [[R.gomW / 2 - 9, gTop - 0.5, 3.6], [R.gomW / 2 - 3.5, gTop + 3.5, 3.4]]) { g.moveTo(hx + hr, hy); g.arc(hx, hy, hr, 0, Math.PI * 2); }
  g.clip("evenodd");
  g.beginPath(); g.roundRect(-R.gomW / 2, gTop, R.gomW, R.gomH + 4, [7, 7, 0, 0]);
  g.fillStyle = K.gom; g.fill();
  g.restore();
  // huls: grijs met drie donkere strepen
  const hTop = top - R.hulsH;
  rrect(g, -R.hulsW / 2, hTop, R.hulsW, R.hulsH, 2.5); g.fillStyle = K.huls; g.fill();
  g.fillStyle = K.hulsLijn;
  for (const y of [4.3, 10.7, 17.1]) { rrect(g, -R.hulsW / 2 + 2.6, hTop + y, R.hulsW - 5.2, 3.2, 1.6); g.fill(); }
}

// Teken Puntje in pose p, de grond onder hem op (x, y), schaal s.
export function drawPuntje(g, p, x, y, s = 1, { flip = false, ground = true } = {}) {
  g.save();
  g.translate(x + p.x * s, y);
  g.scale(flip ? -s : s, s);
  g.lineCap = "round"; g.lineJoin = "round";

  // schaduw op de grond: kleiner en lichter naarmate hij hoger zweeft
  if (ground) {
    const k = clamp(1 - Math.max(0, p.air) / 160, 0.3, 1) * (1 - 0.5 * clamp(p.tipDown, 0, 1));
    g.save(); g.globalAlpha = 0.16 * k; g.fillStyle = INK;
    g.beginPath(); g.ellipse(0, 0, 24 * k, 4.5 * k, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  // een lijn op het papier (wat hij tekent), in podiumcoördinaten
  if (p.line) { g.save(); g.lineWidth = 4.5; g.strokeStyle = K.grafiet; g.beginPath(); g.moveTo(p.line[0] - p.x, 0); g.lineTo(p.line[1] - p.x, 0); g.stroke(); g.restore(); }

  // lijfruimte: oorsprong in het midden van het lijf, gedraaid + platgedrukt
  const lean = p.lean * D, sy = p.sy, sx = (1 / Math.sqrt(sy)) * p.turn;
  const restAir = Math.cos(lean) * CENTER * sy - CENTER; // hoogte waarop de (gedraaide) punt het papier raakt
  const air = lerp(p.air, restAir, clamp(p.tipDown, 0, 1));
  const cy = -air - CENTER;
  const toWorld = (bx, by) => { const X = bx * sx, Y = by * sy; return [Math.cos(lean) * X - Math.sin(lean) * Y, cy + Math.sin(lean) * X + Math.cos(lean) * Y]; };
  const W = R.bodyW, junction = CENTER - R.coneH;
  const bodyTop = junction - R.bodyH;

  g.save();
  g.translate(0, cy); g.rotate(lean); g.scale(sx, sy);
  lijf(g, junction);
  g.restore();

  // armen (aan de zijkant van het lijf, halverwege)
  const shY = bodyTop + R.shoulderY;
  const sL = toWorld(-W / 2 + 1, shY), sR = toWorld(W / 2 - 1, shY);
  arm(g, sL[0], sL[1], -1, p.aL - p.lean, p.eL, p.handL);
  const handR = arm(g, sR[0], sR[1], 1, p.aR + p.lean, p.eR, p.handR);
  const forearmR = (-(p.aR + p.lean + p.eR)) * D;

  // gezicht: twee grote ogen tegen elkaar, wenkbrauwen, een scheef lachje
  g.save();
  g.translate(0, cy); g.rotate(lean); g.scale(sx, sy);
  const fy = bodyTop + 23, er = 6.8 * p.eyes;
  for (const side of [-1, 1]) {
    const ex = side * 7.6 + 1;
    if (p.happy > 0.5) {
      g.strokeStyle = K.wenkbrauw; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(ex - 5, fy + 2); g.lineTo(ex, fy - 3); g.lineTo(ex + 5, fy + 2); g.stroke();
    } else {
      const open = 1 - clamp(p.blink, 0, 1);
      g.save(); g.translate(ex, fy); g.scale(1, Math.max(0.08, open));
      g.beginPath(); g.arc(0, 0, er, 0, Math.PI * 2); g.fillStyle = K.oogwit; g.fill();
      g.beginPath(); g.arc(p.lookX * er * 0.5, p.lookY * er * 0.5, er * 0.4, 0, Math.PI * 2); g.fillStyle = K.pupil; g.fill();
      g.restore();
    }
    // wenkbrauw: een dik streepje (links iets schuin, zoals in het ontwerp)
    const by = fy - er - 4.5 - p.brow * 4, tilt = p.browTilt * 3 * side + (side < 0 ? 0.8 : -0.3);
    g.strokeStyle = K.wenkbrauw; g.lineWidth = 2.8;
    g.beginPath(); g.moveTo(ex - 5.5, by + tilt); g.lineTo(ex + 5.5, by - tilt); g.stroke();
  }
  const my = fy + 13, mx = 2;
  g.strokeStyle = K.arm; g.lineWidth = 2.2;
  if (p.mouth > 0.15) { g.beginPath(); g.ellipse(mx, my + 2, 4 + 2 * p.mouth, 2.5 + 4.5 * p.mouth, 0, 0, Math.PI * 2); g.fillStyle = K.arm; g.fill(); }
  else { g.beginPath(); g.moveTo(mx - 6, my - 1); g.quadraticCurveTo(mx, my + p.smile * 7, mx + 6, my - 2); g.stroke(); }
  g.restore();

  if (p.prop === "hand") potlood(g, handR[0], handR[1], forearmR + Math.PI / 2, 0.8);
  else if (p.prop) { g.save(); g.globalAlpha *= p.prop.a ?? 1; potlood(g, p.prop.x, p.prop.y, p.prop.rot || 0, p.prop.s || 1); g.restore(); }
  g.restore();
}

// een klein potloodje (dat hij gooit), in dezelfde kleuren
function potlood(g, x, y, rot, sc = 1) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc);
  g.fillStyle = K.geel; g.fillRect(-4, -20, 8, 26);
  g.fillStyle = K.gom; g.fillRect(-4, -26, 8, 5);
  g.fillStyle = K.huls; g.fillRect(-4.5, -22, 9, 3);
  g.fillStyle = K.hout; g.beginPath(); g.moveTo(-4, 6); g.lineTo(0, 14); g.lineTo(4, 6); g.closePath(); g.fill();
  g.fillStyle = K.grafiet; g.beginPath(); g.moveTo(-1.5, 11); g.lineTo(0, 14); g.lineTo(1.5, 11); g.closePath(); g.fill();
  g.restore();
}

// kleine extraatjes rond Puntje (wereldruimte)
function extra(g, kind, x, y, s, v) {
  g.save(); g.strokeStyle = SOFT; g.lineWidth = 3; g.lineCap = "round";
  if (kind === "klop") { g.globalAlpha = 1 - v; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(x, y, (8 + i * 10 + 14 * v) * s, -0.9, 0.9); g.stroke(); } }
  if (kind === "zoef") { g.globalAlpha = 0.8 * (1 - v); for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 10 * s, y + 10 * s); g.lineTo(x + i * 10 * s, y + (34 + 10 * Math.abs(i)) * s); g.stroke(); } }
  if (kind === "balk") {
    g.globalAlpha = v; g.fillStyle = "#e4e4e4"; g.strokeStyle = SOFT;
    g.fillRect(x - 70 * s, y - 9 * s, 140 * s, 18 * s); g.strokeRect(x - 70 * s, y - 9 * s, 140 * s, 18 * s);
  }
  if (kind === "zij") { g.globalAlpha = 0.8 * (1 - v); for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + 30 * s, y + i * 14 * s); g.lineTo(x + (60 + 10 * Math.abs(i)) * s, y + i * 14 * s); g.stroke(); } }
  g.restore();
}

// --- de animaties (uit het lab) ---------------------------------------------------------
// f(t) → velden van de pose (+ fx: [[soort, waarde, dx, dy]]). dur = een lus in seconden.
const A = {};

A.rust = { dur: 4.4, f: (t) => {
  const p = keys([[0, { lookX: 0 }], [0.3, {}], [0.38, { lookX: -0.9, lookY: -0.2 }], [0.55, {}], [0.62, { lookX: 0.9, lookY: 0.1 }], [0.8, {}], [0.88, { lookX: 0, lookY: 0 }]], t / 4.4);
  return { ...p, air: HOVER + bob(t, 5, 2.1), lean: bob(t, 2, 1.05), aL: -75 + bob(t, 4, 2.1), aR: -75 - bob(t, 4, 2.1), blink: blinkAt(t, 3.3) };
} };

A.zweven = { dur: 2.4, f: (t) => {
  const u = (t / 2.4) * Math.PI * 2, flap = Math.sin(u * 2);
  return { ...BASE, air: HOVER + 12 + Math.sin(u) * 14, x: Math.sin(u) * 22, lean: Math.cos(u) * 10, aL: -40 + flap * 22, aR: -40 + flap * 22, eL: 20, eR: 20, lookX: Math.cos(u) * 0.6, smile: 0.7, blink: blinkAt(t, 2.9) };
} };

A.wenken = { dur: 1.4, f: (t) => {
  const ph = (t / 0.7) * Math.PI * 2; // de arm draait rond naar zichzelf toe ("kom maar")
  return { ...BASE, air: HOVER + bob(t, 3, 2.6), lean: -6 + Math.sin(ph) * 3, aR: 22 + Math.sin(ph) * 32, eR: 70 + Math.cos(ph) * 58, handR: 1, aL: -75, lookX: 0.3, brow: 0.6, smile: 0.8, blink: blinkAt(t, 2.9) };
} };

A.zwaaien = { dur: 1.2, f: (t) => {
  const w = Math.sin((t / 1.2) * Math.PI * 4);
  return { ...BASE, air: HOVER + bob(t, 4, 2.6), aR: 60, eR: 25 + w * 35, handR: 1, aL: -75, lean: -4 + w * 3, smile: 0.9, mouth: 0.3, brow: 0.5, blink: blinkAt(t, 2.5) };
} };

A.wijzen = { dur: 2.6, f: (t) => {
  const u = t / 2.6; // hij kantelt tot zijn punt naar rechts wijst, port drie keer en komt terug
  const p = keys([[0, {}], [0.12, { lean: 10, air: HOVER + 4 }], [0.28, { lean: -76, air: HOVER + 46, x: -12, aL: 30, eL: 30, aR: -20, eR: 10, lookY: 1, brow: 0.6, smile: 0.7 }], [0.34, { lean: -70 }], [0.74, {}], [0.88, { lean: 0, air: HOVER, x: 0, aL: -75, eL: -6, aR: -75, eR: -6, lookY: 0, brow: 0 }]], u);
  const poke = u > 0.36 && u < 0.72 ? Math.max(0, Math.sin(((u - 0.36) / 0.36) * Math.PI * 6)) : 0;
  return { ...p, x: p.x + poke * 9, lean: p.lean - poke * 3, blink: blinkAt(t, 3.2) };
} };

A.knikken = { dur: 1.6, f: (t) => {
  const n = Math.max(0, Math.sin((t / 1.6) * Math.PI * 4));
  return { ...BASE, air: HOVER + bob(t, 3) - n * 4, lean: n * 5, sy: 1 - n * 0.05, lookY: 0.6, lookX: Math.sin(t * 2) * 0.6, brow: 0.3, smile: 0.6, aL: -60, aR: -60, blink: blinkAt(t, 2.6) };
} };

A.tekenen = { dur: 3.2, f: (t) => {
  const u = t / 3.2; // zakt tot zijn punt op het papier rust, trekt een lijn naar rechts, komt los
  const p = keys([[0, {}], [0.1, { lookY: 0.7, brow: 0.2 }], [0.26, { x: -40, lean: 24, tipDown: 1, aL: 30, eL: -40, aR: -25, eR: 35, lookY: 1, brow: -0.4, smile: 0, mouth: 0.2 }], [0.8, { x: 100 }], [0.92, { lean: 0, tipDown: 0, x: 100, aL: -75, eL: -6, aR: -75, eR: -6, lookY: 0, brow: 0.3, smile: 0.8, mouth: 0 }], [1, { x: 0 }]], u);
  const wob = u > 0.26 && u < 0.8 ? Math.sin(t * 15) * 1.5 : 0;
  const pose = { ...p, lean: p.lean + wob };
  const start = -40 - Math.sin(24 * D) * CENTER, end = 100 - Math.sin(24 * D) * CENTER;
  const line = u < 0.26 ? null : u < 0.8 ? [start, tipX(pose)] : [start, end];
  return { ...pose, line, blink: u > 0.26 && u < 0.8 ? 0 : blinkAt(t, 3) };
} };

A.gooien = { dur: 2.6, f: (t) => {
  const u = t / 2.6;
  const p = keys([[0, { aR: -40, eR: 50, lookY: 0.2 }], [0.22, { aR: 115, eR: 55, lean: 8, air: HOVER + 6, brow: 0.5, smile: 0.4 }], [0.34, { aR: 5, eR: -15, lean: -12, air: HOVER - 4, mouth: 0.5 }], [0.5, { aR: -60, eR: -10, lean: -4, mouth: 0 }], [0.75, { aR: -75, eR: -6, lean: 0, smile: 0.9, brow: 0.3 }], [1, { aR: -40, eR: 50 }]], u);
  let prop = u < 0.34 || u > 0.92 ? "hand" : null;
  if (!prop && u < 0.78) {
    const k = (u - 0.34) / 0.44, e = k * k;
    prop = { x: lerp(34, 10, k), y: lerp(-150, -30, e), rot: 0.6 + k * 4.5, s: lerp(0.8, 6, e), a: 1 - clamp((k - 0.6) / 0.4, 0, 1) };
  }
  return { ...p, air: p.air + bob(t, 2), prop, blink: blinkAt(t, 3.4) };
} };

A["armen wijd"] = { dur: 2.4, f: (t) => {
  const u = t / 2.4;
  const p = keys([[0, {}], [0.2, { aL: 0, aR: 0, eL: 0, eR: 0, handL: 1, handR: 1, brow: 0.4, smile: 0.7 }], [0.8, {}], [0.95, { aL: -75, aR: -75, eL: -6, eR: -6, handL: 0, handR: 0 }]], u);
  const hold = u > 0.2 && u < 0.8 ? Math.sin(t * 6) * 1.5 : 0;
  return { ...p, air: HOVER + bob(t, 3), aL: p.aL + hold, aR: p.aR + hold, blink: blinkAt(t, 3.4) };
} };

A["armen omhoog"] = { dur: 2.4, f: (t) => {
  const p = keys([[0, {}], [0.22, { aL: 82, aR: 82, eL: 0, eR: 0, sy: 1.1, air: HOVER + 10, handL: 1, handR: 1, lookY: -0.8, brow: 0.7, mouth: 0.25 }], [0.8, {}], [0.95, { aL: -75, aR: -75, eL: -6, eR: -6, sy: 1, air: HOVER, handL: 0, handR: 0, lookY: 0, brow: 0, mouth: 0 }]], t / 2.4);
  return { ...p, air: p.air + bob(t, 3), blink: blinkAt(t, 3.2) };
} };

A.springen = { dur: 1.8, f: (t) => {
  const u = t / 1.8;
  const p = keys([
    [0, {}],
    [0.16, { air: 10, sy: 0.8, aL: -30, aR: -30, eL: -40, eR: -40, brow: -0.2 }],
    [0.28, { air: 40, sy: 1.18, aL: 70, aR: 70, eL: 0, eR: 0, mouth: 0.4, brow: 0.6 }],
    [0.46, { air: 120, sy: 1.0, aL: 80, aR: 80 }],
    [0.8, { air: HOVER + 4, sy: 1.0, aL: -40, aR: -40, eL: -10, eR: -10, mouth: 0, smile: 0.8 }],
    [0.92, { air: HOVER, aL: -75, aR: -75, brow: 0 }],
  ], u);
  return { ...p, fx: u > 0.26 && u < 0.46 ? [["zoef", (u - 0.26) / 0.2, 0, -p.air]] : [] };
} };

A.bukken = { dur: 2.6, f: (t) => {
  const u = t / 2.6;
  const p = keys([[0, {}], [0.14, { air: HOVER + 3, aL: -20, aR: -20 }], [0.3, { air: 3, sy: 0.94, aL: 72, eL: 100, aR: 72, eR: 100, blink: 1, browTilt: 0.9, brow: 0.2, smile: -0.2 }], [0.76, {}], [0.88, { air: HOVER + 8, sy: 1, aL: -75, eL: -6, aR: -75, eR: -6, blink: 0, browTilt: 0, brow: 0.5, smile: 0.8 }], [1, { air: HOVER }]], u);
  const shake = u > 0.32 && u < 0.76 ? Math.sin(t * 30) * 0.8 : 0;
  const bar = clamp(Math.min((u - 0.27) / 0.06, (0.8 - u) / 0.06), 0, 1);
  return { ...p, x: shake, fx: bar > 0 ? [["balk", bar, 0, -150]] : [] };
} };

A.juichen = { dur: 1, f: (t) => {
  const b = Math.abs(Math.sin((t % 1) * Math.PI * 2));
  return { ...BASE, air: HOVER + b * 26, sy: 1 + b * 0.06, aL: 70 + b * 15, aR: 70 + b * 15, eL: -10 + b * 20, eR: -10 + b * 20, handL: 1, handR: 1, happy: 1, smile: 1, mouth: 0.8, brow: 0.8 };
} };

A.dansje = { dur: 1.6, f: (t) => {
  const u = t / 1.6, s = Math.sin(u * Math.PI * 2), c = Math.sin(u * Math.PI * 4);
  const turn = u > 0.4 && u < 0.6 ? Math.cos(((u - 0.4) / 0.2) * Math.PI * 2) : 1;
  return { ...BASE, air: HOVER + 8 + Math.abs(c) * 10, lean: s * 14, x: s * 10, turn, aL: 40 + c * 30, aR: 40 - c * 30, eL: 30, eR: 30, happy: 1, smile: 1, mouth: 0.5, brow: 0.6 };
} };

A.oei = { dur: 2.4, f: (t) => {
  const u = t / 2.4;
  const p = keys([[0, {}], [0.15, { air: 16, aL: 20, aR: 20, eL: 70, eR: 70, handL: 1, handR: 1, sy: 0.94, brow: 0.6, browTilt: 1, smile: -0.4, lookX: 0.5 }], [0.45, {}], [0.6, { air: HOVER, aL: -60, aR: -60, eL: -10, eR: -10, handL: 0, handR: 0, sy: 1, browTilt: 0.6, smile: -0.1, lookX: 0 }], [1, {}]], u);
  const fidget = u > 0.6 ? Math.sin(t * 16) * 2.5 : 0;
  return { ...p, air: p.air + fidget, blink: blinkAt(t, 2.4) };
} };

A.tikken = { dur: 1.4, f: (t) => {
  const u = (t / 0.7) % 1, k = Math.max(0, Math.sin(u * Math.PI * 2));
  return { ...BASE, air: HOVER + bob(t, 3), lean: 6 - k * 4, aR: 10 + k * 12, eR: 40 - k * 40, aL: -75, eyes: 1.25, brow: 0.9, mouth: 0.35, lookX: 0.2, fx: k > 0.9 ? [["klop", (u % 0.5) * 2, 74, -150]] : [] };
} };

A.buigen = { dur: 3.2, f: (t) => {
  const u = t / 3.2;
  const p = keys([[0, { smile: 0.8 }], [0.16, { lean: -6, air: HOVER + 4 }], [0.36, { lean: 40, air: HOVER - 4, aR: -150, eR: -30, aL: 25, eL: 25, handL: 1, happy: 1, brow: 0.4 }], [0.7, {}], [0.86, { lean: 0, air: HOVER, aR: -75, eR: -6, aL: -75, eL: -6, handL: 0, happy: 0, brow: 0.2 }], [1, {}]], u);
  return { ...p, air: p.air + bob(t, 2), blink: blinkAt(t, 3.5) };
} };

A.binnenvliegen = { dur: 2.2, f: (t) => {
  const u = t / 2.2, k = clamp(u / 0.45, 0, 1);
  const p = keys([[0, { lean: -18, aL: 30, aR: 30, eL: 40, eR: 40, mouth: 0.4, brow: 0.6, lookX: -0.8 }], [0.45, {}], [0.55, { lean: 6, sy: 0.9, aL: -30, aR: -30 }], [0.7, { lean: 0, sy: 1, aL: -75, aR: -75, eL: -6, eR: -6, mouth: 0, smile: 0.8, lookX: 0, brow: 0.3 }], [1, {}]], u);
  return { ...p, x: lerp(150, 0, smooth(k)), air: HOVER + (u < 0.45 ? Math.sin(k * Math.PI) * 70 : bob(t, 3)), fx: u < 0.45 ? [["zij", k, 0, -HOVER - 60]] : [] };
} };

export const ANIMS = A;

// De pose van animatie `name` op tijd t (zonder te tekenen). eenmalig = niet herhalen, op de laatste pose blijven.
export function pose(name, t, eenmalig = false) {
  const a = A[name] || A.rust;
  const tt = eenmalig ? Math.min(t, a.dur - 1e-3) : ((t % a.dur) + a.dur) % a.dur;
  const r = a.f(tt);
  return { ...BASE, ...r };
}

// Teken animatie `name` op tijd t (seconden), de grond onder hem op (x, y), schaal s.
export function animate(g, name, t, x, y, s = 1, opts = {}) {
  const p = pose(name, t, opts.eenmalig);
  drawPuntje(g, p, x, y, s, opts);
  if (opts.fx !== false) for (const [kind, v, dx = 0, dy = 0] of p.fx || []) extra(g, kind, x + (opts.flip ? -1 : 1) * (p.x + dx) * s, y + dy * s, s, clamp(v, 0, 1));
  return p;
}

// waar zijn punt is ten opzichte van de oorsprong, voor een pose (om de punt op een lijn te zetten)
export function puntVan(p) {
  const lean = p.lean * D, sy = p.sy;
  const restAir = Math.cos(lean) * CENTER * sy - CENTER;
  const air = lerp(p.air, restAir, clamp(p.tipDown, 0, 1));
  return [tipX(p), -air - CENTER + Math.cos(lean) * CENTER * sy];
}
