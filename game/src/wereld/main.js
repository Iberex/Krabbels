import * as Phaser from "phaser";
import { WereldScene } from "./WereldScene.js";
import { SIZE, RESOLUTION } from "../config.js";

new Phaser.Game({
  type: Phaser.AUTO,
  width: Math.round(SIZE.width * RESOLUTION),
  height: Math.round(SIZE.height * RESOLUTION),
  backgroundColor: "#f4efe6",
  scale: {
    mode: Phaser.Scale.ENVELOP,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [WereldScene],
});
