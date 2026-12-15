export const SIZE = { width: 800, height: 450 };

export const RESOLUTION = Math.min(
  (window.innerWidth * window.devicePixelRatio) / SIZE.width,
  (window.innerHeight * window.devicePixelRatio) / SIZE.height,
);

export const CAMERA_DISTANCE = 618;
export const CAMERA_RIGHT = 125;
export const CAMERA_UP = 125;
export const GROUND_DEPTH = 28;
export const OBSTACLE_DEPTH = 17;
export const SILHOUET_SCHAAL = 0.42;
export const AFTELLEN = 1000;
// Spel en server draaien op dezelfde pc: localhost is niet afhankelijk van het netwerk.
export const SERVER = `ws://${new URLSearchParams(location.search).get("server") ?? "localhost"}:3000`;
export const KRABBEL_MAAT = 70;
export const VOLG_AFSTAND = 100;
export const TEST = new URLSearchParams(location.search).has("test");
export const BRON =
  new URLSearchParams(location.search).get("bron") ??
  localStorage.getItem("bron") ??
  "femto";
export const KAAL = new URLSearchParams(location.search).has("kaal");
export const KAAL_KLEUR = {
  grond: 0xd9d4c7,
  obstakel: 0x9a958a,
  lijn: 0xff821c,
};
