// Preview van de tekstballonnen: dezelfde tekencode als in het spel (animaties.js, ballon.js), met schuivers.
import { BALLON } from "../instellingen.js";
import { tekenVoordoen, BREED, HOOG } from "../ballon.js";
import { figuurKlaar } from "../figuur.js";
import { GEBAAR } from "../../beweging/gebaren.js";
import { maakRig } from "../../onboarding/rig.js";

const $ = (id) => document.getElementById(id);
const SCHERPTE = 4;
const PUNTJE_ONDER = 68;
const START = { ...BALLON, wacht: GEBAAR.ballonTijd / 1000 };
const inst = { ...START };

const VASTHOUDEN = [
  ["houding", "Na het voordoen", { blijft: "Blijft staan", herhaalt: "Herhaalt" }],
  ["houdTijd", "Hoe lang aanhouden (bij herhalen)", 0.5, 8, 0.1, "s"],
  ["houdRust", "Pauze ertussen (bij herhalen)", 0, 4, 0.1, "s"],
];
const WIJD = [
  ["wijdDuur", "Traagheid van de beweging", 1, 7, 0.1, "s"],
  ["wijdHoek", "Armen hoger of lager", -35, 50, 1, "°"],
  ["wijdElleboog", "Ellebogen plooien", -60, 60, 1, "°"],
  ["wijdBenen", "Benen open", 0, 35, 1, "°"],
  ...VASTHOUDEN,
];
const gat = (van, naar) => ({ soort: "gat", links: 0, rechts: 120, van, naar });
const BEWEGINGEN = [
  { naam: "Armen wijd", obstakel: gat(300, 300), puntje: "armen-wijd", schuivers: WIJD },
  { naam: "Armen schuin", obstakel: gat(350, 300), puntje: "armen-wijd", schuivers: WIJD },
  {
    naam: "Armen omhoog", obstakel: { soort: "ladder" }, puntje: "armen-omhoog",
    schuivers: [
      ["opDuur", "Traagheid van de beweging", 1, 7, 0.1, "s"],
      ["opHoek", "Hoe hoog de armen", 20, 90, 1, "°"],
      ["opElleboog", "Ellebogen plooien", -30, 70, 1, "°"],
      ...VASTHOUDEN,
    ],
  },
  {
    naam: "Springen", obstakel: { soort: "muur" }, puntje: "springen",
    schuivers: [
      ["springDuur", "Traagheid van de sprong", 1, 6, 0.1, "s"],
      ["springRust", "Pauze tussen twee sprongen", 0, 5, 0.1, "s"],
      ["springHoogte", "Hoe hoog", 30, 260, 5, ""],
      ["springDiep", "Hoe diep door de knieën", 0, 180, 5, "%"],
      ["springArmen", "Armen in de lucht", -40, 85, 1, "°"],
    ],
  },
  {
    naam: "Bukken", obstakel: { soort: "plafond" }, puntje: "bukken",
    schuivers: [
      ["bukDuur", "Traagheid van de beweging", 1, 7, 0.1, "s"],
      ["bukHoud", "Hoe lang gebukt blijven", 0.2, 8, 0.1, "s"],
      ["bukRust", "Pauze ertussen", 0, 5, 0.1, "s"],
      ["bukDiep", "Hoe diep", 30, 120, 5, "%"],
      ["bukArmen", "Armen omlaag", -40, 80, 1, "°"],
      ["balk", "Balk boven het hoofd", { ja: "Tonen", nee: "Weglaten" }],
      ["balkHoogte", "Hoogte van de balk", 380, 760, 5, ""],
    ],
  },
  {
    naam: "Samen", obstakel: { soort: "samenbrug" }, puntje: "armen-wijd",
    schuivers: [
      ["duoFiguur", "Grootte van de figuurtjes", 50, 150, 1, "%"],
      ["duoAfstand", "Afstand tussen de twee", 100, 320, 2, ""],
      ...WIJD,
    ],
  },
];
const ALGEMEEN = [
  ["wacht", "Ballon komt na", 0, 10, 0.1, "s"],
  ["ballon", "Grootte van de ballon", 60, 180, 5, "%"],
  ["figuur", "Grootte van het figuurtje", 50, 140, 1, "%"],
  ["rustArmen", "Armen omlaag bij het begin", 20, 88, 1, "°"],
  ["adem", "Zacht bewegen tijdens het aanhouden", 0, 400, 10, "%"],
  ["beelden", "Beelden per seconde (laag = hakkelig als papier)", 4, 60, 1, ""],
];
const NAMEN = new Map([...ALGEMEEN, ...BEWEGINGEN.flatMap((b) => b.schuivers)].map((s) => [s[0], s]));

