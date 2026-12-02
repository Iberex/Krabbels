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
      if (!bezig && wachtend) verstuurWachtend();
    }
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
const DIKTE = 8;
const BENEN = { kort: 40, lang: 90, poten: 40 };
const STICKER = 30;
const HEUP = 480;
const HANDPALM = 60;
const STIL = 60000;

let stap = 0;
let kleur = "#222222";
let benen = "kort";
let sticker = "oog";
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
function tekenSticker(ctx, item) {
  const [x, y] = item.punt;
  ctx.strokeStyle = "#222222";
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (item.sticker === "oog") {
    ctx.fillStyle = "#ffffff";
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#222222";
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  if (item.sticker === "mond") {
    ctx.arc(x, y - 20, 30, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
  if (item.sticker === "ster") {
    for (let i = 0; i < 10; i++) {
      const straal = i % 2 === 0 ? 26 : 11;
      const hoek = (i * Math.PI) / 5 - Math.PI / 2;
      ctx.lineTo(x + Math.cos(hoek) * straal, y + Math.sin(hoek) * straal);
    }
    ctx.closePath();
    ctx.fillStyle = "#f6c90e";
    ctx.fill();
    ctx.stroke();
  }
}

function tekenItems(ctx) {
  items.forEach((item) => {
    if (item.soort === "lijn") tekenLijn(ctx, item);
    if (item.soort === "sticker") tekenSticker(ctx, item);
  });
}

function tekenBenen() {
  const lengte = BENEN[benen];
  context.strokeStyle = "#999999";
  context.lineWidth = 6;
  context.setLineDash([12, 10]);
  context.beginPath();
  context.moveTo(0, HEUP);
  context.lineTo(GROOTTE, HEUP);
  context.stroke();
  context.setLineDash([]);

  context.strokeStyle = "#222222";
  context.fillStyle = "#222222";
  [-30, 30].forEach((kant) => {
    context.beginPath();
    context.moveTo(300 + kant, HEUP);
    context.lineTo(300 + kant, HEUP + lengte);
    context.stroke();
    if (benen === "poten") {
      context.beginPath();
      context.arc(300 + kant, HEUP + lengte, 14, 0, Math.PI * 2);
      context.fill();
    }
  });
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
  items.forEach((item) => {
    const punten = item.soort === "lijn" ? item.punten : [item.punt];
    const marge = item.soort === "lijn" ? DIKTE * 3 : STICKER;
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
  return uit.toDataURL("image/png");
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
  if (event.pointerId === vinger) huidige = null;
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
    markeer(knop);
  });
});
function melding(tekst) {
  document.getElementById("melding").textContent = tekst;
}

function naarStart(tekst) {
  clearTimeout(stilTimer);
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

function laatWachten(tekening) {
  wachtend = tekening;
  clearTimeout(stilTimer);
  document.querySelector("footer").hidden = true;
  document.getElementById("titel").textContent = "Je Krabbel wacht";
  melding("Het spel is nog bezig. Je Krabbel vertrekt vanzelf.");
}

function verstuurWachtend() {
  if (!stuur(wachtend)) return;
  wachtend = null;
  document.querySelector("footer").hidden = false;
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
    png: maakPng(),
    lijnen: items.filter((item) => item.soort === "lijn"),
    stickers: items.filter((item) => item.soort === "sticker"),
    benen,
  };
  if (bezig) {
    laatWachten(tekening);
    return;
  }
  if (!stuur(tekening)) {
    melding("Niet verbonden. Probeer opnieuw.");
    return;
  }
  stopMelden();
  naarStart("Verstuurd! Kijk naar het grote scherm.");
});

toonStap();

verbind();
