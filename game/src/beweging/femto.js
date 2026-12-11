import { gebaren, leesGebaren } from "./gebaren.js";
import { BRON } from "../config.js";

const ADRES = "ws://localhost:8765";

export const femto = {
  verbonden: false,
  fps: 0,
  spelers: [null, null],
};

function verbind() {
  const socket = new WebSocket(ADRES);

  socket.addEventListener("open", () => {
    femto.verbonden = true;
  });

  socket.addEventListener("close", () => {
    femto.verbonden = false;
    femto.spelers = [null, null];
    gebaren.forEach((staat) => leesGebaren(staat, null));
    setTimeout(verbind, 2000);
  });

  socket.addEventListener("message", (event) => {
    const bericht = JSON.parse(event.data);
    femto.fps = bericht.fps;
    femto.spelers = bericht.spelers;
    const nu = performance.now();
    femto.spelers.forEach((speler, s) => leesGebaren(gebaren[s], speler, nu));
  });
}

if (BRON === "femto") verbind();