let gekozen = 0;
let t = 0;
let speelt = true;
let tempo = 1;
let vorige = performance.now();

function maakBeeld(vak, beweging) {
  const plek = document.createElement("div");
  plek.className = "plek";
  plek.innerHTML = `<div class="ballon"><canvas width="${BREED * SCHERPTE}" height="${HOOG * SCHERPTE}"></canvas></div><div class="puntje"></div>`;
  const naam = document.createElement("b");
  vak.append(plek, naam);
  const beeld = { vak, plek, naam, ballon: plek.firstChild, doek: plek.querySelector("canvas"), rig: maakRig(plek.querySelector(".puntje")), stap: null };
  zetBeweging(beeld, beweging);
  return beeld;
}
function zetBeweging(beeld, beweging) {
  beeld.beweging = beweging;
  beeld.naam.textContent = beweging.naam;
  beeld.rig.houding(beweging.puntje);
  beeld.stap = null;
}

// Puntje staat onderaan, de punt van de ballon hangt erboven zoals in het spel
function plaats(beeld) {
  const { clientWidth: b, clientHeight: h } = beeld.vak;
  const groot = beeld === hoofd;
  // de kleine kaarten tonen de beweging, enkel het grote beeld toont ook de grootte van de ballon
  const maat = groot ? inst.ballon / 100 : 1;
  const breed = 45 + 178.5 * maat;
  const schaal = groot ? Math.min(h / (94 + 178.5 * maat), b / (breed + 30)) : Math.min(b / 225, h / 285);
  beeld.plek.style.left = `${groot ? (b - breed * schaal) / 2 + 45 * schaal : b / 2 - 72 * schaal}px`;
  beeld.plek.style.top = `${h - (groot ? 14 : 30) * schaal}px`;
  beeld.plek.style.fontSize = `${schaal}px`;
  beeld.ballon.style.fontSize = `${maat}em`;
  beeld.ballon.style.top = `${-PUNTJE_ONDER / maat}em`;
}

function teken(beeld, tijd) {
  const stap = Math.floor(tijd * inst.beelden);
  if (stap === beeld.stap || !figuurKlaar()) return;
  beeld.stap = stap;
  const ctx = beeld.doek.getContext("2d");
  ctx.setTransform(SCHERPTE, 0, 0, SCHERPTE, 0, 0);
  ctx.clearRect(0, 0, BREED, HOOG);
  tekenVoordoen(ctx, beeld.beweging.obstakel, Math.max(0, stap / inst.beelden), 0, inst);
}

const hoofd = maakBeeld($("groot"), BEWEGINGEN[0]);
const kaarten = BEWEGINGEN.map((beweging, i) => {
  const knop = document.createElement("button");
  knop.className = "kaart";
  knop.setAttribute("aria-label", beweging.naam);
  knop.onclick = () => kies(i);
  $("kaarten").append(knop);
  return maakBeeld(knop, beweging);
});
const alle = [hoofd, ...kaarten];
const herteken = () => alle.forEach((b) => { b.stap = null; });

function bouw(vak, lijst) {
  vak.replaceChildren(...lijst.map(([id, naam, min, max, stap, eenheid]) => {
    if (typeof min === "object") {
      const div = document.createElement("div");
      div.className = "keuze";
      div.innerHTML = `<p>${naam}</p><div class="rij">${Object.entries(min).map(([w, n]) => `<button data-id="${id}" data-w="${w}">${n}</button>`).join("")}</div>`;
      div.onclick = (e) => {
        if (!e.target.dataset.w) return;
        inst[id] = e.target.dataset.w;
        t = 0;
        ververs();
      };
      return div;
    }
    const label = document.createElement("label");
    label.innerHTML = `${naam}<span></span><input type="range" data-id="${id}" data-eenheid="${eenheid}" min="${min}" max="${max}" step="${stap}" />`;
    label.querySelector("input").oninput = (e) => {
      inst[id] = Number(e.target.value);
      ververs();
    };
    return label;
  }));
}

