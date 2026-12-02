// Praat met femto/brug.py. Werkt de brug niet, dan blijft alles leeg
// en speelt de game gewoon verder met de toetsen.
const ADRES = "ws://localhost:8765";

export const femto = {
  verbonden: false,
  fps: 0,
  speler: null, // laatste gegevens van speler 1, of null
  masker: null, // het silhouet als <img>, of null
  voeten: 1, // waar de voeten staan in het masker (0 = boven, 1 = onder)
  links: 0.15, // deel van het dieptebeeld dat de linkerrand van het scherm is
  rechts: 0.85, // ...en de rechterrand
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
    setTimeout(verbind, 2000); // over 2 seconden opnieuw proberen
  });

  socket.addEventListener("message", (event) => {
    const bericht = JSON.parse(event.data);
    femto.fps = bericht.fps;
    femto.speler = bericht.speler;

    if (!bericht.speler) {
      femto.masker = null;
      return;
    }
    const plaatje = new Image();
    plaatje.addEventListener("load", () => {
      if (!femto.speler) return; // intussen weg
      femto.masker = plaatje;
      femto.voeten = bericht.speler.voeten;
    });
    plaatje.src = bericht.speler.masker;
  });
}

verbind();
