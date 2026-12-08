import * as Phaser from "phaser";
import { Waitscreen } from "./scenes/Waitscreen.js";
import { GameScene } from "./scenes/GameScene.js";
import { EndScene } from "./scenes/EndScene.js";
import "./beweging/mediapipe.js";
import { maakSpel } from "./scherm.js";
const config = {
  type: Phaser.AUTO,
  backgroundColor: "#c1e3eb",
  physics: {
    default: "arcade",
    arcade: { gravity: { y: 900 } },
  },
  scene: [Waitscreen, GameScene, EndScene],
};

maakSpel(config);
