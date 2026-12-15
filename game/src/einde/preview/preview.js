// Preview van het einde: dezelfde onderdelen als in het spel (src/einde, src/wereld/scorebord.js), met een tijdlijn.
import { maakEinde } from "../einde.js";
import { EINDE } from "../instellingen.js";
import { deel, zacht } from "../beweging.js";
import { maakScorebord } from "../../wereld/scorebord.js";
import { maakRig } from "../../onboarding/rig.js";

const $ = (id) => document.getElementById(id);
const STAND_IN = "/Ipad/assets/start-krabbel.png";
const TINTEN = [0, 140, 90, 250, 190, 40, 300, 215, 120, 60];
const krabbel = (i) => ({ png: STAND_IN, heel: true, filter: i ? `hue-rotate(${TINTEN[i % 10]}deg) saturate(1.3)` : "" });

const inst = { ...EINDE };
const keuze = { spelers: "alleen", resultaat: "record", bord: "vol", tv: "einde" };

const KEUZES = [
  ["spelers", "Wie speelde er?", { alleen: "Alleen", duo: "Met twee" }],
  ["resultaat", "Hun resultaat", { record: "Record", derde: "Plaats 3", ver: "Plaats 14", geen: "Geen tijd" }],
  ["bord", "Het scorebord", { vol: "Vol", weinig: "Nog 2 scores", leeg: "Eerste van de dag" }],
  ["tv", "Tweede scherm", { einde: "Volgt het einde", wachten: "Wachten", krabbelland: "Puntje vertelt", zwart: "Tijdens het spel" }],
];
const TIMING = [
  ["feest", "Confetti en Puntje", 0, 4],
  ["tijd", "Tijd begint te tellen", 0.5, 8],
  ["tel", "Hoe lang het telt", 0.3, 5],
  ["plaats", "Kroon met hun plaats", 1, 12],
  ["wijs", "Puntje wijst, tweede scherm gaat aan", 2, 16],
  ["bord", "Scorebord schuift binnen", 3, 20],
  ["terug", "Groot scherm terug naar wachten", 5, 22],
  ["tvKlaar", "Tweede scherm terug naar gewoon", 8, 30],
];
const UITZICHT = [
  ["donker", "Achtergrond donkerder", 0, 90, "%"],
  ["confetti", "Hoeveel confetti", 0, 250, "%"],
  ["kaart", "Grootte van de tijd", 50, 140, "%"],
  ["puntje", "Grootte van Puntje", 50, 150, "%"],
  ["krabbel", "Hun Krabbel op het tweede scherm", 80, 300, "%"],
  ["bordmaat", "Grootte van het scorebord", 60, 125, "%"],
  ["rijen", "Aantal rijen", 3, 10, ""],
];
const KANTEN = [
  ["kant", "Waar staat het tweede scherm?", { links: "Links", rechts: "Rechts" }],
  ["bordkant", "Waar staat het scorebord?", { links: "Links", midden: "Midden", rechts: "Rechts" }],
];
const FASES = [
  ["Door de deur", () => 0],
  ["Feest", () => inst.feest + 0.7],
  ["Tijd telt", () => inst.tijd + inst.tel * 0.5],
  ["Plaats", () => inst.plaats + 0.8],
  ["Kijk daar", () => inst.wijs + 1.2],
  ["Scorebord", () => inst.bord + 1.5],
  ["Weer wachten", () => inst.tvKlaar + 1],
];

const groot = maakEinde($("einde"));
const rig = maakRig(groot.puntje, { grootte: 1 });
const bord = maakScorebord($("bord"));

// de bewoners van Krabbelland, plus de Krabbel(s) die net door de deur gingen
const PLEKKEN = [[640, 442], [300, 799], [470, 799], [960, 799], [1190, 799], [1420, 799], [1380, 559], [1730, 799]];
const bewoners = PLEKKEN.map(([x, y], i) => maakKrabbel(krabbel(i + 1), x, y));
const nieuw = [0, 1].map((i) => maakKrabbel(krabbel(i * 5), 150, 442));
function maakKrabbel(k, x, y) {
  const beeld = new Image();
  beeld.className = "krabbel";
  beeld.src = k.png;
  beeld.style.filter = k.filter;
  $("wereld").append(beeld);
  return { beeld, x, y };
}
function zet(k, x, y, hoogte, draai = 0) {
  Object.assign(k.beeld.style, { height: `${hoogte / 10.8}%`, left: `${x / 19.2}%`, top: `${(y - hoogte) / 10.8}%`, transform: `translateX(-50%) rotate(${draai}deg)` });
}
document.querySelectorAll("#wereld .lijn").forEach((b) => {
  const pas = () => { b.style.width = `${b.naturalWidth / 19.2}%`; };
  if (b.complete) pas(); else b.onload = pas;
});

