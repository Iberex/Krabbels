import {
  tekenBenen as benenOpDoek,
  beenVormen,
  BENEN,
  EENHEID,
  DIKTE,
} from "./benen.js";
import { STICKERS } from "./stickers.js";
import { knipUit, PAPIER_MARGE, BEELDEN } from "./papier.js";
import {
  zetMelder,
  hoorAnder,
  kom,
  ga,
  zeg,
  draagWeg,
  zetTerug,
  zetAntwoorder,
  zegNu,
  hoorBeurt,
  verbindingWeg,
} from "./puntje.js";
import { brabbel, toonVoor } from "../onboarding/krabbelstem.js";
import { praat } from "../onboarding/stem.js";

const LEVEN = {
  oogDicht: 0.12,
  tik: 0.08,
  sprong: 0.5,
  ster: { aantal: 14, duur: 0.7, kleur: "#ff821c" },
  wiebel: 0.06,
  hop: 0.05,
  praat: 0.12,
  trappel: 12,
  wegVliegen: 500,
};
const AFTEL = {
  getallen: [3, 2, 1],
  stem: { 3: "l3", 2: "l2", 1: "l1" },
  stap: 1000,
  vertrek: 1500,
  geenAntwoord: 1500,
  zonderVerbinding: 6000,
};

const speler = Number(new URLSearchParams(location.search).get("speler") ?? 1);
let socket = null;
let bezig = false;
let dubbel = false;
let wachtend = null;
let vliegKlaar = Promise.resolve();
let verzend = null;

function verbind() {
  socket = new WebSocket(`ws://${location.host}`);
  socket.addEventListener("open", () => {
    stuur({ type: "hallo", rol: "ipad", speler });
    if (pingTimer) stuur({ type: "tekent", speler });
    vraagAftellen();
    zetStatus();
  });
  socket.addEventListener("close", () => {
    verbindingWeg();
    verbindingKwijt();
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
    if (bericht.type === "praat") hoorAnder(bericht);
    if (bericht.type === "beurt") hoorBeurt(bericht);
    if (bericht.type === "aftelwacht") hoorWacht(bericht);
    if (bericht.type === "aftellen") hoorAftellen(bericht);
    if (bericht.type === "dubbel") {
      dubbel = true;
      zetStatus();
    }
  });
}

zetMelder(stuur, speler);

function stuur(bericht) {
  if (socket?.readyState !== WebSocket.OPEN) return false;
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
  if (dubbel) tekst += `, let op: er is nog een iPad ${speler}`;
  document.getElementById("status").textContent = tekst;
}

const doek = document.getElementById("doek");
const context = doek.getContext("2d");
const RIJEN = {
  benen: ["kort", "lang", "poten"],
  armen: ["armen_kort", "armen_lang"],
  ogen: ["oog_cartoon", "oog_rond", "oog_slaperig", "oog_boos", "oog_groot", "oog_cycloop"],
  monden: ["mond_lach", "mond_tanden", "mond_o"],
  extra: ["extra_hoed", "extra_strik", "extra_antenne", "extra_staart"],
};
const GROOTTE = 520;
const MIDDEN_Y = 210;
const BLAUW = "#24367e";
const LICHTBLAUW = "#8fa8ff";
const HANDPALM = 60;
const STIL = 60000;
const KNIPPER = { min: 2000, max: 5000, duur: 160 };
const LOOP_TEMPO = 0.5;
const KLAAR_NA = 5000;
const KEUZE_BRABBEL = {
  benen: "Hihi!",
  armen: "Joepie!",
  ogen: "Oooh!",
  monden: "Hihihi!",
  extra: "Wauw!",
};
const PIJLEN_NA = 4000;

let stap = 0;
let kleur = "#2b2e3f";
let gereedschap = "pen";
const keuze = { benen: 0, armen: 0, ogen: 0, monden: 0, extra: 0 };
let items = [];
let weg = [];
let huidige = null;
let vinger = null;
let pingTimer = null;
let stilTimer = null;
let breedte = GROOTTE;
let geplakt = null;
let actief = null;
let tik = null;
let sleep = null;
const vingers = new Map();
let knijp = null;
let knipperOp = performance.now() + KNIPPER.min;
let oog = 1;
let fase = 0;
let lijnen = 0;
let leven = null;
let telOp = null;
let wakker = null;
let praatPuls = null;
let lijfGezegd = false;
let klaarTimer = null;
let klaarGezegd = false;
let keuzeBrabbel = false;
let hintTimer = null;
const gekozenRijen = new Set();

function straal(item) {
  return STICKERS[item.sticker].maat * EENHEID * (item.schaal ?? 1);
}

