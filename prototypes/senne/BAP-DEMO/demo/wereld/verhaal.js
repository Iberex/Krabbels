// Het verhaal: de Krabbel komt van de iPad de wereld in, en Puntje en de Krabbel "praten" met tekstballonnen
// zonder tekst (alles in beeld, voor kinderen van 6 tot 12):
//   1. Puntje en de Krabbel komen samen binnen van links (van de iPad, waar Puntje de Krabbel tot leven wekte)
//   2. Puntje toont de eindwereld met alle Krabbels (grote ballon; het logo maakt even plaats)
//   3. de Krabbel is heel enthousiast (springt) en toont zichzelf in die wereld: "daar wil ik heen" (grote ballon)
//   4. Puntje heeft een idee: een lampje gaat aan boven zijn hoofd
//   5. Puntje tekent met zijn punt de omtrek van de speler, daarna kleurt het silhouet in (daarvoor staat het er niet)
//   6. Puntje wijst naar de speler: beweeg! (ballon: het silhouet doet de bewegingen voor)
//   7. Puntje wenkt de Krabbel: kom mee. Het logo komt terug en de Krabbel loopt de tutorial in.
//      (Afgeteld wordt pas aan het begin van level 1, als de timer start: aftellen.js.)
// Alles in wereldcoördinaten, op het startscherm van de wereld (logo bovenaan, grond op y = 975).
import { animate, drawPuntje, pose, keys, BASE, HOVER, CENTER, blinkAt, bob } from "./puntje.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const KX = 620, PX = 1300; // waar de Krabbel en Puntje staan
const SCH = 1.05;          // grootte van Puntje
const GROOT = 2.5;         // grootte van de gespreksballonnen (1 = 300 × 280 px)
const KLEIN = 1.9;         // ... en van de ballon met de bewegingen
// tijdlijn in seconden
const T = {
  binnen: 1.0,                 // de Krabbel springt binnen
  vlieg: [0.05, 1.45],         // Puntje vliegt mee binnen, van links
  hallo: [2.4, 3.6],           // Puntje zwaait
  wereld: [3.8, 7.8],          // ballon: de eindwereld met alle Krabbels
  wil: [8.1, 12.0],            // ballon van de Krabbel: ik in die wereld!
  idee: [12.1, 13.7],          // lampje
  teken: [13.7, 18.9],         // erheen vliegen, omtrek tekenen, inkleuren, terug
  wijs: [19.0, 23.2],          // naar de speler wijzen + ballon: beweeg
  volg: [23.3, 25.0],          // wenken: kom mee
};
const TEKEN_FASE = { vlieg: 0.6, omtrek: 3.0, kleur: 0.6 }; // binnen T.teken; de rest is terugvliegen
let SPRONGEN = [2.6, 8.3, 9.0, 9.7, 10.5, 23.9]; // de Krabbel springt (blij)
// Flow v2: de ballonnen (wereld, ik wil erheen) en het idee spelen nu op de iPad. Hier enkel: binnenkomen, zwaaien,
// het silhouet tekenen, wijzen en wenken. ?verhaalscherm: het hele verhaal op het scherm (zoals op 29/11).
export const OP_IPAD = !new URLSearchParams(location.search).has("verhaalscherm");
if (OP_IPAD) {
  const weg = T.teken[0] - (T.hallo[1] + 0.2); // zoveel s valt weg
  T.wereld = [T.hallo[1] + 0.2, T.hallo[1] + 0.2]; T.wil = [...T.wereld]; T.idee = [...T.wereld];
  for (const k of ["teken", "wijs", "volg"]) T[k] = T[k].map((v) => v - weg);
  SPRONGEN = [2.6, T.volg[0] + 0.6];
}

// sleutelposes die niet in het lab staan
const VLIEG = { ...BASE, lean: -18, aL: 30, aR: 30, eL: 40, eR: 40, mouth: 0.4, brow: 0.6, lookX: -0.8 };
const TEKEN = { ...BASE, lean: 24, tipDown: 1, aL: 30, eL: -40, aR: -25, eR: 35, lookY: 1, brow: -0.4, smile: 0, mouth: 0.2 };

