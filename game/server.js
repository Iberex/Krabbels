import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { readFileSync, writeFileSync } from "node:fs";
import { vanVandaag, verwijderKrabbel } from "./beheer.js";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { networkInterfaces } from "node:os";
import { WebSocketServer, WebSocket } from "ws";
import { kleurVanTekening, stuurLicht } from "./licht.js";

const logRegel = console.log.bind(console);
console.log = (...delen) => logRegel(new Date().toLocaleTimeString("nl-BE"), ...delen);

const POORT = Number(process.env.POORT ?? 3000);
const MAX_BEURT = 30000;
const TIME_OUT = 20000;
const AFTEL_VOORSPRONG = 400;
const HARTSLAG = Number(process.env.HARTSLAG_MS ?? 3000);
// Een druk spel (level laden) of een iPad die even sluimert antwoordt soms seconden te laat op een ping.
// Pas na zoveel gemiste pings op rij is een verbinding echt dood (3 s x 4 = 12 s).
const MAX_GEMIST = 4;
// Wie klaar is wacht op een vriend die nog tekent, maar nooit langer dan dit: een kind dat blijft tekenen mag de ander niet blokkeren.
const AFTEL_WACHT_MAX = Number(process.env.AFTEL_WACHT_MS ?? 60000);
const IPAD = fileURLToPath(new URL("./Ipad", import.meta.url));
const ONBOARDING = fileURLToPath(new URL("./src/onboarding", import.meta.url));
const STEM = fileURLToPath(new URL("./public/stem", import.meta.url));
const WERELD = process.env.WERELD_BESTAND ?? fileURLToPath(new URL("./wereld.json", import.meta.url));
const SCORES = process.env.SCORES_BESTAND ?? fileURLToPath(new URL("./scores.json", import.meta.url));
const MAX_BEWONERS = 15;
const TOP = 10;
const LAATSTE = 3;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".webp": "image/webp",
  ".wav": "audio/wav",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".otf": "font/otf",
  ".m4a": "audio/mp4",
};

// Beelden en geluid mag de iPad een dag houden; de rest vraagt hij na met de ETag (304 = niets opnieuw).
const LANG_BEWAREN = new Set([".png", ".webp", ".svg", ".otf", ".m4a", ".wav"]);

async function stuurBestand(vraag, antwoord, map, pad) {
  const bestand = join(map, pad.endsWith("/") ? pad + "index.html" : pad);
  if (!bestand.startsWith(map + sep)) {
    antwoord.writeHead(404).end("Niet gevonden");
    return;
  }
  try {
    const info = await stat(bestand);
    const soort = extname(bestand);
    const kop = {
      "Cache-Control": LANG_BEWAREN.has(soort) ? "max-age=86400" : "no-cache",
      ETag: `"${info.size}-${Math.round(info.mtimeMs)}"`,
    };
    if (vraag.headers["if-none-match"] === kop.ETag) {
      antwoord.writeHead(304, kop).end();
      return;
    }
    const inhoud = await readFile(bestand);
    const type = TYPES[soort] ?? "application/octet-stream";
    antwoord.writeHead(200, { ...kop, "Content-Type": type }).end(inhoud);
  } catch {
    antwoord.writeHead(404).end("Niet gevonden");
  }
}

const server = createServer((vraag, antwoord) => {
  let url;
  let pad;
  try {
    url = new URL(vraag.url, "http://localhost");
    pad = decodeURIComponent(url.pathname);
  } catch {
    antwoord.writeHead(400).end("Ongeldig adres");
    return;
  }

  if (pad === "/ipad") {
    antwoord.writeHead(301, { Location: "/ipad/" + url.search }).end();
    return;
  }
  if (pad.startsWith("/ipad/onboarding/")) {
    stuurBestand(vraag, antwoord, ONBOARDING, pad.slice("/ipad/onboarding".length));
    return;
  }
  if (pad.startsWith("/ipad/stem/")) {
    stuurBestand(vraag, antwoord, STEM, pad.slice("/ipad/stem".length));
    return;
  }
  if (pad.startsWith("/ipad/")) {
    stuurBestand(vraag, antwoord, IPAD, pad.slice("/ipad".length));
    return;
  }
  antwoord.writeHead(404).end("Niet gevonden");
});
const wss = new WebSocketServer({ server });
let bezig = false;
let uitnodiging = false; // Puntje heeft iemand gezien en is uitgepraat: de startpijl mag op de iPads
let bewoners = laadWereld();
const beurt = { spreker: null, id: null, sinds: 0, rij: [] };
// scores.json staat los van wereld.json: de wereld houdt maar MAX_BEWONERS Krabbels bij, de scores blijven.
let scores = laadScores();
let laatste = null;
let fase = "wachten";