function gekozen(rij) {
  return RIJEN[rij][keuze[rij]];
}

function toonStap() {
  document.body.dataset.stap = stap;
  melding("");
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

function rijVan(naam) {
  return Object.keys(RIJEN).find((rij) => RIJEN[rij].includes(naam));
}

function kiesSticker(item) {
  actief = item;
  gereedschap = "sticker";
  kiesGereedschap(
    document.querySelector(`[data-rij="${rijVan(item.sticker)}"]`),
  );
  teken();
}

function loslatenSticker() {
  actief = null;
  gereedschap = "pen";
  kiesGereedschap(document.querySelector('[data-gereedschap="pen"]'));
  teken();
}

function stickerOp([x, y]) {
  return [...items]
    .reverse()
    .find(
      (item) =>
        item.soort === "sticker" &&
        Math.hypot(item.punt[0] - x, item.punt[1] - y) < straal(item),
    );
}

function zetHint(hint) {
  if (hint) document.body.dataset.hint = hint;
  else delete document.body.dataset.hint;
}

function hint() {
  return document.body.dataset.hint ?? null;
}

document.getElementById("volgende").addEventListener("click", () => {
  stap = 1;
  zetHint(null);
  toonStap();
  teken();
  tekenLijfknop();
  if (!lijfGezegd) {
    lijfGezegd = true;
    zeg("ipadLijf", undefined, tekentNog);
  }
  planKlaar();
});

document.getElementById("lijfknop").addEventListener("click", () => {
  if (stap !== 1 || wachtend || leven !== null) return;
  clearTimeout(klaarTimer);
  loslatenSticker();
  stap = 0;
  zetHint("volgende");
  toonStap();
  teken();
});

function tekenLijfknop() {
  const knop = document.querySelector("#lijfknop canvas");
  const ctx = knop.getContext("2d");
  const maat = knop.width;
  const schaal = maat / 3.6;
  ctx.clearRect(0, 0, maat, maat);
  ctx.save();
  ctx.translate(maat / 2, maat * 0.36);
  ctx.scale(schaal, schaal);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = BLAUW;
  ctx.lineWidth = 0.12;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.stroke();
  const benen = beenVormen(gekozen("benen"));
  benen.lijnen.forEach((lijn) => {
    ctx.beginPath();
    lijn.forEach(([x, y]) => ctx.lineTo(x, y + 1));
    ctx.stroke();
  });
  STICKERS[gekozen("armen")].teken(ctx, 1);
  ctx.restore();
}

function tekentNog() {
  return stap === 1 && leven === null && !wachtend;
}

function volgendeHint() {
  if (!gekozenRijen.has("benen")) return "benen";
  if (!gekozenRijen.has("armen")) return "armen";
  return "volgende";
}

function heeftLijnen() {
  return items.some((item) => item.soort === "lijn" && item.kleur !== "gom");
}

function planKlaar() {
  clearTimeout(klaarTimer);
  if (hint() === "versturen") zetHint(null);
  if (stap !== 1 || klaarGezegd || leven !== null || wachtend) return;
  klaarTimer = setTimeout(() => {
    if (stap !== 1 || leven !== null || wachtend) return;
    if (!heeftLijnen() || !heeftGezicht()) return;
    klaarGezegd = true;
    zetHint("versturen");
    zeg("ipadKlaar", undefined, tekentNog);
  }, KLAAR_NA);
}

function reageerOpKeuze(rij) {
  gekozenRijen.add(rij);
  if (rij === "benen" && hint() === "benen") zetHint("armen");
  else if (rij === "armen" && ["benen", "armen"].includes(hint())) zetHint("volgende");
  const voorbeeld = document.querySelector(`[data-rij="${rij}"] canvas`);
  voorbeeld.classList.remove("wip");
  voorbeeld.offsetWidth;
  voorbeeld.classList.add("wip");
  if (keuzeBrabbel || praat()) return;
  keuzeBrabbel = true;
  const stem = brabbel(KEUZE_BRABBEL[rij], {
    toon: toonVoor(gekozen("benen"), speler),
    stemming: "blij",
    volume: 0.4,
  });
  praatPuls = stem.puls;
  stem.klaar.then(() => {
    keuzeBrabbel = false;
    if (praatPuls === stem.puls) praatPuls = null;
  });
}
function punt(event) {
  const rand = doek.getBoundingClientRect();
  return [
    Math.round(((event.clientX - rand.left) / rand.width) * breedte),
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
function tekenSticker(ctx, item, open = 1) {
  const [x, y] = item.punt;
  ctx.save();
  ctx.translate(x, y);
  const schaal = EENHEID * (item.schaal ?? 1);
  const sticker = STICKERS[item.sticker];
  const plat = item.sticker.startsWith("oog_") && !sticker.knippert;
  ctx.scale(schaal, schaal * (plat ? open : 1));
  ctx.strokeStyle = item.kleur ?? "#222222";
  ctx.lineWidth = DIKTE / schaal;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  sticker.teken(ctx, x < breedte / 2 ? -1 : 1, open);
  ctx.restore();
}

function metArmen() {
  if (gekozen("armen") === "geen") return items;
  const armen = {
    soort: "sticker",
    sticker: gekozen("armen"),
    punt: [breedte / 2, MIDDEN_Y],
  };
  return [armen, ...items];
}

const lijnenLaag = document.createElement("canvas");
let lijnenVuil = true;

function tekenFiguur(doel, opDoek, armen = true) {
  const andereMaat =
    lijnenLaag.width !== doel.canvas.width ||
    lijnenLaag.height !== doel.canvas.height;
  if (!opDoek || lijnenVuil || andereMaat) {
    lijnenLaag.width = doel.canvas.width;
    lijnenLaag.height = doel.canvas.height;
    const lijnen = lijnenLaag.getContext("2d");
    lijnen.setTransform(doel.getTransform());
    items
      .filter((item) => item.soort === "lijn")
      .forEach((lijn) => tekenLijn(lijnen, lijn));
    lijnenVuil = !opDoek;
  }

  doel.save();
  doel.setTransform(1, 0, 0, 1, 0, 0);
  doel.drawImage(lijnenLaag, 0, 0);
  doel.restore();

  if (opDoek) {
    doel.save();
    doel.translate(breedte / 2, MIDDEN_Y + EENHEID);
    doel.scale(EENHEID, EENHEID);
    benenOpDoek(doel, gekozen("benen"), fase, 1, 0, BLAUW);
    doel.restore();
  }
  (armen ? metArmen() : items)
    .filter((item) => item.soort === "sticker")
    .forEach((item) =>
      opDoek
        ? tekenSticker(doel, { ...item, kleur: BLAUW }, oog)
        : tekenSticker(doel, item),
    );
}

function tekenSter(t) {
  const { aantal, duur, kleur: sterKleur } = LEVEN.ster;
  if (t > duur) return;
  const k = t / duur;
  const uit = 1 - (1 - k) ** 3;
  const [mx, my] = [breedte / 2, MIDDEN_Y];
  context.save();
  context.strokeStyle = sterKleur;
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

function levenOog(nu) {
  if (wakker === null) return 0.08;
  const t = (nu - wakker) / 1000;
  const open =
    t < LEVEN.oogDicht ? 0.08 : Math.min(1.15, 0.08 + (t - LEVEN.oogDicht) * 6);
  return open > 1 ? 2.15 - open : open;
}

function tekenLeven() {
  const nu = performance.now();
  const voet = [breedte / 2, MIDDEN_Y + EENHEID];
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, doek.width, doek.height);
  context.restore();
  context.save();
  if (wakker === null) {
    const sinds = telOp === null ? 9 : (nu - telOp) / 1000;
    const tik = LEVEN.tik * Math.exp(-sinds * 9) * Math.cos(sinds * 30);
    const wieg = verzend?.fase === "wacht" ? Math.sin((nu / 1000) * 2.4) * LEVEN.wiebel : 0;
    context.translate(voet[0], voet[1]);
    context.rotate(wieg);
    context.scale(1 + tik, 1 - tik);
  } else {
    const t = (nu - wakker) / 1000;
    const praat = (praatPuls?.() ?? 0) * LEVEN.praat;
    const hop = Math.abs(Math.sin(t * 5)) * LEVEN.hop * Math.min(1, t);
    const s = Math.min(1, t / 0.5);
    const sprong = t < 0.5 ? 4 * s * (1 - s) * LEVEN.sprong : 0;
    tekenSter(t);
    context.translate(voet[0], voet[1] - (hop + sprong + praat * 0.6) * EENHEID);
    context.rotate(Math.sin(t * 7) * LEVEN.wiebel);
    context.scale(1 + hop - praat * 0.5, 1 - hop + praat);
  }
  context.translate(-voet[0], -voet[1]);
  lijnenVuil = true;
  tekenFiguur(context, true);
  context.restore();
}

function teken(nieuweLijnen = true) {
  if (leven !== null) return tekenLeven();
  if (nieuweLijnen) lijnenVuil = true;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, doek.width, doek.height);
  context.restore();
  tekenFiguur(context, true);
  context.strokeStyle = BLAUW;
  context.lineWidth = 4;
  context.setLineDash([8, 8]);
  context.beginPath();
  context.arc(breedte / 2, MIDDEN_Y, EENHEID, 0, Math.PI * 2);
  context.stroke();
  if (actief) {
    context.strokeStyle = LICHTBLAUW;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(actief.punt[0], actief.punt[1], straal(actief) + 10, 0, Math.PI * 2);
    context.stroke();
  }
  context.setLineDash([]);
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
        : STICKERS[item.sticker].maat * EENHEID * (item.schaal ?? 1) + DIKTE;
    punten.forEach(([x, y]) => {
      links = Math.min(links, x - marge);
      boven = Math.min(boven, y - marge);
      rechts = Math.max(rechts, x + marge);
      onder = Math.max(onder, y + marge);
    });
  });

  links = Math.min(links, breedte / 2 - EENHEID);
  rechts = Math.max(rechts, breedte / 2 + EENHEID);
  boven = Math.min(boven, MIDDEN_Y - EENHEID);
  onder = Math.max(onder, MIDDEN_Y + EENHEID);
  const marge = PAPIER_MARGE;
  const maakDoek = (armen) => {
    const uit = document.createElement("canvas");
    uit.width = Math.ceil(rechts - links) + 2 * marge;
    uit.height = Math.ceil(onder - boven) + 2 * marge;
    const ctx = uit.getContext("2d");
    ctx.translate(marge - links, marge - boven);
    tekenFiguur(ctx, false, armen);
    return uit;
  };
  const cirkel = {
    x: breedte / 2 - links + marge,
    y: MIDDEN_Y - boven + marge,
    r: EENHEID,
  };
  return {
    png: knipUit(maakDoek(true), { inkt: maakDoek(false), cirkel }).toDataURL("image/png"),
    midden: [breedte / 2 - links + marge, MIDDEN_Y - boven + marge],
    rand: marge,
    beelden: BEELDEN,
  };
}

