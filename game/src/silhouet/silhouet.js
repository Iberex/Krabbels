import { SIZE, RESOLUTION, SILHOUET_SCHAAL } from "../config.js";
import { femto, schermX } from "../femto.js";
import { gebaren } from "../gebaren.js";
import { figuurKlaar, tekenFiguur } from "./figuur.js";
import { STAND, uitLichaam, metHoogte } from "./pose.js";

const BREED = 900;
const HOOG = 1000;
const VOET = 940;
const DEKKING = 0.75;
const DIEPTE = -7.5;
const ONDER_KRABBEL = 60;
const VEER = 4;

export class Silhouet {
  constructor(scene) {
    this.scene = scene;
    this.px = SILHOUET_SCHAAL * RESOLUTION;
    this.getekend = null;
    this.voetY = null;
    this.doelY = null;
    this.vaart = 0;
    if (scene.textures.exists("pop")) scene.textures.remove("pop");
    this.doek = scene.textures.createCanvas(
      "pop",
      Math.ceil(BREED * this.px),
      Math.ceil(HOOG * this.px),
    );
    this.beeld = scene.add
      .image(0, 0, "pop")
      .setOrigin(0.5, VOET / HOOG)
      .setScale(1 / RESOLUTION)
      .setDepth(DIEPTE)
      .setAlpha(DEKKING)
      .setVisible(false);
  }

  teken(pose) {
    const ctx = this.doek.getContext();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.doek.width, this.doek.height);
    tekenFiguur(ctx, pose, (BREED / 2) * this.px, VOET * this.px, this.px);
    this.doek.refresh();
  }

  volgHoogte(grond) {
    if (grond !== null) {
      this.doelY = Math.min(SIZE.height, grond + ONDER_KRABBEL);
    }
    if (this.doelY === null) return;
    this.voetY ??= this.doelY;
    const dt = Math.min(0.05, this.scene.game.loop.delta / 1000);
    this.vaart +=
      ((this.doelY - this.voetY) * VEER * VEER - this.vaart * 2 * VEER) * dt;
    this.voetY += this.vaart * dt;
  }

  update(grond) {
    this.volgHoogte(grond);
    const speler = femto.speler;
    const zichtbaar = speler !== null && figuurKlaar();
    this.beeld.setVisible(zichtbaar);
    if (!zichtbaar) return;
    if (speler !== this.getekend) {
      const houding = uitLichaam(speler.gewrichten) ?? STAND;
      this.teken(metHoogte(houding, gebaren.hoogte, gebaren.ladder));
      this.getekend = speler;
    }

    const camera = this.scene.cameras.main;
    const links = camera.scrollX + camera.width / 2 - SIZE.width / 2;
    this.beeld.setPosition(
      links + schermX(speler.x),
      this.voetY ?? SIZE.height,
    );
  }
}
