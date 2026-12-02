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

export const BEEN_DIKTE = 8;
export const BENEN = {
  kort: { lengte: 50, heupen: [-45, 45], voet: 20, knie: 0, poot: 0, pas: 21, til: 15, wip: 9, stappen: 2.2 },
  lang: { lengte: 130, heupen: [-38, 38], voet: 30, knie: 10, poot: 0, pas: 51, til: 33, wip: 21, stappen: 0.85 },
  poten: { lengte: 30, heupen: [-80, -30, 30, 80], voet: 0, knie: 0, poot: 8, pas: 12, til: 10, wip: 4, stappen: 4 },
};
