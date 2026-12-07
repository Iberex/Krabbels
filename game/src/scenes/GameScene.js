import * as Phaser from "phaser";
import { LEVELS, TUTORIAL, EERSTE, pagina } from "../levels/levels.js";
import { addLevelMenu } from "../levels/levelMenu.js";
import { maakPapier } from "../levels/papier.js";
import { maakScheur } from "../levels/scheur.js";
import { SIZE, KRABBEL_MAAT, VOLG_AFSTAND, TEST } from "../config.js";
import { maakKrabbel, tekenKrabbel } from "../krabbel.js";
import { femto } from "../beweging/femto.js";
import { gebaren, GEBAAR } from "../beweging/gebaren.js";
import { stuur } from "../verbinding.js";
import { volgScherm } from "../scherm.js";
import { Silhouet } from "../silhouet/silhouet.js";
import { Ballon } from "../silhouet/ballon.js";
import { Puntje } from "../puntje.js";
import {
  laadAchtergrond,
  toonAchtergrond,
  maakLijn,
  boogHoogte,
} from "../levels/achtergrond.js";
import {
  OBSTAKEL_TOETS,
  OBSTAKEL_GELUID,
  brugHoek,
  gebaarGelukt,
  houdtVast,
  vulLijn,
  LIJN_DUUR,
} from "../levels/obstakels.js";

const LOOP_SNELHEID = 200;
const INTRO_START = -80;
const INTRO_STOP = 90;
const INTRO_SNELHEID = 120;
const INTRO_WACHT = 1000;
const INTRO_MAX_WACHT = 5000;
const INTRO_GROND = 400;
const SPRONG_SPOOR = 100;
const SPRONG_SNELHEID = 500;
const KLIM_SNELHEID = 150;
const WACHT_AFSTAND = 10;
const TOETS_GELDIG = 500;
const AFTEL_VAN = 3;
const AFTEL_STAP = 800;
const MUZIEK_VOLUME = 0.4;
const BLOK_DIEPTE = -5;
const OVERGANG_X = SIZE.width + KRABBEL_MAAT;
const SCHEUR_WACHT = 300;
const SCHEUR_KIER = 12;
const SCHEUR_KIER_DUUR = 250;
const SCHEUR_PAUZE = 350;
const SCHEUR_DUUR = 1300;
const SCHEUR_HOEK = 7;
const SCHEUR_DIEPTE = 100;
const GELUIDEN = ["sprong", "buk", "vullen", "foutje", "deur"];
const POTLODEN = [
  { van: 0, tot: 1 / 3, lager: 24 },
  { van: 1 / 3, tot: 2 / 3, lager: 0 },
  { van: 2 / 3, tot: 1, lager: 22 },
];
export class GameScene extends Phaser.Scene {
  constructor() {
    super("game");
  }

  init(data) {
    this.level = data.level ?? EERSTE;
    this.tekeningen = data.tekeningen ?? [];
  }

  preload() {
    laadAchtergrond(this);
    this.load.image("papier", "tutorial/papier.jpg");
    this.load.audio("muziek", "geluid/muziek-spel.mp3");
    GELUIDEN.forEach((naam) => this.load.audio(naam, `geluid/${naam}.mp3`));
  }

  create() {
    const { height } = SIZE;

    this.block = this.add
      .rectangle(40, height - 100, 40, 40, 0xe4572e)
      .setOrigin(0.5, 1);
    this.block.setDepth(1);
    this.physics.add.existing(this.block);
    this.block.body.setCollideWorldBounds(true);
    this.krabbels = this.tekeningen.map((tekening, i) => {
      const krabbel = maakKrabbel(this, tekening.speler, tekening);
      krabbel.lijf.setDepth(1 - i * 0.1);
      krabbel.benen.setDepth(1 - i * 0.1);
      return krabbel;
    });
    this.block.setVisible(this.krabbels.length === 0);
    this.spoor = [];

    this.solid = this.physics.add.staticGroup();
    this.physics.add.collider(this.block, this.solid);
    this.physics.world.on("worldstep", this.volgBoog, this);
    this.obstakels = [];
    this.bukTot = -Infinity;
    this.gate = null;
    this.startTijd = null;
    this.overgang = null;

    this.beweegAchtergrond = toonAchtergrond(this);
    this.tutorialBlokken = [];
    TUTORIAL.forEach((level, i) => this.buildLevel(level, i + EERSTE - 1));
    LEVELS.forEach((level, i) => this.buildLevel(level, i));
    this.obstakels.sort((a, b) => a.stop - b.stop);

    this.toetsen = this.input.keyboard.addKeys("UP,DOWN,B,L,D");
    this.gedruktOp = {};
    ["UP", "DOWN", "B", "L"].forEach((naam) => {
      this.toetsen[naam].on("down", () => {
        this.gedruktOp[naam] = performance.now();
      });
    });

    this.debug ??= true;
    this.toetsen.D.on("down", () => (this.debug = !this.debug));

    this.silhouet = new Silhouet(this);
    this.ballon = new Ballon(this);
    this.puntje = new Puntje(this);

    volgScherm(this, () => (this.level - 1) * SIZE.width + SIZE.width / 2);

    this.muziek = this.sound.add("muziek", { loop: true, volume: MUZIEK_VOLUME });
    this.muziek.play();
    this.events.once("shutdown", () => this.muziek.destroy());

    this.showPage();
    this.startIntro();

    if (TEST) {
      addLevelMenu(this);
      this.input.keyboard.on("keydown-W", () =>
        stuur({ type: "wereld", tekeningen: this.tekeningen }),
      );
    }
  }

