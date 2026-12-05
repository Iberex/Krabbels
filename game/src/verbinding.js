import { SERVER } from "./config.js";

export const ipads = {
  verbonden: false,
  tekenaars: new Set(),
  tekeningen: new Map(),
};

let socket = null;

function verbind() {
  socket = new WebSocket(SERVER);

  socket.addEventListener("open", () => {
    ipads.verbonden = true;
    stuur({ type: "hallo", rol: "spel" });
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
  });
}

export function stuur(bericht) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(bericht));
  }
}

verbind();
