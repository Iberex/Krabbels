import { tekenBenen as benenOpDoek, EENHEID, DIKTE } from "./benen.js";
import { STICKERS } from "./stickers.js";
import { kom, ga, zeg, draagWeg, zetTerug, zetAntwoorder } from "./puntje.js";
import { brabbel, toonVoor } from "../onboarding/krabbelstem.js";

const STAP_ZINNEN = [null, "ipadLijf", "ipadGezicht", "ipadKlaar"];
let lijnen = 0;
// 1D: de Krabbel komt tot leven. null = gewoon tekenen, anders het tijdstip waarop het begon.
let leven = null;
// Tijdens "één, twee, drie" slaapt de tekening (tel = tijdstip van de laatste tel),
// bij "Hop!" wordt ze wakker (wakker = tijdstip).
let tel = null;
let wakker = null;
// als de Krabbel brabbelt: 0..1 op het ritme van zijn lettergrepen (zie krabbelstem.js)
let praatPuls = null;
const LEVEN = {
  oogDicht: 0.12,
  tik: 0.08,
  sprong: 0.5,
  ster: { aantal: 14, duur: 0.7, kleur: "#ff821c" },
  wiebel: 0.06,
  hop: 0.05,
  praat: 0.12, // hoeveel hij zich uitrekt per lettergreep
  trappel: 12,
  wegVliegen: 1200,
};

const speler = Number(new URLSearchParams(location.search).get("speler") ?? 1);
let socket = null;
let bezig = false;
let wachtend = null;

function verbind() {
  socket = new WebSocket(`ws://${location.host}`);
  socket.addEventListener("open", () => {
    stuur({ type: "hallo", rol: "ipad", speler });
    zetStatus();
  });
  socket.addEventListener("close", () => {
    zetStatus();
    setTimeout(verbind, 2000);
  });
  socket.addEventListener("message", (event) => {
    const bericht = JSON.parse(event.data);
    if (bericht.type === "status") {
      bezig = bericht.bezig;
      zetStatus();
      if (!bezig && wachtend) stuur(wachtend);
    }
    if (bericht.type === "bezig") laatWachten();
    if (bericht.type === "ontvangen") verstuurd();
  });
}

function stuur(bericht) {
  if (socket.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(bericht));
  return true;
}

function meldTekenen() {
  if (pingTimer) return;
  stuur({ type: "tekent", speler });
  pingTimer = setInterval(() => stuur({ type: "tekent", speler }), 5000);
}

function stopMelden() {
  clearInterval(pingTimer);
  pingTimer = null;
}

function meldGestopt() {
  stopMelden();
  stuur({ type: "gestopt", speler });
}

function zetStatus() {
  const verbonden = socket.readyState === WebSocket.OPEN;
  let tekst = `iPad ${speler}: ${verbonden ? "verbonden" : "niet verbonden"}`;
  if (bezig) tekst += ", er wordt gespeeld ⏳";
  document.getElementById("status").textContent = tekst;
}

const doek = document.getElementById("doek");
const context = doek.getContext("2d");
const TITELS = [
  "Kies je benen",
  "Teken je Krabbel",
  "Plak stickers",
  "Versturen",
];
const GROOTTE = 600;
const RUIMTE = 16;
const MIDDEN_Y = 290;
const HANDPALM = 60;
const STIL = 60000;

let stap = 0;
let kleur = "#222222";
let benen = "kort";
let sticker = "oog_rond";
let items = [];
let huidige = null;
let vinger = null;
let pingTimer = null;
let stilTimer = null;

function toonStap() {
  document.getElementById("titel").textContent = TITELS[stap];
  document.querySelectorAll("section").forEach((sectie) => {
    sectie.hidden = Number(sectie.dataset.stap) !== stap;
  });
  document.getElementById("terug").disabled = stap === 0;
  document.getElementById("volgende").disabled = stap === TITELS.length - 1;
}

function markeer(knop) {
  knop.parentElement.querySelectorAll("button").forEach((andere) => {
    andere.classList.remove("gekozen");
  });
  knop.classList.add("gekozen");
}

document.getElementById("terug").addEventListener("click", () => {
  stap -= 1;
  toonStap();
});
document.getElementById("volgende").addEventListener("click", () => {
  stap += 1;
  toonStap();
  if (STAP_ZINNEN[stap]) zeg(STAP_ZINNEN[stap]);
});
function punt(event) {
  const rand = doek.getBoundingClientRect();
  return [
    Math.round(((event.clientX - rand.left) / rand.width) * GROOTTE),
    Math.round(((event.clientY - rand.top) / rand.height) * GROOTTE),
  ];
}

