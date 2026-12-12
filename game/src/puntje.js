import { zetOpScherm } from "./scherm.js";
import { GEBAAR } from "./beweging/gebaren.js";
import { maakRig } from "./onboarding/rig.js";
import { verteller } from "./onboarding/verteller.js";

const NAAST_KRABBEL = 85;
const BOVEN_GROND = 15;
const VLIEG_SNELHEID = 230;
const TEKEN_SNELHEID = 600;
const BINNEN = { snelheid: 1100, volgen: 12, onder: 80 };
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
    this.rig = maakRig(this.element);
    this.vergeet();
    scene.events.once("shutdown", () => {
      this.toon(false);
      this.rig.weg();
    });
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
    if (!verteller.bezig) this.rig.houding(naam);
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
    this.binnen = false;
  }

  komBinnen(x) {
    const camera = this.scene.cameras.main;
    this.x = x;
    this.y = camera.worldView.bottom + BINNEN.onder;
    this.vx = 0;
    this.vy = -BINNEN.snelheid;
    this.binnen = true;
  }

  update(tekenPunt = null, obstakel = undefined, stil = 0) {
    const strak = tekenPunt?.strak === true;
    let doel = tekenPunt ?? this.naarOverkant(obstakel);
    if (tekenPunt === null && this.x !== null && !this.binnen) {
      doel = { ...doel, x: Math.max(doel.x, this.x) };
    }
    const dt = Math.min(0.05, this.scene.game.loop.delta / 1000);
    this.x ??= doel.x;
    this.y ??= doel.y;
    const dx = doel.x - this.x;
    const boog = strak || this.binnen
      ? 0
      : Math.min(BOOG, Math.max(0, Math.abs(dx) - BOOG_VANAF) * BOOG_STEIL);
    const dy = doel.y - boog - this.y;
    const afstand = Math.hypot(dx, dy);
    if (this.binnen && afstand < AANGEKOMEN) this.binnen = false;
    const max = this.binnen
      ? BINNEN.snelheid
      : strak
        ? TEKEN_SNELHEID
        : VLIEG_SNELHEID;
    const remmen = strak || this.binnen ? TEKEN_VOLGEN : REMMEN;
    const snelheid = Math.min(max, afstand * remmen);
    const richting = afstand || 1;
    const versnelling = this.binnen
      ? BINNEN.volgen
      : strak
        ? TEKEN_VOLGEN
        : VERSNELLING;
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
