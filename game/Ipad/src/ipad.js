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
const BENEN = {
  kort: { lengte: 50, heupen: [-45, 45], voet: 20, knie: false, poot: 0 },
  lang: { lengte: 130, heupen: [-38, 38], voet: 30, knie: true, poot: 0 },
  poten: { lengte: 30, heupen: [-80, -30, 30, 80], voet: 0, knie: false, poot: 8 },
};
const EENHEID = 150;
const ROND = Math.PI * 2;

function oogbol(ctx, rx, ry, pupil, kijkY = 0) {
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, ROND);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, kijkY, pupil, 0, ROND);
  ctx.fillStyle = "#222222";
  ctx.fill();
}

const STICKERS = {
  oog_rond: {
    maat: 0.15,
    teken: (ctx) => oogbol(ctx, 0.14, 0.14, 0.055),
  },
  oog_slaperig: {
    maat: 0.17,
    teken: (ctx) => {
      oogbol(ctx, 0.16, 0.16, 0.05, 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, 0.16, Math.PI, ROND);
      ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();
    },
  },
  oog_boos: {
    maat: 0.3,
    teken: (ctx, zijde) => {
      oogbol(ctx, 0.14, 0.14, 0.055);
      ctx.lineWidth *= 1.6;
      ctx.beginPath();
      ctx.moveTo(-zijde * 0.2, -0.1);
      ctx.lineTo(zijde * 0.2, -0.27);
      ctx.stroke();
    },
  },
  oog_groot: {
    maat: 0.26,
    teken: (ctx) => {
      oogbol(ctx, 0.25, 0.25, 0.11);
      ctx.beginPath();
      ctx.arc(-0.04, -0.04, 0.03, 0, ROND);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    },
  },
  oog_cycloop: {
    maat: 0.37,
    teken: (ctx) => {
      oogbol(ctx, 0.36, 0.22, 0.11);
      ctx.beginPath();
      [-0.16, 0, 0.16].forEach((x) => {
        const y = -0.22 * Math.sqrt(1 - (x / 0.36) ** 2);
        ctx.moveTo(x, y);
        ctx.lineTo(x * 1.3, y - 0.1);
      });
      ctx.stroke();
    },
  },
  mond_lach: {
    maat: 0.3,
    teken: (ctx) => {
      ctx.beginPath();
      ctx.arc(0, -0.12, 0.3, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    },
  },
  mond_tanden: {
    maat: 0.35,
    teken: (ctx) => {
      ctx.beginPath();
      ctx.moveTo(-0.34, -0.12);
      ctx.lineTo(0.34, -0.12);
      ctx.ellipse(0, -0.12, 0.34, 0.34, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = "#222222";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(-0.24, -0.12, 0.48, 0.13);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      [-0.08, 0.08].forEach((x) => {
        ctx.moveTo(x, -0.12);
        ctx.lineTo(x, 0.01);
      });
      ctx.stroke();
    },
  },
  mond_o: {
    maat: 0.25,
    teken: (ctx) => {
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.2, 0.24, 0, 0, ROND);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0.01, 0.1, 0.13, 0, 0, ROND);
      ctx.fillStyle = "#222222";
      ctx.fill();
    },
  },
  extra_hoed: {
    maat: 0.5,
    teken: (ctx) => {
      ctx.beginPath();
      ctx.rect(-0.28, -0.42, 0.56, 0.42);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.5, 0);
      ctx.lineTo(0.5, 0);
      ctx.moveTo(-0.28, -0.12);
      ctx.lineTo(0.28, -0.12);
      ctx.stroke();
    },
  },
  extra_strik: {
    maat: 0.35,
    teken: (ctx) => {
      [-1, 1].forEach((kant) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(kant * 0.34, -0.2);
        ctx.lineTo(kant * 0.34, 0.2);
        ctx.closePath();
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.arc(0, 0, 0.07, 0, ROND);
      ctx.fillStyle = "#222222";
      ctx.fill();
    },
  },
  extra_antenne: {
    maat: 0.4,
    teken: (ctx) => {
      [-1, 1].forEach((kant) => {
        ctx.beginPath();
        ctx.moveTo(kant * 0.08, 0.25);
        ctx.quadraticCurveTo(kant * 0.1, -0.1, kant * 0.3, -0.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(kant * 0.3, -0.25, 0.07, 0, ROND);
        ctx.fillStyle = "#222222";
        ctx.fill();
      });
    },
  },
  extra_staart: {
    maat: 0.4,
    teken: (ctx) => {
      ctx.beginPath();
      ctx.moveTo(-0.3, 0.15);
      ctx.bezierCurveTo(0, 0.25, 0.35, 0.05, 0.25, -0.2);
      ctx.bezierCurveTo(0.18, -0.38, -0.08, -0.3, 0, -0.14);
      ctx.bezierCurveTo(0.04, -0.06, 0.14, -0.1, 0.12, -0.17);
      ctx.stroke();
    },
  },
  armen_kort: {
    maat: 1.45,
    teken: (ctx) => {
      [-1, 1].forEach((kant) => {
        ctx.beginPath();
        ctx.moveTo(kant, 0.05);
        ctx.lineTo(kant * 1.35, 0.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(kant * 1.35, 0.4, 0.06, 0, ROND);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.stroke();
      });
    },
  },
  armen_lang: {
    maat: 1.55,
    teken: (ctx) => {
      [-1, 1].forEach((kant) => {
        ctx.beginPath();
        ctx.moveTo(kant, 0);
        ctx.lineTo(kant * 1.4, 0.35);
        ctx.lineTo(kant * 1.45, 0.9);
        ctx.stroke();
        ctx.beginPath();
        [-0.08, 0, 0.08].forEach((vinger) => {
          ctx.moveTo(kant * 1.45, 0.9);
          ctx.lineTo(kant * 1.45 + vinger, 1);
        });
        ctx.stroke();
      });
    },
  },
};
const HEUP = 440;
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

function tekenItems(ctx) {
  items.forEach((item) => {
    if (item.soort === "lijn") tekenLijn(ctx, item);
    if (item.soort === "sticker") tekenSticker(ctx, item);
  });
}

function tekenBenen() {
  const soort = BENEN[benen];
  context.strokeStyle = "#999999";
  context.lineWidth = 6;
  context.setLineDash([12, 10]);
  context.beginPath();
  context.moveTo(0, HEUP);
  context.lineTo(GROOTTE, HEUP);
  context.stroke();
  context.setLineDash([]);

  context.strokeStyle = "#222222";
  context.fillStyle = "#ffffff";
  context.lineWidth = DIKTE;
  context.lineCap = "round";
  context.lineJoin = "round";
  soort.heupen.forEach((kant) => {
    const x = GROOTTE / 2 + kant;
    const y = HEUP + soort.lengte;
    context.beginPath();
    context.moveTo(x, HEUP);
    if (soort.knie) context.lineTo(x + 10, HEUP + soort.lengte / 2);
    context.lineTo(x, y);
    if (soort.voet) context.lineTo(x + soort.voet, y);
    context.stroke();
    if (soort.poot) {
      context.beginPath();
      context.arc(x, y, soort.poot, 0, Math.PI * 2);
      context.fill();
      context.stroke();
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
    heup: [GROOTTE / 2 - links, HEUP - boven],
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
    ...maakPng(),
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
