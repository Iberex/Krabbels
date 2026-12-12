export const LOW = 367.5;
export const MID = 317.5;
export const HIGH = 267.5;

const VIER_SOLO = {
  ground: [
    { x: 0, w: 225, top: MID },
    { x: 375, w: 150, top: MID },
    { x: 675, w: 125, top: LOW },
  ],
};

const VIER_SAMEN = {
  ground: [
    { x: 0, w: 225, top: MID },
    { x: 675, w: 125, top: LOW },
  ],
  samenbrug: true,
};

export const LEVELS = [
  {
    ground: [
      { x: 0, w: 225, top: LOW },
      { x: 362.5, w: 437.5, top: LOW },
    ],
    walls: [{ x: 554, w: 92, h: 69, top: LOW }],
  },

  {
    ground: [
      { x: 0, w: 316, top: LOW },
      { x: 316, w: 484, top: HIGH },
    ],
    ladders: [{ x: 276, top: HIGH - 45, bottom: LOW }],
    ceilings: [{ x: 560, w: 80, bottom: HIGH - 57 }],
  },

  {
    ground: [
      { x: 0, w: 225, top: HIGH },
      { x: 375, w: 425, top: MID },
    ],
    walls: [{ x: 554, w: 92, h: 69, top: MID }],
  },
  VIER_SAMEN,

  {
    ground: [
      { x: 0, w: 616, top: LOW },
      { x: 616, w: 184, top: HIGH },
    ],
    ceilings: [{ x: 260, w: 80, bottom: LOW - 57 }],
    ladders: [{ x: 576, top: HIGH - 45, bottom: LOW }],
    gate: { x: 718, top: HIGH },
  },
];

export const TUTORIAL = [
  {
    ground: [
      { x: 0, w: 250, top: LOW },
      { x: 375, w: 175, top: LOW },
      { x: 675, w: 125, top: MID },
    ],
  },
  {
    ground: [{ x: 0, w: 800, top: MID }],
    walls: [
      { x: 250, w: 92, h: 69, top: MID },
      { x: 550, w: 92, h: 69, top: MID },
    ],
  },
  {
    ground: [{ x: 0, w: 800, top: MID }],
    ceilings: [
      { x: 220, w: 80, bottom: MID - 57 },
      { x: 520, w: 80, bottom: MID - 57 },
    ],
  },
];

export const EERSTE = 1 - TUTORIAL.length;

export function kiesSpelers(aantal) {
  LEVELS[3] = aantal > 1 ? VIER_SAMEN : VIER_SOLO;
}

export function samenSpelen() {
  return LEVELS[3] === VIER_SAMEN;
}

export function gatenVan(level) {
  return level.ground.flatMap((ground, j) => {
    const volgende = level.ground[j + 1];
    if (!volgende || volgende.x <= ground.x + ground.w) return [];
    return [
      {
        links: ground.x + ground.w,
        rechts: volgende.x,
        van: ground.top,
        naar: volgende.top,
      },
    ];
  });
}

export function pagina(level) {
  return level < 1 ? TUTORIAL[level - EERSTE] : LEVELS[level - 1];
}
