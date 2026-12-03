// Puntje op de iPad (dezelfde Puntje als in de wereld: ../wereld/puntje.js, animaties uit het lab).
// Het verhaal: Puntje staat op het grote scherm. Begint een kind te tekenen, dan komt Puntje naar de iPad en kijkt
// mee (linksonder, naast het blad). Na het versturen wekt Puntje de Krabbel tot leven: hij vliegt ernaartoe, tikt
// hem met zijn punt aan (sterretjes), de Krabbel doet zijn ogen open en wiebelt, en samen vliegen ze weg naar het
// grote scherm. draw.js roept PuntjeIpad.teken(ctx, toestand) op aan het einde van elk beeld.
import { animate, drawPuntje, BASE, HOVER, CENTER, bob } from "../wereld/puntje.js";

// tijden van het tot leven wekken (ms sinds het versturen); draw.js gebruikt dezelfde
// daarna het verhaal (Flow v2: het verhaal speelt op de iPad, zonder tekst, ±11 s), dan samen weg naar het scherm
export const WEKKEN = { naar: 700, tik: 1700, leven: 2600, b1: [2800, 6200], b2: [6400, 9600], b3: [9800, 13600], vertrek: 13800 };
// ?kort: zonder verhaal (zoals op 29/11)
if (new URLSearchParams(location.search).has("kort")) Object.assign(WEKKEN, { b1: [2600, 2600], b2: [2600, 2600], b3: [2600, 2600], vertrek: 2600 });

// de eindwereld (de wei, Figma FINAL GAME DESIGN) in één klein beeld, voor de ballonnen
const EIND = document.createElement("canvas"); EIND.width = 960; EIND.height = 540;
(async () => {
  const map = "../wereld/assets/v2/eind";
  try {
    const lagen = await (await fetch(`${map}/lagen.json`)).json();
    const beelden = await Promise.all(lagen.map((l) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `${map}/${l.bestand}`; })));
    const g = EIND.getContext("2d");
    lagen.forEach((l, k) => { if (beelden[k]) g.drawImage(beelden[k], -l.extra / 2, 0, l.breedte / 2, 540); });
    EIND.klaar = true;
  } catch (_) {}
})();
const ballonImg = Object.assign(new Image(), { src: "../wereld/assets/spel/ballon.png" });
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

// een tekstballon (300 × 280, staartje op (45, 255)) met het staartje op (x, y); kant 1 = rechts, -1 = links.
// inhoud(g, u) tekent rond (0, 0), binnen ±100 × ±80. u = seconden sinds de ballon opent.
function ballon(g, x, y, kant, schaal, u, duur, inhoud) {
  if (u < 0 || u > duur || !ballonImg.complete) return;
  const open = u > 1 ? 1 : 1 - Math.exp(-7 * u) * Math.cos(11 * u), dicht = clamp((duur - u) / 0.25, 0, 1);
  const k = schaal * open * dicht;
  if (k <= 0.01) return;
  g.save();
  g.translate(x, y); g.rotate(Math.sin(u * 2.4) * 0.02 * kant); g.scale(k * kant, k); g.translate(-45, -255);
  g.drawImage(ballonImg, 0, 0, 300, 280);
  g.translate(155, 116); g.scale(kant, 1);
  inhoud(g, u);
  g.restore();
}
// een uitsnede van de eindwereld in een ovaal kijkgat (sx, sy, sw, sh in px van 1920 × 1080)
function kijkgat(g, sx, sy, sw, sh, extra) {
  const rx = 104, ry = 82, b = 214, h = b * sh / sw;
  g.save();
  g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.clip();
  g.fillStyle = "#e9f4f2"; g.fillRect(-rx, -ry, rx * 2, ry * 2);
  if (EIND.klaar) g.drawImage(EIND, sx / 2, sy / 2, sw / 2, sh / 2, -b / 2, -h / 2, b, h);
  extra?.(b, h);
  g.restore();
}
function hartje(g, x, y, r, a) {
  g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(r / 10, r / 10); g.fillStyle = "#ec6f8c";
  g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(-14, -4, -6, -14, 0, -6); g.bezierCurveTo(6, -14, 14, -4, 0, 6); g.fill(); g.restore();
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const VLIEG = { ...BASE, lean: -18, aL: 30, aR: 30, eL: 40, eR: 40, mouth: 0.4, brow: 0.6, lookX: -0.8 };

const P = { sessie: false, sinds: 0, weg: -1, x: -200, y: 0 };

// een sterretje (4 punten), geel met een donkere rand
function ster(g, x, y, r, a) {
  g.save(); g.globalAlpha *= a; g.translate(x, y);
  g.beginPath();
  for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.38 : r; g[i ? "lineTo" : "moveTo"](Math.cos(an) * rr, Math.sin(an) * rr); }
  g.closePath(); g.fillStyle = "#ffd84d"; g.fill(); g.lineWidth = Math.max(1.5, r * 0.12); g.strokeStyle = "#24367e"; g.stroke();
  g.restore();
}

