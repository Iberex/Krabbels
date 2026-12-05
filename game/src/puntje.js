import { zetOpScherm } from "./scherm.js";
import { GEBAAR } from "./beweging/gebaren.js";

const GROOTTE = 0.17;
const NAAST_KRABBEL = 85;
const BOVEN_GROND = 15;
const VOLG_SNELHEID = 9;
const TEKEN_SNELHEID = 20;
const VLIEG_AFSTAND = 4;
const OVERKANT = 40;
const OVERKANT_AFSTAND = 150;
const PUNT = {
  rust: [50, 84],
  zweven: [41, 80],
  springen: [50, 90],
  bukken: [50, 84],
  "armen-wijd": [50, 84],
  "armen-omhoog": [50, 85],
};
const VOORDOEN = {
  muur: "springen",
  plafond: "bukken",
  gat: "armen-wijd",
  ladder: "armen-omhoog",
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

  overkant(obstakel) {
    if (obstakel === undefined) return null;
    if (obstakel.stop - this.scene.block.x > OVERKANT_AFSTAND) return null;
    const x = obstakel.rechts + OVERKANT;
    const grond = this.scene.grondOp(x) ?? this.scene.block.y;
    return { x, y: grond - BOVEN_GROND };
  }

  update(tekenPunt = null, obstakel = undefined, stil = 0) {
    const doel = tekenPunt ?? this.overkant(obstakel) ?? this.naastKrabbel();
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
    const voordoen = !vliegt && stil >= GEBAAR.voordoenTijd;
    if (voordoen) this.zetAnimatie(VOORDOEN[obstakel.soort]);
    else this.zetAnimatie(vliegt ? "zweven" : "rust");
    zetOpScherm(this.scene, this.element, this.x, this.y);
    this.toon(true);
  }
}
