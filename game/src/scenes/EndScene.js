import * as Phaser from "phaser";
import { ipads, launcher } from "../verbinding.js";
import { SIZE } from "../config.js";
import { volgScherm } from "../scherm.js";
import { maakRig } from "../onboarding/rig.js";
import { zeg, zwijg, zetRig, zetMuziek, verteller } from "../onboarding/verteller.js";
import { maakEinde } from "../einde/einde.js";
import { EINDE } from "../einde/instellingen.js";
import { speelMuziek, demper } from "../muziek.js";
import { zetWereldfase } from "../wereldfase.js";

const DEUR_BEELD = "laatsteBeeld";
const UITFADEN = 1200; // ms: zacht terug naar het wachtscherm
const MAX_NAPRATEN = 4; // s: zolang wachten we na EINDE.terug nog op Puntje
const PAPIER_KLEUR = [244, 239, 230];

// Het winmoment. De Krabbel is door de deur en woont nu in Krabbelland (wereld.html), dus hier is hij niet meer te zien.
// Achtergrond = het laatste beeld van het spel; de rest zit in einde/einde.js, de tijden in einde/instellingen.js.
export class EndScene extends Phaser.Scene {
  constructor() {
    super("end");
  }

  init(data) {
    this.beeld = data?.beeld ?? null;
    this.tijd = data?.tijd ?? null;
  }

  create() {
    launcher.scene = "end";
    const { width, height } = SIZE;
    const title = document.getElementById("title");
    title.textContent = "";
    title.classList.remove("end");

    volgScherm(this, () => width / 2);
    if (this.beeld) {
      if (this.textures.exists(DEUR_BEELD)) this.textures.remove(DEUR_BEELD);
      this.textures.addImage(DEUR_BEELD, this.beeld);
      const camera = this.cameras.main;
      const achtergrond = this.add.image(width / 2, height / 2, DEUR_BEELD).setScrollFactor(0);
      const pas = () => {
        const { width: w, height: h } = this.scale.gameSize;
        achtergrond.setDisplaySize(w / camera.zoom, h / camera.zoom);
        achtergrond.setPosition(camera.width / 2, camera.height / 2);
      };
      pas();
      this.scale.on("resize", pas);
      this.events.once("shutdown", () => this.scale.off("resize", pas));
    } else {
      this.add.rectangle(0, 0, width, height, 0xc1e3eb).setOrigin(0);
    }

    const vak = document.getElementById("einde");
    this.einde = maakEinde(vak);
    this.rig = maakRig(this.einde.puntje, { grootte: 1 });
    zetRig(this.rig);
    zetMuziek(demper);
    this.t = 0;
    this.gepraat = null;
    this.gewezen = false;
    this.weg = false;
    this.kijkKlaar = false;
    vak.hidden = false;
    this.teken();

    this.events.once("shutdown", () => {
      zwijg();
      this.rig.weg();
      this.einde.weg();
      vak.hidden = true;
      vak.style.transition = "";
      vak.style.opacity = "";
    });
  }

  // Hun plaats komt van de server, net na de deur. Zonder tijd is er geen score.
  uitslag() {
    const laatste = ipads.scorebord?.laatste;
    const plaats = this.tijd && laatste?.tijd === this.tijd ? laatste.plaats : null;
    return { tijd: this.tijd, plaats, record: plaats === 1 };
  }

  teken() {
    this.einde.toon(this.t, this.uitslag());
    if (!verteller.bezig) this.rig.houding(this.t < EINDE.feest ? "rust" : this.einde.houding(this.t));
  }

  update(_, delta) {
    speelMuziek(this, "einde");
    this.t += Math.min(delta, 100) / 1000;
    if (this.t >= EINDE.feest) this.gepraat ??= zeg("einde");
    if (this.t >= EINDE.wijs && !this.gewezen) {
      this.gewezen = true;
      zetWereldfase("einde");
      this.gepraat.then(() => {
        if (this.scene.isActive()) zeg("kijk").then(() => (this.kijkKlaar = true));
      });
    }
    this.teken();
    // Eerst het effect laten staan en Puntje laten uitpraten, dan zacht terug naar het wachtscherm.
    // Zodra het scorebord er staat en Puntje "Kijk!" gezegd heeft, niet meer stil blijven staan.
    const uitgepraat = !verteller.bezig || this.t >= EINDE.terug + MAX_NAPRATEN;
    const vroeg = this.t >= EINDE.bord && this.kijkKlaar && !verteller.bezig;
    if (!this.weg && (vroeg || (this.t >= EINDE.terug && uitgepraat))) this.gaTerug();
  }

  gaTerug() {
    this.weg = true;
    const vak = document.getElementById("einde");
    vak.style.transition = `opacity ${UITFADEN}ms ease`;
    vak.style.opacity = "0";
    this.cameras.main.fadeOut(UITFADEN, ...PAPIER_KLEUR);
    this.cameras.main.once("camerafadeoutcomplete", () => {
      if (this.scene.isActive()) this.scene.start("wait", { zacht: true });
    });
  }
}
