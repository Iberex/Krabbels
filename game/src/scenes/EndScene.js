import * as Phaser from "phaser";
import { launcher } from "../verbinding.js";
import { SIZE } from "../config.js";
import { volgScherm, zetOpScherm } from "../scherm.js";
import { maakRig } from "../onboarding/rig.js";
import { zeg, zwijg, zetRig, zetMuziek, zetAntwoorder } from "../onboarding/verteller.js";
import { brabbel, toonVoor } from "../onboarding/krabbelstem.js";

const NA_EINDE = 2500;
const VEILIG = 15000;
const PUNTJE = { x: 520, y: 360, grootte: 1.4 };
const DEUR_BEELD = "laatsteBeeld";

export class EndScene extends Phaser.Scene {
  constructor() {
    super("end");
  }

  init(data) {
    this.tekeningen = data?.tekeningen ?? [];
    this.beeld = data?.beeld ?? null;
  }

  // De Krabbel is door de deur en woont nu in de gedeelde wereld (wereld.html), dus hier is hij niet meer te zien.
  // Achtergrond = het laatste beeld van het spel (de deur, zonder Krabbel); Puntje juicht nog even.
  create() {
    launcher.scene = "end";
    const { width, height } = SIZE;
    const title = document.getElementById("title");
    title.textContent = "";
    title.classList.remove("end");

    this.krabbels = [];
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

    const vak = document.getElementById("startpuntje");
    const rig = maakRig(vak, { grootte: PUNTJE.grootte });
    zetRig(rig);
    zetMuziek(null);
    // de Krabbels brabbelen terug op Puntje ("Wauw!"), en rekken zich daarbij uit
    zetAntwoorder(({ tekst, stemming }) =>
      Promise.all(
        this.krabbels.map(async (k, i) => {
          await new Promise((r) => setTimeout(r, i * 180));
          const stem = brabbel(tekst, { toon: toonVoor(k.tekening.benen, k.tekening.speler), stemming });
          k.puls = stem.puls;
          await stem.klaar;
          k.puls = null;
        }),
      ),
    );
    const plaats = () => zetOpScherm(this, vak, PUNTJE.x, PUNTJE.y);
    plaats();
    vak.classList.add("zichtbaar");
    this.scale.on("resize", plaats);

    const terug = () => {
      if (this.scene.isActive()) this.scene.start("wait");
    };
    zeg("einde").then(() => this.time.delayedCall(NA_EINDE, terug));
    this.time.delayedCall(VEILIG, terug);

    this.events.once("shutdown", () => {
      zetAntwoorder(null);
      zwijg();
      rig.weg();
      vak.classList.remove("zichtbaar");
      this.scale.off("resize", plaats);
    });
  }

  update() {
    for (const k of this.krabbels ?? []) {
      const praat = k.puls?.() ?? 0;
      k.beeld.setScale(k.schaal * (1 - praat * 0.08), k.schaal * (1 + praat * 0.14));
    }
  }
}
