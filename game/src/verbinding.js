import { SERVER, BRON } from "./config.js";
import { femto } from "./beweging/femto.js";
import { LEVELS, TUTORIAL, EERSTE } from "./levels/levels.js";

export const ipads = {
  verbonden: false,
  tekenaars: new Set(),
  tekeningen: new Map(),
  bewoners: [],
};

export const launcher = {
  scene: null,
  level: null,
  opdrachten: [],
};

let socket = null;
const wachtrij = [];

function verbind() {
  socket = new WebSocket(SERVER);

  socket.addEventListener("open", () => {
    ipads.verbonden = true;
    stuur({ type: "hallo", rol: "spel" });
    wachtrij.splice(0).forEach(stuur);
  });

  socket.addEventListener("close", () => {
    ipads.verbonden = false;
    ipads.tekenaars.clear();
    setTimeout(verbind, 2000);
  });

  socket.addEventListener("message", (event) => {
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
  });
}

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
