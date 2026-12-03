// Het eindscherm (na de deur): de eindwereld loopt vol met de Krabbels die er al wonen (eerdere tekeningen,
// aangevuld met de placeholder). De Krabbel van het kind stapt uit de deur en loopt een stukje, en als iedereen er
// is, zwaait hij nog een keer (armen zwaaien, huppen, zwaailijntjes). Daarna is het gedaan (game.js gaat terug
// naar het wachtscherm). Coördinaten van het eindscherm (1920 × 1080, loopvlakken EIND in wereld.js).
const PLEKKEN = [ // [x, grondhoogte, kant waar hij binnenkomt (-1 = links, 1 = rechts)]
  [640, 442, -1], [770, 442, -1],
  [1160, 559, 1], [1380, 559, 1], [1640, 559, 1], [1840, 559, 1],
  [110, 799, -1], [300, 799, -1], [470, 799, -1],
  [960, 799, 1], [1190, 799, 1], [1420, 799, 1], [1730, 799, 1],
];
const T = { binnen: 0.6, tussen: 0.35, zwaai: [8.2, 10.6], einde: 11.6 };
const SNEL = 300, KRABBEL_X = 430;

export function maakEindfeest({ lopers, getekend }) {
  const E = { t: -1, lijst: [] };
  // de volgorde waarin ze binnenkomen: om en om links en rechts
  const volgorde = PLEKKEN.map((p, i) => i).sort((a, b) => ((a * 7) % 13) - ((b * 7) % 13));
  return {
    start() {
      E.t = 0;
      E.lijst = PLEKKEN.map(([x, y, kant], i) => ({ x: kant < 0 ? -140 : 2060, doel: x, y, kant, i, start: T.binnen + volgorde.indexOf(i) * T.tussen, loopt: false }));
    },
    stop() { E.t = -1; },
    get bezig() { return E.t >= 0; },
    get zwaai() { return E.t >= T.zwaai[0] && E.t < T.zwaai[1]; },
    get klaar() { return E.t >= T.einde; },
    update(dt) {
      if (E.t < 0) return;
      E.t += dt;
      for (const L of E.lijst) {
        const d = L.doel - L.x;
        L.loopt = E.t > L.start && Math.abs(d) > 1;
        if (L.loopt) L.x += Math.sign(d) * Math.min(SNEL * dt, Math.abs(d));
      }
    },
    // de toetsen voor de Krabbel van het kind: een stukje uit de deur lopen, en huppen bij het zwaaien
    stuur(S) {
      const k = { traag: 0.5 };
      if (E.t < 5 && S.x < KRABBEL_X) k.ArrowRight = true;
      const z = E.t - T.zwaai[0];
      if (z > 0 && E.t < T.zwaai[1] && (z % 0.8) < 0.1) k.Space = true;
      return k;
    },
    // de bewoners (achter de Krabbel van het kind tekenen); S = de spelstaat (voor de zwaailijntjes)
    teken(g, S) {
      if (E.t < 0) return;
      for (const L of [...E.lijst].sort((a, b) => a.y - b.y)) {
        if (E.t < L.start) continue;
        // wie stilstaat kijkt naar het midden en hupt af en toe zacht
        const dir = L.loopt ? -L.kant : L.x < 960 ? 1 : -1;
        const hup = L.loopt ? 0 : Math.max(0, Math.sin(E.t * 3 + L.i * 1.7)) ** 8 * 18;
        lopers.teken(g, L.i + 1, L.x, L.y - hup, 0.9, dir, E.t + L.i * 0.4, { loopt: L.loopt, zonder: getekend.wobbel?.id });
      }
    },
    // zwaailijntjes naast de Krabbel van het kind (na de Krabbel tekenen)
    tekenZwaai(g, S) {
      if (!this.zwaai) return;
      const z = E.t - T.zwaai[0], a = Math.min(1, z / 0.3, (T.zwaai[1] - E.t) / 0.3);
      g.save(); g.globalAlpha = a; g.strokeStyle = "#24367e"; g.lineWidth = 6; g.lineCap = "round";
      for (const kant of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          const r = 34 + i * 22, w = Math.sin(z * 9 + i) * 0.25;
          g.beginPath(); g.arc(S.x + kant * 70, S.y - 170, r, (kant < 0 ? Math.PI : 0) - 0.5 + w, (kant < 0 ? Math.PI : 0) + 0.5 + w); g.stroke();
        }
      }
      g.restore();
    },
  };
}