function laadWereld() {
  try {
    return JSON.parse(readFileSync(WERELD, "utf8"));
  } catch {
    return [];
  }
}

function bewaarWereld() {
  try {
    writeFileSync(WERELD, JSON.stringify(bewoners));
  } catch {
    console.log("wereld.json kon niet opgeslagen worden");
  }
}

function laadScores() {
  try {
    return JSON.parse(readFileSync(SCORES, "utf8"));
  } catch {
    return [];
  }
}

function bewaarScores() {
  try {
    writeFileSync(SCORES, JSON.stringify(scores));
  } catch {
    console.log("scores.json kon niet opgeslagen worden");
  }
}

// Alleen de top 10 en de laatste score houden hun Krabbels: de rest heeft enkel een tijd nodig voor de plaats.
function snoeiScores() {
  scores.sort((a, b) => a.tijd - b.tijd);
  scores.forEach((score, i) => {
    if (i >= TOP && score.id !== laatste?.id) delete score.krabbels;
  });
}

function plaatsVan(id) {
  return scores.findIndex((score) => score.id === id) + 1;
}

function scorebord() {
  return {
    type: "scorebord",
    top: scores.slice(0, TOP),
    laatste: laatste && { ...laatste, plaats: plaatsVan(laatste.id) },
  };
}

function stuurScorebord() {
  const bericht = scorebord();
  stuurNaar("wereld", bericht);
  stuurNaar("spel", bericht);
}

function stuurNaar(rol, bericht) {
  const tekst = JSON.stringify(bericht);
  wss.clients.forEach((client) => {
    if (client.rol === rol && client.readyState === WebSocket.OPEN) {
      client.send(tekst);
    }
  });
}

function stuurLaatste() {
  stuurNaar("spel", { type: "bewoners", lijst: bewoners.slice(-LAATSTE) });
}

function stuurAantal() {
  stuurNaar("launcher", { type: "aantal", bewoners: bewoners.length });
  stuurNaar("launcher", { type: "vandaag", lijst: vanVandaag(bewoners) });
}

function geefBeurt(socket, id) {
  beurt.spreker = socket;
  beurt.id = id;
  beurt.sinds = Date.now();
  socket.send(JSON.stringify({ type: "beurt", id, krijg: true }));
}

function geefDoor() {
  beurt.spreker = null;
  beurt.id = null;
  while (beurt.rij.length > 0) {
    const volgende = beurt.rij.shift();
    if (volgende.socket.readyState !== WebSocket.OPEN) continue;
    geefBeurt(volgende.socket, volgende.id);
    return;
  }
}

function laatLos(socket, id) {
  beurt.rij = beurt.rij.filter(
    (wacht) => wacht.socket !== socket || (id !== undefined && wacht.id !== id),
  );
  if (beurt.spreker === socket && (id === undefined || beurt.id === id)) {
    geefDoor();
  }
}

function vraagBeurt(socket, { vraag: id, overslaan }) {
  if (beurt.spreker === null || beurt.spreker === socket) {
    beurt.rij = beurt.rij.filter((wacht) => wacht.socket !== socket);
    geefBeurt(socket, id);
    return;
  }
  if (overslaan) {
    socket.send(JSON.stringify({ type: "beurt", id, krijg: false }));
    return;
  }
  beurt.rij
    .filter((wacht) => wacht.socket === socket)
    .forEach((wacht) =>
      socket.send(JSON.stringify({ type: "beurt", id: wacht.id, krijg: false })),
    );
  beurt.rij = beurt.rij.filter((wacht) => wacht.socket !== socket);
  beurt.rij.push({ socket, id });
  socket.send(JSON.stringify({ type: "beurt", id, rij: beurt.rij.length }));
}

function open(client) {
  return client.readyState === WebSocket.OPEN;
}

