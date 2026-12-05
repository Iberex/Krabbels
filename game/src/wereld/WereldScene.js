import * as Phaser from "phaser";
import {
  SIZE,
  RESOLUTION,
  CAMERA_DISTANCE,
  CAMERA_RIGHT,
  CAMERA_UP,
  GROUND_DEPTH,
  KRABBEL_MAAT,
  TEST,
} from "../config.js";
import { BENEN, tekenBenen, EENHEID } from "../../Ipad/src/benen.js";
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

  maakKrabbel(tekening) {
    const lijf = this.add.image(0, 0, `krabbel${tekening.id}`);
    const soort = BENEN[tekening.benen] ? tekening.benen : "kort";
    const been = BENEN[soort];
    const [mx, my] = tekening.midden ?? [lijf.width / 2, lijf.height / 2];
    lijf.setOrigin(mx / lijf.width, my / lijf.height);

    const links = Math.min(-0.75, -mx / EENHEID);
    const rechts = Math.max(0.75, (lijf.width - mx) / EENHEID);
    const boven = Math.min(-1, -my / EENHEID);
    const onder = Math.max(1 + been.hoogte, (lijf.height - my) / EENHEID);
    const maat = Math.max(rechts - links, onder - boven);
    const passen = Math.max(0.75, Math.min(1, 3 / maat));
    const eenheid = (KRABBEL_MAAT * passen) / (2 + been.hoogte);

    const pixels = eenheid * RESOLUTION * 1.2;
    const sleutel = `benen${tekening.id}`;
    if (this.textures.exists(sleutel)) this.textures.remove(sleutel);
    const doek = this.textures.createCanvas(
      sleutel,
      Math.ceil(2.4 * pixels),
      Math.ceil((been.hoogte + 0.8) * pixels),
    );
    const benen = this.add
      .image(0, 0, sleutel)
      .setOrigin(0.5, 1 - (0.15 * pixels) / doek.height)
      .setScale(1 / RESOLUTION);
    return {
      id: tekening.id,
      lijf,
      benen,
      doek,
      soort,
      eenheid,
      verschuiving: Math.random() * Math.PI * 2,
    };
  }

  tekenKrabbel(krabbel, loopt) {
    const { lijf, benen, doek, soort, eenheid } = krabbel;
    const been = BENEN[soort];
    const stappen = (been.stappen * krabbel.snelheid) / TEMPO_SNELHEID;
    const fase = loopt
      ? (this.time.now / 1000) * stappen * Math.PI * 2 + krabbel.verschuiving
      : 0;
    const wip = loopt ? -Math.abs(Math.sin(fase)) * been.wip : 0;
    const rek = loopt ? 1 + Math.cos(fase * 2) * been.plet : 1;
    const rx = eenheid * (2 - rek);
    const ry = eenheid * rek;

    const ctx = doek.getContext();
    const voetY = doek.height * (1 - benen.originY);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, doek.width, doek.height);
    ctx.setTransform(
      rx * RESOLUTION,
      0,
      0,
      ry * RESOLUTION,
      doek.width / 2,
      doek.height - voetY,
    );
    ctx.translate(0, -been.hoogte);
    tekenBenen(ctx, soort, fase, loopt ? 1 : 0, wip);
    doek.refresh();
    benen.setPosition(krabbel.x, krabbel.y);

    lijf.setPosition(krabbel.x, krabbel.y + (-been.hoogte - 1 + wip) * ry);
    lijf.setScale(rx / EENHEID, ry / EENHEID);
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
      const krabbel = this.maakKrabbel(tekening);
      krabbel.lijn = binnenkomen ? "boven" : Phaser.Math.RND.pick(["boven", "onder"]);
      krabbel.x = binnenkomen
        ? DEUR.x
        : Phaser.Math.Between(RAND, SIZE.width - RAND);
      krabbel.y = hoogte(krabbel.lijn, krabbel.x);
      krabbel.richting = binnenkomen ? 1 : Phaser.Math.RND.pick([-1, 1]);
      krabbel.snelheid = Phaser.Math.Between(50, 90);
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
      this.tekenKrabbel(krabbel, loopt);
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
