import * as Phaser from "phaser";
import { SIZE } from "./config.js";

function maten() {
  return {
    width: Math.round(window.innerWidth * window.devicePixelRatio),
    height: Math.round(window.innerHeight * window.devicePixelRatio),
  };
}

export function maakSpel(config) {
  const spel = new Phaser.Game({
    ...config,
    ...maten(),
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  });
  window.addEventListener("resize", () => {
    const { width, height } = maten();
    spel.scale.setGameSize(width, height);
  });
}

export function volgScherm(scene, middenX) {
  const pas = () => {
    const { width, height } = scene.scale.gameSize;
    scene.cameras.main.setZoom(
      Math.min(width / SIZE.width, height / SIZE.height),
    );
    scene.cameras.main.centerOn(middenX(), SIZE.height / 2);
  };
  pas();
  scene.scale.on("resize", pas);
  scene.events.once("shutdown", () => scene.scale.off("resize", pas));
}
