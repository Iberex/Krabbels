const BRUG = "ws://localhost:8765";
const OPNIEUW = 2000;
const MELDING_DUUR = 8000;

const processen = await window.launcher.processen();
const brugKan = processen.find((proces) => proces.id === "femto")?.kan ?? false;

const weergave = document.getElementById("kalibratie");
const kleurBeeld = document.getElementById("kal-kleur");
const maskerBeeld = document.getElementById("kal-masker");
const straal = document.getElementById("kal-straal");
const brugKnop = document.getElementById("kal-brug");
const melding = document.getElementById("kal-melding");

let socket = null;
let opnieuw = null;
let brugStand = "uit";
let meldingKlok = null;

function zichtbaar() {
  return !weergave.hidden;
}

function toonWeergave(naam) {
  document.querySelectorAll("[data-weergave]").forEach((knop) => {
    knop.setAttribute("aria-pressed", knop.dataset.weergave === naam);
  });
  document.getElementById("console").hidden = naam !== "console";
  weergave.hidden = naam !== "kalibratie";
  if (zichtbaar()) verbind();
  else verbreek();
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
    toonBeeld(kleurBeeld, null);
    toonBeeld(maskerBeeld, null);
    if (zichtbaar()) opnieuw = setTimeout(verbind, OPNIEUW);
  });

  socket.addEventListener("message", (event) => {
    const bericht = JSON.parse(event.data);
    if (bericht.type === "kalibratie") toonStand(bericht);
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

  let uitleg = "De kalibratie leest de camera via de Femto-brug. Start de brug om het beeld te zien.";
  if (verbonden()) uitleg = "Je ziet live wat de brug ziet. Het spel krijgt alleen de spelers op de plekken.";
  else if (brugStand === "aan") uitleg = "De brug start de camera. Dat duurt enkele seconden.";

  brugKnop.hidden = verbonden() || brugStand === "aan";
  brugKnop.disabled = !brugKan;
  if (!brugKan && !verbonden()) uitleg = "De Femto-brug draait alleen op Windows.";
  document.getElementById("kal-uitleg").textContent = uitleg;
  document.querySelectorAll("[data-meet], #kal-wis, #kal-straal").forEach((knop) => {
    knop.disabled = !verbonden();
  });
}

function toonBeeld(beeld, data) {
  beeld.hidden = !data;
  beeld.nextElementSibling.hidden = Boolean(data);
  if (data) beeld.src = `data:image/jpeg;base64,${data}`;
}

function cm(mm) {
  return `${Math.round(mm / 10)} cm`;
}

function plekTekst(plek) {
  if (!plek) return "nog niet gemeten";
  const [x, z] = plek;
  const kant = x >= 0 ? "rechts" : "links";
  return `${(z / 1000).toFixed(2)} m ver, ${cm(Math.abs(x))} ${kant}`;
}

function toonStand(stand) {
  toonBeeld(kleurBeeld, stand.kleur);
  toonBeeld(maskerBeeld, stand.masker);

  document.querySelectorAll(".plek").forEach((rij) => {
    const p = Number(rij.dataset.speler);
    const meet = stand.meting?.speler === p;
    rij.classList.toggle("plek-gemeten", Boolean(stand.plekken[p]));
    rij.classList.toggle("plek-meet", meet);
    rij.querySelector(".plek-stand").textContent = meet ? "meten..." : plekTekst(stand.plekken[p]);
    rij.querySelector(".plek-balk span").style.width = `${meet ? stand.meting.voortgang * 100 : 0}%`;
    rij.querySelector("[data-meet]").disabled = stand.meting !== null;
  });

  if (document.activeElement !== straal) straal.value = stand.straal;
  document.getElementById("kal-straal-tekst").textContent = cm(Number(straal.value));

  stand.spelers.forEach((inBeeld, p) => {
    document.getElementById(`kal-speler-${p}`).textContent = inBeeld ? "in beeld" : "niet in beeld";
  });
  document.getElementById("kal-genegeerd").textContent = stand.genegeerd;
  let fps = `${stand.fps} fps`;
  if (!stand.klaar) fps += ", nog niet gekalibreerd: oude speelzone";
  document.getElementById("kal-fps").textContent = fps;
}

function toonMelding({ tekst, soort }) {
  melding.textContent = tekst;
  melding.dataset.soort = soort;
  melding.hidden = false;
  clearTimeout(meldingKlok);
  if (soort !== "info") meldingKlok = setTimeout(() => (melding.hidden = true), MELDING_DUUR);
}

document.querySelectorAll("[data-weergave]").forEach((knop) => {
  knop.onclick = () => toonWeergave(knop.dataset.weergave);
});

document.querySelectorAll("[data-meet]").forEach((knop) => {
  knop.onclick = () => stuur({ actie: "meet", speler: Number(knop.dataset.meet) });
});

straal.oninput = () => {
  document.getElementById("kal-straal-tekst").textContent = cm(Number(straal.value));
};
straal.onchange = () => stuur({ actie: "straal", waarde: Number(straal.value) });

const wis = document.getElementById("kal-wis");
wis.onclick = () => {
  if (wis.dataset.zeker) {
    stuur({ actie: "wis" });
    delete wis.dataset.zeker;
    wis.textContent = "Kalibratie wissen";
    return;
  }
  wis.dataset.zeker = "ja";
  wis.textContent = "Klik nog eens om te wissen";
  setTimeout(() => {
    delete wis.dataset.zeker;
    wis.textContent = "Kalibratie wissen";
  }, 3000);
};

brugKnop.onclick = () => window.launcher.start("femto");

window.launcher.opMelding(({ id, soort, tekst }) => {
  if (id !== "femto" || soort !== "status") return;
  brugStand = tekst;
  toonVerbinding();
  if (tekst === "aan" && zichtbaar()) verbind();
});

toonVerbinding();
