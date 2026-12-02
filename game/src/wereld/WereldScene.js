import * as Phaser from "phaser";
import {
  SIZE,
  RESOLUTION,
  CAMERA_DISTANCE,
  CAMERA_RIGHT,
  CAMERA_UP,
  GROUND_DEPTH,
} from "../config.js";
import { DOZEN, SCHUIN, BOOG, LADDER, DEUR, hoogte } from "./kaart.js";
import { verbindWereld } from "./verbinding.js";

function project(x, y, z, vanish) {
  const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE - z);
  return {
    x: vanish.x + (x - vanish.x) * scale,
    y: vanish.y + (y - vanish.y) * scale,
  };
}

export class WereldScene extends Phaser.Scene {
  constructor() {
    super("wereld");
  }

  create() {
    this.cameras.main.setZoom(RESOLUTION);
    this.cameras.main.centerOn(SIZE.width / 2, SIZE.height / 2);
    this.tekenKaart();
    verbindWereld((bericht) => console.log(bericht));
  }

  tekenKaart() {
    const vanish = {
      x: SIZE.width / 2 + CAMERA_RIGHT,
      y: SIZE.height / 2 - CAMERA_UP,
    };
    const dozen = DOZEN.map((doos) => ({ ...doos, bottom: SIZE.height + 100 }));
    [dozen.slice(0, 2), dozen.slice(2)].forEach((laag, i) => {
      const graphics = this.add.graphics().setDepth(i - 3);
      this.drawBoxes(graphics, laag, GROUND_DEPTH, vanish);
    });

    const brug = this.add.graphics().setDepth(0);
    brug.lineStyle(6, 0x8d6e63);
    brug.lineBetween(
      SCHUIN.van,
      hoogte("boven", SCHUIN.van),
      SCHUIN.tot,
      hoogte("boven", SCHUIN.tot),
    );
    const punten = [];
    for (let x = BOOG.van; x <= BOOG.tot; x += 5) {
      punten.push({ x, y: hoogte("onder", x) });
    }
    brug.strokePoints(punten);

    this.add
      .rectangle(LADDER.x, LADDER.top, 40, LADDER.bottom - LADDER.top, 0x8d6e63)
      .setOrigin(0.5, 0)
      .setDepth(-1);
    this.add
      .rectangle(DEUR.x, DEUR.top, 40, 80, 0x2e86ab)
      .setOrigin(0.5, 1)
      .setDepth(-1);
  }

  drawBoxes(graphics, boxes, depth, vanish) {
    graphics.clear();
    boxes.forEach((box) => this.drawSide(graphics, box, depth, vanish));
    boxes.forEach((box) => this.drawTop(graphics, box, depth, vanish));
    boxes.forEach((box) => this.drawFront(graphics, box, depth, vanish));
  }

  drawTop(graphics, box, depth, vanish) {
    if (box.top < vanish.y) return;

    graphics.fillStyle(0x6b6b6b);
    graphics.fillPoints(
      [
        project(box.left, box.top, depth, vanish),
        project(box.left, box.top, -depth, vanish),
        project(box.right, box.top, -depth, vanish),
        project(box.right, box.top, depth, vanish),
      ],
      true,
    );
  }
  drawSide(graphics, box, depth, vanish) {
    let x = null;
    if (box.right < vanish.x) x = box.right;
    if (box.left > vanish.x) x = box.left;
    if (x === null) return;

    graphics.fillStyle(0x1f1f1f);
    graphics.fillPoints(
      [
        project(x, box.top, depth, vanish),
        project(x, box.top, -depth, vanish),
        project(x, box.bottom, -depth, vanish),
        project(x, box.bottom, depth, vanish),
      ],
      true,
    );
  }

  drawFront(graphics, box, depth, vanish) {
    graphics.fillStyle(0x333333);
    graphics.fillPoints(
      [
        project(box.left, box.top, depth, vanish),
        project(box.right, box.top, depth, vanish),
        project(box.right, box.bottom, depth, vanish),
        project(box.left, box.bottom, depth, vanish),
      ],
      true,
    );
  }
}
