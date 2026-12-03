import * as Phaser from "phaser";
import { WereldScene } from "./WereldScene.js";
import { maakSpel } from "../scherm.js";

maakSpel({
  type: Phaser.AUTO,
  backgroundColor: "#f4efe6",
  scene: [WereldScene],
});
