import { isFout } from "./meldingen.js";

const SERVER = "ws://localhost:3000";
const SPEL = "http://localhost:5173";
const MAX_REGELS = 2000;
const STAND_TEKST = {
  aan: "Draait",
  uit: "Uit",
  klaar: "Klaar",
  mislukt: "Gestopt met een fout",
};
const UITLEG = {
  femto: "Het spel leest de Femto-brug op poort 8765.",
  mediapipe: "Het spel leest de webcam van deze computer.",
  toetsen: "Geen camera. B = brug, L = ladder, pijl omhoog = springen, pijl omlaag = bukken.",
};

const processen = await window.launcher.processen();
const standen = new Map(processen.map((proces) => [proces.id, "uit"]));
const herstarten = new Set();
const logs = new Map(processen.map((proces) => [proces.id, []]));
const fouten = [];
let gekozen = "server";
let socket = null;
let spel = null;

function maak(tag, klasse, tekst = "") {
  const element = document.createElement(tag);
  element.className = klasse;
  element.textContent = tekst;
  return element;
}

function naam(id) {
  return processen.find((proces) => proces.id === id)?.naam ?? id;
}

function tijdTekst(tijd) {
  return new Date(tijd).toLocaleTimeString("nl-BE");
}

function tekenProcessen() {
  const rijen = processen.map((proces) => {
    const stand = standen.get(proces.id);
    const rij = maak("li", `proces stand-${stand}`);
    let tekst = STAND_TEKST[stand];
    if (proces.id === "tests" && stand === "klaar") tekst = "Geslaagd";
    if (!proces.kan) tekst = "Alleen op Windows";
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
      const label = proces.id === "tests" ? "Draaien" : "Start";
      const start = maak("button", "knop knop-klein", label);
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
  if (stand === "mislukt") {
    voegFoutToe(naam(id), "Het proces stopte met een fout. Kijk in de log.", tijd);
  }
  if (stand !== "aan" && herstarten.delete(id)) window.launcher.start(id);
  tekenProcessen();
  tekenSamenvatting();
}

function voegRegelToe(id, regel) {
  const lijst = logs.get(id);
  lijst.push(regel);
  if (lijst.length > MAX_REGELS) lijst.shift();
  if (id === gekozen) tekenLog();
}

function tekenLog() {
  const log = document.getElementById("log");
  const alleenFouten = document.getElementById("alleen-fouten").checked;
  const onderaan = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  const regels = logs
    .get(gekozen)
    .filter((regel) => !alleenFouten || regel.fout)
    .map((regel) =>
      maak(
        "span",
        regel.fout ? "regel regel-fout" : "regel",
        `${tijdTekst(regel.tijd)}  ${regel.tekst}\n`,
      ),
    );
  log.replaceChildren(...regels);
  if (onderaan) log.scrollTop = log.scrollHeight;
}

function tekenTabs() {
  const tabs = processen
    .filter((proces) => proces.kan)
    .map((proces) => {
      const tab = maak("button", "tab", proces.naam);
      tab.setAttribute("aria-selected", proces.id === gekozen);
      tab.onclick = () => {
        gekozen = proces.id;
        tekenTabs();
        tekenLog();
      };
      return tab;
    });
  document.getElementById("tabs").replaceChildren(...tabs);
}

function voegFoutToe(bron, bericht, tijd, plek = "") {
  const zelfde = fouten.find((f) => f.bron === bron && f.bericht === bericht);
  if (zelfde) {
    zelfde.aantal += 1;
    zelfde.tijd = tijd;
  } else {
    fouten.unshift({ bron, bericht, plek, tijd, aantal: 1 });
  }
  tekenFouten();
}

function tekenFouten() {
  document.getElementById("fouten-aantal").textContent = fouten.length;
  const lijst = document.getElementById("fouten");
  if (fouten.length === 0) {
    lijst.replaceChildren(maak("li", "leeg", "Geen fouten."));
    return;
  }
  const items = fouten.map((fout) => {
    const item = maak("li", "fout");
    item.append(
      maak("span", "fout-bron", fout.bron),
      maak("span", "fout-tijd", tijdTekst(fout.tijd)),
      maak("span", "fout-aantal", fout.aantal > 1 ? `${fout.aantal} keer` : ""),
      maak("span", "fout-bericht", fout.bericht),
    );
    if (fout.plek) item.append(maak("span", "fout-plek", fout.plek));
    return item;
  });
  lijst.replaceChildren(...items);
}

window.launcher.opMelding(({ id, soort, tekst, tijd }) => {
  if (soort === "status") {
    zetStand(id, tekst, tijd);
    return;
  }
  tekst
    .split(/\r?\n/)
    .filter((regel) => regel.trim() !== "")
    .forEach((regel) => {
      const fout = isFout(soort, regel);
      voegRegelToe(id, { tekst: regel, fout, tijd });
      if (fout) voegFoutToe(naam(id), regel, tijd);
    });
});

document.getElementById("alles-start").onclick = () => {
  processen
    .filter((proces) => proces.kan && proces.id !== "tests")
    .forEach((proces) => window.launcher.start(proces.id));
};

document.getElementById("alles-stop").onclick = () => {
  processen.forEach((proces) => window.launcher.stop(proces.id));
};

document.getElementById("spel-venster").onclick = () => {
  window.launcher.spelVenster();
};

document.addEventListener("keydown", (event) => {
  if (document.getElementById("console").hidden) return;
  if (event.target.closest("input") || spel === null) return;
  const cijfer = Number(event.key);
  if (cijfer >= 1 && cijfer <= spel.levels) {
    stuur({ type: "bestuur", actie: "level", level: cijfer });
  }
  if (event.key === "t") {
    stuur({ type: "bestuur", actie: "level", level: spel.eerste });
  }
  if (event.key === "s") stuur({ type: "bestuur", actie: "overslaan" });
  if (event.key === "Escape") stuur({ type: "bestuur", actie: "wachtscherm" });
});

document.getElementById("alleen-fouten").onchange = tekenLog;

document.getElementById("kopieer").onclick = () => {
  const tekst = logs
    .get(gekozen)
    .map((regel) => `${tijdTekst(regel.tijd)}  ${regel.tekst}`)
    .join("\n");
  navigator.clipboard.writeText(tekst);
};

document.getElementById("fouten-wissen").onclick = () => {
  fouten.length = 0;
  tekenFouten();
};

function verbind() {
  socket = new WebSocket(SERVER);

  socket.addEventListener("open", () => {
    stuur({ type: "hallo", rol: "launcher" });
    toonSpel(null);
  });

  socket.addEventListener("close", () => {
    toonSpel(null);
    setTimeout(verbind, 2000);
  });

  socket.addEventListener("message", (event) => {
    const bericht = JSON.parse(event.data);
    if (bericht.type === "stand") toonSpel(bericht.scene ? bericht : null);
    if (bericht.type === "fout") {
      voegFoutToe("Spel", bericht.bericht, Date.now(), bericht.plek);
    }
    if (bericht.type === "aantal") {
      document.getElementById("bewoners").textContent =
        `${bericht.bewoners} in de wereld`;
    }
    if (bericht.type === "vandaag") tekenVandaag(bericht.lijst);
  });
}

function stuur(bericht) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(bericht));
  }
}

