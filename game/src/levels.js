export const LOW = 368;
export const MID = 318;
export const HIGH = 268;

export const LEVELS = [
  {
    ground: [
      { x: 0, w: 225, top: LOW },
      { x: 375, w: 425, top: LOW },
    ],
    walls: [{ x: 580, w: 40, h: 69, top: LOW }],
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
    walls: [{ x: 580, w: 40, h: 69, top: MID }],
  },
  {
    ground: [
      { x: 0, w: 225, top: MID },
      { x: 375, w: 150, top: MID },
      { x: 675, w: 125, top: LOW },
    ],
  },

  {
    ground: [
      { x: 0, w: 550, top: LOW },
      { x: 550, w: 250, top: HIGH },
    ],
    ceilings: [{ x: 260, w: 80, bottom: LOW - 57 }],
    ladders: [{ x: 510, top: HIGH - 45, bottom: LOW }],
    gate: { x: 700, top: HIGH },
  },
];
