import { gebaren, leesGebaren } from "./gebaren.js";
import { BRON } from "../config.js";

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
  const socket = new WebSocket(ADRES);

  socket.addEventListener("open", () => {
    femto.verbonden = true;
  });

  socket.addEventListener("close", () => {
    femto.verbonden = false;
    femto.spelers = [null, null];
    gebaren.forEach((staat) => leesGebaren(staat, null));
    setTimeout(verbind, OPNIEUW_NA);
  });

  // Elk bericht meteen verwerken: geen wachtrij, dus de gebaren zijn altijd van het nieuwste beeld.
  socket.addEventListener("message", (event) => {
    const bericht = JSON.parse(event.data);
    const nu = performance.now();
    femto.fps = bericht.fps;
    femto.spelers = bericht.spelers;
    femto.spelers.forEach((speler, s) => leesGebaren(gebaren[s], speler, nu));
    meet(bericht, nu);
  });
}

if (BRON === "femto") verbind();
