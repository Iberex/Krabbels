import { tekenBenen as benenOpDoek, EENHEID, DIKTE } from "./benen.js";
import { STICKERS } from "./stickers.js";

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
const TITELS = ["Kies je benen en armen", "Teken je Krabbel"];
const RIJEN = {
  benen: ["kort", "lang", "poten"],
  armen: ["armen_kort", "armen_lang", "geen"],
  ogen: ["oog_rond", "oog_slaperig", "oog_boos", "oog_groot", "oog_cycloop"],
  monden: ["mond_lach", "mond_tanden", "mond_o"],
  extra: ["extra_hoed", "extra_strik", "extra_antenne", "extra_staart"],
};
const GROOTTE = 600;
const RUIMTE = 16;
const MIDDEN_Y = 290;
const HANDPALM = 60;
const STIL = 60000;

let stap = 0;
let kleur = "#2b2e3f";
let gereedschap = "pen";
const keuze = { benen: 0, armen: 0, ogen: 0, monden: 0, extra: 0 };
let sticker = "oog_rond";
let items = [];
let huidige = null;
let vinger = null;
let pingTimer = null;
let stilTimer = null;

function gekozen(rij) {
  return RIJEN[rij][keuze[rij]];
}

function toonStap() {
  document.body.dataset.stap = stap;
  melding(TITELS[stap]);
}

function markeer(knop) {
  knop.parentElement.querySelectorAll("button").forEach((andere) => {
    andere.classList.remove("gekozen");
  });
  knop.classList.add("gekozen");
}

function kiesGereedschap(element) {
  document.querySelectorAll("#gereedschap .knop, .rij").forEach((ander) => {
    ander.classList.remove("gekozen");
  });
  element.classList.add("gekozen");
}

