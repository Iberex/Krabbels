import {
  naarBeeld,
  naarScherm,
  schermAfstand,
  vormOnder,
  voegToeAanPad,
  kopie,
  legeDiepte,
  kopieDiepte,
  netteDiepte,
  orden,
  meter,
  dieptebereik,
  dichtsteBij,
} from "./teken.js";

const BRUG = "ws://localhost:8765";
const OPNIEUW = 2000;
const MELDING_DUUR = 6000;
const BEELD_VERHOUDING = 16 / 9;
const SLEEP_DREMPEL = 8;
const PAD_AFSTAND = 6;
const SLUIT_AFSTAND = 14;
const GUM_MARGE = 12;
const MAX_STAPPEN = 50;
const KLEUREN = ["#ff8c00", "#50dc50"];
const SNAP = 28;
const MEET_WACHT = 4000;
const KANT = { voor: 0, achter: 1 };
const KANT_NAAM = ["voor", "achter"];
const DONKER = "rgba(15, 18, 30, 0.6)";
const MIN_MM = 300; // zelfde grenzen als femto/kalibratie.py
const MAX_MM = 10000;
const STAP_MM = 50;

const processen = await window.launcher.processen();
const brugKan = processen.find((proces) => proces.id === "femto")?.kan ?? false;

const weergave = document.getElementById("kalibratie");
const midden = document.getElementById("kal-midden");
const doek = document.getElementById("kal-doek");
const beeld = document.getElementById("kal-kleur");
const teken = document.getElementById("kal-teken");
const pen = teken.getContext("2d");
const leeg = document.getElementById("kal-leeg");
const brugKnop = document.getElementById("kal-brug");
const opslaan = document.getElementById("kal-opslaan");
const melding = document.getElementById("kal-melding");

let socket = null;
let opnieuw = null;
let brugStand = "uit";
let meldingKlok = null;

let vormen = [[], []];
let diepte = legeDiepte();
let mensen = [];
let metingNummer = 0;
let bewaard = null;
let verwacht = null;
let open = null;
let speler = 0;
let gereedschap = "pen";
let stappen = [];
let muis = null;
let slepen = null;

function zichtbaar() {
  return !weergave.hidden;
}

// ---------- verbinding met de brug ----------

function toonWeergave(naam) {
  document.querySelectorAll("[data-weergave]").forEach((knop) => {
    knop.setAttribute("aria-pressed", knop.dataset.weergave === naam);
  });
  document.getElementById("console").hidden = naam !== "console";
  weergave.hidden = naam !== "kalibratie";
  if (zichtbaar()) {
    pasGrootteAan();
    verbind();
  } else {
    verbreek();
  }
}

function verbind() {
  clearTimeout(opnieuw);
  if (socket) return;
  socket = new WebSocket(BRUG);

  socket.addEventListener("open", () => {
    stuur({ actie: "volg" });
    toonVerbinding();
  });

  socket.addEventListener("close", () => {
    socket = null;
    toonVerbinding();
    if (zichtbaar()) opnieuw = setTimeout(verbind, OPNIEUW);
  });

  socket.addEventListener("message", (event) => {
    const bericht = JSON.parse(event.data);
    if (bericht.type === "kalibratie") toonStand(bericht);
    if (bericht.type === "kalibratie-meting") ontvangMeting(bericht);
    if (bericht.type === "kalibratie-melding") toonMelding(bericht);
  });
}

function verbreek() {
  clearTimeout(opnieuw);
  socket?.close();
}

function verbonden() {
  return socket?.readyState === WebSocket.OPEN;
}

function stuur(bericht) {
  if (verbonden()) socket.send(JSON.stringify({ type: "kalibratie", ...bericht }));
}

function toonVerbinding() {
  let tekst = "niet verbonden";
  if (verbonden()) tekst = "verbonden";
  else if (brugStand === "aan") tekst = "start op...";
  document.getElementById("kal-verbinding").textContent = tekst;

  let uitleg = "De kalibratie toont het beeld van de Femto-brug. Start de brug om te beginnen.";
  if (brugStand === "aan") uitleg = "De brug start de camera. Dat duurt enkele seconden...";
  if (!brugKan) uitleg = "De Femto-brug draait alleen op Windows.";
  document.getElementById("kal-uitleg").textContent = uitleg;
  brugKnop.hidden = brugStand === "aan" || !brugKan;

  if (!verbonden()) {
    beeld.hidden = true;
    leeg.hidden = false;
  }
  toonBewaard();
}

