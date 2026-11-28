import * as Phaser from "phaser";
import { GameScene } from "./scenes/GameScene.js";
import { EndScene } from "./scenes/EndScene.js";
import { SIZE } from "./config.js";
const config = {
  type: Phaser.AUTO,
  width: SIZE.width,
  height: SIZE.height,
  backgroundColor: "#f4efe6",
  scale: {
    mode: Phaser.Scale.ENVELOP,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: "arcade",
    arcade: { gravity: { y: 900 } },
  },
  scene: [GameScene, EndScene],
};

new Phaser.Game(config);