const vlak = document.getElementById("vlak");

function pas() {
  const scherpte = window.devicePixelRatio || 1;
  doek.width = Math.round(vlak.clientWidth * scherpte);
  doek.height = Math.round(vlak.clientHeight * scherpte);
  breedte = (GROOTTE * vlak.clientWidth) / vlak.clientHeight;
  context.setTransform(doek.width / breedte, 0, 0, doek.height / GROOTTE, 0, 0);
  teken();
}

new ResizeObserver(pas).observe(vlak);

function startKnijp() {
  const [a, b] = [...vingers.values()];
  const midden = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const afstand = (item) =>
    Math.hypot(item.punt[0] - midden[0], item.punt[1] - midden[1]);
  const doelwit = items
    .filter((item) => item.soort === "sticker")
    .filter((item) => afstand(item) < straal(item) * 1.5)
    .sort((x, y) => afstand(x) - afstand(y))[0];
  if (!doelwit) return;
  if (huidige) items.splice(items.indexOf(huidige), 1);
  huidige = null;
  geplakt = null;
  tik = null;
  kiesSticker(doelwit);
  knijp = {
    item: doelwit,
    afstand: Math.hypot(a[0] - b[0], a[1] - b[1]),
    schaal: doelwit.schaal ?? 1,
  };
  teken();
}

