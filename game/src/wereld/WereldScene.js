import * as Phaser from "phaser";
import { SIZE, RESOLUTION } from "../config.js";
import { verbindWereld } from "./verbinding.js";

export class WereldScene extends Phaser.Scene {
  constructor() {
    super("wereld");
  }

  create() {
    this.cameras.main.setZoom(RESOLUTION);
    this.cameras.main.centerOn(SIZE.width / 2, SIZE.height / 2);
    verbindWereld((bericht) => console.log(bericht));
  }
}