function toonStand(stand) {
  if (stand.kleur) {
    beeld.src = `data:image/jpeg;base64,${stand.kleur}`;
    beeld.hidden = false;
    leeg.hidden = true;
  }

  const vanBrug = JSON.stringify({ vormen: stand.vormen, diepte: netteDiepte(stand.diepte) });
  const wachtOpOpslaan = verwacht !== null && vanBrug !== verwacht.stand && Date.now() < verwacht.tot;
  if (!wachtOpOpslaan) {
    verwacht = null;
    if (bewaard === null || !gewijzigd()) {
      const nieuw = JSON.parse(vanBrug);
      vormen = nieuw.vormen;
      diepte = nieuw.diepte;
    }
    bewaard = vanBrug;
  }
  mensen = (stand.mensen ?? []).filter((mens) => mens.z != null);
  toonBewaard();
  tekenAlles();

  stand.spelers.forEach((inBeeld, p) => {
    document.getElementById(`kal-speler-${p}`).textContent = inBeeld ? "in beeld" : "niet in beeld";
  });
  document.getElementById("kal-genegeerd").textContent = stand.genegeerd;
  toonDiepte();
  document.getElementById("kal-fps").textContent = `${stand.fps} fps`;
}

function toonMelding({ tekst, soort }) {
  melding.textContent = tekst;
  melding.dataset.soort = soort;
  melding.hidden = false;
  clearTimeout(meldingKlok);
  meldingKlok = setTimeout(() => (melding.hidden = true), MELDING_DUUR);
}

// ---------- opslaan ----------

function huidig() {
  return JSON.stringify({ vormen, diepte });
}

function aanHetMeten() {
  return diepte.some((speler) => speler.some((grens) => grens && grens.mm == null));
}

function gewijzigd() {
  return open !== null || aanHetMeten() || (bewaard !== null && huidig() !== bewaard);
}

function toonDiepte() {
  diepte.forEach((speler, p) => {
    const tekst = document.getElementById(`kal-diepte-${p}`);
    if (tekst) tekst.textContent = dieptebereik(speler);
  });
}

function toonBewaard() {
  const tekst = document.getElementById("kal-bewaard");
  if (!verbonden()) {
    tekst.textContent = "Brug niet verbonden";
    tekst.dataset.stand = "uit";
  } else if (gewijzigd()) {
    tekst.textContent = "Niet opgeslagen";
    tekst.dataset.stand = "gewijzigd";
  } else if (aanHetMeten()) {
    tekst.textContent = "Diepte meten…";
    tekst.dataset.stand = "gewijzigd";
  } else if (!vormen.some((s) => s.length > 0)) {
    tekst.textContent = "Nog niets getekend";
    tekst.dataset.stand = "leeg";
  } else {
    tekst.textContent = "Opgeslagen ✓";
    tekst.dataset.stand = "bewaard";
  }
  opslaan.disabled = !verbonden() || !gewijzigd() || aanHetMeten();
  const heeftDiepte = (p) => diepte[p].some(Boolean);
  document.getElementById("kal-terug").disabled = stappen.length === 0;
  document.getElementById("kal-wis-speler").disabled =
    vormen[speler].length === 0 && open?.speler !== speler && !heeftDiepte(speler);
  document.getElementById("kal-wis-alles").disabled =
    !vormen.some((s) => s.length > 0) && open === null && !heeftDiepte(0) && !heeftDiepte(1);
  toonDiepte();
}

function bewaar() {
  if (aanHetMeten()) return;
  sluitOpen();
  stuur({ actie: "bewaar", vormen, diepte });
  bewaard = huidig();
  verwacht = { stand: bewaard, tot: Date.now() + 3000 };
  toonBewaard();
  tekenAlles();
}

// ---------- diepte: bolletjes voor de voor- en achtergrens ----------

function zoekMeting(id) {
  for (const [p, speler] of diepte.entries()) {
    for (const [kant, grens] of speler.entries()) {
      if (grens?.meting === id) return { p, kant, grens };
    }
  }
  return null;
}