const TIJDEN = [63000, 71000, 78000, 84000, 92000, 99000, 107000, 115000, 126000, 140000];
function situatie() {
  const eigen = keuze.spelers === "duo" ? [krabbel(0), krabbel(5)] : [krabbel(0)];
  const anderen = TIJDEN.slice(0, { vol: 10, weinig: 2, leeg: 0 }[keuze.bord]).map((tijd, i) => ({
    id: `a${i}`, tijd, krabbels: i % 3 === 1 ? [krabbel(i + 1), krabbel(i + 3)] : [krabbel(i + 1)],
  }));
  const tijd = { record: 58000, derde: 74000, ver: 161000, geen: null }[keuze.resultaat];
  if (!tijd) return { tijd: null, plaats: null, record: false, top: anderen, laatste: null };
  const hun = { id: "hun", tijd, krabbels: eigen };
  const alle = [...anderen, hun].sort((a, b) => a.tijd - b.tijd);
  const plaats = keuze.resultaat === "ver" && keuze.bord === "vol" ? 14 : alle.indexOf(hun) + 1;
  return { tijd, plaats, record: plaats === 1, top: alle.slice(0, 10), laatste: { ...hun, plaats } };
}

let nu = situatie();
let gevuld = "";
function vulBord(hun) {
  const sleutel = JSON.stringify([keuze, inst.rijen, hun]);
  if (sleutel === gevuld) return;
  gevuld = sleutel;
  bord.vul(nu, { hun, rijen: inst.rijen });
}

// wat Puntje zegt, met de echte duur van de opnames (f1, antwoord van de Krabbel, f2)
function zin(t) {
  const z = t - inst.feest;
  if (z >= 0 && z < 0.9) return "Wauuuw!";
  if (z >= 1.15 && z < 3.3) return keuze.spelers === "duo" ? "Goed gedaan, het is jullie gelukt!" : "Goed gedaan, het is je gelukt!";
  if (t >= inst.wijs && t < inst.wijs + 2.4) return keuze.spelers === "duo" ? "Kijk! Daar zijn jullie Krabbels! (nog op te nemen)" : "Kijk! Daar is je Krabbel! (nog op te nemen)";
  return "";
}

function teken(t, klok) {
  groot.toon(t, nu, inst);
  rig.houding(t < inst.feest ? "rust" : groot.houding(t, inst));
  $("wachtbeeld").style.opacity = deel(t, inst.terug, 0.4);

  // tweede scherm: zwart tijdens het spel, licht op als Puntje wijst
  const volgt = keuze.tv === "einde";
  const feest = volgt && t < inst.tvKlaar;
  $("zwart").style.opacity = volgt ? 1 - deel(t, inst.wijs, 0.6) : keuze.tv === "zwart" ? 1 : 0;
  const binnen = { einde: deel(t, inst.bord, 0.8), wachten: 1, krabbelland: 0, zwart: 0 }[keuze.tv];
  vulBord(feest);
  bord.toon(binnen, klok, inst);

  const uit = t - inst.wijs - 0.7;
  bewoners.forEach((k, i) => {
    const juich = volgt && uit > 1.5 && uit < 5;
    const hop = juich ? Math.abs(Math.sin((klok + i) * 7)) * 26 : 0;
    zet(k, k.x + Math.sin(klok * 0.4 + i) * 22, k.y - hop, 120, Math.sin(klok * 3 + i) * 1.5);
  });
  nieuw.forEach((k, i) => {
    const er = volgt && uit - i * 0.5 > 0 && (i === 0 || keuze.spelers === "duo");
    k.beeld.style.display = er ? "" : "none";
    if (!er) return;
    const stap = deel(uit - i * 0.5, 0, 2.4);
    const klein = zacht(deel(t, inst.tvKlaar - 0.5, 1));
    const groei = 120 * (1 + ((inst.krabbel / 100 - 1) * zacht(stap)) * (1 - klein));
    const hop = stap >= 1 && t < inst.tvKlaar ? Math.abs(Math.sin(klok * 6 + i)) * 40 : 0;
    zet(k, 150 + stap * (330 - i * 170), 442 - hop, groei, stap < 1 ? Math.sin(klok * 12) * 5 : 0);
    k.beeld.style.opacity = deel(uit - i * 0.5, 0, 0.4);
  });

  $("klok").value = `${t.toFixed(1).replace(".", ",")} s`;
  const tekst = zin(t);
  $("zegt").value = tekst ? `Puntje: ${tekst}` : "";
  document.querySelectorAll("#fases button").forEach((b, i) => {
    const start = [0, inst.feest, inst.tijd, inst.plaats, inst.wijs, inst.bord, inst.tvKlaar];
    b.classList.toggle("aan", t >= start[i] && (i === 6 || t < start[i + 1]));
  });
}