  startIntro() {
    this.intro = this.level === EERSTE;
    this.aangekomenSinds = null;
    this.aftellen = null;
    if (!this.intro) return;
    this.silhouet.verberg();
    const { top } = pagina(EERSTE).ground[0];
    this.addSolid(this.pageX - INTRO_GROND, top, INTRO_GROND, SIZE.height - top);
    this.block.body.setCollideWorldBounds(false);
    this.block.body.reset(this.pageX + INTRO_START, top);
  }

  speelIntro() {
    const aangekomen = this.block.x >= this.pageX + INTRO_STOP;
    this.block.body.setVelocityX(aangekomen ? 0 : INTRO_SNELHEID);
    this.volgKrabbels(false);
    this.toonStatus(this.volgendObstakel());
    this.puntje.update(this.silhouet.tekenPunt);
    if (!aangekomen) return;
    this.aangekomenSinds ??= this.time.now;
    this.silhouet.magTekenen();
    if (this.silhouet.tekent) return;
    const wacht =
      femto.verbonden && !this.silhouet.af ? INTRO_MAX_WACHT : INTRO_WACHT;
    const klaar = this.time.now - this.aangekomenSinds > wacht;
    if (klaar) this.stopIntro();
  }

  toonKrabbels(zien) {
    this.krabbels.forEach((krabbel) => {
      krabbel.lijf.setVisible(zien);
      krabbel.benen.setVisible(zien);
    });
    this.block.setVisible(zien && this.krabbels.length === 0);
  }

  startOvergang() {
    this.overgang = "scheuren";
    this.block.body.setVelocity(0, 0);
    this.puntje.toon(false);
    this.ballon.update(undefined, 0);
    this.toonKrabbels(false);
    this.game.renderer.snapshot((beeld) => this.scheurOpen(beeld));
  }

  scheurOpen(beeld) {
    if (this.overgang !== "scheuren") return;
    const camera = this.cameras.main;
    const { width, height } = SIZE;
    this.level = 1;
    const start = pagina(1).ground[0];
    this.block.body.reset(start.x + 40, start.top);
    this.spoor = [];
    this.puntje.vergeet();
    this.showPage(true);
    this.toonKrabbels(true);
    this.volgKrabbels(false);

    const midden = this.pageX + width / 2;
    const schaal = 1 / camera.zoom;
    const weg = camera.width * schaal;
    this.sound.play("deur");
    this.helften = maakScheur(this, beeld).map((sleutel, i) => {
      const kant = i ? 1 : -1;
      const helft = this.add
        .image(midden, height / 2, sleutel)
        .setScale(schaal)
        .setDepth(SCHEUR_DIEPTE);
      this.tweens.add({
        targets: helft,
        x: midden + kant * SCHEUR_KIER,
        angle: kant,
        delay: SCHEUR_WACHT,
        duration: SCHEUR_KIER_DUUR,
        ease: "Quad.easeOut",
      });
      this.tweens.add({
        targets: helft,
        x: midden + kant * weg,
        angle: kant * SCHEUR_HOEK,
        delay: SCHEUR_WACHT + SCHEUR_KIER_DUUR + SCHEUR_PAUZE,
        duration: SCHEUR_DUUR,
        ease: "Cubic.easeIn",
        onComplete: () => helft.destroy(),
      });
      return helft;
    });
    this.time.delayedCall(
      SCHEUR_WACHT + SCHEUR_KIER_DUUR + SCHEUR_PAUZE + SCHEUR_DUUR,
      () => {
        if (this.overgang !== "scheuren") return;
        this.overgang = null;
        this.startAftellen();
      },
    );
  }