function zetGrens(punt) {
  const kant = KANT[gereedschap];
  const { breedte, hoogte } = maat();
  onthoud();
  const persoon = dichtsteBij(mensen.map((mens) => [mens.u, mens.v]), punt, breedte, hoogte, SNAP);
  if (persoon !== null) {
    // Op iemands stip geklikt: zijn voeten zijn de grens. Even precies als meten op de vloer.
    const mens = mensen[persoon];
    diepte[speler][kant] = { mm: Math.round(mens.z), punt: [mens.u, mens.v] };
    diepte[speler] = orden(diepte[speler]);
    return klaarMetWijziging();
  }
  const meting = ++metingNummer;
  diepte[speler][kant] = { mm: null, punt, meting };
  stuur({ actie: "meet", id: meting, u: punt[0], v: punt[1] });
  setTimeout(() => {
    const gevonden = zoekMeting(meting);
    if (!gevonden || gevonden.grens.mm != null) return;
    diepte[gevonden.p][gevonden.kant] = null;
    toonMelding({ tekst: "De brug antwoordt niet op de meting. Staat er iemand voor de camera, of draait de brug nog?", soort: "fout" });
    klaarMetWijziging();
  }, MEET_WACHT);
  klaarMetWijziging();
}

function ontvangMeting({ id, mm, fout }) {
  const gevonden = zoekMeting(id);
  if (!gevonden) return;
  const { p, kant, grens } = gevonden;
  if (mm == null) {
    diepte[p][kant] = null;
    toonMelding({ tekst: fout ?? "Daar kan de Femto niet meten.", soort: "fout" });
  } else {
    diepte[p][kant] = { mm, punt: grens.punt };
    diepte[p] = orden(diepte[p]);
  }
  klaarMetWijziging();
}

// Bijstellen met pijltjes of scrollwiel: zo kan een grens ook dichter dan de vloer die de Femto ziet.
function verschuifGrens(mm) {
  if (!(gereedschap in KANT)) return;
  const kant = KANT[gereedschap];
  const grens = diepte[speler][kant];
  if (grens?.mm == null) return;
  onthoud();
  diepte[speler][kant] = { ...grens, mm: Math.min(MAX_MM, Math.max(MIN_MM, grens.mm + mm)) };
  diepte[speler] = orden(diepte[speler]);
  klaarMetWijziging();
}

function gumGrens(punt) {
  const { breedte, hoogte } = maat();
  for (const [p, speler] of diepte.entries()) {
    const kant = dichtsteBij(speler.map((grens) => grens?.punt), punt, breedte, hoogte, GUM_MARGE * 1.5);
    if (kant !== null) {
      diepte[p][kant] = null;
      return true;
    }
  }
  return false;
}

// ---------- tekenen ----------

function huidigeStap() {
  return {
    vormen: kopie(vormen),
    diepte: kopieDiepte(diepte),
    open: open && { speler: open.speler, punten: open.punten.map((p) => [...p]) },
  };
}

function onthoud() {
  stappen.push(huidigeStap());
  if (stappen.length > MAX_STAPPEN) stappen.shift();
}

function terug() {
  const stap = stappen.pop();
  if (!stap) return;
  vormen = stap.vormen;
  diepte = stap.diepte;
  open = stap.open;
  klaarMetWijziging();
}

function klaarMetWijziging() {
  toonBewaard();
  tekenAlles();
}

function sluitOpen() {
  if (!open) return;
  if (open.punten.length >= 3) vormen[open.speler].push(open.punten);
  open = null;
}

function kiesSpeler(nieuw) {
  sluitOpen();
  speler = nieuw;
  document.querySelectorAll("[data-speler]").forEach((knop) => {
    knop.setAttribute("aria-pressed", Number(knop.dataset.speler) === speler);
  });
  document.getElementById("kal-wis-speler").textContent = `Wis speler ${speler + 1}`;
  klaarMetWijziging();
}

function kiesGereedschap(nieuw) {
  sluitOpen();
  gereedschap = nieuw;
  document.querySelectorAll("[data-gereedschap]").forEach((knop) => {
    knop.setAttribute("aria-pressed", knop.dataset.gereedschap === gereedschap);
  });
  teken.dataset.gereedschap = gereedschap;
  klaarMetWijziging();
}

function maat() {
  return { breedte: teken.clientWidth, hoogte: teken.clientHeight };
}

function puntVan(event) {
  return naarBeeld(event.clientX, event.clientY, teken.getBoundingClientRect());
}

