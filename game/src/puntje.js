import { zetOpScherm } from "./scherm.js";

const GROOTTE = 0.17;
const NAAST_KRABBEL = 55;
const BOVEN_GROND = 15;
const VOLG_SNELHEID = 4;
const TEKEN_SNELHEID = 20;
const VLIEG_AFSTAND = 4;
const PUNT = {
  rust: [50, 84],
  zweven: [41, 80],
};

export class Puntje {
  constructor(scene) {
    this.scene = scene;
    this.element = document.getElementById("puntje");
    this.beeld = this.element.querySelector("img");
    this.x = null;
    this.y = null;
    Object.keys(PUNT).forEach((naam) => {
      new Image().src = `puntje/${naam}.gif`;
    });
    scene.events.once("shutdown", () => this.toon(false));
  }

  toon(zien) {
    this.element.classList.toggle("zichtbaar", zien);
  }

  naastKrabbel() {
    const { block } = this.scene;
    return { x: block.x + NAAST_KRABBEL, y: block.y - BOVEN_GROND };
  }

  zetAnimatie(naam) {
    const bron = `puntje/${naam}.gif`;
    if (this.beeld.getAttribute("src") !== bron) this.beeld.src = bron;
    this.beeld.style.width = `${this.beeld.naturalWidth * GROOTTE}em`;
    const [x, y] = PUNT[naam];
    this.beeld.style.transform = `translate(-${x}%, -${y}%)`;
  }

  update(tekenPunt) {
    const doel = tekenPunt ?? this.naastKrabbel();
    const dt = Math.min(0.05, this.scene.game.loop.delta / 1000);
    this.x ??= doel.x;
    this.y ??= doel.y;
    const snelheid = tekenPunt ? TEKEN_SNELHEID : VOLG_SNELHEID;
    const deel = 1 - Math.exp(-dt * snelheid);
    this.x += (doel.x - this.x) * deel;
    this.y += (doel.y - this.y) * deel;
    const vliegt =
      tekenPunt !== null ||
      Math.hypot(doel.x - this.x, doel.y - this.y) > VLIEG_AFSTAND;
    this.zetAnimatie(vliegt ? "zweven" : "rust");
    zetOpScherm(this.scene, this.element, this.x, this.y);
    this.toon(true);
  }
}
