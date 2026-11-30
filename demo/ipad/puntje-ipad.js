// Puntje op de iPad (dezelfde Puntje als in de wereld: ../wereld/puntje.js, animaties uit het lab).
// Het verhaal: Puntje staat op het grote scherm. Begint een kind te tekenen, dan komt Puntje naar de iPad en kijkt
// mee (linksonder, naast het blad). Na het versturen wekt Puntje de Krabbel tot leven: hij vliegt ernaartoe, tikt
// hem met zijn punt aan (sterretjes), de Krabbel doet zijn ogen open en wiebelt, en samen vliegen ze weg naar het
// grote scherm. draw.js roept PuntjeIpad.teken(ctx, toestand) op aan het einde van elk beeld.
import { animate, drawPuntje, BASE, HOVER, CENTER, bob } from "../wereld/puntje.js";

// tijden van het tot leven wekken (ms sinds het versturen); draw.js gebruikt dezelfde
export const WEKKEN = { naar: 700, tik: 1700, leven: 2600 };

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