function levelNaam(level) {
  return level < 1 ? `tutorial ${level - spel.eerste + 1}` : `level ${level}`;
}

function toonSpel(stand) {
  spel = stand;
  let tekst = "spel niet open";
  if (socket?.readyState !== WebSocket.OPEN) tekst = "server niet verbonden";
  if (spel?.scene === "wait") tekst = "wachtscherm";
  if (spel?.scene === "end") tekst = "einde";
  if (spel?.scene === "game") tekst = levelNaam(spel.level);
  document.getElementById("spel-stand").textContent = tekst;
  document.querySelectorAll("[data-actie]").forEach((knop) => {
    knop.disabled = spel === null;
  });
  tekenLevels();
  tekenInvoer();
}

function tekenLevels() {
  const lijst = document.getElementById("levels");
  if (spel === null) {
    lijst.replaceChildren(maak("span", "leeg", "Open het spel om een level te kiezen."));
    return;
  }
  const levels = [];
  for (let i = 0; i < spel.tutorial; i++) {
    levels.push({ level: spel.eerste + i, tekst: `T${i + 1}` });
  }
  for (let i = 1; i <= spel.levels; i++) {
    levels.push({ level: i, tekst: String(i) });
  }
  const knoppen = levels.map(({ level, tekst }) => {
    const knop = maak("button", "knop", tekst);
    knop.title = levelNaam(level);
    knop.setAttribute(
      "aria-pressed",
      spel.scene === "game" && spel.level === level,
    );
    knop.onclick = () => stuur({ type: "bestuur", actie: "level", level });
    return knop;
  });
  lijst.replaceChildren(...knoppen);
}

