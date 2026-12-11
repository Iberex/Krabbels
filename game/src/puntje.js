import { zetOpScherm } from "./scherm.js";
import { GEBAAR } from "./beweging/gebaren.js";

const GROOTTE = 0.17;
const NAAST_KRABBEL = 85;
const BOVEN_GROND = 15;
const VLIEG_SNELHEID = 230;
const TEKEN_SNELHEID = 600;
const REMMEN = 3;
const VERSNELLING = 5;
const TEKEN_VOLGEN = 15;
const VLIEG_AFSTAND = 4;
const AANGEKOMEN = 10;
const OVERKANT = 40;
const VOORUIT = 250;
const BOOG = 60;
const BOOG_VANAF = 40;
const BOOG_STEIL = 0.4;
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
  samenbrug: "armen-wijd",
};

export class Puntje {
  constructor(scene) {
    this.scene = scene;
    this.element = document.getElementById("puntje");
    this.beeld = this.element.querySelector("img");
    this.vergeet();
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
    const x = block.x + NAAST_KRABBEL;
    return { x, y: (this.scene.grondOp(x) ?? block.y) - BOVEN_GROND };
  }

  isBij({ x, y }) {
    return this.x !== null && Math.hypot(x - this.x, y - this.y) < AANGEKOMEN;
  }

  zetAnimatie(naam) {
    const bron = `puntje/${naam}.gif`;
    if (this.beeld.getAttribute("src") !== bron) this.beeld.src = bron;
    this.beeld.style.width = `${this.beeld.naturalWidth * GROOTTE}em`;
    const [x, y] = PUNT[naam];
    this.beeld.style.transform = `translate(-${x}%, -${y}%)`;
  }

  naarOverkant(obstakel) {
    if (obstakel === undefined) return this.naastKrabbel();
    if (obstakel.stop - this.scene.block.x > VOORUIT) return this.naastKrabbel();
    const x = obstakel.rechts + OVERKANT;
    const y = (this.scene.grondOp(x) ?? this.scene.block.y) - BOVEN_GROND;
    return { x, y };
  }

  vergeet() {
    this.x = null;
    this.y = null;
    this.vx = 0;
    this.vy = 0;
  }

  update(tekenPunt = null, obstakel = undefined, stil = 0) {
    const strak = tekenPunt?.strak === true;
    let doel = tekenPunt ?? this.naarOverkant(obstakel);
    if (tekenPunt === null && this.x !== null) {
      doel = { ...doel, x: Math.max(doel.x, this.x) };
    }
    const dt = Math.min(0.05, this.scene.game.loop.delta / 1000);
    this.x ??= doel.x;
    this.y ??= doel.y;
    const dx = doel.x - this.x;
    const boog = strak
      ? 0
      : Math.min(BOOG, Math.max(0, Math.abs(dx) - BOOG_VANAF) * BOOG_STEIL);
    const dy = doel.y - boog - this.y;
    const afstand = Math.hypot(dx, dy);
    const max = strak ? TEKEN_SNELHEID : VLIEG_SNELHEID;
    const remmen = strak ? TEKEN_VOLGEN : REMMEN;
    const snelheid = Math.min(max, afstand * remmen);
    const richting = afstand || 1;
    const versnelling = strak ? TEKEN_VOLGEN : VERSNELLING;
    const deel = 1 - Math.exp(-dt * versnelling);
    this.vx += ((dx / richting) * snelheid - this.vx) * deel;
    this.vy += ((dy / richting) * snelheid - this.vy) * deel;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const vliegt = tekenPunt !== null || afstand > VLIEG_AFSTAND;
    const voordoen = !vliegt && stil >= GEBAAR.voordoenTijd;
    if (voordoen) this.zetAnimatie(VOORDOEN[obstakel.soort]);
    else this.zetAnimatie(vliegt ? "zweven" : "rust");
    zetOpScherm(this.scene, this.element, this.x, this.y);
    this.toon(true);
  }
}
