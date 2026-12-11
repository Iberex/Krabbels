import { KRABBEL_MAAT } from "../config.js";
import { GEBAAR } from "../beweging/gebaren.js";
import { zetOpScherm } from "../scherm.js";
import { figuurKlaar, tekenFiguur } from "./figuur.js";
import { STAND } from "./pose.js";
import { voordoenPose, wieIsAanDeBeurt, meng } from "./voordoen.js";
import { spelerVan } from "./spelers.js";

const BOVEN_KRABBEL = 4;
const BREED = 90;
const HOOG = 84;
const VOET_Y = 80;
const FIGUUR = 0.11;
const SCHERPTE = 4;
const DUUR = 1200;
const BEELDEN_PER_SECONDE = 15;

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
    const wie = wieIsAanDeBeurt(obstakel);
    const speler = wie.find((s) => !obstakel.brug?.houdt[s]) ?? wie[0] ?? 0;
    const pose = meng(STAND, voordoenPose(obstakel, speler), deel);
    tekenFiguur(ctx, pose, BREED / 2, VOET_Y, FIGUUR, spelerVan(speler).kleur);
  }

  update(obstakel, stil) {
    const { block } = this.scene;
    const zien = stil >= GEBAAR.ballonTijd && figuurKlaar();
    this.toon(zien);
    if (!zien) return;

    zetOpScherm(
      this.scene,
      this.element,
      block.x,
      block.y - KRABBEL_MAAT - BOVEN_KRABBEL,
    );

    const stap = Math.floor((this.scene.time.now / 1000) * BEELDEN_PER_SECONDE);
    if (stap === this.stap) return;
    this.stap = stap;
    this.teken(obstakel);
  }
}
