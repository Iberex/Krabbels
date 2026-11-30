// Het wachtscherm op de laptop: zolang er nog geen Krabbel getekend is.
//   - achtergrond: de blokken van de iPad (Figma UI 3 · tekenui-1, uitgebreid naar 1920 × 1080: assets/wacht/)
//   - het logo van de wereld, met dezelfde wiggle
//   - Puntje zweeft rond, zwaait, wijst en tikt tegen het glas (animaties uit het lab, puntje.js). Zodra iemand
//     op de iPad begint te tekenen, vliegt hij naar links weg: naar de iPad, om mee te kijken (../ipad/puntje-ipad.js).
//   - op de achtergrond lopen Krabbels voorbij: de laatst getekende, aangevuld met de placeholder
//   - onderaan een papiertje: "tik op de iPad" of, zodra iemand tekent, "je Krabbel wordt getekend"
import { animate, drawPuntje, BASE } from "./puntje.js";
import { maakTekenaar } from "./krabbel-lokaal.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - t) ** 3;

// Krabbels die lopen: de laatst getekende (getekend.eerdere) of de placeholder van het spel.
// sp = [breedte, hoogte, voetX, voetY] van het doek van een Krabbel (zoals in game.js)
export function maakLopers({ getekend, placeholder, sp }) {
  const tekenaars = new Map();
  const klok = { t: 0 };
  // figuur nr i: om de beurt een eerdere tekening en een placeholder (3 varianten); zonder = id van een
  // tekening die er niet bij mag (in de ballon van Puntje loopt de nieuwe Krabbel nog niet in de wereld)
  function figuur(i, zonder) {
    const lijst = getekend.eerdere.filter((w) => w.id !== zonder);
    const pool = [...lijst, null, null, null];
    const w = pool[i % pool.length];
    if (w) {
      let t = tekenaars.get(w.id);
      if (!t) {
        t = maakTekenaar({ w: sp[0], h: sp[1], voetX: sp[2], voetY: sp[3], hoogte: 165 });
        t.zet(w); t.K.pop = 1;
        tekenaars.set(w.id, t);
      }
      return t;
    }
    return null;
  }
  // teken figuur i met de voeten op (x, y), schaal k, kijkrichting dir; loopt = beentjes bewegen
  function teken(g, i, x, y, k, dir, t, { loopt = true, zonder = null } = {}) {
    klok.t = t;
    const f = figuur(i, zonder);
    let doek = f && f.sprite(klok, { lopen: loopt, lucht: false, ladder: false });
    if (!doek) doek = placeholder(i % 3, loopt ? 1 + (Math.floor(t * 9 + i) % 4) : 0);
    g.save();
    g.translate(x, y); g.scale(dir * k, k);
    g.drawImage(doek, -sp[2], -sp[3]);
    g.restore();
  }
  return { teken, get aantal() { return Math.max(1, getekend.eerdere.length); } };
}

const LABEL = { tik: "Tik op de iPad", teken: "Er wordt een Krabbel getekend" }; // enkel voor schermlezers