function regelAftellen(forceer = false) {
  const ipads = [...wss.clients].filter((c) => c.rol === "ipad" && open(c));
  const klaar = ipads.filter((c) => c.klaarVoor);
  if (klaar.length === 0) return;
  const vrienden = ipads.filter((c) => !c.klaarVoor && c.laatstePing);
  if (vrienden.length > 0 && !forceer) {
    klaar
      .filter((c) => !c.wachtGemeld)
      .forEach((c) => {
        c.wachtGemeld = true;
        c.send(JSON.stringify({ type: "aftelwacht", ronde: c.klaarVoor }));
      });
    return;
  }
  klaar.forEach((c) => {
    c.send(
      JSON.stringify({
        type: "aftellen",
        ronde: c.klaarVoor,
        over: AFTEL_VOORSPRONG,
        samen: klaar.length,
      }),
    );
    c.gestart = c.klaarVoor;
    c.klaarVoor = null;
    c.wachtGemeld = false;
  });
  console.log(`Aftellen op ${klaar.length === 1 ? "1 iPad" : `${klaar.length} iPads`}`);
}

function vraagAftellen(socket, ronde) {
  if (ronde === undefined) return;
  if (socket.gestart === ronde || socket.klaarVoor === ronde) return;
  socket.klaarVoor = ronde;
  socket.klaarSinds = Date.now();
  socket.wachtGemeld = false;
  regelAftellen();
}