function tekenLijn(ctx, lijn) {
  const gom = lijn.kleur === "gom";
  ctx.globalCompositeOperation = gom ? "destination-out" : "source-over";
  ctx.strokeStyle = gom ? "#000000" : lijn.kleur;
  ctx.lineWidth = gom ? DIKTE * 3 : DIKTE;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  lijn.punten.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  if (lijn.punten.length === 1) {
    ctx.lineTo(lijn.punten[0][0] + 0.1, lijn.punten[0][1]);
  }
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
}
function tekenSticker(ctx, item, oog = 1) {
  const [x, y] = item.punt;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(EENHEID, EENHEID * (item.sticker.startsWith("oog_") ? oog : 1));
  ctx.strokeStyle = "#222222";
  ctx.lineWidth = DIKTE / EENHEID;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  STICKERS[item.sticker].teken(ctx, x < GROOTTE / 2 ? -1 : 1);
  ctx.restore();
}

function tekenItems(ctx, oog = 1) {
  items.forEach((item) => {
    if (item.soort === "lijn") tekenLijn(ctx, item);
    if (item.soort === "sticker") tekenSticker(ctx, item, oog);
  });
}

// Slapend: ogen dicht, bij elke tel een tikje (squash), en een ster die rond de voet draait.
function tekenSlaap() {
  const voet = [GROOTTE / 2, MIDDEN_Y + EENHEID];
  const sinds = tel === null ? 9 : (performance.now() - tel) / 1000;
  const tik = LEVEN.tik * Math.exp(-sinds * 9) * Math.cos(sinds * 30);
  context.clearRect(0, 0, GROOTTE, GROOTTE);
  context.save();
  context.translate(voet[0], voet[1]);
  context.scale(1 + tik, 1 - tik);
  context.translate(-voet[0], -voet[1]);
  tekenItems(context, 0.08);
  context.translate(voet[0], voet[1]);
  context.scale(EENHEID, EENHEID);
  benenOpDoek(context, benen, 0, 0);
  context.restore();
}

// Bij "Hop!": een ring van streepjes die naar buiten spat.
function tekenSter(t) {
  const { aantal, duur, kleur } = LEVEN.ster;
  if (t > duur) return;
  const k = t / duur;
  const uit = 1 - (1 - k) ** 3;
  const [mx, my] = [GROOTTE / 2, MIDDEN_Y];
  context.save();
  context.strokeStyle = kleur;
  context.lineCap = "round";
  context.lineWidth = 14 * (1 - k) + 2;
  context.globalAlpha = 1 - k * k;
  for (let i = 0; i < aantal; i += 1) {
    const hoek = (i / aantal) * Math.PI * 2 + (i % 2) * 0.2;
    const r1 = EENHEID * (1.05 + uit * 0.55);
    const r2 = r1 + EENHEID * (0.18 + (i % 2) * 0.12) * (1 - k * 0.6);
    context.beginPath();
    context.moveTo(mx + Math.cos(hoek) * r1, my + Math.sin(hoek) * r1);
    context.lineTo(mx + Math.cos(hoek) * r2, my + Math.sin(hoek) * r2);
    context.stroke();
  }
  context.restore();
}

// Wakker: een grote sprong, daarna wiebelt en hupt de tekening, de ogen gaan open en de benen trappelen.
function tekenLeven() {
  if (wakker === null) return tekenSlaap();
  const t = (performance.now() - wakker) / 1000;
  const voet = [GROOTTE / 2, MIDDEN_Y + EENHEID];
  const open =
    t < LEVEN.oogDicht ? 0.08 : Math.min(1.15, 0.08 + (t - LEVEN.oogDicht) * 6);
  const oog = open > 1 ? 2.15 - open : open;
  const praat = (praatPuls?.() ?? 0) * LEVEN.praat;
  const hop = Math.abs(Math.sin(t * 5)) * LEVEN.hop * Math.min(1, t);
  // eerste halve seconde: één grote sprong (parabool), daarna gewoon huppen
  const s = Math.min(1, t / 0.5);
  const sprong = t < 0.5 ? 4 * s * (1 - s) * LEVEN.sprong : 0;
  context.clearRect(0, 0, GROOTTE, GROOTTE);
  tekenSter(t);
  context.save();
  context.translate(voet[0], voet[1] - (hop + sprong + praat * 0.6) * EENHEID);
  context.rotate(Math.sin(t * 7) * LEVEN.wiebel);
  context.scale(1 + hop - praat * 0.5, 1 - hop + praat);
  context.translate(-voet[0], -voet[1]);
  tekenItems(context, oog);
  context.translate(voet[0], voet[1]);
  context.scale(EENHEID, EENHEID);
  benenOpDoek(context, benen, t * LEVEN.trappel, Math.min(1, t));
  context.restore();
}

