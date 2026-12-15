// De droomballon in het begin van het intro: een denkwolkje met de eindwereld erin,
// als een portaal ("daar gaan we naartoe"). Hangt los in beeld, rechtsboven.
// Getekend op een 2D-canvas (wolk + bolletjes + de eindwereld erin geknipt), één keer per scene.
import { SIZE } from "../config.js";

export const EINDWERELD = { sleutel: "end_screen", bestand: "wereld/end_screen.png", rand: 4 };

const SLEUTEL = "droomballon";
const SCHERPTE = 3;
export const BREED = 268;
export const HOOG = 200;
const LIJN = "#3a3836";
const PAPIER = "#fffdf6";

// De wolk: een ellips van bollen rond het midden, plus drie bolletjes naar linksonder.
const WOLK = { x: 134, y: 90, rx: 88, ry: 52, bollen: 9, bol: 30 };
const BOLLETJES = [
  { x: 42, y: 164, r: 11 },
  { x: 24, y: 180, r: 7 },
  { x: 11, y: 190, r: 4 },
];
const RAAM = { x: WOLK.x, y: WOLK.y, rx: 84, ry: 50 };

export function laadEindwereld(scene) {
  if (!scene.textures.exists(EINDWERELD.sleutel))
    scene.load.image(EINDWERELD.sleutel, EINDWERELD.bestand);
}

function bollen() {
  const lijst = [];
  for (let i = 0; i < WOLK.bollen; i++) {
    const hoek = (i / WOLK.bollen) * Math.PI * 2;
    const r = WOLK.bol * (i % 2 ? 0.9 : 1.1);
    lijst.push({ x: WOLK.x + Math.cos(hoek) * WOLK.rx, y: WOLK.y + Math.sin(hoek) * WOLK.ry, r });
  }
  return [...lijst, { x: WOLK.x, y: WOLK.y, rx: WOLK.rx, ry: WOLK.ry }];
}

function vorm(ctx, b, extra = 0) {
  ctx.beginPath();
  if (b.rx) ctx.ellipse(b.x, b.y, b.rx + extra, b.ry + extra, 0, 0, Math.PI * 2);
  else ctx.arc(b.x, b.y, b.r + extra, 0, Math.PI * 2);
}

export function tekenWolk(ctx, beeld) {
  const alles = [...bollen(), ...BOLLETJES];
  // zachte schaduw onder alles
  ctx.save();
  ctx.fillStyle = "rgba(40, 30, 20, 0.18)";
  ctx.translate(3, 4);
  for (const b of alles) { vorm(ctx, b, 3); ctx.fill(); }
  ctx.restore();
  // eerst de omtrek (dik), dan het papier erover: zo blijft enkel de buitenrand van de wolk over
  ctx.fillStyle = LIJN;
  for (const b of alles) { vorm(ctx, b, 3); ctx.fill(); }
  ctx.fillStyle = PAPIER;
  for (const b of alles) { vorm(ctx, b); ctx.fill(); }

  // het portaal: de eindwereld in een ovaal raam, met een gloed langs de rand
  ctx.save();
  vorm(ctx, RAAM);
  ctx.clip();
  const { rand } = EINDWERELD;
  const bw = beeld.width - rand * 2;
  const bh = beeld.height - rand * 2;
  const schaal = Math.max((RAAM.rx * 2) / bw, (RAAM.ry * 2) / bh);
  const w = bw * schaal;
  const h = bh * schaal;
  ctx.drawImage(beeld, rand, rand, bw, bh, RAAM.x - w / 2, RAAM.y - h / 2, w, h);
  const gloed = ctx.createRadialGradient(RAAM.x, RAAM.y, RAAM.ry * 0.8, RAAM.x, RAAM.y, RAAM.rx);
  gloed.addColorStop(0, "rgba(255, 253, 246, 0)");
  gloed.addColorStop(1, "rgba(255, 253, 246, 0.6)");
  ctx.fillStyle = gloed;
  ctx.fillRect(0, 0, BREED, HOOG);
  ctx.restore();
}

function maakTextuur(scene) {
  if (scene.textures.exists(SLEUTEL)) return true;
  if (!scene.textures.exists(EINDWERELD.sleutel)) return false;
  const beeld = scene.textures.get(EINDWERELD.sleutel).getSourceImage();
  const doek = scene.textures.createCanvas(SLEUTEL, BREED * SCHERPTE, HOOG * SCHERPTE);
  const ctx = doek.getContext();
  ctx.scale(SCHERPTE, SCHERPTE);
  tekenWolk(ctx, beeld);
  doek.refresh();
  return true;
}

// Zet de droomballon in beeld (na `vertraging` ms) en geeft een object met destroy() terug.
export function toonDroomballon(scene, vertraging = 2500) {
  if (!maakTextuur(scene)) return null;
  const x = scene.pageX + SIZE.width - BREED / 2 - 20;
  const y = HOOG / 2 + 6;
  const ballon = scene.add.image(x, y, SLEUTEL).setScale(0).setDepth(20).setAlpha(0);
  scene.tweens.add({
    targets: ballon,
    scale: 1 / SCHERPTE,
    alpha: 1,
    duration: 600,
    delay: vertraging,
    ease: "Back.easeOut",
    onComplete: () => {
      scene.tweens.add({ targets: ballon, y: y - 5, duration: 1600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    },
  });
  return {
    destroy() {
      scene.tweens.killTweensOf(ballon);
      scene.tweens.add({
        targets: ballon,
        alpha: 0,
        scale: 0.9 / SCHERPTE,
        duration: 400,
        onComplete: () => ballon.destroy(),
      });
    },
  };
}
