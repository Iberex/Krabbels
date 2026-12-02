// Praat met femto/brug.py. Werkt de brug niet, dan blijft alles leeg
// en speelt de game gewoon verder met de toetsen.
const ADRES = "ws://localhost:8765";

export const femto = {
  verbonden: false,
  fps: 0,
  speler: null, // laatste gegevens van speler 1, of null
};

function verbind() {
  const socket = new WebSocket(ADRES);

  socket.addEventListener("open", () => {
    femto.verbonden = true;
  });

  socket.addEventListener("close", () => {
    femto.verbonden = false;
    femto.speler = null;
    setTimeout(verbind, 2000); // over 2 seconden opnieuw proberen
  });

  socket.addEventListener("message", (event) => {
    const bericht = JSON.parse(event.data);
    femto.fps = bericht.fps;
    femto.speler = bericht.speler;
  });
}

verbind();
