import { SERVER, BRON } from "./config.js";
import { femto } from "./beweging/femto.js";
import { LEVELS, TUTORIAL, EERSTE } from "./levels/levels.js";
import { maakUitgaand } from "./uitgaand.js";
import { maakStilteWacht, STIL_NA } from "../Ipad/src/stilte.js";
import { zoef, ZOEF } from "./onboarding/zoef.js";

const LICHT_MS = 2500; // = LICHT.ms in licht.js (dat bestand draait op de server)
const ZOEF_NA = LICHT_MS / 1000 - ZOEF.duur * ZOEF.piek;

export const ipads = {
  verbonden: false,
  tekenaars: new Set(),
  tekeningen: new Map(),
  bewoners: [],
  scorebord: null,
};

export const launcher = {
  scene: null,
  level: null,
  opdrachten: [],
};

let socket = null;
const uitgaand = maakUitgaand();

const stilte = maakStilteWacht(STIL_NA);

function verbind() {
  const mijn = new WebSocket(SERVER);
  socket = mijn;
  stilte.gehoord(Date.now());

  mijn.addEventListener("open", () => {
    if (socket !== mijn) return;
    ipads.verbonden = true;
    stilte.gehoord(Date.now());
    stuur({ type: "hallo", rol: "spel" });
    uitgaand.naVerbinden().forEach(verstuur);
  });

  mijn.addEventListener("close", () => {
    if (socket !== mijn) return;
    ipads.verbonden = false;
    ipads.tekenaars.clear();
    setTimeout(verbind, 2000);
  });

  mijn.addEventListener("message", (event) => {
    if (socket !== mijn) return;
    stilte.gehoord(Date.now());
    const bericht = JSON.parse(event.data);
    if (bericht.type === "tekent") ipads.tekenaars.add(bericht.speler);
    if (bericht.type === "gestopt" || bericht.type === "weg") {
      ipads.tekenaars.delete(bericht.speler);
    }
    if (bericht.type === "tekening") {
      ipads.tekenaars.delete(bericht.speler);
      // Eén zoef per aangekomen tekening, met de piek als het lichtje (2,5 s, licht.js) het scherm bereikt.
      if (!ipads.tekeningen.has(bericht.speler)) zoef({ vertraging: ZOEF_NA });
      ipads.tekeningen.set(bericht.speler, bericht);
    }
    if (bericht.type === "bestuur") voerUit(bericht);
    if (bericht.type === "bewoners") ipads.bewoners = bericht.lijst;
    if (bericht.type === "scorebord") ipads.scorebord = bericht;
  });
}

// De server stuurt elke paar seconden een hartslag. Blijft het stil, dan is het netwerk
// weg zonder melding: laat die verbinding los en bouw een nieuwe op.
setInterval(() => {
  if (!socket || !stilte.isStil(Date.now())) return;
  const oud = socket;
  ipads.verbonden = false;
  ipads.tekenaars.clear();
  socket = null;
  try {
    oud.close();
  } catch {}
  verbind();
}, 1000);

function voerUit(bericht) {
  if (bericht.actie === "herladen") location.reload();
  if (bericht.actie === "invoer") {
    localStorage.setItem("bron", bericht.bron);
    location.reload();
  }
  launcher.opdrachten.push(bericht);
}

function verstuur(bericht) {
  socket.send(JSON.stringify(bericht));
}

export function stuur(bericht) {
  const open = socket?.readyState === WebSocket.OPEN;
  if (uitgaand.stuur(bericht, open)) verstuur(bericht);
}

function stuurStand() {
  stuur({
    type: "stand",
    scene: launcher.scene,
    level: launcher.level,
    eerste: EERSTE,
    tutorial: TUTORIAL.length,
    levels: LEVELS.length,
    bron: BRON,
    camera: femto.verbonden,
    inBeeld: femto.spelers.some((speler) => speler !== null),
    fps: femto.fps,
  });
}

window.addEventListener("error", (event) => {
  stuur({
    type: "fout",
    bericht: event.message,
    plek: `${event.filename}:${event.lineno}`,
  });
});

window.addEventListener("unhandledrejection", (event) => {
  stuur({ type: "fout", bericht: String(event.reason), plek: "" });
});

setInterval(stuurStand, 1000);

verbind();
