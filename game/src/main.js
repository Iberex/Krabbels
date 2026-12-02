import * as Phaser from "phaser";
import { Waitscreen } from "./scenes/Waitscreen.js";
import { GameScene } from "./scenes/GameScene.js";
import { EndScene } from "./scenes/EndScene.js";
import { SIZE, RESOLUTION } from "./config.js";
const config = {
  type: Phaser.AUTO,
  width: Math.round(SIZE.width * RESOLUTION),
  height: Math.round(SIZE.height * RESOLUTION),
  backgroundColor: "#f4efe6",
  scale: {
    mode: Phaser.Scale.ENVELOP,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: "arcade",
    arcade: { gravity: { y: 900 } },
  },
  scene: [Waitscreen, GameScene, EndScene],
};

new Phaser.Game(config);
