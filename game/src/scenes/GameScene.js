import * as Phaser from "phaser";
import { LEVELS } from "../levels.js";
import { addLevelMenu } from "../levelMenu.js";
import {
  SIZE,
  RESOLUTION,
  CAMERA_DISTANCE,
  CAMERA_RIGHT,
  CAMERA_UP,
  GROUND_DEPTH,
  OBSTACLE_DEPTH,
  SILHOUET_SCHAAL,
  KRABBEL_MAAT,
  VOLG_AFSTAND,
} from "../config.js";
import { BENEN, tekenBenen, EENHEID } from "../../Ipad/src/benen.js";
import { femto, kalibreer, schermX } from "../femto.js";
import { gebaren, GEBAAR } from "../gebaren.js";
import { stuur } from "../ipad.js";
import { volgScherm } from "../scherm.js";

const LOOP_SNELHEID = 200;
const SPRONG_SPOOR = 100;
const SPRONG_SNELHEID = 500;
const KLIM_SNELHEID = 150;
const WACHT_AFSTAND = 10;
const TOETS_GELDIG = 500;
const VASTHOUDEN = 200;
const BIJ_AFSTAND = 150;
const HOEK_MARGE = 25;
const SPRONG_GELDIG = 900;
const STREPEN = [
  { x: 20, y: 50, w: 25 },
  { x: 95, y: 42, w: 14 },
  { x: 115, y: 75, w: 22 },
  { x: 60, y: 100, w: 12 },
];

function project(x, y, z, vanish) {
  const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE - z);
  return {
    x: vanish.x + (x - vanish.x) * scale,
    y: vanish.y + (y - vanish.y) * scale,
  };
}

export class GameScene extends Phaser.Scene {
  constructor() {
    super("game");
  }

  init(data) {
    this.level = data.level ?? 1;
    this.tekeningen = data.tekeningen ?? [];
  }

  preload() {
    this.load.svg("potloden", "potloden.svg", { scale: 2 });
    this.load.svg("bukpotlood", "bukpotlood.svg", { scale: 2 });
    this.load.image("lucht", "lucht.png");
  }

  create() {
    const { height } = SIZE;

    this.block = this.add
      .rectangle(40, height - 100, 40, 40, 0xe4572e)
      .setOrigin(0.5, 1);
    this.block.setDepth(1);
    this.physics.add.existing(this.block);
    this.block.body.setCollideWorldBounds(true);
    this.krabbels = this.tekeningen.map((tekening, i) =>
      this.maakKrabbel(tekening, i),
    );
    this.block.setVisible(this.krabbels.length === 0);
    this.spoor = [];

    this.grounds = [];
    this.groundGraphics = this.add.graphics().setDepth(-2);
    this.obstacles = [];
    this.obstacleGraphics = this.add.graphics().setDepth(-1);
    this.pencils = [];
    this.solid = this.physics.add.staticGroup();
    this.physics.add.collider(this.block, this.solid);
    this.obstakels = [];
    this.brugGraphics = this.add.graphics().setDepth(0);
    this.bukTot = -Infinity;
    this.gate = null;

    this.buildLucht();
    LEVELS.forEach((level, i) => this.buildLevel(level, i));
    this.obstakels.sort((a, b) => a.stop - b.stop);

    this.toetsen = this.input.keyboard.addKeys("UP,DOWN,B,L,K,D");
    this.gedruktOp = {};
    ["UP", "DOWN", "B", "L"].forEach((naam) => {
      this.toetsen[naam].on("down", () => {
        this.gedruktOp[naam] = performance.now();
      });
    });

    this.meldingTot = 0;
    this.toetsen.K.on("down", () => {
      this.melding = kalibreer();
      this.meldingTot = performance.now() + 5000;
    });
    this.debug ??= true;
    this.toetsen.D.on("down", () => (this.debug = !this.debug));

    if (!this.textures.exists("silhouet")) {
      this.textures.createCanvas("silhouet", 320, 288);
    }
    this.silhouetTextuur = this.textures.get("silhouet");
    this.silhouet = this.add
      .image(0, 0, "silhouet")
      .setDepth(0.5)
      .setAlpha(0.5)
      .setTint(0x3a6ea5);

    volgScherm(this, () => (this.level - 1) * SIZE.width + SIZE.width / 2);

    this.showPage();

    addLevelMenu(this);
    this.input.keyboard.on("keydown-W", () =>
      stuur({ type: "wereld", tekeningen: this.tekeningen }),
    );
  }

