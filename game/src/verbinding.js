import { SERVER, BRON } from "./config.js";
import { femto } from "./beweging/femto.js";
import { LEVELS, TUTORIAL, EERSTE } from "./levels/levels.js";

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
const wachtrij = [];

const STIL_NA = 9000;
let laatsteBericht = 0;

function verbind() {
  const mijn = new WebSocket(SERVER);
  socket = mijn;
  laatsteBericht = Date.now();

  mijn.addEventListener("open", () => {
    if (socket !== mijn) return;
    ipads.verbonden = true;
    laatsteBericht = Date.now();
    stuur({ type: "hallo", rol: "spel" });
    wachtrij.splice(0).forEach(stuur);
  });

  mijn.addEventListener("close", () => {
    if (socket !== mijn) return;
    ipads.verbonden = false;
    ipads.tekenaars.clear();
    setTimeout(verbind, 2000);
  });

  mijn.addEventListener("message", (event) => {
    if (socket !== mijn) return;
    laatsteBericht = Date.now();
    const bericht = JSON.parse(event.data);
    if (bericht.type === "tekent") ipads.tekenaars.add(bericht.speler);
    if (bericht.type === "gestopt" || bericht.type === "weg") {
      ipads.tekenaars.delete(bericht.speler);
    }
    if (bericht.type === "tekening") {
      ipads.tekenaars.delete(bericht.speler);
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
  if (!socket || Date.now() - laatsteBericht < STIL_NA) return;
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

export function stuur(bericht) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(bericht));
  } else if (bericht.type === "fout") {
    wachtrij.push(bericht);
  }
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
