import { RESOLUTION } from "../config.js";

export const MARGE = 6;
const STAP = 3;
const RUW = 0.8;
const RAND = 1.4;
const RAND_KLEUR = "#3b3b3b";
const KORREL = 0.55;
const SCHADUW = "rgba(0, 0, 0, 0.25)";

function scheurRand(ctx, w, h) {
  const punten = [];
  const zijde = (x0, y0, x1, y1) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / STAP));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const ruis = () => (Math.random() - 0.5) * 2 * RUW;
      punten.push([x0 + (x1 - x0) * t + ruis(), y0 + (y1 - y0) * t + ruis()]);
    }
  };
  zijde(0, 0, w, 0);
  zijde(w, 0, w, h);
  zijde(w, h, 0, h);
  zijde(0, h, 0, 0);
  ctx.beginPath();
  punten.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

export function maakPapier(scene, x, y, w, h) {
  const sleutel = `papier_${x}_${y}_${w}_${h}`;
  if (scene.textures.exists(sleutel)) scene.textures.remove(sleutel);
  const k = RESOLUTION;
  const doek = scene.textures.createCanvas(
    sleutel,
    Math.ceil((w + 2 * MARGE) * k),
    Math.ceil((h + 2 * MARGE) * k),
  );
  const ctx = doek.getContext();
  ctx.setTransform(k, 0, 0, k, MARGE * k, MARGE * k);
  scheurRand(ctx, w, h);
  const patroon = ctx.createPattern(
    scene.textures.get("papier").getSourceImage(),
    "repeat",
  );
  patroon.setTransform(new DOMMatrix().scale(KORREL));
  ctx.save();
  ctx.shadowColor = SCHADUW;
  ctx.shadowBlur = 4 * k;
  ctx.shadowOffsetY = k;
  ctx.fillStyle = patroon;
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = RAND;
  ctx.strokeStyle = RAND_KLEUR;
  ctx.stroke();
  doek.refresh();
  return scene.add
    .image(x - MARGE, y - MARGE, sleutel)
    .setOrigin(0)
    .setScale(1 / k);
}
