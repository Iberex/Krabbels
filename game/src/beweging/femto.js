import { gebaren, leesGebaren } from "./gebaren.js";
import { BRON } from "../config.js";
import { maakVasthouder } from "./vasthouden.js";

const ADRES = "ws://localhost:8765";
const OPNIEUW_NA = 500;

export const femto = {
  verbonden: false,
  fps: 0,
  spelers: [null, null],
  // Elke seconde bijgewerkt, voor het debugscherm: hoeveel berichten, hoe oud het
  // camerabeeld was toen de brug het verstuurde, en het langste gat tussen twee berichten.
  meting: { berichten: 0, leeftijd: null, tussenMax: 0, toestand: "-" },
};

const houdVast = maakVasthouder();
const ids = [null, null];
let socket = null;

export function zetSpelers(nieuw, nu) {
  const lijst = houdVast(nieuw, nu);
  femto.spelers = lijst.map(({ speler }) => speler);
  lijst.forEach(({ speler, vers }, s) => {
    if (!vers) return;
    // Een ander kind op deze plek (de handvraag nam ze over): eerst alles vergeten, dan opnieuw ijken.
    const id = speler?.id ?? null;
    if (speler && ids[s] !== null && id !== null && id !== ids[s]) leesGebaren(gebaren[s], null, nu);
    ids[s] = speler ? id : null;
    leesGebaren(gebaren[s], speler, nu);
  });
}

// Naar de brug, bv. { type: "spel", actie: "handvraag", slot }. Zonder verbinding gebeurt er niets.
export function stuurNaarBrug(bericht) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(bericht));
}

const teller = { start: 0, aantal: 0, leeftijd: 0, metLeeftijd: 0, vorige: 0, tussenMax: 0 };

function meet(bericht, nu) {
  if (teller.vorige) teller.tussenMax = Math.max(teller.tussenMax, nu - teller.vorige);
  teller.vorige = nu;
  teller.aantal += 1;
  if (typeof bericht.t === "number") {
    teller.leeftijd += bericht.t;
    teller.metLeeftijd += 1;
  }
  if (nu - teller.start < 1000) return;
  const duur = (nu - teller.start) / 1000;
  femto.meting = {
    berichten: Math.round(teller.aantal / duur),
    leeftijd: teller.metLeeftijd ? Math.round(teller.leeftijd / teller.metLeeftijd) : null,
    tussenMax: Math.round(teller.tussenMax),
    toestand: bericht.toestand ?? "-",
  };
  Object.assign(teller, { start: nu, aantal: 0, leeftijd: 0, metLeeftijd: 0, tussenMax: 0 });
}

function verbind() {
  socket = new WebSocket(ADRES);

  socket.addEventListener("open", () => {
    femto.verbonden = true;
  });

  socket.addEventListener("close", () => {
    femto.verbonden = false;
    zetSpelers([null, null], Infinity);
    setTimeout(verbind, OPNIEUW_NA);
  });

  // Elk bericht meteen verwerken: geen wachtrij, dus de gebaren zijn altijd van het nieuwste beeld.
  socket.addEventListener("message", (event) => {
    const bericht = JSON.parse(event.data);
    const nu = performance.now();
    femto.fps = bericht.fps;
    zetSpelers(bericht.spelers, nu);
    meet(bericht, nu);
  });
}

if (BRON === "femto") verbind();
