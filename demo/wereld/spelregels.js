// De gameplay van het Femto-spel (Femto/demo-ipad/game) in de wereld:
//   - de Krabbel loopt vanzelf naar rechts (automatische piloot)
//   - bij een brug, helling of ladder die nog niet getekend is, blijft hij staan en kijkt hij om
//   - de speler doet de beweging: armen wijd in de richting van de lijn (brug / helling) of armen omhoog (ladder)
//   - zolang je de beweging vasthoudt, tekent Puntje de lijn in; is ze af, dan loopt de Krabbel verder
//   - bij een blok spring je (de Krabbel springt mee), onder een balk buk je (de Krabbel bukt mee)
//   - boven de Krabbel staat een tekstballon (design/tekstballon.svg) waarin het silhouet de beweging voordoet
//   - in de achtergrond doet een groot silhouet na wat de speler doet (speler.js)
// Bewegingen komen van de webcam (MediaPipe, pose.js van het Femto-spel), van de Femto Bolt (?bron=femto,
// via de brug op ws://localhost:8765) of van het toetsenbord om te testen: B = armen wijd, L = armen omhoog,
// K = bukken (ingedrukt houden), J = springen. M = automatische piloot aan/uit (uit = zelf lopen met de pijltjes).
// ?handmatig = start zonder piloot, ?geencamera = de webcam niet starten.
import { Tracker, initCamera, initPose } from "../lib/femto/pose.js";
import { femto, startFemto } from "../lib/femto/femto.js";
import { pictoShapes } from "../lib/femto/picto.js";
import { animate, drawPuntje, BASE, CENTER } from "./puntje.js";
import { maakSilhouet } from "./silhouet.js";
import { maakSpeler } from "./speler.js";

const silhouet = maakSilhouet(); // de animaties van silhouet-lab-2, blauw gevuld (ballon + achtergrond)
const ballonBeeld = Object.assign(new Image(), { src: "assets/spel/ballon.png" }); // design/tekstballon.svg, 2x
// waar de blokken (springen) en balken (bukken) staan: op vlakke stukken, ver van de bruggen en ladders
// Springen en bukken: de obstakels staan al in de voorgrond (Figma, level_1_final). Hier enkel waar ze staan,
// in wereldcoördinaten (level 1 begint op x = 7680):
//   - "potloden" (7. Overige foreground): een bosje potloden om over te springen, 220 px breed
//   - "bukpotlood" (6. Obstakels): een hangend potlood om onder te bukken, 360 px breed
const SPRONGEN = [[9010, 9230], [12850, 13070]];
//   - tutorial: het hangende blok (Figma tutorial_level, "Rectangle 232"; game.js tekent het, BUK_TUTORIAL)
const BUKKEN = [[6030, 6210], [10860, 11220], [15900, 16260]];

const params = new URLSearchParams(location.search);
const R = {
  traag: 0.5,        // de piloot loopt aan dit deel van de gewone snelheid
  stopVoor: 80,      // zoveel px voor een brug / helling blijft de Krabbel staan
  stopLadder: 150,   // ... en voor een ladder
  hoekTol: 22,       // graden: zo dicht moet de lijn van je armen bij de lijn van de brug liggen
  vasthouden: { verbinden: 1.4, ladder: 1.8, springen: 1, bukken: 1 }, // s: zo lang houd je de beweging vast (= zo lang tekent Puntje)
  stopBlok: 200,     // zoveel px voor het midden van een blok wacht de Krabbel op je sprong
  bukSchaal: 0.6,    // zo plat wordt de Krabbel als hij bukt
  puntje: 0.95,      // grootte van Puntje (1 = 198 px van de grond tot zijn gom)
  voorKrabbel: 220,  // zoveel px loopt Puntje voor de Krabbel uit
  INKT: "#24367e",
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const deg = (r) => (r * 180) / Math.PI;

// lengte langs een reeks punten, en het punt op afstand d
const lengte = (p) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
function stukTot(p, d) {
  const uit = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (d <= l) { const t = l ? d / l : 0; uit.push([lerp(p[i - 1][0], p[i][0], t), lerp(p[i - 1][1], p[i][1], t)]); return uit; }
    d -= l; uit.push(p[i]);
  }
  return uit;
}