document.querySelectorAll("[data-actie]").forEach((knop) => {
  knop.onclick = () => stuur({ type: "bestuur", actie: knop.dataset.actie });
});

function tekenInvoer() {
  document.querySelectorAll("[data-bron]").forEach((knop) => {
    knop.setAttribute("aria-pressed", knop.dataset.bron === spel?.bron);
    knop.disabled = spel === null;
  });
  let tekst = "Open het spel om de invoer te kiezen.";
  if (spel) tekst = UITLEG[spel.bron];
  if (spel?.bron === "femto") {
    tekst += spel.camera ? " Verbonden." : " Niet verbonden.";
  }
  if (spel?.bron === "mediapipe") {
    tekst += spel.camera ? ` Aan, ${spel.fps} fps.` : " Start...";
  }
  if (spel?.camera && spel.bron !== "toetsen") {
    tekst += spel.inBeeld ? " Speler in beeld." : " Niemand in beeld.";
  }
  document.getElementById("invoer-uitleg").textContent = tekst;
}

document.querySelectorAll("[data-bron]").forEach((knop) => {
  knop.onclick = () =>
    stuur({ type: "bestuur", actie: "invoer", bron: knop.dataset.bron });
});

// Twee tikken om te wissen, zodat een misklik niets kost.
function gevaarKnop(id, bericht) {
  const knop = document.getElementById(id);
  const tekst = knop.textContent;
  knop.onclick = () => {
    if (knop.dataset.zeker) {
      stuur(bericht);
      delete knop.dataset.zeker;
      knop.textContent = tekst;
      return;
    }
    knop.dataset.zeker = "ja";
    knop.textContent = "Klik nog eens om te wissen";
    setTimeout(() => {
      delete knop.dataset.zeker;
      knop.textContent = tekst;
    }, 3000);
  };
}
gevaarKnop("leegmaken", { type: "leegmaken" });
gevaarKnop("scoreswissen", { type: "scoreswissen" });

// De Krabbels van vandaag, nieuwste eerst, elk met een wisknop (twee keer klikken).
function tekenVandaag(lijst) {
  document.getElementById("vandaag-aantal").textContent = lijst.length;
  const items = [...lijst].reverse().map(({ id, png, tijd }) => {
    const item = maak("li", "vandaag-krabbel");
    const beeld = maak("img", "vandaag-beeld");
    beeld.src = png;
    beeld.alt = "Krabbel";
    const uur = new Date(tijd).toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
    const knop = maak("button", "knop knop-klein knop-gevaar", "✕");
    knop.title = "Verwijder deze Krabbel";
    knop.onclick = () => {
      if (knop.dataset.zeker) {
        stuur({ type: "verwijder", id });
        knop.disabled = true;
        return;
      }
      knop.dataset.zeker = "ja";
      knop.textContent = "Zeker?";
      setTimeout(() => {
        delete knop.dataset.zeker;
        knop.textContent = "✕";
      }, 3000);
    };
    item.append(beeld, maak("span", "vandaag-uur", uur), knop);
    return item;
  });
  const lijstElement = document.getElementById("vandaag");
  if (items.length === 0) lijstElement.replaceChildren(maak("li", "leeg", "Nog geen Krabbels vandaag."));
  else lijstElement.replaceChildren(...items);
}

async function tekenLinks() {
  const adressen = await window.launcher.adressen();
  const lijst = [
    { tekst: "Spel", url: SPEL },
    { tekst: "Spel met testknoppen", url: `${SPEL}/?test` },
    { tekst: "Gedeelde wereld", url: `${SPEL}/wereld.html` },
    ...adressen.flatMap((adres) =>
      [1, 2].map((speler) => ({
        tekst: `iPad ${speler}`,
        url: `http://${adres}:3000/ipad/?speler=${speler}`,
      })),
    ),
    { tekst: "Demo van Senne", url: "https://senne-debacker.github.io/BAP-DEMO/" },
  ];
  const items = lijst.map(({ tekst, url }) => {
    const item = maak("li", "");
    const knop = maak("button", "");
    knop.append(maak("span", "link-naam", tekst), maak("span", "link-url", url));
    knop.onclick = () => window.launcher.open(url);
    item.append(knop);
    return item;
  });
  document.getElementById("links").replaceChildren(...items);
}

tekenProcessen();
tekenTabs();
tekenLog();
tekenFouten();
tekenLinks();
verbind();