  goToLevel(level) {
    this.level = level;
    const { width } = SIZE;
    const start = LEVELS[level - 1].ground[0];
    this.block.body.reset((level - 1) * width + start.x + 40, start.top - 40);
    this.showPage();
  }
  maakKrabbel(tekening, i) {
    const diepte = 1 - i * 0.1;
    const lijf = this.add
      .image(0, 0, `krabbel${tekening.speler}`)
      .setDepth(diepte);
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
    const sleutel = `benen${tekening.speler}`;
    if (this.textures.exists(sleutel)) this.textures.remove(sleutel);
    const doek = this.textures.createCanvas(
      sleutel,
      Math.ceil(2.4 * pixels),
      Math.ceil((been.hoogte + 0.8) * pixels),
    );
    const benen = this.add
      .image(0, 0, sleutel)
      .setOrigin(0.5, 1 - (0.15 * pixels) / doek.height)
      .setScale(1 / RESOLUTION)
      .setDepth(diepte);
    return { lijf, benen, doek, soort, eenheid };
  }

  tekenKrabbel(krabbel, plek, loopt) {
    const { lijf, benen, doek, soort, eenheid } = krabbel;
    const been = BENEN[soort];
    const fase = loopt
      ? (this.time.now / 1000) * been.stappen * Math.PI * 2
      : 0;
    const wip = loopt ? -Math.abs(Math.sin(fase)) * been.wip : 0;
    const rek = loopt ? 1 + Math.cos(fase * 2) * been.plet : 1;
    const rx = eenheid * (2 - rek);
    const ry = eenheid * rek * (plek.crouch ? 0.65 : 1);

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
    benen.setPosition(plek.x, plek.y);

    lijf.setPosition(plek.x, plek.y + (-been.hoogte - 1 + wip) * ry);
    lijf.setScale(rx / EENHEID, ry / EENHEID);
  }

  volgKrabbels(crouch) {
    const { x, y } = this.block;
    const kop = this.spoor[0];
    const verspringt = kop && Math.hypot(x - kop.x, y - kop.y) > SPRONG_SPOOR;
    if (!kop || verspringt) {
      if (!this.block.body.blocked.down) {
        this.krabbels.forEach((krabbel) => {
          this.tekenKrabbel(krabbel, { x, y, crouch }, false);
        });
        this.spoor = [];
        return;
      }
      const achteraan = Math.max(
        x - VOLG_AFSTAND * (this.krabbels.length - 1),
        (this.level - 1) * SIZE.width + KRABBEL_MAAT / 2,
      );
      this.spoor = [
        { x, y, crouch },
        { x: achteraan, y, crouch: false },
      ];
    } else if (Math.hypot(x - kop.x, y - kop.y) > 1) {
      this.spoor.unshift({ x, y, crouch });
    } else {
      kop.crouch = crouch;
    }

    const loopt = this.block.body.velocity.x !== 0;
    let weg = 0;
    let k = 0;
    this.krabbels.forEach((krabbel, i) => {
      while (weg < i * VOLG_AFSTAND && k < this.spoor.length - 1) {
        const a = this.spoor[k];
        const b = this.spoor[k + 1];
        weg += Math.hypot(b.x - a.x, b.y - a.y);
        k += 1;
      }
      this.tekenKrabbel(krabbel, this.spoor[k], loopt);
    });
    this.spoor.length = Math.min(this.spoor.length, k + 2);
  }

  buildLucht() {
    const { width, height } = SIZE;
    for (let kolom = -1; kolom <= LEVELS.length; kolom++) {
      for (let rij = -2; rij <= 2; rij++) {
        this.add
          .image(kolom * width, rij * height, "lucht")
          .setOrigin(0)
          .setDisplaySize(width, height)
          .setFlip(kolom < 0 || kolom === LEVELS.length, rij % 2 !== 0)
          .setDepth(-10);
      }
    }
  }

