const PUNTEN = 70;
const RUW = 0.012;
const MAX = 0.05;
const WIT = 5;
const RAND = 1.2;
const WIT_KLEUR = "#f4f3ef";
const RAND_KLEUR = "#3b3b3b";

function scheurLijn(breedte, hoogte) {
  const punten = [];
  let x = 0;
  for (let i = 0; i <= PUNTEN; i++) {
    x += (Math.random() - 0.5) * 2 * RUW * breedte;
    x = Math.max(-MAX * breedte, Math.min(MAX * breedte, x));
    punten.push([breedte / 2 + x, (hoogte * i) / PUNTEN]);
  }
  return punten;
}

function tekenHelft(scene, sleutel, beeld, lijn, rand) {
  const { width, height } = beeld;
  const k = height / 450;
  if (scene.textures.exists(sleutel)) scene.textures.remove(sleutel);
  const doek = scene.textures.createCanvas(sleutel, width, height);
  const ctx = doek.getContext();
  const pad = () => {
    ctx.beginPath();
    lijn.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  };
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(rand, 0);
  lijn.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(rand, height);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(beeld, 0, 0);
  ctx.lineJoin = ctx.lineCap = "round";
  pad();
  ctx.strokeStyle = WIT_KLEUR;
  ctx.lineWidth = 2 * WIT * k;
  ctx.stroke();
  pad();
  ctx.strokeStyle = RAND_KLEUR;
  ctx.lineWidth = 2 * RAND * k;
  ctx.stroke();
  ctx.restore();
  doek.refresh();
}

export function maakScheur(scene, beeld) {
  const lijn = scheurLijn(beeld.width, beeld.height);
  tekenHelft(scene, "scheur_links", beeld, lijn, 0);
  tekenHelft(scene, "scheur_rechts", beeld, lijn, beeld.width);
  return ["scheur_links", "scheur_rechts"];
}
