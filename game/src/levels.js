export const LOW = 306.25;
export const MID = 256.25;
export const HIGH = 206.25;

export const LEVELS = [
  {
    ground: [
      { x: 0, w: 237.5, top: LOW },
      { x: 362.5, w: 437.5, top: LOW },
    ],
    walls: [{ x: 560, w: 80, h: 67, top: LOW }],
  },

  {
    ground: [
      { x: 0, w: 362.5, top: LOW },
      { x: 362.5, w: 437.5, top: HIGH },
    ],
    ladders: [{ x: 278, top: HIGH - 45, bottom: LOW }],
    ceilings: [{ x: 560, w: 80, bottom: HIGH - 57 }],
  },

  {
    ground: [
      { x: 0, w: 237.5, top: HIGH },
      { x: 362.5, w: 437.5, top: MID },
    ],
    walls: [{ x: 560, w: 80, h: 67, top: MID }],
  },

  {
    ground: [
      { x: 0, w: 237.5, top: MID },
      { x: 362.5, w: 175, top: MID },
      { x: 662.5, w: 137.5, top: LOW },
    ],
  },

  {
    ground: [
      { x: 0, w: 662.5, top: LOW },
      { x: 662.5, w: 137.5, top: HIGH },
    ],
    ceilings: [{ x: 260, w: 80, bottom: LOW - 57 }],
    ladders: [{ x: 578, top: HIGH - 45, bottom: LOW }],
    gate: { x: 700, top: HIGH },
  },
];