  stopIntro() {
    this.intro = false;
    this.block.body.setCollideWorldBounds(true);
  }

  startAftellen() {
    this.aftellen = AFTEL_VAN;
    this.toonAftellen();
    this.aftelKlok = this.time.addEvent({
      delay: AFTEL_STAP,
      repeat: AFTEL_VAN,
      callback: () => {
        this.aftellen -= 1;
        if (this.aftellen === 0) this.startTijd = this.time.now;
        this.toonAftellen();
      },
    });
  }

  stopAftellen() {
    this.aftelKlok?.remove();
    this.aftellen = -1;
    this.toonAftellen();
  }

  toonAftellen() {
    this.zetTekst("aftellen", this.aftellen < 0 ? "" : String(this.aftellen));
  }

  toonTijd() {
    if (this.startTijd === null) return;
    const seconden = Math.floor((this.time.now - this.startTijd) / 1000);
    const minuten = Math.floor(seconden / 60);
    const rest = String(seconden % 60).padStart(2, "0");
    this.zetTekst("tijd", `${minuten}:${rest}`);
  }

  goToLevel(level) {
    if (this.intro) this.stopIntro();
    this.puntje.vergeet();
    this.stopAftellen();
    this.overgang = null;
    this.helften?.forEach((helft) => helft.destroy());
    this.toonKrabbels(true);
    if (level >= 1) this.startTijd ??= this.time.now;
    this.silhouet.toonDirect();
    this.level = level;
    const { width } = SIZE;
    const start = pagina(level).ground[0];
    this.block.body.reset((level - 1) * width + start.x + 40, start.top - 40);
    this.showPage();
  }
  volgKrabbels(crouch) {
    const { x, y } = this.block;
    const kop = this.spoor[0];
    const verspringt = kop && Math.hypot(x - kop.x, y - kop.y) > SPRONG_SPOOR;
    if (!kop || verspringt) {
      if (!this.block.body.blocked.down) {
        this.krabbels.forEach((krabbel) => {
          tekenKrabbel(krabbel, { x, y, crouch }, this.time.now / 1000, false);
        });
        this.spoor = [];
        return;
      }
      const rand = (this.level - 1) * SIZE.width + KRABBEL_MAAT / 2;
      const achteraan = Math.max(
        x - VOLG_AFSTAND * (this.krabbels.length - 1),
        this.intro ? -Infinity : rand,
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
      tekenKrabbel(krabbel, this.spoor[k], this.time.now / 1000, loopt);
    });
    this.spoor.length = Math.min(this.spoor.length, k + 2);
  }

  buildLevel(level, i) {
    const { width, height } = SIZE;
    const x = i * width;
    const tutorial = i < 0;

    level.ground.forEach((ground, j) => {
      this.addSolid(x + ground.x, ground.top, ground.w, height - ground.top);
      if (tutorial) {
        this.tekenBlok(x + ground.x, ground.top, ground.w, height + 20 - ground.top);
      }

      const volgende = level.ground[j + 1];
      if (volgende && volgende.x > ground.x + ground.w) {
        this.addObstakel("gat", x + ground.x + ground.w, x + volgende.x, {
          van: ground.top,
          naar: volgende.top,
          tutorial,
        });
        if (tutorial) this.lijnBegin(this.obstakels.at(-1));
      }
    });

    (level.walls ?? []).forEach((wall) => {
      const links = x + wall.x;
      this.addObstakel("muur", links, links + wall.w);
      if (tutorial) this.tekenBlok(links, wall.top - wall.h, wall.w, wall.h);
      POTLODEN.forEach((potlood) => {
        const top = wall.top - wall.h + potlood.lager;
        this.addSolid(
          links + potlood.van * wall.w,
          top,
          (potlood.tot - potlood.van) * wall.w,
          wall.top - top,
        );
      });
    });
    (level.ceilings ?? []).forEach((ceiling) => {
      const scale = SIZE.height / 1080;
      const center = x + ceiling.x + ceiling.w / 2;
      const top = ceiling.bottom - 60 * scale;
      this.addSolid(center - 180 * scale, top, 360 * scale, 60 * scale);
      this.addObstakel("plafond", center - 180 * scale, center + 180 * scale);
      this.addSolid(center - 130 * scale, 0, 260 * scale, top);
      if (tutorial) {
        this.tekenBlok(center - 130 * scale, -10, 260 * scale, ceiling.bottom + 10);
      }
    });
    (level.ladders ?? []).forEach((ladder) => {
      const rect = this.add
        .rectangle(x + ladder.x, ladder.top, 40, ladder.bottom - ladder.top)
        .setOrigin(0);
      const boven = level.ground.find((g) => g.x + g.w > ladder.x + 40);
      this.addObstakel("ladder", x + ladder.x, x + ladder.x + 40, {
        rect,
        naar: boven.top,
      });
    });
    if (level.gate) {
      this.gate = this.add
        .rectangle(x + level.gate.x, level.gate.top - 80, 40, 80)
        .setOrigin(0);
    }
  }

