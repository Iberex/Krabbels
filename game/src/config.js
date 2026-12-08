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
export const AFTELLEN = 3000;
export const SERVER = `ws://${location.hostname}:3000`;
export const KRABBEL_MAAT = 70;
export const VOLG_AFSTAND = 100;
export const TEST = new URLSearchParams(location.search).has("test");
export const BRON =
  new URLSearchParams(location.search).get("bron") ??
  localStorage.getItem("bron") ??
  "femto";
