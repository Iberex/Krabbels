import { RESOLUTION, KRABBEL_MAAT } from "../config.js";
import { brugHoek } from "../levels/obstakels.js";
import { figuurKlaar, tekenFiguur } from "./figuur.js";
import { STAND, metHoogte } from "./pose.js";

const BREED = 120;
const HOOG = 110;
const STAART = 14;
const HOEK = 20;
const BOVEN_KRABBEL = 6;
const TOON_AFSTAND = 250;
const FIGUUR = 0.11;
const VOET_Y = 82;
const DUUR = 1200;
const BEELDEN_PER_SECONDE = 15;

const VOORDOEN = {
  muur: () => ({ ...STAND, lift: 220 }),
  plafond: () => metHoogte(STAND, -1, false, true),
  gat: (gat) => {
    const hoek = brugHoek(gat);
    return { ...STAND, sR: hoek, eR: 0, sL: hoek, eL: 0 };
  },
  ladder: () => ({ ...STAND, sR: 75, eR: 0, sL: -75, eL: 0 }),
};

function meng(van, naar, deel) {
  const pose = { ...van };
  for (const [naam, waarde] of Object.entries(naar)) {
    const begin = van[naam] ?? 0;
    pose[naam] = begin + (waarde - begin) * deel;
  }
  return pose;
}

function tekenVorm(ctx) {
  const onder = HOOG - STAART - 2;
  const midden = BREED / 2;
  ctx.fillStyle = "#f4efe6";
  ctx.strokeStyle = "#333333";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(midden - 10, onder);
  ctx.lineTo(midden, HOOG - 2);
  ctx.lineTo(midden + 10, onder);
  ctx.arcTo(BREED - 2, onder, BREED - 2, 2, HOEK);
  ctx.arcTo(BREED - 2, 2, 2, 2, HOEK);
  ctx.arcTo(2, 2, 2, onder, HOEK);
  ctx.arcTo(2, onder, midden - 10, onder, HOEK);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export class Ballon {
  constructor(scene) {
    this.scene = scene;
    this.px = RESOLUTION;
    this.stap = null;
    if (scene.textures.exists("ballon")) scene.textures.remove("ballon");
    this.doek = scene.textures.createCanvas(
      "ballon",
      Math.ceil(BREED * this.px),
      Math.ceil(HOOG * this.px),
    );
    this.beeld = scene.add
      .image(0, 0, "ballon")
      .setOrigin(0.5, 1)
      .setScale(1 / this.px)
      .setDepth(2)
      .setVisible(false);
  }

  teken(obstakel) {
    const ctx = this.doek.getContext();
    ctx.setTransform(this.px, 0, 0, this.px, 0, 0);
    ctx.clearRect(0, 0, BREED, HOOG);
    tekenVorm(ctx);
    const tijd = this.scene.time.now / DUUR;
    const deel = (1 - Math.cos(tijd * Math.PI * 2)) / 2;
    const pose = meng(STAND, VOORDOEN[obstakel.soort](obstakel), deel);
    tekenFiguur(ctx, pose, BREED / 2, VOET_Y, FIGUUR);
    this.doek.refresh();
  }

  update(obstakel) {
    const { block } = this.scene;
    const zien =
      obstakel !== undefined &&
      obstakel.stop - block.x < TOON_AFSTAND &&
      figuurKlaar();
    this.beeld.setVisible(zien);
    if (!zien) return;
    this.beeld.setPosition(block.x, block.y - KRABBEL_MAAT - BOVEN_KRABBEL);

    const stap = Math.floor((this.scene.time.now / 1000) * BEELDEN_PER_SECONDE);
    if (stap === this.stap) return;
    this.stap = stap;
    this.teken(obstakel);
  }
}
