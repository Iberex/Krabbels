import * as Phaser from "phaser";
import { launcher } from "../verbinding.js";

export class EndScene extends Phaser.Scene {
  constructor() {
    super("end");
  }

  create() {
    launcher.scene = "end";
    this.time.delayedCall(3000, () => this.scene.start("wait"));

    const title = document.getElementById("title");
    title.textContent = "Einde";
    title.classList.add("end");
  }
}
