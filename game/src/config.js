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
export const VOLG_AFSTAND = 20;

export const BENEN = {
  kort: { lengte: 10, pas: 4, stappen: 3, wip: 2, voet: 0 },
  lang: { lengte: 22, pas: 8, stappen: 2, wip: 3, voet: 0 },
  poten: { lengte: 12, pas: 5, stappen: 4, wip: 1, voet: 4 },
};