function klik(punt) {
  const { breedte, hoogte } = maat();
  onthoud();
  if (open && open.speler === speler && open.punten.length >= 3) {
    const eerste = open.punten[0];
    if (schermAfstand(eerste, punt, breedte, hoogte) < SLUIT_AFSTAND) {
      sluitOpen();
      return klaarMetWijziging();
    }
  }
  if (!open || open.speler !== speler) {
    sluitOpen();
    open = { speler, punten: [] };
  }
  open.punten.push(punt);
  klaarMetWijziging();
}

function gum(punt) {
  const { breedte, hoogte } = maat();
  if (gumGrens(punt)) return true;
  if (open && open.punten.some((p) => schermAfstand(p, punt, breedte, hoogte) < GUM_MARGE)) {
    open = null;
    return true;
  }
  const raak = vormOnder(vormen, punt, breedte, hoogte, GUM_MARGE);
  if (!raak) return false;
  vormen[raak.speler].splice(raak.index, 1);
  return true;
}

teken.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || !verbonden()) return;
  teken.setPointerCapture(event.pointerId);
  const punt = puntVan(event);
  if (gereedschap in KANT) return zetGrens(punt);
  slepen = { start: [event.clientX, event.clientY], pad: [punt], gesleept: false, voor: null };
  if (gereedschap === "gum") {
    slepen.voor = huidigeStap();
    gum(punt);
    klaarMetWijziging();
  }
});

teken.addEventListener("pointermove", (event) => {
  muis = puntVan(event);
  if (slepen) {
    const afstand = Math.hypot(event.clientX - slepen.start[0], event.clientY - slepen.start[1]);
    if (afstand > SLEEP_DREMPEL) slepen.gesleept = true;
    if (gereedschap === "pen" && slepen.gesleept) {
      const { breedte, hoogte } = maat();
      voegToeAanPad(slepen.pad, muis, breedte, hoogte, PAD_AFSTAND);
    }
    if (gereedschap === "gum" && gum(muis)) toonBewaard();
  }
  tekenAlles();
});

teken.addEventListener("pointerup", () => {
  if (!slepen) return;
  if (gereedschap === "pen") {
    if (slepen.gesleept && slepen.pad.length >= 3) {
      onthoud();
      sluitOpen();
      vormen[speler].push(slepen.pad);
      klaarMetWijziging();
    } else if (!slepen.gesleept) {
      klik(slepen.pad[0]);
    }
  }
  if (gereedschap === "gum" && JSON.stringify(slepen.voor) !== JSON.stringify(huidigeStap())) {
    stappen.push(slepen.voor);
    toonBewaard();
  }
  slepen = null;
  tekenAlles();
});

teken.addEventListener(
  "wheel",
  (event) => {
    if (!(gereedschap in KANT)) return;
    event.preventDefault();
    const stap = event.shiftKey ? 10 : STAP_MM;
    verschuifGrens(event.deltaY < 0 ? stap : -stap);
  },
  { passive: false },
);

teken.addEventListener("pointerleave", () => {
  muis = null;
  tekenAlles();
});

function pad(punten, breedte, hoogte, sluit) {
  pen.beginPath();
  punten.forEach((punt, i) => {
    const [x, y] = naarScherm(punt, breedte, hoogte);
    if (i === 0) pen.moveTo(x, y);
    else pen.lineTo(x, y);
  });
  if (sluit) pen.closePath();
}

