import * as Phaser from "phaser";
import {
  SIZE,
  CAMERA_DISTANCE,
  CAMERA_RIGHT,
  CAMERA_UP,
  GROUND_DEPTH,
  TEST,
} from "../config.js";
import { maakKrabbel, tekenKrabbel } from "../krabbel.js";
import { DOZEN, SCHUIN, BOOG, LADDER, DEUR, hoogte } from "./kaart.js";
import { verbindWereld, stuurWereld } from "./verbinding.js";
import { volgScherm } from "../scherm.js";

const RAND = 40;
const KEUZE_MIN = 2000;
const KEUZE_MAX = 6000;
const KLIM_SNELHEID = 60;
const KLIM_KANS = 0.5;
const STIL_KANS = 0.25;
const OMKEER_KANS = 0.3;
const TEMPO_SNELHEID = 140;

function project(x, y, z, vanish) {
  const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE - z);
  return {
    x: vanish.x + (x - vanish.x) * scale,
    y: vanish.y + (y - vanish.y) * scale,
  };
}

export class WereldScene extends Phaser.Scene {
  constructor() {
    super("wereld");
  }

  create() {
    volgScherm(this, () => SIZE.width / 2);
    this.tekenKaart();
    this.krabbels = [];
    this.ids = new Set();
    verbindWereld((bericht) => this.ontvang(bericht));
    if (TEST) {
      this.input.keyboard.on("keydown-R", () =>
        stuurWereld({ type: "leegmaken" }),
      );
    }
  }

  tekenKaart() {
    const vanish = {
      x: SIZE.width / 2 + CAMERA_RIGHT,
      y: SIZE.height / 2 - CAMERA_UP,
    };
    const dozen = DOZEN.map((doos) => ({
      ...doos,
      left: doos.left < 0 ? -SIZE.width : doos.left,
      right: doos.right > SIZE.width ? SIZE.width * 2 : doos.right,
      bottom: SIZE.height * 3,
    }));
    [dozen.slice(0, 2), dozen.slice(2)].forEach((laag, i) => {
      const graphics = this.add.graphics().setDepth(i - 3);
      this.drawBoxes(graphics, laag, GROUND_DEPTH, vanish);
    });

    const brug = this.add.graphics().setDepth(0);
    brug.lineStyle(6, 0x8d6e63);
    brug.lineBetween(
      SCHUIN.van,
      hoogte("boven", SCHUIN.van),
      SCHUIN.tot,
      hoogte("boven", SCHUIN.tot),
    );
    const punten = [];
    for (let x = BOOG.van; x <= BOOG.tot; x += 5) {
      punten.push({ x, y: hoogte("onder", x) });
    }
    brug.strokePoints(punten);

    this.add
      .rectangle(LADDER.x, LADDER.top, 40, LADDER.bottom - LADDER.top, 0x8d6e63)
      .setOrigin(0.5, 0)
      .setDepth(-1);
    this.add
      .rectangle(DEUR.x, DEUR.top, 40, 80, 0x2e86ab)
      .setOrigin(0.5, 1)
      .setDepth(-1);
  }

  drawBoxes(graphics, boxes, depth, vanish) {
    graphics.clear();
    boxes.forEach((box) => this.drawSide(graphics, box, depth, vanish));
    boxes.forEach((box) => this.drawTop(graphics, box, depth, vanish));
    boxes.forEach((box) => this.drawFront(graphics, box, depth, vanish));
  }

  drawTop(graphics, box, depth, vanish) {
    if (box.top < vanish.y) return;

    graphics.fillStyle(0x6b6b6b);
    graphics.fillPoints(
      [
        project(box.left, box.top, depth, vanish),
        project(box.left, box.top, -depth, vanish),
        project(box.right, box.top, -depth, vanish),
        project(box.right, box.top, depth, vanish),
      ],
      true,
    );
  }
  drawSide(graphics, box, depth, vanish) {
    let x = null;
    if (box.right < vanish.x) x = box.right;
    if (box.left > vanish.x) x = box.left;
    if (x === null) return;

    graphics.fillStyle(0x1f1f1f);
    graphics.fillPoints(
      [
        project(x, box.top, depth, vanish),
        project(x, box.top, -depth, vanish),
        project(x, box.bottom, -depth, vanish),
        project(x, box.bottom, depth, vanish),
      ],
      true,
    );
  }

  drawFront(graphics, box, depth, vanish) {
    graphics.fillStyle(0x333333);
    graphics.fillPoints(
      [
        project(box.left, box.top, depth, vanish),
        project(box.right, box.top, depth, vanish),
        project(box.right, box.bottom, depth, vanish),
        project(box.left, box.bottom, depth, vanish),
      ],
      true,
    );
  }

  ontvang(bericht) {
    if (bericht.type === "bewoners") {
      const ids = bericht.lijst.map((tekening) => tekening.id);
      this.krabbels
        .filter((krabbel) => !ids.includes(krabbel.id))
        .forEach((krabbel) => this.vertrek(krabbel.id));
      bericht.lijst.forEach((tekening) => this.voegToe(tekening, false));
    }
    if (bericht.type === "nieuw") this.voegToe(bericht.krabbel, true);
    if (bericht.type === "vertrek") this.vertrek(bericht.id);
  }

