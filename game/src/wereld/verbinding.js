import { SERVER } from "../config.js";

let socket = null;

export function verbindWereld(opBericht) {
  socket = new WebSocket(SERVER);

  socket.addEventListener("open", () => {
    stuurWereld({ type: "hallo", rol: "wereld" });
  });

  socket.addEventListener("close", () => {
    setTimeout(() => verbindWereld(opBericht), 2000);
  });

  socket.addEventListener("message", (event) => {
    opBericht(JSON.parse(event.data));
  });
}

export function stuurWereld(bericht) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(bericht));
  }
}
