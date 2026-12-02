import { SIZE } from "./config.js";
import { leesGebaren } from "./gebaren.js";

const ADRES = "ws://localhost:8765";
const KALIBRATIE = "krabbels-femto-kalibratie";

export const femto = {
  verbonden: false,
  fps: 0,
  speler: null,
  masker: null,
  voeten: 1,
  x: 0.5,
  links: 0.15,
  rechts: 0.85,
};

function verbind() {
  const socket = new WebSocket(ADRES);

  socket.addEventListener("open", () => {
    femto.verbonden = true;
  });

  socket.addEventListener("close", () => {
    femto.verbonden = false;
    femto.speler = null;
    femto.masker = null;
    leesGebaren(null);
    setTimeout(verbind, 2000);
  });

  socket.addEventListener("message", (event) => {
    const bericht = JSON.parse(event.data);
    femto.fps = bericht.fps;
    femto.speler = bericht.speler;
    leesGebaren(bericht.speler, performance.now());

    if (!bericht.speler) {
      femto.masker = null;
      return;
    }
    const plaatje = new Image();
    plaatje.addEventListener("load", () => {
      if (!femto.speler) return;
      femto.masker = plaatje;
      femto.voeten = bericht.speler.voeten;
      femto.x = bericht.speler.x;
    });
    plaatje.src = bericht.speler.masker;
  });
}

verbind();

const bewaard = JSON.parse(localStorage.getItem(KALIBRATIE) ?? "null");
if (bewaard) {
  femto.links = bewaard.links;
  femto.rechts = bewaard.rechts;
}

let volgendeRand = "links";

export function kalibreer() {
  if (!femto.speler) return "Kalibratie: niemand gezien";

  if (volgendeRand === "links") {
    femto.links = femto.speler.x;
    volgendeRand = "rechts";
    return "Linkerrand bewaard. Ga naar de rechterrand en druk K.";
  }

  volgendeRand = "links";
  if (femto.speler.x - femto.links < 0.1) {
    femto.links = 0.15;
    femto.rechts = 0.85;
    return "Rechts moet rechts van links liggen. Begin opnieuw met K.";
  }
  femto.rechts = femto.speler.x;
  localStorage.setItem(KALIBRATIE, JSON.stringify({ links: femto.links, rechts: femto.rechts }));
  return "Kalibratie klaar.";
}

export function schermX(x) {
  return ((x - femto.links) / (femto.rechts - femto.links)) * SIZE.width;
}
