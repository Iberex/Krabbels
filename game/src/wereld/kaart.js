export const BOVEN = 190;
export const MIDDEN = 240;
export const ONDER = 335;

export const DOZEN = [
  { left: -100, right: 330, top: BOVEN },
  { left: 450, right: 900, top: MIDDEN },
  { left: -100, right: 235, top: ONDER },
  { left: 360, right: 900, top: ONDER },
];

export const SCHUIN = { van: 330, tot: 450 };
export const BOOG = { van: 235, tot: 360, hoogte: 40 };
export const LADDER = { x: 650, top: MIDDEN - 45, bottom: ONDER };
export const DEUR = { x: 60, top: BOVEN };

export function hoogte(lijn, x) {
  if (lijn === "boven") {
    if (x <= SCHUIN.van) return BOVEN;
    if (x >= SCHUIN.tot) return MIDDEN;
    const t = (x - SCHUIN.van) / (SCHUIN.tot - SCHUIN.van);
    return BOVEN + t * (MIDDEN - BOVEN);
  }
  if (x <= BOOG.van || x >= BOOG.tot) return ONDER;
  const t = (x - BOOG.van) / (BOOG.tot - BOOG.van);
  return ONDER - Math.sin(t * Math.PI) * BOOG.hoogte;
}