export function maakWachtscherm({ canvas, label, achtergrond, logo, lopers, getekend }) {
  const g = canvas.getContext("2d");
  const W = { zicht: true, t: 0, staat: "", lopers: [], weg: 0, aankomst: false }; // weg: 0 = Puntje is hier, 1 = op de iPad
  // vier Krabbels, elk op een eigen baan onderaan (achter het logo en Puntje)
  for (let i = 0; i < 4; i++) W.lopers.push({ i, x: 0, dir: 1, v: 0, k: 0.55, y: 1040, wacht: 1.5 + i * 2.2 });
  function nieuweLoper(L) {
    L.dir = Math.random() < 0.5 ? 1 : -1;
    L.x = L.dir > 0 ? -140 : 2060;
    L.v = 95 + Math.random() * 60;
    L.k = 0.62 + Math.random() * 0.16;
    L.y = 965 + Math.random() * 45;
    L.i = Math.floor(Math.random() * 12);
  }

  function zetStaat(staat) {
    if (staat === W.staat) return;
    W.staat = staat;
    label.dataset.staat = staat;
    label.setAttribute("aria-label", LABEL[staat]);
  }

  function toon() { W.zicht = true; canvas.classList.remove("weg"); label.classList.remove("weg"); }
  function verberg() { W.zicht = false; W.wegT = 0; canvas.classList.add("weg"); label.classList.add("weg"); }

  // Puntje: een vaste reeks zoals in de UX-demo (hoofdstuk "voor het spelen"); tijdens het tekenen kijkt hij mee
  const REEKS = [["zweven", 2.6], ["zwaaien", 1.6], ["zweven", 1.2], ["wijzen", 2.6], ["zweven", 0.8], ["tikken", 2.8]];
  const REEKS_DUUR = REEKS.reduce((s, r) => s + r[1], 0);
  const P = { x: 1500, y: 780, s: 1.6 };

  function update(dt) {
    W.t += dt;
    if (!W.zicht) W.wegT += dt;
    zetStaat(getekend.tekent || W.aankomst ? "teken" : "tik");
    // naar de iPad (er wordt getekend, of de Krabbel komt eraan) of terug (afgebroken)
    W.weg = clamp(W.weg + (W.staat === "teken" ? dt : -dt) / 1.1, 0, 1);
    for (const L of W.lopers) {
      if (L.wacht > 0) { L.wacht -= dt; if (L.wacht <= 0) nieuweLoper(L); continue; }
      L.x += L.dir * L.v * dt;
      if (L.x < -200 || L.x > 2120) L.wacht = 1 + Math.random() * 4;
    }
  }

  function teken() {
    if (!W.zicht && W.wegT > 1.2) return; // helemaal weggefaded (zie style.css): niet meer tekenen
    const t = W.t;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (achtergrond.complete) g.drawImage(achtergrond, 0, 0, 1920, 1080); else { g.fillStyle = "#8a8a8a"; g.fillRect(0, 0, 1920, 1080); }
    // Krabbels op de achtergrond (eerst de verste)
    [...W.lopers].filter((L) => L.wacht <= 0).sort((a, b) => a.y - b.y)
      .forEach((L) => lopers.teken(g, L.i, L.x, L.y, L.k, L.dir, t + L.i * 0.37));
    // logo: zelfde wiggle als in de wereld (3 beelden, ~10 per seconde), zweeft zacht
    const w = [0, 1, 2, 1][Math.floor(t * 10) % 4];
    if (logo[w]?.complete) g.drawImage(logo[w], 320, 150 + Math.sin(t * 1.3) * 8);
    // Puntje (niet als hij op de iPad is)
    if (W.weg >= 1) return;
    if (W.weg > 0) {
      // vliegt naar links weg (naar de iPad) of komt van links terug
      const u = W.weg, e = u * u * (3 - 2 * u), heen = W.staat === "teken";
      const x = lerp(P.x, -260, e), y = P.y - Math.sin(u * Math.PI) * 160;
      drawPuntje(g, { ...BASE, lean: 20, aL: 30, aR: 30, eL: 40, eR: 40, mouth: 0.4, brow: 0.6, lookX: 0.8 }, x, y, P.s, { flip: heen });
      if (heen && u < 0.6) { // snelheidsstreepjes achter hem
        g.save(); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 5; g.lineCap = "round"; g.globalAlpha = 1 - u / 0.6;
        for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + 60, y - 170 + i * 26); g.lineTo(x + 150 + 24 * Math.abs(i), y - 170 + i * 26); g.stroke(); }
        g.restore();
      }
    } else {
      let u = t % REEKS_DUUR, naam = REEKS[0][0], begin = 0;
      for (const [n, d] of REEKS) { if (u < d) { naam = n; break; } u -= d; begin += d; }
      let doel;
      if (naam === "tikken") {
        // komt naar voren en tikt tegen het glas
        const k = easeOut(clamp(u / 0.6, 0, 1));
        doel = { x: lerp(1500, 1560, k), y: lerp(860, 1010, k), s: lerp(1.6, 2.4, k) };
      } else {
        const tt = t * 0.42;
        doel = { x: 960 + Math.sin(tt) * 700, y: 735 + Math.sin(tt * 2.3) * 45, s: 1.6 }; // boven het papiertje
      }
      const a = 1 - Math.exp(-dt() * (naam === "tikken" ? 10 : 4));
      P.x = lerp(P.x, doel.x, a); P.y = lerp(P.y, doel.y, a); P.s = lerp(P.s, doel.s, a);
      // wijzen: naar het midden van het scherm, waar het papiertje staat
      animate(g, naam, u, P.x, P.y, P.s, { flip: naam === "wijzen" ? P.x > 960 : Math.cos(t * 0.42) < 0 });
    }
  }
  let laatsteDt = 0;
  const dt = () => laatsteDt;
  function frame(d) { laatsteDt = d; update(d); teken(); }

  zetStaat("tik");
  return {
    frame, toon, verberg, get zicht() { return W.zicht; },
    // de Krabbel is verstuurd en wordt op de iPad tot leven gewekt: Puntje blijft weg, het potlood blijft staan
    set aankomst(v) { W.aankomst = v; },
  };
}