doek.addEventListener("pointerdown", (event) => {
  if (stap !== 1 || wachtend || leven !== null) return;
  if (event.pointerType === "touch" && event.width > HANDPALM) return;
  vingers.set(event.pointerId, punt(event));
  doek.setPointerCapture(event.pointerId);
  if (vingers.size === 2) {
    startKnijp();
    return;
  }
  if (huidige || knijp) return;
  const plek = punt(event);
  const geraakt = stickerOp(plek);
  if (gereedschap === "sticker") {
    if (!geraakt) {
      loslatenSticker();
      return;
    }
    kiesSticker(geraakt);
    geplakt = geraakt;
    vinger = event.pointerId;
    return;
  }
  weg = [];
  huidige = {
    soort: "lijn",
    kleur: gereedschap === "gom" ? "gom" : kleur,
    punten: [plek],
  };
  tik = geraakt ? { item: geraakt, tijd: performance.now() } : null;
  vinger = event.pointerId;
  items.push(huidige);
  teken();
});

doek.addEventListener("pointermove", (event) => {
  if (vingers.has(event.pointerId)) vingers.set(event.pointerId, punt(event));
  if (knijp) {
    if (vingers.size < 2) return;
    const [a, b] = [...vingers.values()];
    const afstand = Math.hypot(a[0] - b[0], a[1] - b[1]);
    knijp.item.schaal = Math.min(
      2.5,
      Math.max(0.5, (knijp.schaal * afstand) / knijp.afstand),
    );
    teken();
    return;
  }
  if (event.pointerId !== vinger) return;
  if (geplakt) geplakt.punt = punt(event);
  else if (huidige) huidige.punten.push(punt(event));
  else return;
  teken();
});