  voegToe(tekening, binnenkomen) {
    if (this.ids.has(tekening.id)) return;
    this.ids.add(tekening.id);
    const sleutel = `krabbel${tekening.id}`;
    this.textures.once(`addtexture-${sleutel}`, () => {
      const krabbel = maakKrabbel(this, tekening.id, tekening);
      krabbel.id = tekening.id;
      krabbel.verschuiving = Math.random() * Math.PI * 2;
      krabbel.lijn = binnenkomen ? "boven" : Phaser.Math.RND.pick(["boven", "onder"]);
      krabbel.x = binnenkomen
        ? DEUR.x
        : Phaser.Math.Between(RAND, SIZE.width - RAND);
      krabbel.y = hoogte(krabbel.lijn, krabbel.x);
      krabbel.richting = binnenkomen ? 1 : Phaser.Math.RND.pick([-1, 1]);
      krabbel.snelheid = Phaser.Math.Between(50, 90);
      krabbel.tempo = krabbel.snelheid / TEMPO_SNELHEID;
      krabbel.keuzeOp = this.time.now + Phaser.Math.Between(KEUZE_MIN, KEUZE_MAX);
      this.krabbels.push(krabbel);
      if (binnenkomen) {
        krabbel.lijf.setAlpha(0);
        krabbel.benen.setAlpha(0);
        this.tweens.add({
          targets: [krabbel.lijf, krabbel.benen],
          alpha: 1,
          duration: 600,
        });
      }
    });
    this.textures.addBase64(sleutel, tekening.png);
  }

  update(time, delta) {
    const dt = delta / 1000;
    this.krabbels.forEach((krabbel) => {
      const loopt = this.beweeg(krabbel, dt);
      const diepte = krabbel.lijn === "onder" ? 2 : 1;
      krabbel.lijf.setDepth(diepte);
      krabbel.benen.setDepth(diepte).setFlipX(krabbel.richting < 0);
      tekenKrabbel(krabbel, krabbel, this.time.now / 1000, loopt);
    });
  }

  beweeg(krabbel, dt) {
    if (krabbel.weg) return false;
    if (krabbel.klimt) return this.klim(krabbel, dt);
    if (krabbel.vertrekt) this.naarDeur(krabbel);
    else if (this.time.now > krabbel.keuzeOp) this.kies(krabbel);
    if (krabbel.staat) return false;

    const oudX = krabbel.x;
    krabbel.x += krabbel.richting * krabbel.snelheid * dt;
    if (krabbel.x < RAND || krabbel.x > SIZE.width - RAND) {
      krabbel.x = Phaser.Math.Clamp(krabbel.x, RAND, SIZE.width - RAND);
      krabbel.richting *= -1;
    }

    const langsLadder = (oudX - LADDER.x) * (krabbel.x - LADDER.x) < 0;
    if (langsLadder && this.wilKlimmen(krabbel)) {
      krabbel.x = LADDER.x;
      krabbel.lijn = krabbel.lijn === "boven" ? "onder" : "boven";
      krabbel.klimt = true;
      return true;
    }
    krabbel.y = hoogte(krabbel.lijn, krabbel.x);
    return true;
  }

  klim(krabbel, dt) {
    const doel = hoogte(krabbel.lijn, LADDER.x);
    const stap = KLIM_SNELHEID * dt;
    if (Math.abs(doel - krabbel.y) <= stap) {
      krabbel.y = doel;
      krabbel.klimt = false;
    } else {
      krabbel.y += Math.sign(doel - krabbel.y) * stap;
    }
    return true;
  }

  wilKlimmen(krabbel) {
    if (krabbel.vertrekt) return krabbel.lijn === "onder";
    return Math.random() < KLIM_KANS;
  }

  kies(krabbel) {
    krabbel.keuzeOp = this.time.now + Phaser.Math.Between(KEUZE_MIN, KEUZE_MAX);
    krabbel.staat = Math.random() < STIL_KANS;
    if (Math.random() < OMKEER_KANS) krabbel.richting *= -1;
  }

  vertrek(id) {
    const krabbel = this.krabbels.find((k) => k.id === id);
    if (krabbel) krabbel.vertrekt = true;
  }

  naarDeur(krabbel) {
    krabbel.staat = false;
    const doelX = krabbel.lijn === "onder" ? LADDER.x : DEUR.x;
    krabbel.richting = Math.sign(doelX - krabbel.x) || -1;
    if (krabbel.lijn === "boven" && krabbel.x <= DEUR.x) this.verdwijn(krabbel);
  }

  verdwijn(krabbel) {
    krabbel.weg = true;
    this.tweens.add({
      targets: [krabbel.lijf, krabbel.benen],
      alpha: 0,
      duration: 600,
      onComplete: () => {
        krabbel.lijf.destroy();
        krabbel.benen.destroy();
        this.textures.remove(`krabbel${krabbel.id}`);
        this.textures.remove(`benen${krabbel.id}`);
        this.krabbels = this.krabbels.filter((k) => k !== krabbel);
        this.ids.delete(krabbel.id);
      },
    });
  }
}