document.getElementById("volgende").addEventListener("click", () => {
  stap = 1;
  toonStap();
  teken();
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
  if (lijn.kleur === "regenboog") {
    tekenRegenboog(ctx, lijn.punten);
    return;
  }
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
function tekenRegenboog(ctx, punten) {
  punten.forEach(([x, y], i) => {
    const [vorigeX, vorigeY] = punten[Math.max(i - 1, 0)];
    ctx.strokeStyle = `hsl(${i * 6}, 90%, 55%)`;
    ctx.beginPath();
    ctx.moveTo(vorigeX, vorigeY);
    ctx.lineTo(x + 0.1, y);
    ctx.stroke();
  });
}
function tekenSticker(ctx, item) {
  const [x, y] = item.punt;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(EENHEID, EENHEID);
  ctx.strokeStyle = "#222222";
  ctx.lineWidth = DIKTE / EENHEID;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  STICKERS[item.sticker].teken(ctx, x < GROOTTE / 2 ? -1 : 1);
  ctx.restore();
}

function metArmen() {
  if (gekozen("armen") === "geen") return items;
  const armen = {
    soort: "sticker",
    sticker: gekozen("armen"),
    punt: [GROOTTE / 2, MIDDEN_Y],
  };
  return [armen, ...items];
}

function tekenItems(ctx) {
  metArmen().forEach((item) => {
    if (item.soort === "lijn") tekenLijn(ctx, item);
    if (item.soort === "sticker") tekenSticker(ctx, item);
  });
}

function tekenBenen() {
  context.strokeStyle = "#24367e";
  context.lineWidth = 4;
  context.setLineDash([10, 10]);
  context.beginPath();
  context.arc(GROOTTE / 2, MIDDEN_Y, EENHEID, 0, Math.PI * 2);
  context.stroke();
  context.setLineDash([]);

  context.save();
  context.translate(GROOTTE / 2, MIDDEN_Y + EENHEID);
  context.scale(EENHEID, EENHEID);
  benenOpDoek(context, gekozen("benen"));
  context.restore();
}

function teken() {
  context.clearRect(0, 0, GROOTTE, GROOTTE);
  tekenItems(context);
  tekenBenen();
}
function maakPng() {
  let links = Infinity;
  let boven = Infinity;
  let rechts = -Infinity;
  let onder = -Infinity;
  metArmen().forEach((item) => {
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
  if (stap !== 1 || huidige || wachtend) return;
  if (event.pointerType === "touch" && event.width > HANDPALM) return;
  if (gereedschap === "sticker") {
    items.push({ soort: "sticker", sticker, punt: punt(event) });
  } else {
    huidige = {
      soort: "lijn",
      kleur: gereedschap === "gom" ? "gom" : kleur,
      punten: [punt(event)],
    };
    vinger = event.pointerId;
    doek.setPointerCapture(vinger);
    items.push(huidige);
  }

  teken();
});

doek.addEventListener("pointermove", (event) => {
  if (!huidige || event.pointerId !== vinger) return;
  huidige.punten.push(punt(event));
  teken();
});

function loslaten(event) {
  if (event.pointerId === vinger) huidige = null;
}
doek.addEventListener("pointerup", loslaten);
doek.addEventListener("pointercancel", loslaten);

document.querySelectorAll("[data-kleur]").forEach((knop) => {
  if (knop.dataset.kleur !== "regenboog") {
    knop.style.background = knop.dataset.kleur;
  }
  knop.addEventListener("click", () => {
    kleur = knop.dataset.kleur;
    markeer(knop);
    gereedschap = "pen";
    kiesGereedschap(document.querySelector('[data-gereedschap="pen"]'));
  });
});

document.querySelectorAll("[data-gereedschap]").forEach((knop) => {
  knop.addEventListener("click", () => {
    gereedschap = knop.dataset.gereedschap;
    kiesGereedschap(knop);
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
function tekenVoorbeeld(rij) {
  const voorbeeld = document.querySelector(`[data-rij="${rij}"] canvas`);
  const ctx = voorbeeld.getContext("2d");
  const naam = gekozen(rij);
  const maat = voorbeeld.width;
  ctx.clearRect(0, 0, maat, maat);
  if (naam === "geen") return;
  ctx.save();
  if (rij === "benen") {
    ctx.translate(maat / 2, maat * 0.2);
    ctx.scale(maat * 0.7, maat * 0.7);
    benenOpDoek(ctx, naam);
  } else {
    const schaal = (maat / 2 - DIKTE) / STICKERS[naam].maat;
    ctx.translate(maat / 2, maat / 2);
    ctx.scale(schaal, schaal);
    ctx.strokeStyle = "#222222";
    ctx.lineWidth = DIKTE / schaal;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    STICKERS[naam].teken(ctx, 1);
  }
  ctx.restore();
}

function kies(element) {
  if (stap === 0) {
    teken();
    return;
  }
  gereedschap = "sticker";
  sticker = gekozen(element.dataset.rij);
  kiesGereedschap(element);
}

document.querySelectorAll(".rij").forEach((element) => {
  const rij = element.dataset.rij;
  tekenVoorbeeld(rij);
  element.querySelectorAll("[data-richting]").forEach((pijl) => {
    pijl.addEventListener("click", () => {
      const aantal = RIJEN[rij].length;
      keuze[rij] = (keuze[rij] + Number(pijl.dataset.richting) + aantal) % aantal;
      tekenVoorbeeld(rij);
      kies(element);
    });
  });
  element.querySelector("canvas").addEventListener("click", () => kies(element));
});
function melding(tekst) {
  document.getElementById("melding").textContent = tekst;
}

function naarStart(tekst) {
  clearTimeout(stilTimer);
  items = [];
  stap = 0;
  gereedschap = "pen";
  kiesGereedschap(document.querySelector('[data-gereedschap="pen"]'));
  toonStap();
  teken();
  document.getElementById("bedankt").textContent = tekst;
  document.getElementById("startscherm").hidden = false;
}

function wachtOpKind() {
  clearTimeout(stilTimer);
  stilTimer = setTimeout(() => {
    meldGestopt();
    naarStart("");
  }, STIL);
}

document.getElementById("start").addEventListener("click", () => {
  document.getElementById("startscherm").hidden = true;
  meldTekenen();
  wachtOpKind();
});

document.addEventListener("pointerdown", () => {
  if (pingTimer && !wachtend) wachtOpKind();
});

function laatWachten() {
  clearTimeout(stilTimer);
  document.body.dataset.stap = "wacht";
  melding("Het spel is nog bezig. Je Krabbel vertrekt vanzelf.");
}

function verstuurd() {
  if (!wachtend) return;
  wachtend = null;
  stopMelden();
  naarStart("Verstuurd! Kijk naar het grote scherm.");
}

document.getElementById("versturen").addEventListener("click", () => {
  if (!items.some((item) => item.soort === "lijn" && item.kleur !== "gom")) {
    melding("Teken eerst je Krabbel.");
    return;
  }
  const tekening = {
    type: "tekening",
    speler,
    ...maakPng(),
    lijnen: items.filter((item) => item.soort === "lijn"),
    stickers: metArmen().filter((item) => item.soort === "sticker"),
    benen: gekozen("benen"),
  };
  if (bezig) {
    wachtend = tekening;
    laatWachten();
    return;
  }
  if (!stuur(tekening)) {
    melding("Niet verbonden. Probeer opnieuw.");
    return;
  }
  wachtend = tekening;
  melding("Versturen...");
});

toonStap();

verbind();
