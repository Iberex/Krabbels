import { RESOLUTION, KRABBEL_MAAT } from "../config.js";

const BREED = 120;
const HOOG = 110;
const STAART = 14;
const HOEK = 20;
const BOVEN_KRABBEL = 6;
const TOON_AFSTAND = 250;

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
    this.teken();
  }

  teken() {
    const ctx = this.doek.getContext();
    ctx.setTransform(this.px, 0, 0, this.px, 0, 0);
    ctx.clearRect(0, 0, BREED, HOOG);
    tekenVorm(ctx);
    this.doek.refresh();
  }

  update(obstakel) {
    const { block } = this.scene;
    const zien =
      obstakel !== undefined && obstakel.stop - block.x < TOON_AFSTAND;
    this.beeld.setVisible(zien);
    if (!zien) return;
    this.beeld.setPosition(block.x, block.y - KRABBEL_MAAT - BOVEN_KRABBEL);
  }
}