  buildLevel(level, i) {
    const { width, height } = SIZE;
    const x = i * width;

    level.ground.forEach((ground, j) => {
      this.addSolid(x + ground.x, ground.top, ground.w, height - ground.top);
      this.grounds.push(this.groundBox(x + ground.x, ground.top, ground.w));

      const volgende = level.ground[j + 1];
      if (volgende && volgende.x > ground.x + ground.w) {
        this.addObstakel("gat", x + ground.x + ground.w, x + volgende.x, {
          van: ground.top,
          naar: volgende.top,
        });
      }
    });

    (level.walls ?? []).forEach((wall) => {
      const scale = SIZE.height / 1080 / 2;
      const image = this.add
        .image(0, 0, "potloden")
        .setOrigin(0.5, 0)
        .setDepth(2);
      image.setScale(
        (scale * CAMERA_DISTANCE) / (CAMERA_DISTANCE - GROUND_DEPTH),
      );
      image.setCrop(0, 0, image.width, wall.h / scale);
      this.pencils.push({
        image,
        x: x + wall.x + wall.w / 2,
        top: wall.top - wall.h,
      });

      const vanish = {
        x: x + width / 2 + CAMERA_RIGHT,
        y: height / 2 - CAMERA_UP,
      };
      const point = project(
        x + wall.x + wall.w / 2,
        wall.top - wall.h,
        GROUND_DEPTH,
        vanish,
      );
      const left = point.x - image.displayWidth / 2;
      const size = image.displayWidth / 221;
      this.addObstakel("muur", left + 16 * size, left + 205 * size);
      [
        { left: 16, right: 78, top: 62 },
        { left: 78, right: 143, top: 2 },
        { left: 143, right: 205, top: 54 },
      ].forEach((pencil) => {
        const top = point.y + pencil.top * size;
        this.addSolid(
          left + pencil.left * size,
          top,
          (pencil.right - pencil.left) * size,
          wall.top - top,
        );
      });
    });
    (level.ceilings ?? []).forEach((ceiling) => {
      const scale = SIZE.height / 1080;
      const center = x + ceiling.x + ceiling.w / 2;
      const top = ceiling.bottom - 60 * scale;
      this.add
        .image(center, ceiling.bottom, "bukpotlood")
        .setOrigin(0.5, 1)
        .setScale(scale / 2);
      this.addSolid(center - 180 * scale, top, 360 * scale, 60 * scale);
      this.addObstakel("plafond", center - 180 * scale, center + 180 * scale);
      this.addSolid(center - 130 * scale, 0, 260 * scale, top);
    });
    (level.ladders ?? []).forEach((ladder) => {
      const rect = this.add
        .rectangle(
          x + ladder.x,
          ladder.top,
          40,
          ladder.bottom - ladder.top,
          0x8d6e63,
        )
        .setOrigin(0);
      this.addObstakel("ladder", x + ladder.x, x + ladder.x + 40, { rect });
    });
    if (level.gate) {
      this.gate = this.add
        .rectangle(x + level.gate.x, level.gate.top - 80, 40, 80, 0x2e86ab)
        .setOrigin(0);
    }
  }

  addObstakel(soort, links, rechts, extra = {}) {
    const stop = soort === "ladder" ? links + 15 : links - 20 - WACHT_AFSTAND;
    this.obstakels.push({ soort, links, rechts, stop, klaar: false, ...extra });
  }

  addSolid(x, y, w, h) {
    const rect = this.add.rectangle(x, y, w, h, 0x333333).setOrigin(0);
    rect.setVisible(false);
    this.solid.add(rect);
  }
  groundBox(left, top, w) {
    const { width, height } = SIZE;
    const right = left + w;
    const worldRight = LEVELS.length * width;
    return {
      left: left === 0 ? left - width : left,
      right: right === worldRight ? right + width : right,
      top,
      bottom: height * 3,
    };
  }