function verwerk(socket, bericht) {
  if (bericht.type === "hallo") {
    socket.rol = bericht.rol;
    socket.speler = bericht.speler;
    socket.klaarVoor = null;
    const namen = {
      ipad: `iPad ${socket.speler}`,
      spel: "Spel",
      wereld: "Wereld",
      launcher: "Launcher",
    };
    console.log(`${namen[socket.rol]} verbonden`);
    if (socket.rol === "wereld") {
      socket.send(JSON.stringify({ type: "bewoners", lijst: bewoners }));
      socket.send(JSON.stringify({ type: "wereldfase", fase }));
      socket.send(JSON.stringify(scorebord()));
    }
    if (socket.rol === "launcher") stuurAantal();
    if (socket.rol === "ipad") {
      socket.send(JSON.stringify({ type: "status", bezig }));
      socket.send(JSON.stringify({ type: "uitnodiging", aan: uitnodiging }));
      // Na een herlaad leeft de oude verbinding soms nog: die mag Puntje niet blokkeren.
      wss.clients.forEach((client) => {
        if (client !== socket && client.rol === "ipad" && client.speler === socket.speler) {
          laatLos(client);
          // Een halfdode oude verbinding mag niet meer meetellen als "tekent" of "klaar".
          client.laatstePing = null;
          client.klaarVoor = null;
        }
      });
      const dubbel = [...wss.clients].some(
        (client) =>
          client !== socket &&
          client.rol === "ipad" &&
          client.speler === socket.speler &&
          client.readyState === WebSocket.OPEN,
      );
      if (dubbel) {
        console.log(
          `Let op: twee iPads zijn speler ${socket.speler}. Geef de andere ?speler=${socket.speler === 1 ? 2 : 1}`,
        );
        socket.send(JSON.stringify({ type: "dubbel", speler: socket.speler }));
      }
    }
    if (socket.rol === "spel") {
      bezig = false;
      stuurLaatste();
      socket.send(JSON.stringify(scorebord()));
      stuurNaar("ipad", { type: "status", bezig });
      wss.clients.forEach((client) => {
        if (client.rol === "ipad" && client.laatstePing) {
          socket.send(
            JSON.stringify({ type: "tekent", speler: client.speler }),
          );
        }
      });
    }
  }
  if (bericht.type === "tekent") {
    socket.laatstePing = Date.now();
    stuurNaar("spel", { type: "tekent", speler: socket.speler });
  }
  if (bericht.type === "gestopt") {
    socket.laatstePing = null;
    socket.klaarVoor = null;
    stuurNaar("spel", { type: "gestopt", speler: socket.speler });
    regelAftellen();
  }

  if (bericht.type === "start" && socket.rol === "ipad") {
    stuurLicht("start", socket.speler).then((ok) =>
      console.log(`Start van iPad ${socket.speler}: licht ${ok ? "verstuurd" : "NIET aangenomen (ledserver weg?)"}`),
    );
  }

  if (bericht.type === "klaar" && socket.rol === "ipad") {
    vraagAftellen(socket, bericht.ronde);
  }

  if (bericht.type === "beurt" && socket.rol === "ipad") {
    if (bericht.vraag !== undefined) vraagBeurt(socket, bericht);
    if (bericht.klaar !== undefined) laatLos(socket, bericht.klaar);
  }

  if (bericht.type === "praat" && socket.rol === "ipad") {
    const tekst = JSON.stringify({ ...bericht, speler: socket.speler });
    wss.clients.forEach((client) => {
      if (
        client !== socket &&
        client.rol === "ipad" &&
        client.readyState === WebSocket.OPEN
      ) {
        client.send(tekst);
      }
    });
  }

  if (bericht.type === "status" && socket.rol === "spel") {
    bezig = bericht.bezig;
    stuurNaar("ipad", { type: "status", bezig });
  }

  if (bericht.type === "uitnodiging" && socket.rol === "spel") {
    uitnodiging = bericht.aan === true;
    stuurNaar("ipad", { type: "uitnodiging", aan: uitnodiging });
  }

  if (bericht.type === "bestuur" && socket.rol === "launcher") {
    stuurNaar("spel", bericht);
  }

  if (
    (bericht.type === "stand" || bericht.type === "fout") &&
    socket.rol === "spel"
  ) {
    stuurNaar("launcher", bericht);
  }

  if (bericht.type === "tekening") {
    socket.laatstePing = null;
    socket.klaarVoor = null;
    regelAftellen();
    if (bezig) {
      socket.send(JSON.stringify({ type: "bezig" }));
      return;
    }
    // Zonder spel zou de tekening in het niets verdwijnen en toch "ontvangen" heten: de iPad houdt ze vast en stuurt opnieuw.
    if (![...wss.clients].some((c) => c.rol === "spel" && open(c))) {
      console.log(`Tekening van iPad ${socket.speler} bewaard bij de iPad: het spel is niet verbonden`);
      socket.send(JSON.stringify({ type: "bezig" }));
      return;
    }
    console.log(`Tekening van iPad ${socket.speler}`);
    stuurNaar("spel", {
      type: "tekening",
      speler: socket.speler,
      png: bericht.png,
      midden: bericht.midden,
      rand: bericht.rand,
      beelden: bericht.beelden,
      lijnen: bericht.lijnen,
      stickers: bericht.stickers,
      benen: bericht.benen,
    });
    socket.send(JSON.stringify({ type: "ontvangen" }));
    stuurLicht("tekening", socket.speler, kleurVanTekening(bericht));
  }

  if (bericht.type === "wereldfase" && socket.rol === "spel") {
    fase = bericht.fase;
    stuurNaar("wereld", { type: "wereldfase", fase });
    if (fase === "wachten" && laatste) {
      laatste = null;
      snoeiScores();
      bewaarScores();
      stuurScorebord();
    }
  }

  if (bericht.type === "wereld" && socket.rol === "spel") {
    const krabbels = bericht.tekeningen.map((tekening) => ({
      id: `${Date.now()}-${tekening.speler}`,
      png: tekening.png,
      midden: tekening.midden,
      rand: tekening.rand,
      beelden: tekening.beelden,
      benen: tekening.benen,
    }));
    krabbels.forEach((krabbel) => {
      bewoners.push(krabbel);
      stuurNaar("wereld", { type: "nieuw", krabbel });
    });
    while (bewoners.length > MAX_BEWONERS) {
      const oudste = bewoners.shift();
      stuurNaar("wereld", { type: "vertrek", id: oudste.id });
    }
    bewaarWereld();
    stuurAantal();
    stuurLaatste();
    console.log(`${bewoners.length} Krabbels in de wereld`);

    // Twee spelers samen zijn één score met twee Krabbels. Zonder tijd (level via de launcher, obstakel overgeslagen) geen score.
    if (Number.isFinite(bericht.tijd) && bericht.tijd > 0) {
      const score = { id: krabbels[0]?.id ?? `${Date.now()}`, tijd: Math.round(bericht.tijd), krabbels };
      scores.push(score);
      laatste = score;
      snoeiScores();
      bewaarScores();
      stuurScorebord();
      stuurNaar("ipad", { type: "uitslag", tijd: score.tijd, plaats: plaatsVan(score.id) });
      console.log(`Score ${score.tijd} ms: plaats ${plaatsVan(score.id)} van ${scores.length}`);
    }
  }

  if (
    bericht.type === "scoreswissen" &&
    (socket.rol === "wereld" || socket.rol === "launcher")
  ) {
    scores = [];
    laatste = null;
    bewaarScores();
    stuurScorebord();
    console.log("Scores gewist");
  }

  if (bericht.type === "verwijder" && socket.rol === "launcher") {
    const na = verwijderKrabbel(bericht.id, { bewoners, scores });
    if (na.bewoners.length === bewoners.length) return;
    const scoreWeg = na.scores.length !== scores.length;
    if (laatste) laatste = na.scores.find((score) => score.id === laatste.id) ?? null;
    bewoners = na.bewoners;
    scores = na.scores;
    bewaarWereld();
    bewaarScores();
    stuurNaar("wereld", { type: "vertrek", id: bericht.id });
    stuurScorebord();
    stuurAantal();
    stuurLaatste();
    console.log(`Krabbel ${bericht.id} verwijderd${scoreWeg ? " (en zijn score)" : ""}`);
  }

  if (
    bericht.type === "leegmaken" &&
    (socket.rol === "wereld" || socket.rol === "launcher")
  ) {
    bewoners = [];
    bewaarWereld();
    stuurNaar("wereld", { type: "bewoners", lijst: bewoners });
    stuurAantal();
    stuurLaatste();
    console.log("Wereld leeggemaakt");
  }
}