function tekenBenen() {
  context.strokeStyle = "#999999";
  context.lineWidth = 6;
  context.setLineDash([12, 10]);
  context.beginPath();
  context.arc(GROOTTE / 2, MIDDEN_Y, EENHEID, 0, Math.PI * 2);
  context.stroke();
  context.setLineDash([]);

  context.save();
  context.translate(GROOTTE / 2, MIDDEN_Y + EENHEID);
  context.scale(EENHEID, EENHEID);
  benenOpDoek(context, benen);
  context.restore();
}

function teken() {
  if (leven !== null) return tekenLeven();
  context.clearRect(0, 0, GROOTTE, GROOTTE);
  tekenItems(context);
  tekenBenen();
}
function maakPng() {
  let links = Infinity;
  let boven = Infinity;
  let rechts = -Infinity;
  let onder = -Infinity;
  items.forEach((item) => {
    const punten = item.soort === "lijn" ? item.punten : [item.punt];
    const marge =
      item.soort === "lijn"
        ? DIKTE
        : STICKERS[item.sticker].maat * EENHEID + DIKTE;
    punten.forEach(([x, y]) => {
      links = Math.min(links, x - marge);
      boven = Math.min(boven, y - marge);
      rechts = Math.max(rechts, x + marge);
      onder = Math.max(onder, y + marge);
    });
  });

  const uit = document.createElement("canvas");
  uit.width = Math.ceil(rechts - links);
  uit.height = Math.ceil(onder - boven);
  const ctx = uit.getContext("2d");
  ctx.translate(-links, -boven);
  tekenItems(ctx);
  return {
    png: uit.toDataURL("image/png"),
    midden: [GROOTTE / 2 - links, MIDDEN_Y - boven],
  };
}

const vlak = document.getElementById("vlak");

function pas() {
  const zijde =
    Math.floor(Math.min(vlak.clientWidth, vlak.clientHeight)) - RUIMTE;
  const scherpte = window.devicePixelRatio || 1;
  doek.style.width = `${zijde}px`;
  doek.style.height = `${zijde}px`;
  doek.width = Math.round(zijde * scherpte);
  doek.height = Math.round(zijde * scherpte);
  context.setTransform(doek.width / GROOTTE, 0, 0, doek.height / GROOTTE, 0, 0);
  teken();
}

new ResizeObserver(pas).observe(vlak);

doek.addEventListener("pointerdown", (event) => {
  if (huidige || wachtend) return;
  if (event.pointerType === "touch" && event.width > HANDPALM) return;
  if (stap === 1) {
    huidige = { soort: "lijn", kleur, punten: [punt(event)] };
    vinger = event.pointerId;
    doek.setPointerCapture(vinger);
    items.push(huidige);
  }
  if (stap === 2) {
    items.push({ soort: "sticker", sticker, punt: punt(event) });
  }

  teken();
});

doek.addEventListener("pointermove", (event) => {
  if (!huidige || event.pointerId !== vinger) return;
  huidige.punten.push(punt(event));
  teken();
});

function loslaten(event) {
  if (event.pointerId !== vinger || !huidige) return;
  if (huidige.kleur !== "gom") lijnen += 1;
  huidige = null;
  if (lijnen === 3) zeg("ipadMooi");
  const kleuren = new Set(
    items.filter((i) => i.soort === "lijn").map((i) => i.kleur),
  );
  if (lijnen === 6 && kleuren.size === 1) zeg("ipadKleur");
}
doek.addEventListener("pointerup", loslaten);
doek.addEventListener("pointercancel", loslaten);

document.querySelectorAll("[data-kleur]").forEach((knop) => {
  knop.addEventListener("click", () => {
    kleur = knop.dataset.kleur;
    markeer(knop);
  });
});

document.getElementById("ongedaan").addEventListener("click", () => {
  items.pop();
  teken();
});

document.getElementById("wissen").addEventListener("click", () => {
  if (!confirm("Alles wissen?")) return;
  items = [];
  teken();
});