function loslaten(event) {
  vingers.delete(event.pointerId);
  if (vingers.size < 2) knijp = null;
  if (event.pointerId !== vinger) return;
  if (
    tik &&
    huidige &&
    huidige.punten.length <= 3 &&
    performance.now() - tik.tijd < 300
  ) {
    items.splice(items.indexOf(huidige), 1);
    kiesSticker(tik.item);
  }
  const nieuweLijn =
    huidige && huidige.kleur !== "gom" && items.includes(huidige);
  tik = null;
  huidige = null;
  geplakt = null;
  if (nieuweLijn) telLijn();
}

function heeftGezicht() {
  return items.some((item) => item.soort === "sticker");
}

async function telLijn() {
  lijnen += 1;
  if (lijnen === 3) {
    const gezegd = await zeg("ipadMooi", undefined, tekentNog);
    if (gezegd && !heeftGezicht()) {
      zeg("ipadGezicht", undefined, () => tekentNog() && !heeftGezicht());
    }
  }
  const kleuren = new Set(
    items.filter((i) => i.soort === "lijn").map((i) => i.kleur),
  );
  if (lijnen === 6 && kleuren.size === 1) zeg("ipadKleur", undefined, tekentNog);
}
doek.addEventListener("pointerup", loslaten);
doek.addEventListener("pointercancel", loslaten);

document.querySelectorAll("[data-kleur]").forEach((knop) => {
  if (knop.dataset.kleur !== "regenboog") {
    knop.style.backgroundColor = knop.dataset.kleur;
  }
  knop.addEventListener("click", () => {
    kleur = knop.dataset.kleur;
    markeer(knop);
    loslatenSticker();
  });
});

document.querySelectorAll("[data-gereedschap]").forEach((knop) => {
  knop.addEventListener("click", () => {
    actief = null;
    gereedschap = knop.dataset.gereedschap;
    kiesGereedschap(knop);
    teken();
  });
});

document.getElementById("ongedaan").addEventListener("click", () => {
  if (items.length > 0) weg.push(items.pop());
  if (actief && !items.includes(actief)) loslatenSticker();
  teken();
});

document.getElementById("opnieuw").addEventListener("click", () => {
  if (weg.length > 0) items.push(weg.pop());
  teken();
});

const wissen = document.getElementById("wissen");
let wisTimer = null;

function stopWissen() {
  clearInterval(wisTimer);
  wisTimer = null;
  wissen.classList.remove("telt");
}

wissen.addEventListener("pointerdown", () => {
  let tel = 5;
  wissen.querySelector("span").textContent = tel;
  wissen.classList.add("telt");
  wisTimer = setInterval(() => {
    tel--;
    wissen.querySelector("span").textContent = tel;
    if (tel > 0) return;
    stopWissen();
    items = [];
    weg = [];
    if (actief) loslatenSticker();
    teken();
  }, 1000);
});

["pointerup", "pointerleave", "pointercancel"].forEach((soort) => {
  wissen.addEventListener(soort, stopWissen);
});

["gesturestart", "dblclick", "contextmenu"].forEach((soort) => {
  document.addEventListener(soort, (event) => event.preventDefault());
});
function tekenVoorbeeld(rij) {
  const voorbeeld = document.querySelector(`[data-rij="${rij}"] canvas`);
  const ctx = voorbeeld.getContext("2d");
  const maat = voorbeeld.width;
  const naam = gekozen(rij);
  ctx.clearRect(0, 0, maat, maat);
  if (naam === "geen") return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = BLAUW;
  if (rij === "benen") {
    const schaal = maat * 0.8;
    ctx.translate(maat / 2, (maat - BENEN[naam].hoogte * schaal) / 2);
    ctx.scale(schaal, schaal);
    benenOpDoek(ctx, naam, 0, 0, 0, BLAUW);
  } else if (rij === "armen") {
    const breedste = Math.max(...RIJEN.armen.map((n) => STICKERS[n].maat));
    const schaal = (maat / 2 - DIKTE) / breedste;
    const midden = naam === "armen_lang" ? 0.5 : 0.22;
    ctx.translate(maat / 2, maat / 2 - midden * schaal);
    ctx.scale(schaal, schaal);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = (DIKTE * 0.6) / schaal;
    ctx.setLineDash([0.16, 0.16]);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = DIKTE / schaal;
    STICKERS[naam].teken(ctx, 1);
  } else {
    const grootste = Math.max(
      ...RIJEN[rij].filter((n) => STICKERS[n]).map((n) => STICKERS[n].maat),
    );
    const schaal = (maat * 0.42) / grootste;
    ctx.translate(maat / 2, maat / 2);
    const plat = rij === "ogen" && !STICKERS[naam].knippert;
    ctx.scale(schaal, schaal * (plat ? oog : 1));
    ctx.lineWidth = DIKTE / schaal;
    STICKERS[naam].teken(ctx, 1, rij === "ogen" ? oog : 1);
  }
  ctx.restore();
}

