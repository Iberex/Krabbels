const speler = Number(new URLSearchParams(location.search).get("speler") ?? 1);
let socket = null;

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
}

function stuur(bericht) {
  if (socket.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(bericht));
  return true;
}

function zetStatus() {
  const verbonden = socket.readyState === WebSocket.OPEN;
  document.getElementById("status").textContent =
    `iPad ${speler}: ${verbonden ? "verbonden" : "niet verbonden"}`;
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
const HEUP = 480;
const HANDPALM = 60;

let stap = 0;
let kleur = "#222222";
let benen = "kort";
let items = [];
let huidige = null;
let vinger = null;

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

function tekenItems(ctx) {
  items.forEach((item) => {
    if (item.soort === "lijn") tekenLijn(ctx, item);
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
  if (huidige) return;
  if (event.pointerType === "touch" && event.width > HANDPALM) return;
  if (stap === 1) {
    huidige = { soort: "lijn", kleur, punten: [punt(event)] };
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

toonStap();

verbind();