  drawWorld() {
    const camera = this.cameras.main;
    const vanish = {
      x: camera.scrollX + camera.width / 2 + CAMERA_RIGHT,
      y: SIZE.height / 2 - CAMERA_UP,
    };
    this.drawBoxes(this.groundGraphics, this.grounds, GROUND_DEPTH, vanish);
    this.drawBoxes(
      this.obstacleGraphics,
      this.obstacles,
      OBSTACLE_DEPTH,
      vanish,
    );
    this.pencils.forEach(({ image, x, top }) => {
      const point = project(x, top, GROUND_DEPTH, vanish);
      image.setPosition(point.x, point.y);
    });
  }

  drawBoxes(graphics, boxes, depth, vanish) {
    graphics.clear();
    boxes.forEach((box) => this.drawSide(graphics, box, depth, vanish));
    boxes.forEach((box) => this.drawTop(graphics, box, depth, vanish));
    boxes.forEach((box) => this.drawFront(graphics, box, depth, vanish));
  }

  drawTop(graphics, box, depth, vanish) {
    if (box.top < vanish.y) return;

    graphics.fillStyle(0x86cc4e);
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

    graphics.fillStyle(0x8f5f43);
    graphics.fillPoints(
      [
        project(x, box.top, depth, vanish),
        project(x, box.top, -depth, vanish),
        project(x, box.bottom, -depth, vanish),
        project(x, box.bottom, depth, vanish),
      ],
      true,
    );
    const aantal = Math.max(1, Math.round((2 * depth) / 25));
    const stap = (2 * depth) / aantal;
    const straal = stap / 2;
    const boog = (i, y) => {
      const midden = depth - straal - i * stap;
      const punten = [];
      for (let k = 0; k <= 12; k++) {
        const hoek = (Math.PI * k) / 12;
        punten.push(
          project(
            x,
            y + Math.sin(hoek) * straal,
            midden + Math.cos(hoek) * straal,
            vanish,
          ),
        );
      }
      graphics.fillPoints(punten, true);
    };

    graphics.fillStyle(0x5c3d2c);
    for (let i = 0; i < aantal; i++) boog(i, box.top + 29);

    graphics.fillStyle(0x6fae3e);
    graphics.fillPoints(
      [
        project(x, box.top, depth, vanish),
        project(x, box.top, -depth, vanish),
        project(x, box.top + 25, -depth, vanish),
        project(x, box.top + 25, depth, vanish),
      ],
      true,
    );
    for (let i = 0; i < aantal; i++) boog(i, box.top + 25);

    graphics.fillStyle(0x94cc5c);
    graphics.fillPoints(
      [
        project(x, box.top, depth, vanish),
        project(x, box.top, -depth, vanish),
        project(x, box.top + 3, -depth, vanish),
        project(x, box.top + 3, depth, vanish),
      ],
      true,
    );
  }

  drawFront(graphics, box, depth, vanish) {
    const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE - depth);
    const u = (n) => n * scale;
    const a = project(box.left, box.top, depth, vanish);
    const b = project(box.right, box.bottom, depth, vanish);
    const w = b.x - a.x;
    const h = b.y - a.y;

    graphics.fillStyle(0xa9714f);
    graphics.fillRect(a.x, a.y, w, h);
    graphics.fillStyle(0x8f5f43);
    graphics.fillRect(a.x, a.y + u(140), w, u(32));
    graphics.fillStyle(0x82573d);
    graphics.fillRect(a.x, a.y + u(172), w, h - u(172));

    graphics.fillStyle(0x8f5f43);
    const start = Math.floor(box.left / 160) * 160;
    for (let x0 = start; x0 < box.right; x0 += 160) {
      STREPEN.forEach((streep) => {
        const left = Math.max(x0 + streep.x, box.left + 8);
        const right = Math.min(x0 + streep.x + streep.w, box.right - 8);
        if (right - left < 4) return;
        const p = project(left, box.top + streep.y, depth, vanish);
        graphics.fillRoundedRect(p.x, p.y, u(right - left), u(3), u(1.5));
      });
    }

    const aantal = Math.max(1, Math.round((box.right - box.left) / 25));
    const stap = (box.right - box.left) / aantal;
    const straal = stap / 2;
    const bogen = [];
    for (let i = 0; i < aantal; i++) {
      bogen.push(project(box.left + straal + i * stap, 0, depth, vanish).x);
    }

