import { toeval } from "./beweging.js";

// Snippers van gescheurd papier, vanuit de twee onderhoeken. Coördinaten van 1920 x 1080.
const KLEUREN = ["#24367e", "#ff821c", "#ffc93c", "#2fbf8f", "#ff6b5b", "#a9b7e8", "#c86fb0"];
const REM = 1.5;

export function maakSnippers(aantal, zaad = 7) {
  const r = toeval(zaad);
  return Array.from({ length: aantal }, (_, i) => {
    const links = i % 2 === 0;
    const hoek = ((links ? 52 : 128) + (r() - 0.5) * 50) * (Math.PI / 180);
    const kracht = 1300 + r() * 1500;
    const maat = 16 + r() * 20;
    const hoeken = r() < 0.3 ? 3 : 4;
    return {
      x: links ? -20 : 1940,
      y: 1060,
      vx: Math.cos(hoek) * kracht,
      vy: -Math.sin(hoek) * kracht,
      val: 150 + r() * 130,
      wacht: r() * 0.5,
      draai: r() * 6.28,
      tempo: (r() - 0.5) * 7,
      kantel: 2 + r() * 4,
      zwier: 20 + r() * 40,
      kleur: KLEUREN[Math.floor(r() * KLEUREN.length)],
      vorm: Array.from({ length: hoeken }, (_, h) => {
        const a = (h / hoeken) * 6.283 + (r() - 0.5) * 0.5;
        return [Math.cos(a) * maat * (0.8 + r() * 0.5), Math.sin(a) * maat * (0.6 + r() * 0.5)];
      }),
    };
  });
}

export function tekenSnippers(ctx, snippers, leeftijd, alfa = 1) {
  if (leeftijd <= 0 || alfa <= 0) return;
  for (const s of snippers) {
    const a = leeftijd - s.wacht;
    if (a <= 0) continue;
    const uit = (1 - Math.exp(-REM * a)) / REM;
    const x = s.x + s.vx * uit + Math.sin(a * 2 + s.draai) * s.zwier;
    const y = s.y + s.vy * uit + s.val * a;
    if (y > 1140) continue;
    ctx.save();
    ctx.globalAlpha = alfa;
    ctx.translate(x, y);
    ctx.rotate(s.draai + a * s.tempo);
    ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(a * s.kantel)));
    ctx.beginPath();
    s.vorm.forEach(([px, py]) => ctx.lineTo(px, py));
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#fffdf8";
    ctx.stroke();
    ctx.fillStyle = s.kleur;
    ctx.fill();
    ctx.restore();
  }
}
