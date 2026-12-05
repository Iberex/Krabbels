import { leesGebaren } from "./gebaren.js";

const ADRES = "ws://localhost:8765";

export const femto = {
  verbonden: false,
  fps: 0,
  speler: null,
  masker: null,
  voeten: 1,
  x: 0.5,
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
