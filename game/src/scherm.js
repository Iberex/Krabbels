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

// vullen: het beeld vult altijd het hele scherm (zoals Senne's demo, #stage = max(100vw, 177.78vh));
// op een scherm dat niet 16:9 is valt er dan een randje weg, in plaats van dat je naast het beeld kijkt.
export function volgScherm(scene, middenX, { vullen = false } = {}) {
  const pas = () => {
    const { width, height } = scene.scale.gameSize;
    const passen = vullen ? Math.max : Math.min;
    scene.cameras.main.setZoom(
      passen(width / SIZE.width, height / SIZE.height),
    );
    scene.cameras.main.centerOn(middenX(), SIZE.height / 2);
  };
  pas();
  scene.scale.on("resize", pas);
  scene.events.once("shutdown", () => scene.scale.off("resize", pas));
}

export function zetOpScherm(scene, element, x, y) {
  const camera = scene.cameras.main;
  const doek = scene.game.canvas.getBoundingClientRect();
  const schaal = (doek.width / scene.scale.width) * camera.zoom;
  element.style.fontSize = `${schaal}px`;
  element.style.left = `${doek.left + (x - camera.worldView.x) * schaal}px`;
  element.style.top = `${doek.top + (y - camera.worldView.y) * schaal}px`;
}