function tekenAlles() {
  const { breedte, hoogte } = maat();
  pen.clearRect(0, 0, breedte, hoogte);
  if (!verbonden()) return;

  const alleVormen = vormen.flatMap((s, p) => s.map((vorm) => ({ p, vorm })));
  const gumRaak =
    gereedschap === "gum" && muis ? vormOnder(vormen, muis, breedte, hoogte, GUM_MARGE) : null;

  if (alleVormen.length > 0) {
    pen.fillStyle = DONKER;
    pen.fillRect(0, 0, breedte, hoogte);
    pen.globalCompositeOperation = "destination-out";
    alleVormen.forEach(({ vorm }) => {
      pad(vorm, breedte, hoogte, true);
      pen.fill();
    });
    pen.globalCompositeOperation = "source-over";
  }

  alleVormen.forEach(({ p, vorm }) => {
    const geraakt = gumRaak && vormen[gumRaak.speler][gumRaak.index] === vorm;
    pad(vorm, breedte, hoogte, true);
    pen.globalAlpha = 0.22;
    pen.fillStyle = KLEUREN[p];
    pen.fill();
    pen.globalAlpha = 1;
    pen.lineWidth = 3;
    pen.setLineDash(geraakt ? [8, 6] : []);
    pen.strokeStyle = geraakt ? "#dc3c3c" : KLEUREN[p];
    pen.stroke();
    pen.setLineDash([]);
  });

  if (slepen?.gesleept && gereedschap === "pen") {
    pad(slepen.pad, breedte, hoogte, false);
    pen.lineWidth = 3;
    pen.strokeStyle = KLEUREN[speler];
    pen.stroke();
  }

  if (open) {
    const kleur = KLEUREN[open.speler];
    const punten = muis && !slepen && open.speler === speler ? [...open.punten, muis] : open.punten;
    pad(punten, breedte, hoogte, false);
    pen.lineWidth = 3;
    pen.setLineDash([10, 6]);
    pen.strokeStyle = kleur;
    pen.stroke();
    pen.setLineDash([]);
    open.punten.forEach((punt, i) => {
      const [x, y] = naarScherm(punt, breedte, hoogte);
      pen.beginPath();
      pen.arc(x, y, i === 0 ? 8 : 5, 0, Math.PI * 2);
      pen.fillStyle = i === 0 ? "#fff" : kleur;
      pen.fill();
      pen.lineWidth = 3;
      pen.strokeStyle = kleur;
      pen.stroke();
    });
  }

  tekenGrenzen(breedte, hoogte);

  if (muis && gereedschap in KANT) {
    const persoon = dichtsteBij(mensen.map((mens) => [mens.u, mens.v]), muis, breedte, hoogte, SNAP);
    const [x, y] = naarScherm(persoon !== null ? [mensen[persoon].u, mensen[persoon].v] : muis, breedte, hoogte);
    pen.beginPath();
    pen.arc(x, y, persoon !== null ? SNAP : 7, 0, Math.PI * 2);
    pen.lineWidth = 2;
    pen.setLineDash(persoon !== null ? [] : [4, 4]);
    pen.strokeStyle = KLEUREN[speler];
    pen.stroke();
    pen.setLineDash([]);
    if (persoon !== null) label(`${KANT_NAAM[KANT[gereedschap]]}grens = ${meter(mensen[persoon].z)}`, x + SNAP + 6, y, KLEUREN[speler]);
  }

  if (muis && gereedschap === "gum") {
    const [x, y] = naarScherm(muis, breedte, hoogte);
    pen.beginPath();
    pen.arc(x, y, GUM_MARGE, 0, Math.PI * 2);
    pen.lineWidth = 2;
    pen.strokeStyle = "#fff";
    pen.stroke();
  }

  const geenGrens = !diepte[speler].some(Boolean);
  const zinDiepte =
    gereedschap in KANT && geenGrens
      ? `Klik op de vloer waar de ${KANT_NAAM[KANT[gereedschap]]}grens van speler ${speler + 1} ligt, of op de stip van iemand die daar staat`
      : null;
  if (zinDiepte || (alleVormen.length === 0 && !open && !slepen)) {
    const zin = zinDiepte ?? `Teken op de vloer waar speler ${speler + 1} mag staan`;
    pen.font = "600 20px system-ui, sans-serif";
    const breed = pen.measureText(zin).width;
    pen.fillStyle = "rgba(15, 18, 30, 0.7)";
    pen.fillRect(breedte / 2 - breed / 2 - 16, 18, breed + 32, 40);
    pen.fillStyle = "#fff";
    pen.textAlign = "center";
    pen.fillText(zin, breedte / 2, 45);
    pen.textAlign = "start";
  }
}

function label(tekst, x, y, kleur) {
  pen.font = "600 14px system-ui, sans-serif";
  const breed = pen.measureText(tekst).width;
  const links = Math.min(x, maat().breedte - breed - 14);
  pen.fillStyle = "rgba(15, 18, 30, 0.8)";
  pen.fillRect(links, y - 11, breed + 12, 22);
  pen.fillStyle = kleur;
  pen.fillText(tekst, links + 6, y + 5);
}

