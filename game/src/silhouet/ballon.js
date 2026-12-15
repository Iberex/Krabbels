// De ballon met de voordoe-animatie hoort bij Puntje (de mascotte), niet bij de Krabbel:
// hij hangt boven Puntje en toont het silhouet uit silhouet-lab 2 dat de beweging voordoet.
import { GEBAAR } from "../beweging/gebaren.js";
import { zetOpScherm } from "../scherm.js";
import { figuurKlaar, tekenFiguur } from "./figuur.js";
import { KR } from "./skelet.js";
import { voordoenFiguren } from "./animaties.js";
import { BALLON } from "./instellingen.js";
import { wieIsAanDeBeurt } from "./voordoen.js";
import { spelerVan, INKT } from "./spelers.js";

const BOVEN_PUNTJE = 68;
const BREED = 134;
const HOOG = 122;
const VOET_Y = 118;
const FIGUUR = 0.155;
const FIGUUR_DUO = 0.135;
const SCHERPTE = 4;
// hoe ver de papieren ballon rechts van de punt van zijn staartje uitsteekt (zie #ballon in style.css)
const RECHTS_VAN_PUNT = 178.5;
const MARGE = 8;

// Tekent de voordoe-animatie voor dit obstakel t seconden nadat de ballon verscheen, in een doek van BREED x HOOG.
export function tekenVoordoen(ctx, obstakel, t, speler = 0, inst = BALLON) {
  const { figuren, balk } = voordoenFiguren(obstakel, t, speler, inst);
  const k = figuren.length > 1 ? (FIGUUR_DUO * inst.duoFiguur) / 100 : (FIGUUR * inst.figuur) / 100;
  if (balk > 0) {
    // de balk waaronder je bukt (zoals in het lab: even hoog als bij het bordje)
    ctx.globalAlpha = balk;
    ctx.fillStyle = INKT;
    ctx.beginPath();
    ctx.roundRect(BREED / 2 - 170 * k, VOET_Y - inst.balkHoogte * KR * k - 10 * k, 340 * k, 18 * k, 9 * k);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const { pose, kant, speler: wieDit } of figuren) {
    tekenFiguur(ctx, pose, BREED / 2 + kant * inst.duoAfstand * k, VOET_Y, k, spelerVan(wieDit).kleur);
  }
}

export { BREED, HOOG };

export class Ballon {
  constructor(scene) {
    this.scene = scene;
    this.stap = null;
    this.sinds = null;
    this.obstakel = null;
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
    const wie = wieIsAanDeBeurt(obstakel);
    const speler = wie.find((s) => !obstakel.brug?.houdt[s]) ?? wie[0] ?? 0;
    tekenVoordoen(ctx, obstakel, (this.scene.time.now - this.sinds) / 1000, speler);
  }

  update(obstakel, stil) {
    const { puntje } = this.scene;
    const zien = stil >= GEBAAR.ballonTijd && figuurKlaar() && puntje?.x != null;
    this.toon(zien);
    if (!zien) {
      this.sinds = null;
      return;
    }
    // elke keer dat de ballon verschijnt, begint het voordoen opnieuw
    if (this.sinds === null || this.obstakel !== obstakel) {
      this.sinds = this.scene.time.now;
      this.obstakel = obstakel;
      this.stap = null;
    }

    // zoals in Senne's demo: past de ballon niet meer rechts van Puntje, dan staat hij gespiegeld links
    const rand = this.scene.cameras.main.worldView.right - MARGE;
    this.element.classList.toggle("links", puntje.x + (RECHTS_VAN_PUNT * BALLON.ballon) / 100 > rand);
    zetOpScherm(this.scene, this.element, puntje.x, puntje.y - BOVEN_PUNTJE);
    this.element.style.fontSize = `${(parseFloat(this.element.style.fontSize) * BALLON.ballon) / 100}px`;

    const stap = Math.floor((this.scene.time.now / 1000) * BALLON.beelden);
    if (stap === this.stap) return;
    this.stap = stap;
    this.teken(obstakel);
  }
}
