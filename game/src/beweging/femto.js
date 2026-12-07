import { leesGebaren } from "./gebaren.js";
import { BRON } from "../config.js";

const ADRES = "ws://localhost:8765";

export const femto = {
  verbonden: false,
  fps: 0,
  speler: null,
};

function verbind() {
  const socket = new WebSocket(ADRES);

  socket.addEventListener("open", () => {
    femto.verbonden = true;
  });

  socket.addEventListener("close", () => {
    femto.verbonden = false;
    femto.speler = null;
    leesGebaren(null);
    setTimeout(verbind, 2000);
  });

  socket.addEventListener("message", (event) => {
    const bericht = JSON.parse(event.data);
    femto.fps = bericht.fps;
    femto.speler = bericht.speler;
    leesGebaren(bericht.speler, performance.now());
  });
}

if (BRON === "femto") verbind();