// Een grens is een stippellijn dwars over het beeld op de hoogte van het bolletje. Bij een schuine
// camera loopt de echte lijn van gelijke diepte iets schuin: de meter is exact, de lijn een hulp.
function tekenGrenzen(breedte, hoogte) {
  diepte.forEach((grenzen, p) => {
    grenzen.forEach((grens, kant) => {
      if (!grens?.punt) return;
      const [x, y] = naarScherm(grens.punt, breedte, hoogte);
      pen.beginPath();
      pen.moveTo(0, y);
      pen.lineTo(breedte, y);
      pen.lineWidth = 2;
      pen.setLineDash(kant === 0 ? [12, 6] : [3, 5]);
      pen.strokeStyle = KLEUREN[p];
      pen.globalAlpha = p === speler ? 0.9 : 0.4;
      pen.stroke();
      pen.setLineDash([]);
      pen.globalAlpha = 1;
      pen.beginPath();
      pen.arc(x, y, 9, 0, Math.PI * 2);
      pen.fillStyle = KLEUREN[p];
      pen.fill();
      pen.lineWidth = 3;
      pen.strokeStyle = "#fff";
      pen.stroke();
      label(`S${p + 1} ${KANT_NAAM[kant]} ${meter(grens.mm)}`, x + 14, y - 16, KLEUREN[p]);
    });
  });
}

// ---------- grootte: het doek heeft altijd dezelfde verhouding als het camerabeeld ----------

function pasGrootteAan() {
  const ruimte = midden.getBoundingClientRect();
  if (ruimte.width === 0) return;
  const breedte = Math.min(ruimte.width, ruimte.height * BEELD_VERHOUDING);
  const hoogte = breedte / BEELD_VERHOUDING;
  doek.style.width = `${breedte}px`;
  doek.style.height = `${hoogte}px`;
  const schaal = window.devicePixelRatio || 1;
  teken.width = Math.round(breedte * schaal);
  teken.height = Math.round(hoogte * schaal);
  pen.setTransform(schaal, 0, 0, schaal, 0, 0);
  tekenAlles();
}

new ResizeObserver(pasGrootteAan).observe(midden);

// ---------- knoppen ----------

document.querySelectorAll("[data-weergave]").forEach((knop) => {
  knop.onclick = () => toonWeergave(knop.dataset.weergave);
});
document.querySelectorAll("[data-speler]").forEach((knop) => {
  knop.onclick = () => kiesSpeler(Number(knop.dataset.speler));
});
document.querySelectorAll("[data-gereedschap]").forEach((knop) => {
  knop.onclick = () => kiesGereedschap(knop.dataset.gereedschap);
});
document.getElementById("kal-terug").onclick = terug;
opslaan.onclick = bewaar;

document.getElementById("kal-wis-speler").onclick = () => {
  onthoud();
  if (open?.speler === speler) open = null;
  vormen[speler] = [];
  diepte[speler] = [null, null];
  klaarMetWijziging();
};

const wisAlles = document.getElementById("kal-wis-alles");
wisAlles.onclick = () => {
  if (!wisAlles.dataset.zeker) {
    wisAlles.dataset.zeker = "ja";
    wisAlles.textContent = "Zeker? Klik nog eens";
    setTimeout(() => {
      delete wisAlles.dataset.zeker;
      wisAlles.textContent = "Alles wissen";
    }, 3000);
    return;
  }
  delete wisAlles.dataset.zeker;
  wisAlles.textContent = "Alles wissen";
  onthoud();
  open = null;
  vormen = [[], []];
  diepte = legeDiepte();
  klaarMetWijziging();
};

brugKnop.onclick = () => window.launcher.start("femto");

document.addEventListener("keydown", (event) => {
  if (!zichtbaar() || event.target.closest("input")) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
    event.preventDefault();
    return terug();
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
    event.preventDefault();
    return bewaar();
  }
  if (event.key === "Enter") {
    onthoud();
    sluitOpen();
    klaarMetWijziging();
  }
  if (event.key === "Escape" && open) {
    onthoud();
    open = null;
    klaarMetWijziging();
  }
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    const stap = event.shiftKey ? 10 : STAP_MM;
    return verschuifGrens(event.key === "ArrowUp" ? stap : -stap);
  }
  if (event.key === "1" || event.key === "2") kiesSpeler(Number(event.key) - 1);
  if (event.key.toLowerCase() === "p") kiesGereedschap("pen");
  if (event.key.toLowerCase() === "g") kiesGereedschap("gum");
  if (event.key.toLowerCase() === "v") kiesGereedschap("voor");
  if (event.key.toLowerCase() === "a") kiesGereedschap("achter");
});

window.launcher.opMelding(({ id, soort, tekst }) => {
  if (id !== "femto" || soort !== "status") return;
  brugStand = tekst;
  toonVerbinding();
  if (tekst === "aan" && zichtbaar()) verbind();
});

kiesGereedschap("pen");
kiesSpeler(0);
toonVerbinding();