wss.on("connection", (socket) => {
  socket.leeft = true;
  socket.on("pong", () => {
    socket.leeft = true;
  });
  socket.on("message", (data) => {
    try {
      verwerk(socket, JSON.parse(data));
    } catch {
      console.log("Fout bericht genegeerd");
    }
  });

  socket.on("close", () => {
    if (socket.rol === "ipad") {
      laatLos(socket);
      console.log(`iPad ${socket.speler} weg`);
      // Herlaadt of herverbindt de iPad, dan leeft zijn nieuwe verbinding al: het spel hoeft niets te weten.
      const terug = [...wss.clients].some(
        (c) => c !== socket && c.rol === "ipad" && c.speler === socket.speler && open(c),
      );
      if (!terug) stuurNaar("spel", { type: "weg", speler: socket.speler });
      regelAftellen();
    }
    if (socket.rol === "spel") {
      console.log("Spel weg");
      // Bij herladen verbindt het nieuwe spel soms al voor het oude weg is: dan de pijl laten staan.
      if (![...wss.clients].some((c) => c !== socket && c.rol === "spel" && open(c))) {
        uitnodiging = false;
        stuurNaar("ipad", { type: "uitnodiging", aan: uitnodiging });
      }
      stuurNaar("launcher", { type: "stand", scene: null });
      const ander = [...wss.clients].some((c) => c !== socket && c.rol === "spel" && open(c));
      if (!ander) {
        bezig = false;
        stuurNaar("ipad", { type: "status", bezig });
      }
    }
    if (socket.rol === "launcher") console.log("Launcher weg");
    if (socket.rol === "wereld") console.log("Wereld weg");
  });
});

setInterval(() => {
  if (beurt.spreker && Date.now() - beurt.sinds > MAX_BEURT) geefDoor();
  wss.clients.forEach((client) => {
    if (client.rol !== "ipad" || !client.laatstePing) return;
    if (Date.now() - client.laatstePing < TIME_OUT) return;
    client.laatstePing = null;
    console.log(`iPad ${client.speler} te lang stil`);
    stuurNaar("spel", { type: "weg", speler: client.speler });
    regelAftellen();
  });
  const wachtTeLang = [...wss.clients].some(
    (c) => c.rol === "ipad" && open(c) && c.klaarVoor && Date.now() - c.klaarSinds > AFTEL_WACHT_MAX,
  );
  if (wachtTeLang) {
    console.log("Een iPad wachtte te lang op de andere: het aftellen begint nu");
    regelAftellen(true);
  }
}, 1000);

// Hartslag: wie niet antwoordt op een ping is weg (netwerk valt stil zonder melding) en wordt opgeruimd.
// Het bericht zelf laat spel, wereld en iPads merken dat de server nog leeft.
setInterval(() => {
  const tekst = JSON.stringify({ type: "hartslag" });
  wss.clients.forEach((client) => {
    client.gemist = client.leeft ? 0 : (client.gemist ?? 0) + 1;
    if (client.gemist >= MAX_GEMIST) {
      console.log(`Verbinding zonder antwoord opgeruimd (${client.rol ?? "onbekend"})`);
      client.terminate();
      return;
    }
    client.leeft = false;
    if (open(client)) {
      client.ping();
      client.send(tekst);
    }
  });
}, HARTSLAG);

server.on("error", (fout) => {
  if (fout.code === "EADDRINUSE") {
    console.log(`Poort ${POORT} is al in gebruik. Draait de server al?`);
    process.exit(1);
  }
  throw fout;
});

server.listen(POORT, () => {
  console.log(`Server draait op poort ${POORT}`);
  Object.values(networkInterfaces())
    .flat()
    .filter((adres) => adres.family === "IPv4" && !adres.internal)
    .forEach((adres) => {
      console.log(`iPad 1: http://${adres.address}:${POORT}/ipad/?speler=1`);
      console.log(`iPad 2: http://${adres.address}:${POORT}/ipad/?speler=2`);
    });
});
