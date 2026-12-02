export const SIZE = { width: 800, height: 450 };

export const RESOLUTION = Math.max(
  (window.innerWidth * window.devicePixelRatio) / SIZE.width,
  (window.innerHeight * window.devicePixelRatio) / SIZE.height,
);

export const CAMERA_DISTANCE = 618;
export const CAMERA_RIGHT = 125;
export const CAMERA_UP = 125;
export const GROUND_DEPTH = 28;
export const OBSTACLE_DEPTH = 17;
export const SILHOUET_SCHAAL = 1.2;
export const AFTELLEN = 3000;
export const SERVER = `ws://${location.hostname}:3000`;
export const KRABBEL_MAAT = 60;
export const VOLG_AFSTAND = 70;

export const BENEN = {
  kort: { lengte: 10, heupen: [-6, 6], pas: 4, til: 3, stappen: 2.2, wip: 2, voet: 4, knie: false, poot: 0 },
  lang: { lengte: 24, heupen: [-5, 5], pas: 9, til: 6, stappen: 0.85, wip: 4, voet: 6, knie: true, poot: 0 },
  poten: { lengte: 10, heupen: [-12, -4, 4, 12], pas: 2, til: 2, stappen: 4, wip: 1, voet: 0, knie: false, poot: 2 },
};
