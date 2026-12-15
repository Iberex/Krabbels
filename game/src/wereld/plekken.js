// De gedeelde wereld: Figma JEF26-DESIGN, frame "end_screen" (node 551:2).
// Alles in design-px van 1920 × 1080; y = bovenkant van het gras = waar de voeten staan.

export const PLATFORMS = {
  linksBoven: { y: 442, van: 300, tot: 710 }, // met de deur
  rechtsBoven: { y: 559, van: 1180, tot: 1840 },
  linksOnder: { y: 799, van: 80, tot: 470 },
  rechtsOnder: { y: 799, van: 960, tot: 1840 },
};

// Hier komt een nieuwe Krabbel naar buiten.
export const DEUR = { x: 150, y: 442, platform: "linksBoven" };

// De getekende lijnen tussen de oranje ankers, net als in het spel: dezelfde krijttekening,
// geknipt uit wereld-export/levels/03-tekenlijnen.svg (brug uit level 1, helling uit level 3).
// beeld = waar de PNG komt (linksboven), pad = waar de voeten lopen.
export const LIJNEN = {
  brug: {
    beeld: { x: 540, y: 722, bestand: "wereld/brug.png" },
    pad: [{ x: 545, y: 799 }, ...boogPunten({ x: 570, y: 797 }, { x: 870, y: 797 }, 52), { x: 895, y: 799 }],
  },
  helling: {
    beeld: { x: 752, y: 413, bestand: "wereld/helling.png" },
    pad: [{ x: 740, y: 442 }, { x: 784, y: 444 }, { x: 1080, y: 562 }, { x: 1120, y: 559 }],
  },
};

// Verbindingen tussen de platforms, in beide richtingen: over een lijn lopen, of een sprongetje naar beneden.
export const VERBINDINGEN = [
  { a: "linksBoven", b: "rechtsBoven", lijn: "helling" },
  { a: "linksOnder", b: "rechtsOnder", lijn: "brug" },
  { a: "linksBoven", ax: 700, b: "linksOnder", bx: 440, hoogte: 60 },
  { a: "rechtsBoven", ax: 1180, b: "rechtsOnder", bx: 1000, hoogte: 50 },
];

function buren(platform) {
  return VERBINDINGEN.flatMap((v) => {
    const heen = v.a === platform;
    if (!heen && v.b !== platform) return [];
    const naar = heen ? v.b : v.a;
    if (v.lijn) {
      const pad = heen ? LIJNEN[v.lijn].pad : [...LIJNEN[v.lijn].pad].reverse();
      return [{ naar, af: pad[0].x, op: pad.at(-1).x, pad }];
    }
    return [{ naar, af: heen ? v.ax : v.bx, op: heen ? v.bx : v.ax, hoogte: v.hoogte }];
  });
}

function boogPunten(van, naar, hoogte, stappen = 12) {
  return Array.from({ length: stappen + 1 }, (_, i) => boog(van, naar, hoogte, i / stappen));
}

// De stappen van (platform, x) naar (doel, doelX): lopen en springen, de kortste weg in sprongen.
export function route(platform, x, doel, doelX) {
  const vorige = new Map([[platform, null]]);
  const rij = [platform];
  while (rij.length > 0) {
    const nu = rij.shift();
    if (nu === doel) break;
    buren(nu).forEach((buur) => {
      if (vorige.has(buur.naar)) return;
      vorige.set(buur.naar, { van: nu, sprong: buur });
      rij.push(buur.naar);
    });
  }
  if (!vorige.has(doel)) return [];
  const sprongen = [];
  for (let p = doel; vorige.get(p); p = vorige.get(p).van) sprongen.unshift(vorige.get(p));
  const stappen = [];
  sprongen.forEach(({ van, sprong }) => {
    stappen.push({ soort: "loop", platform: van, x: sprong.af, y: PLATFORMS[van].y });
    if (sprong.pad) {
      stappen.push({ soort: "pad", platform: sprong.naar, punten: sprong.pad });
      return;
    }
    stappen.push({
      soort: "spring",
      platform: sprong.naar,
      van: { x: sprong.af, y: PLATFORMS[van].y },
      naar: { x: sprong.op, y: PLATFORMS[sprong.naar].y },
      hoogte: sprong.hoogte,
    });
  });
  stappen.push({ soort: "loop", platform: doel, x: doelX, y: PLATFORMS[doel].y });
  return stappen;
}

// Een plek om te staan: op een platform, niet te dicht bij de anderen.
export function kiesPlek(bezet, kans = Math.random, afstand = 120) {
  const namen = Object.keys(PLATFORMS);
  let beste = null;
  for (let poging = 0; poging < 30; poging++) {
    const platform = namen[Math.floor(kans() * namen.length)];
    const { van, tot } = PLATFORMS[platform];
    const x = van + kans() * (tot - van);
    const dichtste = Math.min(
      Infinity,
      ...bezet.filter((b) => b.platform === platform).map((b) => Math.abs(b.x - x)),
    );
    if (dichtste >= afstand) return { platform, x };
    if (!beste || dichtste > beste.dichtste) beste = { platform, x, dichtste };
  }
  return { platform: beste.platform, x: beste.x };
}

export function padLengte(punten) {
  return punten.slice(1).reduce((som, p, i) => som + Math.hypot(p.x - punten[i].x, p.y - punten[i].y), 0);
}

// Het punt op een lijn van punten na een afstand (design-px) vanaf het begin.
export function opPad(punten, afstand) {
  let over = Math.max(0, afstand);
  for (let i = 1; i < punten.length; i++) {
    const a = punten[i - 1];
    const b = punten[i];
    const stuk = Math.hypot(b.x - a.x, b.y - a.y);
    if (over <= stuk) {
      const k = stuk === 0 ? 1 : over / stuk;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
    over -= stuk;
  }
  return { ...punten.at(-1) };
}

// Een sprong als boog: t van 0 tot 1.
export function boog(van, naar, hoogte, t) {
  const top = Math.min(van.y, naar.y) - hoogte;
  const x = van.x + (naar.x - van.x) * t;
  // parabool door van, top en naar
  const y = (1 - t) * (1 - t) * van.y + 2 * (1 - t) * t * (2 * top - (van.y + naar.y) / 2) + t * t * naar.y;
  return { x, y };
}
