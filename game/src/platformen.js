import { SIZE } from "./config.js";

const SCHAAL = SIZE.height / 1080;
const TEGEL = { begin: 7650 - 810, breedte: 3760, aantal: 3 };
const LEVELS_VANAF = 7680;

export function laadPlatformen(scene) {
  for (let i = 0; i < TEGEL.aantal; i++) {
    scene.load.image(`platform_${i}`, `platforms/platform_${i}.png`);
  }
}

export function toonPlatformen(scene) {
  const links = (TEGEL.begin - LEVELS_VANAF) * SCHAAL;
  for (let i = 0; i < TEGEL.aantal; i++) {
    scene.add
      .image(links + i * TEGEL.breedte * SCHAAL, 0, `platform_${i}`)
      .setOrigin(0)
      .setScale(SCHAAL)
      .setDepth(-2);
  }
}