let t = 0;
let speelt = false;
let vorige = performance.now();
const einde = () => inst.tvKlaar + 2.5;
function speel(aan) {
  speelt = aan;
  $("speel").textContent = aan ? "Pauze" : "Speel af";
}
function lus(ms) {
  if (speelt) {
    t += (ms - vorige) / 1000;
    if (t >= einde()) { t = einde(); speel(false); }
    $("t").value = t;
  }
  vorige = ms;
  // stilgezet beweegt alles rustig door, zodat je een moment goed kan bekijken
  teken(t, ms / 1000);
  requestAnimationFrame(lus);
}

function knoppen(vak, lijst, doel) {
  lijst.forEach(([id, naam, opties]) => {
    const div = document.createElement("div");
    div.className = "keuze";
    div.innerHTML = `<p>${naam}</p><div class="rij">${Object.entries(opties).map(([w, n]) => `<button data-id="${id}" data-w="${w}">${n}</button>`).join("")}</div>`;
    div.addEventListener("click", (e) => {
      const w = e.target.dataset.w;
      if (!w) return;
      doel[id] = w;
      ververs();
    });
    $(vak).append(div);
  });
}
function schuivers(vak, lijst, stap) {
  lijst.forEach(([id, naam, min, max, eenheid = "s"]) => {
    const label = document.createElement("label");
    label.innerHTML = `${naam}<span id="w-${id}"></span><input type="range" id="s-${id}" min="${min}" max="${max}" step="${id === "rijen" ? 1 : stap}" />`;
    label.querySelector("input").addEventListener("input", (e) => {
      inst[id] = Number(e.target.value);
      ververs();
    });
    label.dataset.eenheid = eenheid;
    $(vak).append(label);
  });
}
function ververs() {
  nu = situatie();
  [...TIMING, ...UITZICHT].forEach(([id, , , , e = "s"]) => {
    $(`s-${id}`).value = inst[id];
    $(`w-${id}`).textContent = `${String(inst[id]).replace(".", ",")} ${e}`;
  });
  document.querySelectorAll("button[data-id]").forEach((b) => {
    const aan = (b.dataset.id in keuze ? keuze : inst)[b.dataset.id] === b.dataset.w;
    b.classList.toggle("aan", aan);
    b.setAttribute("aria-pressed", aan);
  });
  $("t").max = einde();
  const nota = $("nota").value.trim();
  $("uit").value = `Eindscherm: ${Object.entries(inst).map(([k, v]) => `${k} ${v}`).join(", ")}${nota ? `\nOpmerkingen: ${nota}` : ""}`;
}

knoppen("situatie", KEUZES, keuze);
schuivers("timing", TIMING, 0.1);
schuivers("uitzicht", UITZICHT, 5);
knoppen("uitzicht", KANTEN, inst);
FASES.forEach(([naam, wanneer]) => {
  const b = document.createElement("button");
  b.textContent = naam;
  b.onclick = () => { speel(false); keuze.tv = "einde"; t = wanneer(); $("t").value = t; ververs(); };
  $("fases").append(b);
});
$("speel").onclick = () => {
  if (!speelt && t >= einde() - 0.05) t = 0;
  if (!speelt) { keuze.tv = "einde"; ververs(); }
  speel(!speelt);
};
$("t").oninput = () => { speel(false); t = Number($("t").value); };
$("nota").oninput = ververs;
$("terug").onclick = () => { Object.assign(inst, EINDE); ververs(); };
$("kopieer").onclick = async () => {
  ververs();
  $("uit").select();
  try { await navigator.clipboard.writeText($("uit").value); } catch { document.execCommand("copy"); }
  $("kopieer").textContent = "Gekopieerd!";
  setTimeout(() => { $("kopieer").textContent = "Kopieer voor Claude"; }, 1500);
};
ververs();
window.eindPreview = { ga: (s) => { speel(false); t = s; $("t").value = s; }, keuze, inst, ververs };
requestAnimationFrame(lus);