function kies(element) {
  const rij = element.dataset.rij;
  if (stap === 0) {
    teken();
    return;
  }
  if (actief && rijVan(actief.sticker) === rij) {
    actief.sticker = gekozen(rij);
    teken();
  }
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
      reageerOpKeuze(rij);
    });
  });
  element.querySelector("canvas").addEventListener("pointerdown", (event) => {
    if (stap !== 1 || wachtend) return;
    sleep = { rij, x: event.clientX, y: event.clientY, beweegt: false };
  });
});

function standaardPlek(rij, naam) {
  if (naam === "extra_staart") return [breedte / 2 + EENHEID, MIDDEN_Y + 60];
  if (rij === "monden") return [breedte / 2, MIDDEN_Y + 55];
  if (rij === "extra") return [breedte / 2, MIDDEN_Y - EENHEID + 35];
  if (naam === "oog_cycloop" || naam === "oog_cartoon") return [breedte / 2, MIDDEN_Y - 35];
  const ogen = items.filter(
    (item) => item.soort === "sticker" && item.sticker.startsWith("oog"),
  ).length;
  return [breedte / 2 + (ogen % 2 ? 45 : -45), MIDDEN_Y - 35];
}

const zweef = document.getElementById("zweef");

document.addEventListener("pointermove", (event) => {
  if (!sleep) return;
  if (Math.hypot(event.clientX - sleep.x, event.clientY - sleep.y) > 10) {
    sleep.beweegt = true;
  }
  if (!sleep.beweegt) return;
  if (zweef.hidden) {
    const voorbeeld = document.querySelector(`[data-rij="${sleep.rij}"] canvas`);
    const ctx = zweef.getContext("2d");
    ctx.clearRect(0, 0, zweef.width, zweef.height);
    ctx.drawImage(voorbeeld, 0, 0, zweef.width, zweef.height);
    zweef.hidden = false;
  }
  const scherm = document.body.getBoundingClientRect();
  const schaal = scherm.width / document.body.offsetWidth;
  zweef.style.left = `${(event.clientX - scherm.left) / schaal}px`;
  zweef.style.top = `${(event.clientY - scherm.top) / schaal}px`;
});

document.addEventListener("pointerup", (event) => {
  if (!sleep) return;
  const rand = doek.getBoundingClientRect();
  const opDoek =
    event.clientX > rand.left &&
    event.clientX < rand.right &&
    event.clientY > rand.top &&
    event.clientY < rand.bottom;
  if (!sleep.beweegt || opDoek) {
    const naam = gekozen(sleep.rij);
    const item = {
      soort: "sticker",
      sticker: naam,
      punt: sleep.beweegt ? punt(event) : standaardPlek(sleep.rij, naam),
    };
    weg = [];
    items.push(item);
    kiesSticker(item);
    planKlaar();
  }
  zweef.hidden = true;
  sleep = null;
});

document.addEventListener("pointercancel", () => {
  zweef.hidden = true;
  sleep = null;
});
function melding(tekst) {
  document.getElementById("melding").textContent = tekst;
}

