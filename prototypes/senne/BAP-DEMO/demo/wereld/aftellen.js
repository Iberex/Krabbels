// Aftellen van 3 tot 0 als het echte spel begint (na de tutorial, aan het begin van level 1).
// Tijdens het aftellen staat de Krabbel stil en loopt de timer nog niet (hud.js); bij 0 vertrekt alles.
// Geen tekst: grote papieren rondjes met het cijfer, elk 0,8 s; de 0 is oranje.
const STAP = 0.8, CIJFERS = [3, 2, 1, 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function maakAftellen() {
  const A = { t: -1 }; // -1 = niet bezig
  return {
    start() { A.t = 0; },
    stop() { A.t = -1; },
    get bezig() { return A.t >= 0; },
    // geeft true op het moment dat het aftellen gedaan is
    update(dt) {
      if (A.t < 0) return false;
      A.t += dt;
      if (A.t >= STAP * CIJFERS.length) { A.t = -1; return true; }
      return false;
    },
    // in wereldcoördinaten; cx = het midden van het beeld
    teken(g, cx, cy = 400) {
      if (A.t < 0) return;
      const i = Math.floor(A.t / STAP), u = A.t - i * STAP, cijfer = CIJFERS[i];
      const pop = u > 1 ? 1 : 1 - Math.exp(-8 * u) * Math.cos(12 * u), weg = clamp((STAP - u) / 0.12, 0, 1);
      g.save();
      g.translate(cx, cy); g.scale(pop * weg, pop * weg); g.rotate((i % 2 ? 1 : -1) * 0.05);
      g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 4; g.shadowOffsetX = 8; g.shadowOffsetY = 10;
      g.fillStyle = "#fffdf6"; g.beginPath(); g.arc(0, 0, 150, 0, Math.PI * 2); g.fill();
      g.shadowColor = "transparent";
      g.fillStyle = cijfer === 0 ? "#ff821c" : "#fdefd4"; g.beginPath(); g.arc(0, 0, 132, 0, Math.PI * 2); g.fill();
      g.lineWidth = 7; g.strokeStyle = "#24367e"; g.stroke();
      g.fillStyle = cijfer === 0 ? "#fffdf6" : "#24367e";
      g.font = '600 210px "Fredoka", ui-rounded, system-ui, sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(String(cijfer), 0, 12);
      g.restore();
    },
  };
}