// L = lijnen(wereld): eerst de bruggen, dan de hellingen, dan per ladder 2 stijlen + 4 sporten
export function maakSpel({ wereld, L, krijt, spawnX, status }) {
  const obs = [];
  let i = 0;
  // soort + idx: welk model het is in 3D (gids_brug_1, gids_helling_2, ...), in de volgorde van wereld.json
  wereld.bruggen.forEach((b, idx) => obs.push({ t: "verbinden", soort: "brug", idx, lijnen: [i++], x0: b.x, x1: b.x + (b.w || 300), hoek: 0 }));
  wereld.hellingen.forEach(([ax, ay, bx, by], idx) => obs.push({ t: "verbinden", soort: "helling", idx, lijnen: [i++], x0: ax, x1: bx, hoek: deg(Math.atan2(ay - by, bx - ax)) }));
  wereld.ladders.forEach((l, idx) => { obs.push({ t: "ladder", soort: "ladder", idx, lijnen: [i, i + 1, i + 2, i + 3, i + 4, i + 5], x0: l.x - 70, x1: l.x + 70, ladder: l }); i += 6; });
  const grondOp = (x) => (wereld.vlakken.find((v) => x >= v.x0 && x <= v.x1) || { y: 735 }).y;
  // nieuwe wereld (geometrie.json): de obstakels van de levels staan in wereld.json; de tutorial houdt het hangende blok
  const SPR = wereld.obstakels ? wereld.obstakels.filter((o) => o.soort === "springen").map((o) => [o.x0, o.x1]) : SPRONGEN;
  const BUK = wereld.obstakels ? [BUKKEN[0], ...wereld.obstakels.filter((o) => o.soort === "bukken").map((o) => [o.x0, o.x1])] : BUKKEN;
  for (const [x0, x1] of SPR) { const x = (x0 + x1) / 2; obs.push({ t: "springen", x, y: grondOp(x), lijnen: [], x0, x1, stop: x0 - R.stopBlok, hoek: 0 }); }
  for (const [x0, x1] of BUK) { const x = (x0 + x1) / 2; obs.push({ t: "bukken", x, y: grondOp(x), lijnen: [], x0, x1, stop: x0 - 80, hoek: 0 }); }
  obs.sort((a, b) => a.x0 - b.x0);
  for (const o of obs) {
    o.lens = o.lijnen.map((k) => lengte(L[k]));
    o.totaal = o.lens.reduce((s, v) => s + v, 0);
    if (o.t === "verbinden" || o.t === "ladder") o.stop = o.t === "ladder" ? o.ladder.x - R.stopLadder : o.x0 - R.stopVoor;
    o.match = 0; o.af = false; o.afT = -1;
  }

  const G = {
    aan: !params.has("handmatig"),
    obs,
    sim: { verbinden: false, ladder: false, bukken: false, springAt: -1e9 },
    sprongGezien: performance.now(), sprong: false, // sprong = er is net (deze frame) gesprongen
    buk: 0, // 0..1: hoe ver de Krabbel gebukt is
    tracker: new Tracker(),
    landmarker: null, video: null, laatsteFrame: -1, femtoSeq: -1,
    vast: 0, wilRechts: false, springTot: 0, wachtOp: null,
    P: { x: null, y: 0, ang: 0, pose: "rust", mirror: 1, animT: 0 },
    pauze: false, // het verhaal (verhaal.js) speelt: geen piloot, geen Puntje of ballon van het spel
    stil: false,  // aftellen (aftellen.js): de Krabbel wacht, Puntje blijft
    snel: null,   // obstakel dat met spatie overgeslagen wordt: Puntje tekent het vanzelf (en snel)
    silZicht: 1, silMasker: null, silPlek: null, // het silhouet: tonen, deels tonen (masker), waar het staat
    t: 0,
  };
  const voortgang = new Float32Array(L.length); // 0..1 per lijn: hoeveel Puntje er al van getekend heeft

  function reset(vanafX) {
    for (const o of obs) {
      o.af = o.x1 < vanafX; o.match = o.af ? R.vasthouden[o.t] : 0; o.afT = -1; o.go = false; o.gesprongen = false; o.ballonT = -1;
      zetVoortgang(o);
    }
    G.P.x = null;
  }
  // de match (seconden vastgehouden) verdeeld over de lijnen van het obstakel, in volgorde
  function zetVoortgang(o) {
    if (!o.lijnen.length) return;
    const f = o.af ? 1 : clamp(o.match / R.vasthouden[o.t], 0, 1);
    let d = f * o.totaal;
    o.lijnen.forEach((k, j) => { voortgang[k] = clamp(d / o.lens[j], 0, 1); d -= o.lens[j]; });
  }
  reset(spawnX);

  // ---------------------------------------------------------------- bewegingen
  const bron = params.get("bron") === "femto" ? "femto" : params.has("geencamera") ? "toetsen" : "webcam";
  function startCamera() {
    if (bron === "femto") { startFemto(); return; }
    if (bron !== "webcam") return;
    const video = Object.assign(document.createElement("video"), { muted: true, playsInline: true, autoplay: true, id: "spelcamera" });
    document.getElementById("hud").appendChild(video);
    G.video = video;
    initCamera(video, status).then((ok) => video.classList.toggle("aan", !!ok));
    initPose(status).then((lm) => (G.landmarker = lm));
  }
  if (G.aan) startCamera();

  function leesCamera(now) {
    const view = { W: 1920, floor: 1000, figure: 500 };
    try {
      if (bron === "femto") {
        if (femto.seq !== G.femtoSeq && femto.result) { G.femtoSeq = femto.seq; G.tracker.update(femto.result, femto.video, false, { ...view, scale: 1920 }, now); }
        status("femto", femto.connected ? null : femto.text);
      } else if (G.landmarker && G.video && G.video.readyState >= 2 && G.video.currentTime !== G.laatsteFrame) {
        G.laatsteFrame = G.video.currentTime;
        G.tracker.update(G.landmarker.detectForVideo(G.video, now), G.video, false, view, now);
      }
    } catch (e) { console.error(e); }
  }
  // doet de speler nu de juiste beweging voor dit obstakel?
  const speler = () => G.tracker.players[0];
  const bukt = () => G.sim.bukken || (speler().present && speler().ducking);
  function past(o) {
    if (o.t === "verbinden" && G.sim.verbinden) return true;
    if (o.t === "ladder" && G.sim.ladder) return true;
    const p = G.tracker.players[0];
    if (!p.present) return false;
    if (o.t === "ladder") return p.ladder;
    return p.arms !== null && Math.abs(p.arms - o.hoek) <= R.hoekTol;
  }

  // het eerste obstakel dat nog niet af is en waar de Krabbel nog niet voorbij is
  const volgende = (S) => obs.find((o) => !o.af && S.x < o.x1 + 20);

  function update(S, dt) {
    G.t += dt;
    G.S = S;
    // tijdens het schuiven van de camera (overgang tussen schermen) even geen beeldherkenning: die kost per beeld
    // veel tijd, en dan schokt het schuiven
    if (!S.cam?.pan) leesCamera(performance.now());
    // een nieuwe sprong (camera of J)?
    const sprongAt = Math.max(G.sim.springAt, speler().jumpAt);
    G.sprong = sprongAt > G.sprongGezien;
    if (G.sprong) G.sprongGezien = sprongAt;
    const o0 = volgende(S);
    // het silhouet staat zo dat zijn middel ongeveer op de hoogte van de Krabbel is (schuift mee bij een ladder)
    const voetDoel = Math.min(1080, (S.eind ? 900 : S.y) + 300);
    G.voetY = G.voetY == null ? voetDoel : G.voetY + (voetDoel - G.voetY) * Math.min(1, dt * 2.5);
    achtergrond.update(dt, {
      lichaam: speler().present ? speler().body : null, lift: speler().present ? Math.max(0, speler().lift) * 260 : 0,
      sim: G.sim, sprong: G.sprong && !speler().present, hoek: o0 && o0.t === "verbinden" ? o0.hoek : 0,
    });
    for (const o of obs) if (!o.af && S.x > o.x1 + 40 && !S.eind) { o.af = true; o.afT = G.t; zetVoortgang(o); } // voorbij gelopen
    // bukken: plat onder de balk, en al bij het aanlopen als je bukt
    const balk = obs.find((q) => q.t === "bukken" && S.x > q.stop - 60 && S.x < q.x1 + 30);
    const bukDoel = G.aan && balk && !S.eind && ((S.x > balk.x0 - 34 && S.x < balk.x1 + 12) || bukt()) ? 1 : 0;
    G.buk += (bukDoel - G.buk) * Math.min(1, dt * 12);
    G.wachtOp = null;
    if (!G.aan || S.eind) return;
    const o = o0;
    if (!o) return;
    if (o.t === "springen" || o.t === "bukken") {
      if (o.stop - S.x < 520) {
        if (o.t === "springen" && G.sprong) o.go = true; // vroeg springen mag ook: de Krabbel springt bij het blok
        G.wachtOp = S.x >= o.stop - 40 ? o : null;
      }
      return;
    }
    // oplossen kan zodra de Krabbel in de buurt is (op hetzelfde scherm)
    if (o.stop - S.x < 1100) {
      G.wachtOp = S.x >= o.stop - 40 ? o : null;
      o.match = G.snel === o ? o.match + dt * 2.5 : past(o) ? o.match + dt : Math.max(0, o.match - dt * 0.6);
      if (o.match >= R.vasthouden[o.t]) { o.af = true; o.afT = G.t; }
      zetVoortgang(o);
    }
  }

  // de toetsen die de piloot "indrukt" (in plaats van het toetsenbord)
  function besturing(S, dt) {
    const k = { traag: R.traag };
    if (S.eind || S.deur || S.overview || G.pauze || G.stil) return k;
    const o = volgende(S);
    // een ladder die af is: erheen, en omhoog tot bovenaan
    const ladder = obs.find((q) => q.t === "ladder" && q.af && Math.abs(S.x - q.ladder.x) < 90 && S.y > q.ladder.boven + 12 && S.y <= q.ladder.onder + 6);
    if (ladder) {
      if (S.ladder || Math.abs(S.x - ladder.ladder.x) < 40) { k.ArrowUp = true; return k; }
      k.ArrowRight = S.x < ladder.ladder.x; k.ArrowLeft = !k.ArrowRight;
      return k;
    }
    if (o && o.t === "springen" && o.go) { // springen: doorlopen en bij het blok de sprong inzetten
      k.ArrowRight = true;
      if (!o.gesprongen && S.onGround && S.x >= o.x0 - 120) { o.gesprongen = true; G.springTot = G.t + 0.3; }
      if (o.gesprongen && !S.onGround) k.traag = 1; // in de lucht op volle snelheid: zo komt hij over het hele bosje potloden
      if (G.t < G.springTot) k.Space = true;
      return k;
    }
    if (o && o.t === "bukken" && S.x >= o.stop - 4) { k.ArrowRight = bukt(); return k; } // enkel vooruit als je bukt
    const wacht = o && S.x >= o.stop - 4;
    k.ArrowRight = !wacht;
    // vastgelopen tegen een randje: even springen
    if (k.ArrowRight && S.onGround && Math.abs(S.vx) < 8) G.vast += dt; else G.vast = 0;
    if (G.vast > 0.35) { G.springTot = G.t + 0.2; G.vast = 0; }
    if (G.t < G.springTot) k.Space = true;
    return k;
  }

  // ---------------------------------------------------------------- tekenen (wereldcoördinaten)
  const tmp = document.createElement("canvas"), tg = tmp.getContext("2d");
  // de krijtlijnen: helemaal af = het hele doek, half af = alleen het stuk tot waar Puntje is
  function tekenLijnen(ctx, inBeeld) {
    if (!G.aan) { krijt.forEach((s) => inBeeld(s.x, s.beeld.width) && ctx.drawImage(s.beeld, s.x, s.y)); return; }
    krijt.forEach((s, k) => {
      const f = voortgang[k];
      if (f <= 0 || !inBeeld(s.x, s.beeld.width)) return;
      if (f >= 1 && !s.v2) { ctx.drawImage(s.beeld, s.x, s.y); return; }
      // Figma-krijt (s.v2): altijd door het masker, want de uitsnede bevat soms een stukje van een buurlijn
      const p = f >= 1 ? L[k] : stukTot(L[k], f * lengte(L[k]));
      if (tmp.width < s.beeld.width || tmp.height < s.beeld.height) { tmp.width = Math.max(tmp.width, s.beeld.width); tmp.height = Math.max(tmp.height, s.beeld.height); }
      tg.globalCompositeOperation = "source-over";
      tg.clearRect(0, 0, tmp.width, tmp.height);
      tg.lineCap = tg.lineJoin = "round"; tg.lineWidth = s.v2 ? 64 : 34; tg.strokeStyle = "#000";
      tg.beginPath(); p.forEach(([x, y], j) => (j ? tg.lineTo(x - s.x, y - s.y) : tg.moveTo(x - s.x, y - s.y))); tg.stroke();
      tg.globalCompositeOperation = "source-in";
      tg.drawImage(s.beeld, 0, 0);
      ctx.drawImage(tmp, 0, 0, s.beeld.width, s.beeld.height, s.x, s.y, s.beeld.width, s.beeld.height);
    });
  }

  // waar Puntje heen wil (zoals puntjeTarget in het Femto-spel)
  // pose = een animatie uit het lab (puntje.js), of "tekenen" (de punt op het einde van de lijn)
  function doel(S) {
    let T = { x: S.x + R.voorKrabbel * (S.face || 1), y: S.y, ang: 0, pose: "rust", mirror: S.face < 0 ? -1 : 1 };
    const net = obs.find((o) => o.afT > 0 && G.t - o.afT < 1.6);
    if (net) { // net af: juichen op het einde van de lijn (of achter het blok / de balk)
      const e = net.t === "ladder" ? [net.ladder.x, net.ladder.boven] : net.lijnen.length ? L[net.lijnen[0]][L[net.lijnen[0]].length - 1] : [net.x1 + 60, net.y];
      return { x: e[0] + 30, y: e[1], ang: 0, pose: "juichen", mirror: 1 };
    }
    const o = volgende(S);
    if (!o || o.stop - S.x > 700 || S.eind) return T;
    // springen en bukken: hij doet het voor, achter het blok / de balk
    if (o.t === "springen") return { x: o.x1 + 100, y: o.y, ang: 0, pose: "springen", mirror: -1 };
    if (o.t === "bukken") return { x: o.x1 + 90, y: o.y, ang: 0, pose: "bukken", mirror: -1 };
    const f = clamp(o.match / R.vasthouden[o.t], 0, 1);
    if (f > 0.02) { // tekenen: de punt van het potlood op het einde van wat er al staat
      let d = f * o.totaal, k = 0;
      while (k < o.lijnen.length - 1 && d > o.lens[k]) d -= o.lens[k++];
      const p = L[o.lijnen[k]], q = stukTot(p, Math.min(d, o.lens[k])), a = q[q.length - 1], b = q[Math.max(0, q.length - 2)];
      const dir = Math.atan2(a[1] - b[1], a[0] - b[0] || 0.001);
      return { x: a[0], y: a[1], ang: o.t === "ladder" ? -Math.PI / 2 : dir, pose: "tekenen", mirror: 1 };
    }
    // wachten op de beweging: hij doet ze voor (armen omhoog bij een ladder, armen wijd aan de overkant)
    if (o.t === "ladder") return { x: o.ladder.x + 130, y: o.ladder.onder, ang: 0, pose: "armen omhoog", mirror: -1 };
    const eind = L[o.lijnen[0]][L[o.lijnen[0]].length - 1];
    return { x: eind[0] + 60, y: eind[1], ang: 0, pose: "armen wijd", mirror: -1 };
  }

  // tekenen: de pose uit de tekenen-animatie van het lab, met zijn punt op (0, 0); de lijn loopt naar rechts
  const TEKENPOSE = { ...BASE, lean: 24, tipDown: 1, aL: 30, eL: -40, aR: -25, eR: 35, lookY: 1, brow: -0.4, smile: 0, mouth: 0.2 };
  function tekenPuntje(ctx, S, dt) {
    G.dt = dt;
    if (!G.aan || S.eind || G.pauze) return;
    const T = doel(S), P = G.P;
    if (P.x === null || dt > 0.5) Object.assign(P, T, { animT: 0 });
    const a = 1 - Math.exp(-dt * (T.pose === "tekenen" ? 18 : 6));
    P.x = lerp(P.x, T.x, a); P.y = lerp(P.y, T.y, a);
    const dA = Math.atan2(Math.sin(T.ang - P.ang), Math.cos(T.ang - P.ang));
    P.ang += dA * a;
    if (P.pose !== T.pose) { P.pose = T.pose; P.animT = 0; }
    P.animT += dt; P.mirror = T.mirror;
    const s = R.puntje;
    if (P.pose === "tekenen") {
      const p = { ...TEKENPOSE, lean: 24 + Math.sin(G.t * 15) * 1.5 };
      ctx.save();
      ctx.translate(P.x, P.y); ctx.rotate(P.ang);
      // zijn punt (tipX) precies op het einde van de lijn
      drawPuntje(ctx, p, Math.sin(p.lean * Math.PI / 180) * CENTER * s, 0, s, { ground: false });
      ctx.restore();
      return;
    }
    animate(ctx, P.pose, P.animT, P.x, P.y, s, { flip: P.mirror < 0, fx: P.pose !== "bukken" });
  }

  // de tekstballon boven Puntje: het silhouet doet de beweging voor, geen tekst. Bij brug, helling en
  // ladder loopt er een oranje rand rond terwijl je de beweging vasthoudt.
  const BAL = { s: 0.8, tip: [45, 255], midden: [153, 115], voet: 186 }; // in px van tekstballon.svg (300 × 280)
  function tekenBallon(ctx, S) {
    const o = G.aan && !S.eind && !S.deur && !G.pauze ? volgende(S) : null;
    if (!o || o.stop - S.x > 560 || (o.t === "springen" && o.go) || !ballonBeeld.complete) return;
    if (o.ballonT < 0) o.ballonT = G.t;
    const u = G.t - o.ballonT, pop = u > 1 ? 1 : 1 - Math.exp(-7 * u) * Math.cos(11 * u); // plopt open
    const wacht = G.wachtOp === o, wieg = wacht ? Math.sin(G.t * 3) * 0.03 : 0;
    // het staartje wijst naar het hoofd van Puntje; de ballon volgt hem zacht (hij hupt en tekent)
    if (G.P.x === null) return;
    const doelX = G.P.x + 12, doelY = G.P.y - 205 * R.puntje;
    if (!G.bal || u === 0) G.bal = { x: doelX, y: doelY };
    const a = 1 - Math.exp(-G.dt * 7);
    G.bal.x += (doelX - G.bal.x) * a; G.bal.y += (doelY - G.bal.y) * a;
    // geen plek rechts van Puntje (rand van het beeld)? dan gespiegeld, links van hem
    const breed = (300 - BAL.tip[0]) * BAL.s, randRechts = (S.cam ? S.cam.x : -1e9) + 1920 - 16;
    G.balKant = G.bal.x + breed > randRechts ? -1 : G.bal.x - breed < randRechts - 1920 + 32 ? 1 : G.balKant || 1;
    ctx.save();
    ctx.translate(G.bal.x, G.bal.y); ctx.rotate(wieg); ctx.scale(BAL.s * pop * G.balKant, BAL.s * pop);
    ctx.translate(-BAL.tip[0], -BAL.tip[1]);
    ctx.drawImage(ballonBeeld, 0, 0, 300, 280);
    const soort = o.t === "ladder" ? "ladder" : o.t === "springen" ? "springen" : o.t === "bukken" ? "bukken" : o.hoek > 8 ? "op" : o.hoek < -8 ? "af" : "brug";
    const k = o.t === "ladder" ? 0.22 : 0.26;
    if (!silhouet.teken(ctx, soort, G.t, BAL.midden[0], BAL.voet, k)) tekenPicto(ctx, o, BAL.midden[0], BAL.midden[1]);
    const f = o.t === "verbinden" || o.t === "ladder" ? clamp(o.match / R.vasthouden[o.t], 0, 1) : 0;
    if (f > 0) {
      ctx.strokeStyle = "#ff821c"; ctx.lineWidth = 8; ctx.lineCap = "round";
      ctx.beginPath(); ctx.ellipse(BAL.midden[0], BAL.midden[1], 104, 88, 0, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // blokken en balken: niets te tekenen, de potloden staan al in de voorgrond (zie SPRONGEN en BUKKEN)
  function tekenObstakels() {}

  // het grote silhouet in de achtergrond (schermcoördinaten van de wereld: cx = midden van het beeld)
  const achtergrond = maakSpeler(silhouet);
  // Tijdens het verhaal tekent Puntje het silhouet: dan staat er enkel wat onder silMasker valt (een functie
  // die een pad tekent in wereldcoördinaten; alles wat dat pad bedekt wordt zichtbaar).
  const masker = document.createElement("canvas"), mg = masker.getContext("2d");
  function tekenAchtergrond(ctx, cx, k) {
    if (!G.aan || G.voetY == null) return;
    G.silPlek = { cx, voetY: G.voetY, k };
    if (G.silZicht <= 0) return;
    if (!G.silMasker) {
      ctx.save(); ctx.globalAlpha = 0.75 * G.silZicht;
      achtergrond.teken(ctx, G.t, cx, G.voetY, k);
      ctx.restore();
      return;
    }
    if (masker.width !== ctx.canvas.width || masker.height !== ctx.canvas.height) { masker.width = ctx.canvas.width; masker.height = ctx.canvas.height; }
    mg.setTransform(1, 0, 0, 1, 0, 0); mg.globalCompositeOperation = "source-over"; mg.globalAlpha = 1;
    mg.clearRect(0, 0, masker.width, masker.height);
    mg.setTransform(ctx.getTransform());
    achtergrond.teken(mg, G.t, cx, G.voetY, k);
    mg.globalCompositeOperation = "destination-in";
    G.silMasker(mg);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.75 * G.silZicht;
    ctx.drawImage(masker, 0, 0);
    ctx.restore();
  }

  // het stokmannetje (pictogram van het Femto-spel), als het silhouet er (nog) niet is
  function tekenPicto(ctx, o, cx, cy) {
    const P = pictoShapes(o.t === "ladder" ? "ladder" : "connect", o.hoek), k = 5.4;
    ctx.strokeStyle = ctx.fillStyle = R.INKT; ctx.lineCap = ctx.lineJoin = "round"; ctx.lineWidth = 4.6;
    for (const l of P.lines) { ctx.beginPath(); l.forEach(([a, b], j) => (j ? ctx.lineTo(cx + a * k, cy + b * k) : ctx.moveTo(cx + a * k, cy + b * k))); ctx.stroke(); }
    ctx.setLineDash([4, 5]); ctx.lineWidth = 2.5;
    for (const l of P.dashed) { ctx.beginPath(); l.forEach(([a, b], j) => (j ? ctx.lineTo(cx + a * k, cy + b * k) : ctx.moveTo(cx + a * k, cy + b * k))); ctx.stroke(); }
    ctx.setLineDash([]);
    for (const [a, b, r] of P.dots) { ctx.beginPath(); ctx.arc(cx + a * k, cy + b * k, r * k, 0, 7); ctx.fill(); }
    for (const t of P.tris) { ctx.beginPath(); t.forEach(([a, b], j) => (j ? ctx.lineTo(cx + a * k, cy + b * k) : ctx.moveTo(cx + a * k, cy + b * k))); ctx.fill(); }
  }

  // spatie: het obstakel waar de Krabbel nu voor staat (of naartoe loopt) overslaan, voor testen en demo's.
  // brug / helling / ladder: Puntje tekent het snel vanzelf; blok: de Krabbel springt; balk: de Krabbel bukt eronder.
  function overslaan() {
    const S = G.S;
    if (!S || !G.aan || G.pauze || G.stil || S.eind) return;
    const o = volgende(S);
    if (!o) return;
    if (o.t === "springen") o.go = true;
    else if (o.t === "bukken") { o.af = true; o.afT = G.t; }
    else G.snel = o;
  }

  function toets(code, neer) {
    if (code === "Space" && G.aan && !G.pauze) { if (neer) overslaan(); return true; }
    if (code === "KeyB") { G.sim.verbinden = neer; return true; }
    if (code === "KeyL") { G.sim.ladder = neer; return true; }
    if (code === "KeyK") { G.sim.bukken = neer; return true; }
    if (code === "KeyJ") { if (neer) G.sim.springAt = performance.now(); return true; }
    return false;
  }
  function wissel(S) {
    G.aan = !G.aan;
    if (G.aan) { reset(S.x); if (!G.video && !G.landmarker) startCamera(); }
    return G.aan;
  }

  return {
    get aan() { return G.aan; },
    get wacht() { return !!G.wachtOp; },
    get bukSchaal() { return 1 - G.buk * (1 - R.bukSchaal); }, // hoogte van de Krabbel (1 = rechtop)
    // 3D: hoeveel van een tekening er al staat (game3d.js knipt het model zo ver af)
    voortgang3d(soort, idx) {
      if (!G.aan) return 1;
      const o = obs.find((q) => q.soort === soort && q.idx === idx);
      return !o || o.af ? 1 : clamp(o.match / R.vasthouden[o.t], 0, 1);
    },
    update, besturing, tekenLijnen, tekenPuntje, tekenBallon, tekenObstakels, tekenAchtergrond, toets, wissel, reset,
    // voor het verhaal (verhaal.js)
    get pauze() { return G.pauze; }, set pauze(v) { G.pauze = v; },
    set stil(v) { G.stil = v; },
    set silhouetZicht(v) { G.silZicht = v; }, set silhouetMasker(f) { G.silMasker = f; },
    get silhouetPlek() { return G.silPlek; },
    // de omtrek van het silhouet in de achtergrond, in wereldcoördinaten (zoals het nu staat)
    silhouetOmtrek() {
      const pl = G.silPlek, o = pl && silhouet.omtrek(achtergrond.pose());
      return o ? o.map(([x, y]) => [pl.cx + x * pl.k, pl.voetY + y * pl.k]) : null;
    },
    zetPuntje(x, y) { Object.assign(G.P, { x, y, ang: 0, pose: "rust", animT: 0 }); },
    // een animatie van het silhouet (zoals in de ballon): "brug", "ladder", "springen", ...
    tekenSilhouet(ctx, soort, t, cx, gy, k) { return silhouet.teken(ctx, soort, t, cx, gy, k); },
  };
}