["gesturestart", "dblclick", "contextmenu"].forEach((soort) => {
  document.addEventListener(soort, (event) => event.preventDefault());
});
document.querySelectorAll("[data-benen]").forEach((knop) => {
  knop.addEventListener("click", () => {
    benen = knop.dataset.benen;
    markeer(knop);
    teken();
  });
});
document.querySelectorAll("[data-sticker]").forEach((knop) => {
  knop.addEventListener("click", () => {
    sticker = knop.dataset.sticker;
    document.querySelectorAll("[data-sticker]").forEach((andere) => {
      andere.classList.remove("gekozen");
    });
    knop.classList.add("gekozen");
  });
});
function melding(tekst) {
  document.getElementById("melding").textContent = tekst;
}

function naarStart(tekst) {
  clearTimeout(stilTimer);
  stopLeven();
  zetTerug();
  lijnen = 0;
  items = [];
  stap = 0;
  toonStap();
  teken();
  melding("");
  document.getElementById("bedankt").textContent = tekst;
  document.getElementById("startscherm").hidden = false;
}

function wachtOpKind() {
  clearTimeout(stilTimer);
  stilTimer = setTimeout(() => {
    meldGestopt();
    ga();
    naarStart("");
  }, STIL);
}

document.getElementById("start").addEventListener("click", () => {
  document.getElementById("startscherm").hidden = true;
  kom();
  zeg("ipadStart");
  meldTekenen();
  wachtOpKind();
});

document.addEventListener("pointerdown", () => {
  if (pingTimer && !wachtend) wachtOpKind();
});

function laatWachten() {
  clearTimeout(stilTimer);
  document.querySelector("footer").hidden = true;
  document.getElementById("titel").textContent = "Je Krabbel wacht";
  melding("Het spel is nog bezig. Je Krabbel vertrekt vanzelf.");
}

function verstuurd() {
  if (!wachtend) return;
  wachtend = null;
  document.querySelector("footer").hidden = false;
  stopMelden();
  naarStart("Verstuurd! Kijk naar het grote scherm.");
}

function stopLeven() {
  leven = null;
  praatPuls = null;
  zetAntwoorder(null);
  tel = null;
  wakker = null;
  document.body.classList.remove("weg");
  document.querySelector("footer").hidden = false;
}

function speelLeven() {
  if (leven === null) return;
  teken();
  requestAnimationFrame(speelLeven);
}

// 1D: tekening komt tot leven, Puntje zegt zijn zinnen en draagt de Krabbel weg. Daarna versturen.
async function wekTotLeven() {
  clearTimeout(stilTimer);
  document.querySelector("footer").hidden = true;
  document.getElementById("titel").textContent = "";
  melding("");
  leven = performance.now();
  tel = null;
  wakker = null;
  speelLeven();
  kom();
  await new Promise((r) => setTimeout(r, 700));
  // "Eén... twee... drie... Hop!": bij elke tel een tikje, bij Hop wordt de Krabbel wakker
  const geteld = await zeg("ipadHop", (id) => {
    if (id === "l4") wakker = performance.now();
    else tel = performance.now();
  });
  wakker ??= performance.now();
  if (!geteld || leven === null) return;
  // vanaf nu is de Krabbel wakker en antwoordt hij Puntje met gebrabbel
  zetAntwoorder(async ({ tekst, stemming }) => {
    const stem = brabbel(tekst, { toon: toonVoor(benen, speler), stemming });
    praatPuls = stem.puls;
    await stem.klaar;
    if (praatPuls === stem.puls) praatPuls = null;
  });
  await zeg("ipadLeeft");
  if (leven === null) return;
  document.body.classList.add("weg");
  draagWeg();
  await new Promise((r) => setTimeout(r, LEVEN.wegVliegen));
  if (leven === null) return;
  verstuur();
}

document.getElementById("versturen").addEventListener("click", () => {
  if (leven !== null) return;
  if (!items.some((item) => item.soort === "lijn" && item.kleur !== "gom")) {
    melding("Teken eerst je Krabbel.");
    return;
  }
  wekTotLeven();
});

function verstuur() {
  const tekening = {
    type: "tekening",
    speler,
    ...maakPng(),
    lijnen: items.filter((item) => item.soort === "lijn"),
    stickers: items.filter((item) => item.soort === "sticker"),
    benen,
  };
  if (bezig) {
    wachtend = tekening;
    laatWachten();
    return;
  }
  if (!stuur(tekening)) {
    stopLeven();
    zetTerug();
    kom();
    toonStap();
    teken();
    melding("Niet verbonden. Probeer opnieuw.");
    return;
  }
  wachtend = tekening;
  melding("Versturen...");
}

toonStap();

verbind();