// het verhaal op de iPad, na het wekken (Flow v2): drie ballonnen zonder tekst
//   1. Puntje toont de wereld waar alle Krabbels wonen (achter de deur)
//   2. de Krabbel wil erheen: zijn ballon toont hem in die wereld, met hartjes
//   3. Puntje wijst naar het kind en toont de deur: help je Krabbel naar de deur
function verhaal(g, st, t, px, py, s) {
  const W = WEKKEN, b1 = W.b1.map((v) => v / 1000), b2 = W.b2.map((v) => v / 1000), b3 = W.b3.map((v) => v / 1000);
  const kopP = py - (HOVER + 150) * s;                         // boven het hoofd van Puntje
  const kopK = st.feetY - st.R * 2.05;                         // boven het hoofd van de Krabbel
  const schaal = (y) => clamp(Math.min(st.W * 0.34 / 300, (y - 12) / 255), 0.55, 2.2);
  // Puntje
  if (t < b2[0]) animate(g, "wijzen", Math.max(0, t - b1[0]), px, py, s, { flip: true, ground: false });
  else if (t < b3[0]) animate(g, "knikken", t - b2[0], px, py, s, { flip: true, ground: false });
  else if (t < b3[0] + 1.6) { // wijst naar het kind (naar ons toe), hupt en port
    const u = t - b3[0], poke = Math.max(0, Math.sin(u * Math.PI * 2.4));
    drawPuntje(g, { ...BASE, aR: 18 + poke * 10, eR: -4, handR: 1, aL: -70, lean: -4 - poke * 3, eyes: 1.2, brow: 0.7, mouth: 0.25 + poke * 0.2, lookX: 0, lookY: 0.15, air: HOVER + bob(t, 4, 3) + poke * 6, sy: 1 + poke * 0.04 }, px, py, s, { ground: false });
  } else animate(g, "wijzen", t - b3[0] - 1.6, px, py, s, { flip: true, ground: false });
  // 1. de wereld van alle Krabbels
  ballon(g, px - 20 * s, kopP, -1, schaal(kopP), t - b1[0], b1[1] - b1[0], (g2) => kijkgat(g2, 0, 300, 1920, 780));
  // 2. de Krabbel in die wereld
  ballon(g, st.cx + st.R * 0.35, kopK, 1, schaal(kopK), t - b2[0], b2[1] - b2[0], (g2, u) => kijkgat(g2, 0, 300, 1920, 780, (b, h) => {
    const hup = Math.abs(Math.sin(u * 5)) * h * 0.06;
    st.krabbel?.(g2, 0, h * 0.36 - hup, h * 0.62);
    for (let i = 0; i < 3; i++) { const f = (u * 0.7 + i / 3) % 1; hartje(g2, (i - 1) * b * 0.26 + Math.sin(u * 3 + i) * 5, -h * 0.05 - f * h * 0.3, h * 0.08 * (1 - f * 0.4), 1 - f); }
  }));
  // 3. de deur: de Krabbel stapt erheen (de deur van de eindwereld staat op 300, 501, 99 × 139)
  ballon(g, px - 20 * s, kopP, -1, schaal(kopP), t - b3[0] - 1.4, b3[1] - b3[0] - 1.4, (g2, u) => kijkgat(g2, 120, 420, 420, 300, (b, h) => {
    const k = b / 420, dx = (349 - 120 - 210) * k, dy = (640 - 420 - 150) * k; // voet van de deur in het kijkgat
    const f = clamp(u / 1.8, 0, 1), x = lerp(-b * 0.55, dx - 6, f);
    st.krabbel?.(g2, x, dy + 2 + (f < 1 ? -Math.abs(Math.sin(u * 9)) * 4 : 0), h * 0.42);
    if (f >= 1) { g2.globalAlpha = 0.6 + 0.4 * Math.sin(u * 8); ster(g2, dx, dy - 139 * k - 10, 9, 1); g2.globalAlpha = 1; }
  }));
}

