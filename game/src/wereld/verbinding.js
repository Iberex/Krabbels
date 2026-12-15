import { SERVER } from "../config.js";

// De server stuurt elke paar seconden een hartslag. Blijft het stil, dan is het netwerk weg zonder melding.
const STIL_NA = 9000;
let socket = null;
let laatsteBericht = 0;
let ontvanger = null;

function verbind() {
  const mijn = new WebSocket(SERVER);
  socket = mijn;
  laatsteBericht = Date.now();
  mijn.addEventListener("open", () => {
    if (socket === mijn) stuurWereld({ type: "hallo", rol: "wereld" });
  });
  mijn.addEventListener("close", () => {
    if (socket === mijn) setTimeout(() => socket === mijn && verbind(), 2000);
  });
  mijn.addEventListener("message", (event) => {
    if (socket !== mijn) return;
    laatsteBericht = Date.now();
    const bericht = JSON.parse(event.data);
    if (bericht.type !== "hartslag") ontvanger(bericht);
  });
}

export function verbindWereld(opBericht) {
  ontvanger = opBericht;
  verbind();
  setInterval(() => {
    if (Date.now() - laatsteBericht < STIL_NA) return;
    const oud = socket;
    verbind();
    try {
      oud.close();
    } catch {}
  }, 1000);
}

export function stuurWereld(bericht) {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(bericht));
  }
}