const anders = () => Object.keys(START).filter((id) => inst[id] !== START[id]);

function ververs() {
  document.querySelectorAll("input[data-id]").forEach((s) => {
    const { id, eenheid } = s.dataset;
    s.value = inst[id];
    s.parentElement.querySelector("span").textContent = `${String(inst[id]).replace(".", ",")} ${eenheid}`;
    s.parentElement.classList.toggle("anders", inst[id] !== START[id]);
  });
  document.querySelectorAll("button[data-id]").forEach((b) => {
    const aan = inst[b.dataset.id] === b.dataset.w;
    b.classList.toggle("aan", aan);
    b.setAttribute("aria-pressed", aan);
  });
  kaarten.forEach((k, i) => {
    k.vak.classList.toggle("aan", i === gekozen);
    k.vak.setAttribute("aria-pressed", i === gekozen);
  });
  const lijst = anders().map((id) => `${id} ${inst[id]} (was ${START[id]}; ${NAMEN.get(id)[1].toLowerCase()})`);
  const nota = $("nota").value.trim();
  $("uit").value = `Tekstballonnen:\n${lijst.join("\n") || "alles blijft zoals het is"}${nota ? `\nOpmerkingen: ${nota}` : ""}`;
  herteken();
}

function kies(i) {
  gekozen = i;
  t = inst.wacht;
  zetBeweging(hoofd, BEWEGINGEN[i]);
  $("eigen").querySelector("legend").textContent = BEWEGINGEN[i].naam;
  bouw($("eigen").querySelector("div"), BEWEGINGEN[i].schuivers);
  ververs();
}

function speel(aan) {
  speelt = aan;
  $("speel").textContent = aan ? "Pauze" : "Speel af";
}

// t = 0: het kind komt bij het obstakel. Na "wacht" verschijnt de ballon en begint het voordoen.
function lus(ms) {
  if (speelt) t += (Math.min(ms - vorige, 100) / 1000) * tempo;
  vorige = ms;
  const max = Math.ceil(inst.wacht + 14);
  if (t > max) t = 0;
  $("t").max = max;
  $("t").value = t;
  const sinds = t - inst.wacht;
  $("klok").value = sinds < 0 ? `ballon komt over ${(-sinds).toFixed(1).replace(".", ",")} s` : `${sinds.toFixed(1).replace(".", ",")} s in beeld`;
  hoofd.ballon.style.opacity = sinds < 0 ? 0 : 1;
  alle.forEach((b) => {
    plaats(b);
    teken(b, b === hoofd ? Math.max(0, sinds) : Math.max(0, t));
  });
  requestAnimationFrame(lus);
}

bouw($("algemeen").querySelector("div"), ALGEMEEN);
$("speel").onclick = () => speel(!speelt);
$("begin").onclick = () => { t = 0; speel(true); };
$("traag").onclick = () => {
  tempo = tempo === 1 ? 0.5 : 1;
  $("traag").classList.toggle("aan", tempo !== 1);
  $("traag").setAttribute("aria-pressed", tempo !== 1);
};
$("t").oninput = () => { speel(false); t = Number($("t").value); };
$("nota").oninput = ververs;
$("terug").onclick = () => { Object.assign(inst, START); ververs(); };
$("kopieer").onclick = async () => {
  ververs();
  $("uit").select();
  try { await navigator.clipboard.writeText($("uit").value); } catch { document.execCommand("copy"); }
  $("kopieer").textContent = "Gekopieerd!";
  setTimeout(() => { $("kopieer").textContent = "Kopieer voor Claude"; }, 1500);
};
kies(0);
requestAnimationFrame(lus);
