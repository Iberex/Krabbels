import { KRABBEL_MAAT } from "../config.js";
import { gebaren, GEBAAR } from "../beweging/gebaren.js";
import { brugHoek } from "../levels/obstakels.js";
import { figuurKlaar, tekenFiguur } from "./figuur.js";
import { STAND, metHoogte } from "./pose.js";

const BOVEN_KRABBEL = 4;
const TOON_AFSTAND = 60;
const BREED = 90;
const HOOG = 84;
const VOET_Y = 80;
const FIGUUR = 0.11;
const SCHERPTE = 4;
const DUUR = 1200;
const BEELDEN_PER_SECONDE = 15;

const VOORDOEN = {
  muur: () => ({ ...STAND, lift: 220 }),
  plafond: () => metHoogte(STAND, -1, false, true),
  gat: (gat) => {
    const hoek = brugHoek(gat);
    return { ...STAND, sR: hoek, eR: 0, sL: hoek, eL: 0 };
  },
  ladder: () => ({ ...STAND, sR: 75, eR: 0, sL: -75, eL: 0 }),
};

function meng(van, naar, deel) {
  const pose = { ...van };
  for (const [naam, waarde] of Object.entries(naar)) {
    const begin = van[naam] ?? 0;
    pose[naam] = begin + (waarde - begin) * deel;
  }
  return pose;
}

export class Ballon {
  constructor(scene) {
    this.scene = scene;
    this.stap = null;
    this.element = document.getElementById("ballon");
    this.doek = this.element.querySelector("canvas");
    this.doek.width = BREED * SCHERPTE;
    this.doek.height = HOOG * SCHERPTE;
    this.doek.style.width = `${BREED}em`;
    this.doek.style.height = `${HOOG}em`;
    scene.events.once("shutdown", () => this.toon(false));
  }

  toon(zien) {
    this.element.classList.toggle("zichtbaar", zien);
  }

  teken(obstakel) {
    const ctx = this.doek.getContext("2d");
    ctx.setTransform(SCHERPTE, 0, 0, SCHERPTE, 0, 0);
    ctx.clearRect(0, 0, BREED, HOOG);
    const tijd = this.scene.time.now / DUUR;
    const deel = (1 - Math.cos(tijd * Math.PI * 2)) / 2;
    const pose = meng(STAND, VOORDOEN[obstakel.soort](obstakel), deel);
    tekenFiguur(ctx, pose, BREED / 2, VOET_Y, FIGUUR);
  }

  update(obstakel) {
    const { block } = this.scene;
    const zien =
      obstakel !== undefined &&
      obstakel.stop - block.x < TOON_AFSTAND &&
      gebaren.stilSinds !== null &&
      performance.now() - gebaren.stilSinds >= GEBAAR.stilTijd &&
      figuurKlaar();
    this.toon(zien);
    if (!zien) return;

    const camera = this.scene.cameras.main;
    const doek = this.scene.game.canvas.getBoundingClientRect();
    const schaal = (doek.width / this.scene.scale.width) * camera.zoom;
    const x = block.x - camera.worldView.x;
    const y = block.y - KRABBEL_MAAT - BOVEN_KRABBEL - camera.worldView.y;
    this.element.style.fontSize = `${schaal}px`;
    this.element.style.left = `${doek.left + x * schaal}px`;
    this.element.style.top = `${doek.top + y * schaal}px`;

    const stap = Math.floor((this.scene.time.now / 1000) * BEELDEN_PER_SECONDE);
    if (stap === this.stap) return;
    this.stap = stap;
    this.teken(obstakel);
  }
}