window.PuntjeIpad = {
  WEKKEN,
  // st = { now, mode, sessie, e (ms sinds versturen), cx, feetY, R, W, H, side, vliegY, vliegS }
  teken(g, st) {
    const s = clamp(st.H / 820, 0.6, 1.4) * 0.95; // grootte van Puntje
    const plek = { x: Math.max(70 * s, st.side * 0.42), y: st.H - 22 * s }; // linksonder, naast het blad
    const t = st.now / 1000;
    if (st.sessie && !P.sessie) { P.sinds = st.now; P.weg = -1; }      // iemand begint: Puntje komt
    if (st.mode === "flying" || st.mode === "sent") P.vloog = true;
    if (st.sessie) P.vloog = false;
    if (!st.sessie && P.sessie && !P.vloog) P.weg = st.now; // afgebroken (niets verstuurd): Puntje vertrekt
    P.sessie = st.sessie;

    g.save();
    if (st.mode === "flying") {
      const e = st.e, doelX = st.cx + st.R * 0.9 + Math.sin(50 * Math.PI / 180) * CENTER * s, doelY = st.feetY;
      if (e < WEKKEN.naar) { // naar de Krabbel vliegen
        const u = easeInOut(e / WEKKEN.naar);
        const x = lerp(plek.x, doelX, u), y = lerp(plek.y, doelY, u) - Math.sin(u * Math.PI) * st.R * 0.8;
        drawPuntje(g, { ...VLIEG, lean: 18, lookX: 0.8 }, x, y, s, { ground: false });
      } else if (e < WEKKEN.tik) { // tikt de Krabbel drie keer aan met zijn punt
        const u = (e - WEKKEN.naar) / (WEKKEN.tik - WEKKEN.naar), por = Math.max(0, Math.sin(u * Math.PI * 3));
        const lean = 38 + por * 14;
        // lean > 0: zijn punt wijst naar links, naar de Krabbel
        drawPuntje(g, { ...BASE, lean, aL: 40, eL: 20, aR: -10, eR: 30, lookX: -0.9, lookY: 0.4, brow: 0.6, mouth: 0.15 + por * 0.2, air: HOVER + 10 }, doelX, doelY, s, { ground: false });
        // sterretjes waar zijn punt de Krabbel raakt
        const tipX = doelX - Math.sin(lean * Math.PI / 180) * CENTER * s, tipY = doelY - (HOVER + 10) * s - CENTER * s + Math.cos(lean * Math.PI / 180) * CENTER * s;
        for (let i = 0; i < 6; i++) {
          const f = (u * 3 + i / 6) % 1, an = i * 1.05 + u * 4;
          ster(g, tipX + Math.cos(an) * f * st.R * 0.5, tipY + Math.sin(an) * f * st.R * 0.5, st.R * 0.07 * (1 - f * 0.5), (1 - f) * (por > 0.2 ? 1 : 0.4));
        }
      } else if (e < WEKKEN.leven) { // de Krabbel leeft! Puntje juicht
        animate(g, "juichen", (e - WEKKEN.tik) / 1000, doelX, doelY, s, { flip: true, ground: false });
        const u = (e - WEKKEN.tik) / (WEKKEN.leven - WEKKEN.tik);
        for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; ster(g, st.cx + Math.cos(an) * st.R * (0.9 + u * 0.6), st.feetY - st.R + Math.sin(an) * st.R * (0.9 + u * 0.6), st.R * 0.06, 1 - u); }
      } else if (e < WEKKEN.vertrek) { // het verhaal
        verhaal(g, st, e / 1000, doelX, doelY, s);
      } else { // samen weg naar het grote scherm
        const k = st.vliegS ?? 1;
        drawPuntje(g, { ...VLIEG, lean: 0, aL: 70, aR: 70, eL: 0, eR: 0, happy: 1, smile: 1, mouth: 0.6, lookY: -0.8, air: HOVER }, st.cx + st.R * 1.0 * k, st.vliegY, s * k, { ground: false });
      }
    } else if (st.mode !== "sent" && P.sessie) { // meekijken
      const u = clamp((st.now - P.sinds) / 900, 0, 1), e = easeInOut(u);
      const x = lerp(-160 * s, plek.x, e), y = plek.y - Math.sin(u * Math.PI) * 120 * s;
      if (u < 1) drawPuntje(g, { ...VLIEG, lean: 18, lookX: 0.8, air: HOVER + bob(t, 3, 9) }, x, y, s);
      else animate(g, (t % 9) < 7.5 ? "knikken" : "zwaaien", t, x, y, s);
    } else if (P.weg >= 0 && st.now - P.weg < 900) { // vertrekt weer (niets verstuurd)
      const u = easeInOut((st.now - P.weg) / 900);
      drawPuntje(g, { ...VLIEG, lean: -18 }, lerp(plek.x, -200 * s, u), plek.y - Math.sin(u * Math.PI) * 120 * s, s, { flip: true });
    }
    g.restore();
  },
};