function naarStart(tekst) {
  clearTimeout(stilTimer);
  clearTimeout(klaarTimer);
  clearTimeout(hintTimer);
  gekozenRijen.clear();
  lijfGezegd = false;
  klaarGezegd = false;
  zetHint(null);
  stopLeven();
  zetTerug();
  lijnen = 0;
  items = [];
  weg = [];
  stap = 0;
  loslatenSticker();
  toonStap();
  teken();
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

function kiesWillekeurig() {
  Object.keys(RIJEN).forEach((rij) => {
    keuze[rij] = Math.floor(Math.random() * RIJEN[rij].length);
    tekenVoorbeeld(rij);
  });
  teken();
}

document.getElementById("start").addEventListener("click", () => {
  kiesWillekeurig();
  document.getElementById("startscherm").hidden = true;
  kom();
  zetHint(null);
  gekozenRijen.clear();
  const toonPijlen = () => {
    if (stap === 0 && hint() === null) zetHint(volgendeHint());
  };
  clearTimeout(hintTimer);
  hintTimer = setTimeout(toonPijlen, PIJLEN_NA);
  zeg(
    "ipadStart",
    (id) => {
      if (id === "i4") toonPijlen();
    },
    () => stap === 0 && leven === null,
  ).then(toonPijlen);
  meldTekenen();
  wachtOpKind();
});

document.addEventListener("pointerdown", () => {
  if (pingTimer && !wachtend) wachtOpKind();
});

document.addEventListener("pointerup", () => {
  if (stap === 1 && !klaarGezegd) planKlaar();
});

function laatWachten() {
  clearTimeout(stilTimer);
  document.body.dataset.stap = "wacht";
  melding("Het spel is nog bezig. Je Krabbel vertrekt vanzelf.");
}

async function verstuurd() {
  if (!wachtend) return;
  wachtend = null;
  stopMelden();
  await vliegKlaar;
  naarStart("");
}

function stopLeven() {
  if (verzend) clearTimeout(verzend.timer);
  verzend = null;
  delete document.body.dataset.verzend;
  document.getElementById("aftel").classList.remove("pop");
  leven = null;
  praatPuls = null;
  zetAntwoorder(null);
  telOp = null;
  wakker = null;
  document.body.classList.remove("leeft", "weg");
}

function wacht(ms) {
  return new Promise((klaar) => setTimeout(klaar, ms));
}

function nieuweRonde() {
  return `${speler}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function maakKlaar() {
  clearTimeout(stilTimer);
  clearTimeout(klaarTimer);
  clearTimeout(hintTimer);
  zetHint(null);
  if (actief) loslatenSticker();
  melding("");
  document.body.classList.add("leeft");
  leven = performance.now();
  telOp = null;
  wakker = null;
  kom();
  verzend = { ronde: nieuweRonde(), fase: "vraag", timer: null };
  vraagAftellen();
}

function wachtOpAntwoord(mijn, ms = AFTEL.geenAntwoord) {
  clearTimeout(mijn.timer);
  mijn.timer = setTimeout(() => {
    if (verzend === mijn && mijn.fase === "vraag") telAf(mijn, 0);
  }, ms);
}

function vraagAftellen() {
  if (!verzend || verzend.fase === "tellen") return;
  const verstuurd = stuur({ type: "klaar", ronde: verzend.ronde });
  if (verzend.fase !== "vraag") return;
  wachtOpAntwoord(verzend, verstuurd ? AFTEL.geenAntwoord : AFTEL.zonderVerbinding);
}

function verbindingKwijt() {
  if (!verzend || verzend.fase === "tellen") return;
  verzend.fase = "vraag";
  wachtOpAntwoord(verzend, AFTEL.zonderVerbinding);
}

function hoorWacht({ ronde }) {
  if (verzend?.ronde !== ronde || verzend.fase !== "vraag") return;
  clearTimeout(verzend.timer);
  verzend.fase = "wacht";
  document.body.dataset.verzend = "wacht";
}

function hoorAftellen({ ronde, over }) {
  if (verzend?.ronde !== ronde || verzend.fase === "tellen") return;
  telAf(verzend, over ?? 0);
}

function planOp(mijn, tijd, doe) {
  setTimeout(() => {
    if (verzend === mijn) doe();
  }, Math.max(0, tijd - performance.now()));
}

function telAf(mijn, over) {
  mijn.fase = "tellen";
  clearTimeout(mijn.timer);
  document.body.dataset.verzend = "tellen";
  const begin = performance.now() + over;
  AFTEL.getallen.forEach((getal, i) => {
    planOp(mijn, begin + i * AFTEL.stap, () => toonGetal(getal));
  });
  planOp(mijn, begin + AFTEL.getallen.length * AFTEL.stap, wordWakker);
}

function toonGetal(getal) {
  const bord = document.getElementById("aftel");
  bord.textContent = getal;
  bord.classList.remove("pop");
  bord.offsetWidth;
  bord.classList.add("pop");
  telOp = performance.now();
  zegNu([AFTEL.stem[getal]]);
}

function wordWakker() {
  const mijn = verzend;
  document.getElementById("aftel").classList.remove("pop");
  delete document.body.dataset.verzend;
  wakker = performance.now();
  zetAntwoorder(async ({ tekst, stemming }) => {
    const stem = brabbel(tekst, { toon: toonVoor(gekozen("benen"), speler), stemming });
    praatPuls = stem.puls;
    await stem.klaar;
    if (praatPuls === stem.puls) praatPuls = null;
  });
  zegNu(["l4", "l5"]);
  planOp(mijn, performance.now() + AFTEL.vertrek, verstuurNa);
}

async function verstuurNa() {
  if (leven === null) return;
  document.body.classList.add("weg");
  draagWeg();
  vliegKlaar = wacht(LEVEN.wegVliegen);
  verstuur();
}

document.getElementById("versturen").addEventListener("click", () => {
  if (leven !== null || verzend) return;
  if (!heeftLijnen()) {
    melding("Teken eerst je Krabbel.");
    return;
  }
  maakKlaar();
});

function verstuur() {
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

function pasScherm() {
  const schaal = Math.min(innerWidth / 1180, innerHeight / 820);
  const x = (innerWidth - 1180 * schaal) / 2;
  const y = (innerHeight - 820 * schaal) / 2;
  document.body.style.transform = `translate(${x}px, ${y}px) scale(${schaal})`;
}

function pasLater() {
  pasScherm();
  setTimeout(pasScherm, 300);
}

addEventListener("resize", pasLater);
visualViewport?.addEventListener("resize", pasLater);
pasScherm();

function knipper(nu) {
  if (nu > knipperOp + KNIPPER.duur) {
    knipperOp = nu + KNIPPER.min + Math.random() * (KNIPPER.max - KNIPPER.min);
  }
  const t = (nu - knipperOp) / KNIPPER.duur;
  if (t < 0 || t > 1) return 1;
  return Math.max(0.08, Math.abs(1 - 2 * t));
}

function leef(nu) {
  if (leven !== null) {
    oog = levenOog(nu);
    fase = wakker === null ? 0 : ((nu - wakker) / 1000) * LEVEN.trappel;
  } else {
    oog = knipper(nu);
    fase = (nu / 1000) * BENEN[gekozen("benen")].stappen * LOOP_TEMPO * Math.PI * 2;
  }
  teken(false);
  tekenVoorbeeld("ogen");
  requestAnimationFrame(leef);
}

function kookAchtergrond() {
  const beeld = new Image();
  beeld.onload = () => {
    const breed = 1180;
    const hoog = Math.round((breed * beeld.height) / beeld.width);
    const bron = document.createElement("canvas");
    bron.width = breed;
    bron.height = hoog;
    const bctx = bron.getContext("2d");
    bctx.drawImage(beeld, 0, 0, breed, hoog);
    const pixels = bctx.getImageData(0, 0, breed, hoog).data;
    const houder = document.getElementById("start-kook");
    const CEL = 22;
    const SPRONG = 1.6;
    for (let k = 0; k < 3; k++) {
      const kols = Math.ceil(breed / CEL) + 2;
      const rijen = Math.ceil(hoog / CEL) + 2;
      const rx = Array.from({ length: kols * rijen }, () => (Math.random() * 2 - 1) * SPRONG);
      const ry = Array.from({ length: kols * rijen }, () => (Math.random() * 2 - 1) * SPRONG);
      const uit = document.createElement("canvas");
      uit.width = breed;
      uit.height = hoog;
      const uctx = uit.getContext("2d");
      const nieuw = uctx.createImageData(breed, hoog);
      for (let y = 0; y < hoog; y++) {
        const gy = y / CEL;
        const j = Math.floor(gy);
        const ty = gy - j;
        for (let x = 0; x < breed; x++) {
          const gx = x / CEL;
          const i = Math.floor(gx);
          const tx = gx - i;
          const a = j * kols + i;
          const meng = (r) =>
            (r[a] * (1 - tx) + r[a + 1] * tx) * (1 - ty) +
            (r[a + kols] * (1 - tx) + r[a + kols + 1] * tx) * ty;
          const sx = Math.min(breed - 1, Math.max(0, Math.round(x + meng(rx))));
          const sy = Math.min(hoog - 1, Math.max(0, Math.round(y + meng(ry))));
          const van = (sy * breed + sx) * 4;
          const naar = (y * breed + x) * 4;
          nieuw.data[naar] = pixels[van];
          nieuw.data[naar + 1] = pixels[van + 1];
          nieuw.data[naar + 2] = pixels[van + 2];
          nieuw.data[naar + 3] = pixels[van + 3];
        }
      }
      uctx.putImageData(nieuw, 0, 0);
      houder.appendChild(uit);
    }
  };
  beeld.src = "assets/start-achtergrond.png";
}

kookAchtergrond();

let rand = 1;
setInterval(() => {
  rand = (rand % 3) + 1;
  document.body.dataset.rand = rand;
}, 120);

toonStap();

verbind();
requestAnimationFrame(leef);
