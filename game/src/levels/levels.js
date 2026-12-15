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

// Het intro (grijze papierwereld), volgens Figma JEF26-DESIGN node 249:6837.
// Elk obstakel komt er maar één keer in, zodat kinderen elke beweging één keer leren:
// brug, helling (op en af), muur, plafond (bukken, niet in Figma maar wel in de echte wereld), ladder.
const INTRO_SOLO = {
  ground: [
    { x: 0, w: 250, top: LOW },
    { x: 375, w: 175, top: LOW },
    { x: 675, w: 125, top: MID },
  ],
};

// Met twee spelers: één lange brug die ze samen tekenen (zoals de samenbrug in level 4).
const INTRO_SAMEN = {
  ground: [
    { x: 0, w: 140, top: LOW },
    { x: 565, w: 235, top: MID },
  ],
  samenbrug: true,
};

export const TUTORIAL = [
  INTRO_SOLO,
  {
    ground: [
      { x: 0, w: 165, top: MID },
      { x: 290, w: 510, top: LOW },
    ],
    walls: [{ x: 540, w: 92, h: 69, top: LOW }],
  },
  {
    ground: [
      { x: 0, w: 490, top: LOW },
      { x: 490, w: 310, top: HIGH },
    ],
    ceilings: [{ x: 200, w: 80, bottom: LOW - 57 }],
    ladders: [{ x: 450, top: HIGH - 45, bottom: LOW }],
  },
];

export const EERSTE = 1 - TUTORIAL.length;

export function kiesSpelers(aantal) {
  LEVELS[3] = aantal > 1 ? VIER_SAMEN : VIER_SOLO;
  TUTORIAL[0] = aantal > 1 ? INTRO_SAMEN : INTRO_SOLO;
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
