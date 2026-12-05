import { KRABBEL_MAAT } from "../config.js";

const BOVEN_KRABBEL = 4;
const TOON_AFSTAND = 250;
const PUNTJE = 0.12;
const BEWEGING = {
  muur: "springen",
  plafond: "bukken",
  gat: "armen-wijd",
  ladder: "armen-omhoog",
};

export class Ballon {
  constructor(scene) {
    this.scene = scene;
    this.element = document.getElementById("ballon");
    this.puntje = this.element.querySelector("img");
    Object.values(BEWEGING).forEach((naam) => {
      new Image().src = `puntje/${naam}.gif`;
    });
    scene.events.once("shutdown", () => this.toon(false));
  }

  toon(zien) {
    this.element.classList.toggle("zichtbaar", zien);
  }

  update(obstakel) {
    const { block } = this.scene;
    const zien =
      obstakel !== undefined && obstakel.stop - block.x < TOON_AFSTAND;
    this.toon(zien);
    if (!zien) return;

    const bron = `puntje/${BEWEGING[obstakel.soort]}.gif`;
    if (this.puntje.getAttribute("src") !== bron) this.puntje.src = bron;
    this.puntje.style.width = `${this.puntje.naturalWidth * PUNTJE}em`;

    const camera = this.scene.cameras.main;
    const doek = this.scene.game.canvas.getBoundingClientRect();
    const schaal = (doek.width / this.scene.scale.width) * camera.zoom;
    const x = block.x - camera.worldView.x;
    const y = block.y - KRABBEL_MAAT - BOVEN_KRABBEL - camera.worldView.y;
    this.element.style.fontSize = `${schaal}px`;
    this.element.style.left = `${doek.left + x * schaal}px`;
    this.element.style.top = `${doek.top + y * schaal}px`;
  }
}
