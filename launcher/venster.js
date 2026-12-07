const STAND_TEKST = {
  aan: "Draait",
  uit: "Uit",
  klaar: "Klaar",
  mislukt: "Gestopt met een fout",
};

const processen = await window.launcher.processen();
const standen = new Map(processen.map((proces) => [proces.id, "uit"]));
const herstarten = new Set();

function maak(tag, klasse, tekst = "") {
  const element = document.createElement(tag);
  element.className = klasse;
  element.textContent = tekst;
  return element;
}

function tekenProcessen() {
  const rijen = processen.map((proces) => {
    const stand = standen.get(proces.id);
    const rij = maak("li", `proces stand-${stand}`);
    const tekst = proces.kan ? STAND_TEKST[stand] : "Alleen op Windows";
    rij.append(
      maak("span", "lampje"),
      maak("span", "proces-naam", proces.naam),
      maak("span", "proces-poort", proces.poort ?? ""),
      maak("span", "proces-stand", tekst),
    );
    const knoppen = maak("span", "proces-knoppen");
    if (stand === "aan") {
      const herstart = maak("button", "knop knop-klein", "Herstart");
      herstart.onclick = () => {
        herstarten.add(proces.id);
        window.launcher.stop(proces.id);
      };
      const stop = maak("button", "knop knop-klein", "Stop");
      stop.onclick = () => window.launcher.stop(proces.id);
      knoppen.append(herstart, stop);
    } else {
      const start = maak("button", "knop knop-klein", "Start");
      start.disabled = !proces.kan;
      start.onclick = () => window.launcher.start(proces.id);
      knoppen.append(start);
    }
    rij.append(knoppen);
    return rij;
  });
  document.getElementById("processen").replaceChildren(...rijen);
}

function tekenSamenvatting() {
  const aan = processen
    .filter((proces) => standen.get(proces.id) === "aan")
    .map((proces) => proces.naam);
  const tekst = aan.length === 1 ? "draait" : "draaien";
  document.getElementById("samenvatting").textContent =
    aan.length > 0 ? `${aan.join(", ")} ${tekst}` : "Niets gestart";
}

function zetStand(id, stand, tijd) {
  standen.set(id, stand);
  if (stand !== "aan" && herstarten.delete(id)) window.launcher.start(id);
  tekenProcessen();
  tekenSamenvatting();
}

window.launcher.opMelding(({ id, soort, tekst, tijd }) => {
  if (soort === "status") zetStand(id, tekst, tijd);
});

document.getElementById("alles-start").onclick = () => {
  processen
    .filter((proces) => proces.kan)
    .forEach((proces) => window.launcher.start(proces.id));
};

document.getElementById("alles-stop").onclick = () => {
  processen.forEach((proces) => window.launcher.stop(proces.id));
};

tekenProcessen();
