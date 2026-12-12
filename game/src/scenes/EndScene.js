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

export class EndScene extends Phaser.Scene {
  constructor() {
    super("end");
  }

  init(data) {
    this.tekeningen = data?.tekeningen ?? [];
  }

  create() {
    launcher.scene = "end";
    const { width, height } = SIZE;
    const title = document.getElementById("title");
    title.textContent = "";
    title.classList.remove("end");

    this.add.rectangle(0, 0, width, height, 0xc1e3eb).setOrigin(0);
    this.add.rectangle(0, 330, width, height - 330, 0x9ccf6a).setOrigin(0);
    this.add
      .text(width / 2, 70, "Kladland (placeholder)", {
        fontFamily: "Schabo, sans-serif",
        fontSize: "40px",
        color: "#3a3836",
      })
      .setOrigin(0.5)
      .setAlpha(0.6);
    this.krabbels = [];
    this.tekeningen.forEach((tekening, i) => {
      const sleutel = `krabbel${tekening.speler}`;
      if (!this.textures.exists(sleutel)) return;
      const krabbel = this.add.image(300 + i * 90, 335, sleutel).setOrigin(0.5, 1);
      krabbel.setScale(80 / Math.max(krabbel.width, krabbel.height));
      this.krabbels.push({ beeld: krabbel, schaal: krabbel.scaleX, tekening, puls: null });
      this.tweens.add({
        targets: krabbel,
        y: 315,
        duration: 260,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeOut",
        delay: i * 120,
      });
    });
    volgScherm(this, () => width / 2);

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