  addObstakel(soort, links, rechts, extra = {}) {
    const stop = soort === "ladder" ? links + 15 : links - 20 - WACHT_AFSTAND;
    this.obstakels.push({ soort, links, rechts, stop, klaar: false, ...extra });
  }

  tekenBlok(x, y, w, h) {
    this.tutorialBlokken.push(
      maakPapier(this, x, y, w, h).setDepth(BLOK_DIEPTE),
    );
  }

  addSolid(x, y, w, h) {
    const rect = this.add.rectangle(x, y, w, h, 0x333333).setOrigin(0);
    rect.setVisible(false);
    this.solid.add(rect);
  }
  toonStatus(obstakel) {
    if (!TEST) return;
    let tekst = femto.verbonden
      ? `Femto: verbonden${femto.speler ? "" : ", niemand in beeld"}`
      : "Femto: niet verbonden, speel met de toetsen";
    if (this.debug) {
      const hoek = gebaren.armen === null ? "-" : gebaren.armen.toFixed(0);
      const nodig =
        obstakel?.soort === "gat" ? brugHoek(obstakel).toFixed(0) : "-";
      tekst += [
        "",
        `brug ${femto.fps} fps`,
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

  silhouetGrond() {
    return this.grondOp(this.block.x);
  }

  grondOp(wereldX) {
    const x = wereldX - (this.level - 1) * SIZE.width;
    const grond = pagina(this.level).ground.find(
      (g) => x >= g.x && x < g.x + g.w,
    );
    return grond ? grond.top : null;
  }

  ladderOnderBlock() {
    const feet = this.block.getBottomCenter();
    return this.obstakels.find(
      (o) =>
        o.soort === "ladder" && o.rect.getBounds().contains(feet.x, feet.y),
    );
  }

  lijnBegin(o) {
    o.lijn ??= maakLijn(this, o.links, o.rechts, o.tutorial && o);
    if (o.soort === "ladder") {
      const { centerX, bottom } = o.rect.getBounds();
      return { x: centerX, y: o.lijn.y ?? bottom };
    }
    return { x: o.lijn.x, y: o.lijn.y ?? this.grondOp(o.links - 1) };
  }

  lijnPunt() {
    const o = this.obstakels.find((o) => o.begonnen && !o.klaar);
    if (o === undefined) return null;
    const punt = this.lijnBegin(o);
    if (!o.vast) return { ...punt, strak: this.puntje.isBij(punt) };
    return { ...punt, strak: true };
  }

  stilBij(obstakel) {
    if (obstakel?.wachtSinds === undefined) return 0;
    const nu = performance.now();
    const stilSinds = femto.speler
      ? Math.max(gebaren.stilSinds ?? nu, obstakel.wachtSinds)
      : obstakel.wachtSinds;
    return nu - stilSinds;
  }

  volgendObstakel() {
    return this.obstakels.find((o) => !o.klaar && this.block.x < o.rechts);
  }

  ingedrukt(naam) {
    const gedrukt = this.gedruktOp[naam] ?? -Infinity;
    return (
      this.toetsen[naam].isDown || performance.now() - gedrukt < TOETS_GELDIG
    );
  }

  probeerLijn(o) {
    const toets = this.toetsen[OBSTAKEL_TOETS[o.soort]];
    const houdt = toets.isDown || houdtVast(o);
    o.begonnen ||= houdt;
    if (!o.begonnen) return;
    const klaarOmTeTekenen =
      o.vast > 0 || this.puntje.isBij(this.lijnBegin(o));
    const tekent = houdt && klaarOmTeTekenen;
    if (tekent && !o.geluid) {
      o.geluid = true;
      this.sound.play(OBSTAKEL_GELUID[o.soort]);
    }
    o.vast = vulLijn(o.vast ?? 0, tekent, this.game.loop.delta);
    o.lijn.zet(o.vast / LIJN_DUUR[o.soort]);
    if (o.vast < LIJN_DUUR[o.soort]) return;
    o.klaar = true;
    if (o.soort === "gat") this.maakBrug(o);
  }

  probeer(obstakel) {
    if (obstakel.soort === "gat" || obstakel.soort === "ladder") {
      return this.probeerLijn(obstakel);
    }
    const toets = OBSTAKEL_TOETS[obstakel.soort];
    const nu = performance.now();
    if (!this.ingedrukt(toets) && !gebaarGelukt(obstakel, nu)) return;

    obstakel.klaar = true;
    this.sound.play(OBSTAKEL_GELUID[obstakel.soort]);
    if (obstakel.soort === "muur") {
      this.block.body.setVelocityY(-SPRONG_SNELHEID);
      gebaren.springAt = -Infinity;
    }
    if (obstakel.soort === "plafond") {
      this.bukTot = obstakel.rechts + KRABBEL_MAAT / 2;
    }
  }

  volgBoog() {
    const { body } = this.block;
    const midden = body.position.x + body.width / 2;
    const brug = this.obstakels.find(
      (o) => o.volgt && midden > o.links && midden < o.rechts,
    );
    if (!brug) return;
    const hoogte = (x) => {
      const deel = Phaser.Math.Clamp(
        (x - brug.links) / (brug.rechts - brug.links),
        0,
        1,
      );
      const vlak = Phaser.Math.Linear(brug.van, brug.naar, deel);
      return vlak - brug.boog * 4 * deel * (1 - deel);
    };
    const vlak = Math.min(
      hoogte(body.position.x),
      hoogte(body.position.x + body.width),
    );
    body.position.y = vlak - body.height;
    body.velocity.y = 0;
    body.blocked.down = true;
  }

  maakBrug(gat) {
    gat.boog = boogHoogte(gat.links, gat.rechts, gat.tutorial && gat);
    gat.volgt = gat.tutorial || gat.boog > 0;
    if (gat.volgt) return;

    const stukken = Math.ceil((gat.rechts - gat.links) / 8);
    for (let i = 0; i < stukken; i++) {
      const x = gat.links + i * 8;
      const y = gat.van + ((gat.naar - gat.van) * i) / stukken;
      this.addSolid(x, y, 8, 8);
    }
  }

  showPage(direct = false) {
    const { width, height } = SIZE;
    this.pageX = (this.level - 1) * width;

    if (direct) {
      this.cameras.main.centerOn(this.pageX + width / 2, height / 2);
    } else {
      this.cameras.main.pan(
        this.pageX + width / 2,
        height / 2,
        600,
        "Sine.easeInOut",
        true,
      );
    }
    this.physics.world.setBounds(
      this.pageX,
      0,
      width,
      height,
      this.level === EERSTE,
      this.level === LEVELS.length,
      true,
      false,
    );

    const title = document.getElementById("title");
    title.textContent =
      this.level < 1
        ? `Tutorial ${this.level - EERSTE + 1}`
        : `Level ${this.level}`;
    title.classList.remove("end");
    this.tutorialBlokken.forEach((blok) => blok.setVisible(this.level < 1));
  }

  update() {
    this.beweegAchtergrond();
    this.silhouet.update(this.silhouetGrond());
    this.toonTijd();
    if (this.intro) return this.speelIntro();
    if (this.overgang) return;
    if (this.level === 0 && this.block.x > this.pageX + OVERGANG_X) {
      return this.startOvergang();
    }
    const obstakel = this.volgendObstakel();
    const wacht = obstakel !== undefined && this.block.x >= obstakel.stop;
    if (wacht) {
      obstakel.wachtSinds ??= performance.now();
      this.probeer(obstakel);
    }
    this.toonStatus(obstakel);
    const stil = this.stilBij(obstakel);
    const uitleg = this.level < 1 && wacht && !obstakel.klaar;
    this.ballon.update(obstakel, uitleg ? Infinity : stil);
    this.puntje.update(this.lijnPunt(), obstakel, stil);

    const ladder = this.ladderOnderBlock();
    this.block.body.setAllowGravity(!ladder);
    if (ladder) {
      this.block.body.setVelocityY(ladder.klaar ? -KLIM_SNELHEID : 0);
    }

    const stilstaan =
      (wacht && !obstakel.klaar) || ladder?.klaar || this.aftellen > 0;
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
      const start = pagina(this.level).ground[0];
      this.block.body.reset(this.pageX + start.x + 40, start.top - 40);
      this.sound.play("foutje");
    }
    if (this.gate && this.block.x > this.gate.x + 20) {
      this.sound.play("deur");
      stuur({ type: "wereld", tekeningen: this.tekeningen });
      this.scene.start("end");
      return;
    }

    if (this.block.x > this.pageX + width + 20 && this.level !== 0) {
      this.level += 1;
      this.showPage();
    } else if (this.block.x < this.pageX - 20) {
      this.level -= 1;
      this.showPage();
    }
  }
}