export function maakVerhaal({ S, spel, getekend, lopers, ballonImg, eindImg, grondOp, waas, krabbelDoek, sp }) {
  const V = { aan: false, t: 0, gy: 975, P: { x: PX + 800, y: 975 }, omtrek: null, klaar: false, naT: 99 }; // naT: s sinds het einde
  const tv = T.teken[0] + TEKEN_FASE.vlieg, ta = tv + TEKEN_FASE.omtrek, tk = ta + TEKEN_FASE.kleur;

  function start() {
    V.aan = true; V.klaar = false; V.t = 0; V.gy = grondOp(KX); V.omtrek = null;
    V.P = { x: -260, y: V.gy };
    spel.pauze = true; spel.silhouetZicht = 0; spel.silhouetMasker = null;
    getekend.nieuwePop?.();
    // wit flitsje: de Krabbel komt van de iPad
    waas.style.transition = "none"; waas.style.opacity = 0.9; void waas.offsetWidth;
    waas.style.transition = ""; waas.style.opacity = 0;
  }
  function stop() {
    V.aan = false; V.naT = V.t >= T.volg[1] ? 0 : 99; // na het verhaal glijdt het logo terug (overslaan: meteen)
    spel.pauze = false; spel.silhouetZicht = 1; spel.silhouetMasker = null;
    spel.zetPuntje(V.P.x, V.P.y);
  }

  // de toetsen voor de Krabbel (in plaats van de piloot): enkel springen
  function stuur() {
    const k = {};
    if (SPRONGEN.some((s) => V.t >= s && V.t < s + 0.13)) k.Space = true;
    return k;
  }

  // de omtrek van het silhouet, gelijk verdeeld (elke 8 px een punt), beginnend bovenaan het hoofd
  function maakOmtrek() {
    let o = spel.silhouetOmtrek();
    if (!o || o.length < 3) {
      // silhouet (nog) niet geladen: een eenvoudige ovaal op de plek van het silhouet
      const pl = spel.silhouetPlek || { cx: 960, voetY: 1080, k: 1 };
      o = Array.from({ length: 60 }, (_, i) => { const a = (i / 59) * Math.PI * 2; return [pl.cx + Math.sin(a) * 150 * pl.k, pl.voetY - 260 * pl.k - Math.cos(a) * 250 * pl.k]; });
    }
    const top = o.reduce((b, q, i) => (q[1] < o[b][1] ? i : b), 0);
    o = [...o.slice(top), ...o.slice(0, top + 1)];
    const uit = [o[0]];
    for (let i = 1; i < o.length; i++) {
      const [x0, y0] = o[i - 1], [x1, y1] = o[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 8));
      for (let j = 1; j <= n; j++) uit.push([lerp(x0, x1, j / n), lerp(y0, y1, j / n)]);
    }
    V.omtrek = uit;
  }
  const omtrekPunt = (f) => V.omtrek[Math.min(V.omtrek.length - 1, Math.floor(f * (V.omtrek.length - 1)))];

  function update(dt) {
    V.naT += dt;
    if (!V.aan) return;
    V.t += dt;
    const t = V.t;
    // 1. de Krabbel springt binnen in een boog (van links: daar staat de iPad)
    if (t < T.binnen) {
      const u = t / T.binnen;
      S.x = lerp(-160, KX, u); S.y = V.gy - Math.sin(u * Math.PI) * 360;
      S.vx = 0; S.vy = 0; S.onGround = false;
    } else if (t - dt < T.binnen) { S.x = KX; S.y = V.gy; S.vy = 0; S.onGround = true; }
    S.face = 1;
    // 5. de omtrek tekenen, daarna inkleuren: het echte silhouet komt erbij
    if (t >= T.teken[0] && !V.omtrek) maakOmtrek();
    spel.silhouetZicht = t < ta ? 0 : seg(t, ta, tk);
    if (t >= T.volg[1]) V.klaar = true;
  }

  // het logo maakt plaats voor de grote ballonnen en glijdt terug als het verhaal gedaan is
  function logoDy() {
    if (!V.aan) return -900 * (1 - easeInOut(clamp(V.naT / 0.9, 0, 1))); // na het verhaal: terug naar beneden
    return -900 * easeInOut(seg(V.t, T.wereld[0] - 0.2, T.wereld[0] + 0.4));
  }

  // ---------------------------------------------------------------- tekenen
  function tekenPuntje(g) {
    const t = V.t, gy = V.gy;
    let x = PX, y = gy, flip = false, naam = null, tt = 0, p = null, punt = null;
    if (t < T.vlieg[0]) return;
    if (t < T.vlieg[1]) { // vliegt samen met de Krabbel binnen van links, iets hoger dan de Krabbel
      const u = seg(t, T.vlieg[0], T.vlieg[1]);
      x = lerp(-260, PX, easeOut(u)); y = gy - Math.sin(u * Math.PI) * 420;
      p = { ...VLIEG, lean: 20, lookX: 0.8, happy: 1, smile: 1, air: HOVER + bob(t, 3, 9) };
      g.save(); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 4; g.lineCap = "round"; g.globalAlpha = 1 - u;
      for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x - 50, y - 120 + i * 22); g.lineTo(x - 120 - 20 * Math.abs(i), y - 120 + i * 22); g.stroke(); }
      g.restore();
    } else if (t < T.hallo[0]) { naam = "binnenvliegen"; tt = 0.99 + (t - T.vlieg[1]); }
    else if (t < T.hallo[1]) { naam = "zwaaien"; tt = t - T.hallo[0]; flip = true; }
    else if (t < Math.min(T.wereld[0] + 2.6, T.wil[0])) { naam = "wijzen"; tt = Math.max(0, t - T.wereld[0]); flip = true; } // wijst naar zijn ballon (links boven hem)
    else if (t < T.wil[0]) { p = { ...pose("rust", t), lookX: 0.9, lookY: -0.6 }; flip = true; }
    else if (t < T.idee[0]) { naam = "knikken"; tt = t - T.wil[0]; flip = true; } // kijkt naar de Krabbel
    else if (t < T.idee[1]) { // idee! arm omhoog, grote ogen, een hupje
      const u = seg(t, T.idee[0], T.idee[1]);
      p = keys([[0, {}], [0.22, { aR: 88, eR: 4, brow: 0.95, eyes: 1.25, mouth: 0.45, air: HOVER + 22, sy: 1.08, lookY: -0.6, lookX: 0 }], [0.85, {}], [1, { aR: 70 }]], u * 0.999);
      p.air += bob(t, 2, 6);
    } else if (t < T.teken[1]) {
      if (t < tv) { // naar het begin van de omtrek (bovenaan het hoofd)
        const u = easeInOut(seg(t, T.teken[0], tv)), [px, py] = omtrekPunt(0);
        x = lerp(PX, px + 40, u); y = lerp(gy, py + 30, u) - Math.sin(u * Math.PI) * 80;
        p = { ...VLIEG, lean: lerp(0, 20, u), lookX: -0.5 };
      } else if (t < ta) { // de omtrek tekenen: zijn punt volgt de lijn
        punt = omtrekPunt(seg(t, tv, ta));
      } else if (t < tk) { // inkleuren: hij kijkt tevreden toe (zweeft naast het silhouet)
        const [px, py] = omtrekPunt(1);
        x = px + 150; y = py + 260; p = { ...pose("juichen", t - ta) };
      } else { // terug naar zijn plek
        const u = easeInOut(seg(t, tk, T.teken[1])), [px, py] = omtrekPunt(1);
        x = lerp(px + 150, PX, u); y = lerp(py + 260, gy, u); p = { ...pose("rust", t), lookX: -0.6 };
      }
    } else if (t < T.wijs[1]) { // wijst naar de speler (naar ons toe), hupt en port
      const u = t - T.wijs[0], poke = Math.max(0, Math.sin(u * Math.PI * 2.4));
      p = { ...BASE, aR: 18 + poke * 10, eR: -4, handR: 1, aL: -70, lean: -4 - poke * 3, eyes: 1.2, brow: 0.7, mouth: 0.25 + poke * 0.2, lookX: 0, lookY: 0.15, air: HOVER + bob(t, 4, 3) + poke * 6, sy: 1 + poke * 0.04, blink: blinkAt(t, 2.7) };
      x = PX - 20;
    } else { naam = "wenken"; tt = t - T.volg[0]; flip = true; x = PX - 20; }

    if (punt) {
      const [tx, ty] = punt, q = { ...TEKEN, lean: 24 + Math.sin(t * 15) * 2 };
      drawPuntje(g, q, tx + Math.sin(q.lean * Math.PI / 180) * CENTER * SCH, ty, SCH, { ground: false });
      V.P = { x: tx, y: ty };
      return;
    }
    if (naam) p = animate(g, naam, tt, x, y, SCH, { flip });
    else drawPuntje(g, p, x, y, SCH, { flip });
    V.P = { x: x + (p?.x || 0) * SCH * (flip ? -1 : 1), y };
  }

  // de lijn die Puntje tekent (de omtrek van de speler), tot waar zijn punt nu is; verdwijnt bij het inkleuren
  function tekenOmtrek(g) {
    const t = V.t;
    if (!V.omtrek || t < tv || t > tk + 0.1) return;
    const n = Math.max(2, Math.floor(seg(t, tv, ta) * (V.omtrek.length - 1)) + 1);
    g.save();
    g.globalAlpha = 1 - seg(t, ta, tk);
    g.lineCap = g.lineJoin = "round";
    for (const [w, a] of [[7, 0.85], [3.5, 0.5]]) { // twee lagen: een beetje krijt
      g.strokeStyle = `rgba(52,52,58,${a})`; g.lineWidth = w;
      g.beginPath();
      V.omtrek.slice(0, n).forEach(([x, y], i) => { const j = w > 5 ? 0 : Math.sin(i * 1.7) * 1.2; i ? g.lineTo(x + j, y - j) : g.moveTo(x, y); });
      g.stroke();
    }
    g.restore();
  }

  // een tekstballon (ballon.png = design/tekstballon.svg, 300 × 280, staartje op (45, 255)),
  // het staartje op (x, y); kant 1 = de ballon staat rechts, -1 = links. inhoud(g) tekent rond (0, 0),
  // binnen een ovaal van ±100 × ±80 (de binnenkant van de ballon).
  function ballon(g, x, y, kant, schaal, u, duur, inhoud) {
    if (u < 0 || u > duur || !ballonImg.complete) return;
    const open = u > 1 ? 1 : 1 - Math.exp(-7 * u) * Math.cos(11 * u); // plopt open
    const dicht = clamp((duur - u) / 0.25, 0, 1);                        // en weer dicht
    const s = schaal * open * dicht;
    if (s <= 0.01) return;
    g.save();
    g.translate(x, y); g.rotate(Math.sin(u * 2.4) * 0.02 * kant); g.scale(s * kant, s); g.translate(-45, -255);
    g.drawImage(ballonImg, 0, 0, 300, 280);
    g.translate(155, 116); g.scale(kant, 1);
    inhoud(g, u);
    g.restore();
  }
  // de eindwereld in de ballon: een ovaal kijkgat (past in de ballon), met lopende Krabbels;
  // eigen = de Krabbel zelf erin, groot, met hartjes
  function eindWereld(g, u, eigen) {
    const b = 214, h = 120, rx = 104, ry = 82;
    g.save();
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.clip();
    if (eindImg.complete) g.drawImage(eindImg, -b / 2, -h / 2 - 4, b, h + 8);
    const grond = -h / 2 + h * 0.75, k = (h / 1080) * 1.7;
    for (let i = 0; i < 4; i++) {
      const f = (u * (0.09 + 0.03 * i) + i * 0.27) % 1, dir = i % 2 ? -1 : 1;
      const xx = dir > 0 ? lerp(-b / 2 - 20, b / 2 + 20, f) : lerp(b / 2 + 20, -b / 2 - 20, f);
      lopers.teken(g, i + 1, xx, grond - (i === 2 ? h * 0.33 : 0), k * (eigen ? 0.8 : 1), dir, u + i, { zonder: getekend.wobbel?.id });
    }
    if (eigen) {
      const doek = krabbelDoek();
      const kk = (h / 1080) * 3, hup = Math.abs(Math.sin(u * 5)) * h * 0.05;
      if (doek) { g.save(); g.translate(0, grond - hup); g.scale(kk, kk); g.drawImage(doek, -sp[2], -sp[3]); g.restore(); }
      for (let i = 0; i < 3; i++) {
        const f = (u * 0.7 + i / 3) % 1;
        hartje(g, (i - 1) * b * 0.24 + Math.sin(u * 3 + i) * 5, grond - h * 0.5 - f * h * 0.3, h * 0.075 * (1 - f * 0.4), 1 - f);
      }
    }
    // zachte rand aan de binnenkant, zodat het beeld in het papier lijkt te zitten
    const r = g.createRadialGradient(0, 0, ry * 0.75, 0, 0, rx * 1.02);
    r.addColorStop(0, "rgba(255,253,246,0)"); r.addColorStop(1, "rgba(255,253,246,.9)");
    g.setTransform(g.getTransform().scale(1, ry / rx)); // ovale gradiënt
    g.fillStyle = r; g.beginPath(); g.arc(0, 0, rx * 1.1, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function hartje(g, x, y, r, a) {
    g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(r / 10, r / 10); g.fillStyle = "#ec6f8c";
    g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(-14, -4, -6, -14, 0, -6); g.bezierCurveTo(6, -14, 14, -4, 0, 6); g.fill(); g.restore();
  }
  // lampje boven Puntje: flikkert aan
  function lamp(g, x, y, u) {
    const aan = u > 0.12 && !(u > 0.22 && u < 0.3) ? 1 : 0;
    const pop = easeOut(clamp(u / 0.12, 0, 1)), s = pop * (1 + 0.06 * Math.sin(u * 14));
    g.save(); g.translate(x, y); g.scale(s, s);
    if (aan) {
      g.strokeStyle = "#f7c548"; g.lineWidth = 6; g.lineCap = "round";
      for (let i = 0; i < 8; i++) { const r = (i / 8) * Math.PI * 2 + 0.2; g.beginPath(); g.moveTo(Math.cos(r) * 40, Math.sin(r) * 40); g.lineTo(Math.cos(r) * 56, Math.sin(r) * 56); g.stroke(); }
    }
    g.shadowColor = "rgba(40,25,10,.3)"; g.shadowBlur = 6; g.shadowOffsetY = 4;
    g.fillStyle = aan ? "#ffd84d" : "#fffdf6"; g.beginPath(); g.arc(0, -4, 27, 0, Math.PI * 2); g.fill();
    g.shadowColor = "transparent";
    g.lineWidth = 4; g.strokeStyle = "#34344a"; g.stroke();
    g.fillStyle = "#afafad"; g.beginPath(); g.roundRect(-12, 20, 24, 16, 4); g.fill(); g.stroke();
    g.restore();
  }
  function teken(g) {
    if (!V.aan) return;
    const t = V.t, gy = V.gy;
    tekenOmtrek(g);
    tekenPuntje(g);
    // 2. Puntje: de eindwereld met alle Krabbels (de ballon staat links boven hem, in het midden van het beeld)
    ballon(g, PX - 40, gy - 150, -1, GROOT, t - T.wereld[0] - 0.3, T.wereld[1] - T.wereld[0] - 0.3, (g2, u) => eindWereld(g2, u, false));
    // 3. de Krabbel: ik, in die wereld! (rechts boven de Krabbel)
    ballon(g, KX + 60, gy - 140, 1, GROOT, t - T.wil[0], T.wil[1] - T.wil[0], (g2, u) => eindWereld(g2, u, true));
    // 4. idee
    if (T.idee[1] > T.idee[0] && t >= T.idee[0] && t < T.idee[1] + 0.2) lamp(g, PX + 4, gy - 290, t - T.idee[0]);
    // 6. beweeg! het silhouet doet voor (brug, ladder, springen om de beurt); rechts, naast het silhouet
    ballon(g, PX + 30, gy - 135, 1, KLEIN, t - T.wijs[0] - 0.3, T.wijs[1] - T.wijs[0] - 0.3, (g2, u) => {
      const soorten = ["brug", "ladder", "springen"], soort = soorten[Math.floor(u / 2.2) % 3];
      if (!spel.tekenSilhouet(g2, soort, u, 0, 70, 0.26)) { g2.fillStyle = "#5398FF"; g2.beginPath(); g2.arc(0, 0, 40, 0, 7); g2.fill(); }
    });
  }

  function vergeet() { V.aan = false; V.naT = 99; } // terug naar het begin (wachtscherm): logo meteen op zijn plek
  return { start, stop, vergeet, update, teken, stuur, get aan() { return V.aan; }, get klaar() { return V.klaar; }, get logoDy() { return logoDy(); } };
}