    graphics.fillStyle(0x6b4833);
    graphics.fillRect(a.x, a.y + u(4), w, u(22));
    bogen.forEach((x) => graphics.fillCircle(x, a.y + u(29), u(straal)));

    graphics.fillStyle(0x86cc4e);
    graphics.fillRect(a.x, a.y, w, u(25));
    bogen.forEach((x) => graphics.fillCircle(x, a.y + u(25), u(straal)));

    graphics.fillStyle(0xa7de63);
    graphics.fillRect(a.x, a.y, w, u(3));
  }

  toonStatus(obstakel) {
    let tekst = femto.verbonden
      ? `Femto: verbonden${femto.speler ? "" : ", niemand in beeld"}`
      : "Femto: niet verbonden, speel met de toetsen";
    if (performance.now() < this.meldingTot) {
      tekst = this.melding + "\n" + tekst;
    }
    if (this.debug) {
      const hoek = gebaren.armen === null ? "-" : gebaren.armen.toFixed(0);
      const nodig =
        obstakel?.soort === "gat" ? this.brugHoek(obstakel).toFixed(0) : "-";
      const bijNodig =
        obstakel?.soort === "gat" || obstakel?.soort === "ladder";
      const midden = bijNodig
        ? ((obstakel.links + obstakel.rechts) / 2 - this.pageX).toFixed(0)
        : "-";
      const bij = bijNodig ? (this.spelerBij(obstakel) ? "ja" : "nee") : "-";
      tekst += [
        "",
        `brug ${femto.fps} fps`,
        `x op scherm: ${femto.speler ? schermX(femto.speler.x).toFixed(0) : "-"}`,
        `obstakel op: ${midden}, erbij: ${bij}`,
        `armen: ${hoek}° (nodig: ${nodig}°)`,
        `ladder: ${gebaren.ladder ? "ja" : "nee"}`,
        `hoogte: ${gebaren.hoogte.toFixed(2)} (spring > ${GEBAAR.springIn}, buk < -${GEBAAR.bukIn})`,
        `bukt: ${gebaren.bukt ? "ja" : "nee"}`,
      ].join("\n");
    }
    this.zetTekst("femto", tekst);
  }

  zetTekst(id, tekst) {
    const element = document.getElementById(id);
    if (element.textContent !== tekst) element.textContent = tekst;
  }

  tekenSilhouet() {
    const masker = femto.masker;
    this.silhouet.setVisible(masker !== null);
    if (!masker) return;

    if (masker !== this.vorigMasker) {
      const context = this.silhouetTextuur.getContext();
      context.clearRect(0, 0, 320, 288);
      context.drawImage(masker, 0, 0);
      this.silhouetTextuur.refresh();
      this.vorigMasker = masker;
    }

    const camera = this.cameras.main;
    const schermLinks = camera.scrollX + camera.width / 2 - SIZE.width / 2;
    this.silhouet
      .setOrigin(femto.x, femto.voeten)
      .setPosition(schermLinks + schermX(femto.x), SIZE.height)
      .setScale(SILHOUET_SCHAAL);
  }

  ladderOnderBlock() {
    const feet = this.block.getBottomCenter();
    return this.obstakels.find(
      (o) =>
        o.soort === "ladder" && o.rect.getBounds().contains(feet.x, feet.y),
    );
  }

  volgendObstakel() {
    return this.obstakels.find((o) => !o.klaar && this.block.x < o.rechts);
  }

  spelerBij(obstakel) {
    if (!femto.speler) return false;
    const midden = (obstakel.links + obstakel.rechts) / 2 - this.pageX;
    return Math.abs(schermX(femto.speler.x) - midden) < BIJ_AFSTAND;
  }

  ingedrukt(naam) {
    const gedrukt = this.gedruktOp[naam] ?? -Infinity;
    return (
      this.toetsen[naam].isDown || performance.now() - gedrukt < TOETS_GELDIG
    );
  }

  probeer(obstakel) {
    const toets = { gat: "B", ladder: "L", muur: "UP", plafond: "DOWN" }[
      obstakel.soort
    ];
    const nu = performance.now();
    if (!this.ingedrukt(toets) && !this.gebaarGelukt(obstakel, nu)) return;

    obstakel.klaar = true;
    if (obstakel.soort === "gat") this.maakBrug(obstakel);
    if (obstakel.soort === "muur") {
      this.block.body.setVelocityY(-SPRONG_SNELHEID);
      gebaren.springAt = -Infinity;
    }
    if (obstakel.soort === "plafond") {
      this.bukTot = obstakel.rechts + KRABBEL_MAAT / 2;
    }
  }

  gebaarGelukt(obstakel, nu) {
    if (obstakel.soort === "muur") return nu - gebaren.springAt < SPRONG_GELDIG;
    if (obstakel.soort === "plafond") return gebaren.bukt;

    const houding =
      obstakel.soort === "ladder"
        ? gebaren.ladder
        : gebaren.armen !== null &&
          Math.abs(gebaren.armen - this.brugHoek(obstakel)) < HOEK_MARGE;
    const goed = houding && this.spelerBij(obstakel);
    obstakel.vastSinds = goed ? (obstakel.vastSinds ?? nu) : null;
    return goed && nu - obstakel.vastSinds >= VASTHOUDEN;
  }

  brugHoek(gat) {
    return Phaser.Math.RadToDeg(
      Math.atan2(gat.van - gat.naar, gat.rechts - gat.links),
    );
  }

  maakBrug(gat) {
    this.brugGraphics.lineStyle(6, 0x8d6e63);
    this.brugGraphics.lineBetween(gat.links, gat.van, gat.rechts, gat.naar);

    const stukken = Math.ceil((gat.rechts - gat.links) / 8);
    for (let i = 0; i < stukken; i++) {
      const x = gat.links + i * 8;
      const y = gat.van + ((gat.naar - gat.van) * i) / stukken;
      this.addSolid(x, y, 8, 8);
    }
  }

  showPage() {
    const { width, height } = SIZE;
    this.pageX = (this.level - 1) * width;

    this.physics.world.setBounds(
      this.pageX,
      0,
      width,
      height,
      this.level === 1,
      this.level === LEVELS.length,
      true,
      true,
    );

    this.cameras.main.pan(
      this.pageX + width / 2,
      height / 2,
      600,
      "Sine.easeInOut",
      true,
    );
    this.physics.world.setBounds(
      this.pageX,
      0,
      width,
      height,
      this.level === 1,
      this.level === LEVELS.length,
      true,
      false,
    );

    const title = document.getElementById("title");
    title.textContent = `Level ${this.level}`;
    title.classList.remove("end");
  }

  update() {
    this.drawWorld();
    this.tekenSilhouet();
    const obstakel = this.volgendObstakel();
    const wacht = obstakel !== undefined && this.block.x >= obstakel.stop;
    if (wacht) this.probeer(obstakel);
    this.toonStatus(obstakel);

    const ladder = this.ladderOnderBlock();
    this.block.body.setAllowGravity(!ladder);
    if (ladder) {
      this.block.body.setVelocityY(ladder.klaar ? -KLIM_SNELHEID : 0);
    }

    const stilstaan = (wacht && !obstakel.klaar) || ladder?.klaar;
    this.block.body.setVelocityX(stilstaan ? 0 : LOOP_SNELHEID);
    const roomToStand =
      this.physics.overlapRect(
        this.block.x - 18,
        this.block.y - 40,
        36,
        20,
        false,
        true,
      ).length === 0;
    const bukken = this.toetsen.DOWN.isDown || gebaren.bukt;
    const crouch =
      (bukken && !ladder) || !roomToStand || this.block.x < this.bukTot;
    this.block.setScale(1, crouch ? 0.5 : 1);
    this.volgKrabbels(crouch);

    const { width, height } = SIZE;

    if (this.block.y > height + 50) {
      const start = LEVELS[this.level - 1].ground[0];
      this.block.body.reset(this.pageX + start.x + 40, start.top - 40);
    }
    if (this.gate && this.block.x > this.gate.x + 20) {
      stuur({ type: "wereld", tekeningen: this.tekeningen });
      this.scene.start("end");
      return;
    }

    if (this.block.x > this.pageX + width + 20) {
      this.level += 1;
      this.showPage();
    } else if (this.block.x < this.pageX - 20) {
      this.level -= 1;
      this.showPage();
    }
  }
}
