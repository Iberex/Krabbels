import * as Phaser from "phaser";
import { Waitscreen } from "./scenes/Waitscreen.js";
import { GameScene } from "./scenes/GameScene.js";
import { EndScene } from "./scenes/EndScene.js";
import { maakSpel } from "./scherm.js";
import { BRON } from "./config.js";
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

if (BRON === "mediapipe") import("./beweging/mediapipe.js");
