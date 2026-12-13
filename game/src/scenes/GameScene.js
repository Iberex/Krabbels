import * as Phaser from "phaser";
import { zetSamen } from "../onboarding/stem.js";
import {
  LEVELS,
  TUTORIAL,
  EERSTE,
  pagina,
  gatenVan,
  kiesSpelers,
} from "../levels/levels.js";
import { addLevelMenu } from "../levels/levelMenu.js";
import { maakPapier } from "../levels/papier.js";
import {
  SIZE,
  KRABBEL_MAAT,
  VOLG_AFSTAND,
  TEST,
  KAAL,
  KAAL_KLEUR,
} from "../config.js";
import { maakKrabbel, tekenKrabbel } from "../krabbel.js";
import { femto } from "../beweging/femto.js";
import { gebaren, GEBAAR } from "../beweging/gebaren.js";
import { stuur, launcher } from "../verbinding.js";
import { volgScherm } from "../scherm.js";
import { Silhouet } from "../silhouet/silhouet.js";
import { Ballon } from "../silhouet/ballon.js";
import { silhouetSpelers } from "../silhouet/spelers.js";
import { Puntje } from "../puntje.js";
import { Regie } from "../onboarding/regie.js";
import { laadSpelBestanden } from "../laden.js";
import {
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
  verdeelBeurten,
  spelersVan,
  houdtHouding,
  HOUDING,
  ALLEEN,
  LIJN_DUUR,
} from "../levels/obstakels.js";
import {
  maakSamenbrug,
  stapSamenbrug,
  maakAf,
  vol,
  stuk,
} from "../levels/samenbrug.js";
import { SamenbrugBeeld } from "../levels/samenbrugBeeld.js";
import { Spelermerken } from "../levels/spelermerken.js";
import { wieIsAanDeBeurt } from "../silhouet/voordoen.js";

const LOOP_SNELHEID = 200;
const INTRO_START = -80;
const INTRO_STOP = 90;
const INTRO_SNELHEID = 120;
const INTRO_WACHT = 1000;
const INTRO_MAX_WACHT = 5000;
const INTRO_GROND = 400;
const SILHOUET_AFSTAND = [90, -90];
const SPRONG_SPOOR = 100;
const SPRONG_SNELHEID = 500;
const KLIM_SNELHEID = 150;
const WACHT_AFSTAND = 10;
const MUUR_AFSTAND = 60;
const TOETS_GELDIG = 500;
const AFTEL_VAN = 3;
const AFTEL_STAP = 800;
const MUZIEK_VOLUME = 0.4;
const BLOK_DIEPTE = -5;
const PAPIERRAND = 14;
const PAPIERRAND_DIEPTE = -2.5;
const PAPIER_BUITEN = 250;
const DEKBLAD_WEG = 450;
const OVERGANG_X = 640;
const OVERGANG_REM = 0.01;
const OVERGANG_WACHT = 1000;
const AANLOOP = 250;
const SPRONG_DUUR = 1500;
const SPRONG_HOOGTE = 150;
const SPRONG_LANDING = 80;
const LANDING = 250;
const MERK_BOVEN = 26;
const BORD_VOORUIT = 250;
const INFADEN = 450;
const PAPIER_KLEUR = [244, 239, 230];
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
    kiesSpelers(this.tekeningen.length);
    zetSamen(this.tekeningen.length > 1);
  }

  preload() {
    laadSpelBestanden(this);
  }

  create() {
    const { height } = SIZE;
    this.cameras.main.fadeIn(INFADEN, ...PAPIER_KLEUR);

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
    this.overslaan = false;
    this.dekbladZicht = 1;

    this.beweegAchtergrond = toonAchtergrond(this);
    this.tutorialBlokken = [];
    TUTORIAL.forEach((level, i) => this.buildLevel(level, i + EERSTE - 1));
    this.tekenTutorialGrond();
    LEVELS.forEach((level, i) => this.buildLevel(level, i));
    this.obstakels.sort((a, b) => a.stop - b.stop);
    verdeelBeurten(this.obstakels, this.tekeningen.length);
    this.obstakels.forEach((o) => o.beeld?.zetAlleen(o.speler === ALLEEN));
    this.spelermerken = new Spelermerken(this);
    this.obstakels.forEach((o) => this.spelermerken.voegToe(o));

    this.toetsen = this.input.keyboard.addKeys("UP,DOWN,B,L,D,ONE,TWO");
    this.gedruktOp = {};
    ["UP", "DOWN", "B", "L"].forEach((naam) => {
      this.toetsen[naam].on("down", () => {
        this.gedruktOp[naam] = performance.now();
      });
    });

    this.debug ??= true;
    this.toetsen.D.on("down", () => (this.debug = !this.debug));

    this.silhouetten = silhouetSpelers(this.tekeningen.length).map(
      (speler, i) => new Silhouet(this, speler, SILHOUET_AFSTAND[i]),
    );
    this.ballon = new Ballon(this);
    this.puntje = new Puntje(this);

    volgScherm(this, () => (this.level - 1) * SIZE.width + SIZE.width / 2);

    this.muziek = this.sound.add("muziek", {
      loop: true,
      volume: MUZIEK_VOLUME,
    });
    this.muziek.play();
    this.events.once("shutdown", () => this.muziek.destroy());
    this.regie = new Regie(this);

    this.showPage();
    this.startIntro();
    if (!this.intro) this.goToLevel(this.level);

    if (TEST) {
      addLevelMenu(this);
      this.input.keyboard.on("keydown-W", () =>
        stuur({ type: "wereld", tekeningen: this.tekeningen }),
      );
      this.input.keyboard.on("keydown-E", () =>
        this.scene.start("end", { tekeningen: this.tekeningen }),
      );
    }
  }

  startIntro() {
    this.intro = this.level === EERSTE;
    this.aangekomenSinds = null;
    this.aftellen = null;
    if (!this.intro) return;
    this.silhouetten.forEach((silhouet) => silhouet.verberg());
    const { top } = pagina(EERSTE).ground[0];
    this.addSolid(
      this.pageX - INTRO_GROND,
      top,
      INTRO_GROND,
      SIZE.height - top,
    );
    this.block.body.setCollideWorldBounds(false);
    this.block.body.reset(this.pageX + INTRO_START, top);
    this.puntje.komBinnen(this.pageX + SIZE.width * 0.3);
  }

  speelIntro() {
    const aangekomen = this.block.x >= this.pageX + INTRO_STOP;
    this.block.body.setVelocityX(aangekomen ? 0 : INTRO_SNELHEID);
    this.volgKrabbels(false);
    this.toonStatus(this.volgendObstakel());
    this.puntje.update(this.tekenPunt());
    if (!aangekomen) return;
    this.aangekomenSinds ??= this.time.now;
    if (!this.regie.intro()) return;
    this.silhouetten.forEach((silhouet) => silhouet.magTekenen());
    if (this.silhouetten.some((silhouet) => silhouet.tekent)) return;
    const af = this.silhouetten.every((silhouet) => silhouet.af);
    const wacht = femto.verbonden && !af ? INTRO_MAX_WACHT : INTRO_WACHT;
    const klaar = this.time.now - this.aangekomenSinds > wacht;
    if (!af && !klaar) return;
    const getekend = this.silhouetten.some((silhouet) => silhouet.af);
    if (this.regie.naSilhouet(getekend)) this.stopIntro();
  }

  tekenPunt() {
    const tekent = this.silhouetten.find((silhouet) => silhouet.tekent);
    return tekent?.tekenPunt ?? null;
  }

  tutorialInBeeld() {
    return this.level < 1 || this.overgang !== null;
  }

  toonTutorial() {
    const zien = this.tutorialInBeeld();
    this.tutorialBlokken.forEach((blok) => blok.setVisible(zien));
  }

  startOvergang() {
    this.overgang = "wachten";
    this.springOp = this.time.now + OVERGANG_WACHT;
  }

  speelOvergang() {
    const nu = this.time.now;
    if (this.overgang === "wachten") {
      const dt = this.game.loop.delta / 1000;
      const { velocity } = this.block.body;
      this.block.body.setVelocityX(velocity.x * OVERGANG_REM ** dt);
      const magSpringen = this.regie.overgang();
      if (nu > this.springOp && magSpringen) this.springNaarWereld();
    }
    if (this.overgang === "klaar" && this.regie.overgangKlaar()) {
      this.overgang = null;
      this.toonTutorial();
      this.startAftellen();
    }
    const aanloop = this.overgang === "wachten" && nu > this.springOp - AANLOOP;
    this.volgKrabbels(aanloop || this.overgang === "landen");
    this.ballon.update(undefined, 0);
    this.puntje.update(null);
  }

  springNaarWereld() {
    this.overgang = "springen";
    this.sound.play("sprong");
    this.dekbladTween = this.tweens.add({
      targets: this,
      dekbladZicht: 0,
      duration: DEKBLAD_WEG,
      ease: "Sine.easeIn",
    });
    this.block.body.setAllowGravity(false);
    this.block.body.setVelocity(0, 0);
    this.level = 1;
    const camera = this.cameras.main;
    const start = pagina(1).ground[0];
    const van = { x: this.block.x, y: this.block.y, camera: camera.midPoint.x };
    const naar = {
      x: start.x + SPRONG_LANDING,
      y: start.top,
      camera: SIZE.width / 2,
    };
    this.sprong = this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: SPRONG_DUUR,
      ease: "Sine.easeInOut",
      onUpdate: (tween) => {
        const t = tween.getValue();
        const boog = SPRONG_HOOGTE * 4 * t * (1 - t);
        this.block.body.reset(
          Phaser.Math.Linear(van.x, naar.x, t),
          Phaser.Math.Linear(van.y, naar.y, t) - boog,
        );
        camera.centerOnX(Phaser.Math.Linear(van.camera, naar.camera, t));
      },
      onComplete: () => this.landInWereld(),
    });
  }

  landInWereld() {
    this.overgang = "landen";
    this.block.body.setAllowGravity(true);
    this.showPage(0);
    this.time.delayedCall(LANDING, () => {
      if (this.overgang === "landen") this.overgang = "klaar";
    });
  }

  stopIntro() {
    this.intro = false;
    this.block.body.setCollideWorldBounds(true);
  }

  startAftellen() {
    this.regie.aftellen();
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
    this.sprong?.remove();
    this.dekbladTween?.remove();
    this.dekbladZicht = 1;
    this.block.body.setAllowGravity(true);
    if (level >= 1) this.startTijd ??= this.time.now;
    this.silhouetten.forEach((silhouet) => silhouet.toonDirect());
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
    const eerste = this.obstakels.length;
    if (level.samenbrug) this.addSamenbrug(level, x);

    level.ground.forEach((ground, j) => {
      this.addSolid(x + ground.x, ground.top, ground.w, height - ground.top);

      const volgende = level.ground[j + 1];
      if (level.samenbrug) return;
      if (volgende && volgende.x > ground.x + ground.w) {
        const links = x + ground.x + ground.w;
        this.addObstakel("gat", links, x + volgende.x, {
          van: ground.top,
          naar: volgende.top,
          tutorial,
          merk: {
            x: (links + x + volgende.x) / 2,
            y: Math.min(ground.top, volgende.top) - MERK_BOVEN,
          },
        });
        if (tutorial) this.lijnBegin(this.obstakels.at(-1));
      }
    });

    (level.walls ?? []).forEach((wall) => {
      const links = x + wall.x;
      this.addObstakel("muur", links, links + wall.w, {
        merk: { x: links + wall.w / 2, y: wall.top - wall.h - MERK_BOVEN / 2 },
      });
      if (tutorial) this.tekenBlok(links, wall.top - wall.h, wall.w, wall.h);
      POTLODEN.forEach((potlood) => {
        const top = wall.top - wall.h + potlood.lager;
        this.addSolid(
          links + potlood.van * wall.w,
          top,
          (potlood.tot - potlood.van) * wall.w,
          wall.top - top,
          KAAL_KLEUR.obstakel,
        );
      });
    });
    (level.ceilings ?? []).forEach((ceiling) => {
      const scale = SIZE.height / 1080;
      const center = x + ceiling.x + ceiling.w / 2;
      const top = ceiling.bottom - 60 * scale;
      this.addSolid(
        center - 180 * scale,
        top,
        360 * scale,
        60 * scale,
        KAAL_KLEUR.obstakel,
      );
      this.addObstakel("plafond", center - 180 * scale, center + 180 * scale, {
        merk: { x: center, y: ceiling.bottom - MERK_BOVEN },
      });
      this.addSolid(
        center - 130 * scale,
        0,
        260 * scale,
        top,
        KAAL_KLEUR.obstakel,
      );
      if (tutorial) {
        this.tekenBlok(
          center - 130 * scale,
          -PAPIER_BUITEN,
          260 * scale,
          ceiling.bottom + PAPIER_BUITEN,
        );
      }
    });
    (level.ladders ?? []).forEach((ladder) => {
      const rect = this.add
        .rectangle(x + ladder.x, ladder.top, 40, ladder.bottom - ladder.top)
        .setOrigin(0);
      if (KAAL) rect.setStrokeStyle(2, KAAL_KLEUR.obstakel);
      const boven = level.ground.find((g) => g.x + g.w > ladder.x + 40);
      this.addObstakel("ladder", x + ladder.x, x + ladder.x + 40, {
        rect,
        naar: boven.top,
        merk: { x: x + ladder.x + 20, y: (ladder.top + ladder.bottom) / 2 },
      });
    });
    if (level.gate) {
      this.gate = this.add
        .rectangle(x + level.gate.x, level.gate.top - 80, 40, 80)
        .setOrigin(0);
      if (KAAL) this.gate.setFillStyle(0x7a5230);
    }
    this.obstakels.slice(eerste).forEach((o) => (o.level = i + 1));
  }

  addSamenbrug(level, x) {
    const [gat] = gatenVan(level);
    const links = x + gat.links;
    const rechts = x + gat.rechts;
    const lijn = maakLijn(this, links, rechts, false);
    const brug = maakSamenbrug({ ...gat, links, rechts });
    brug.delen.forEach((deel) => {
      const midden = lijn.punt((deel.van + deel.tot) / 2);
      deel.plekX = midden.x;
      deel.merk = { x: midden.x, y: midden.y - MERK_BOVEN };
    });
    this.addObstakel("samenbrug", links, rechts, {
      brug,
      lijn,
      beeld: new SamenbrugBeeld(this, brug, lijn),
      merk: lijn.punt(0.5),
    });
  }

  addObstakel(soort, links, rechts, extra = {}) {
    const afstand = soort === "muur" ? MUUR_AFSTAND : 20 + WACHT_AFSTAND;
    const stop = soort === "ladder" ? links + 15 : links - afstand;
    this.obstakels.push({ soort, links, rechts, stop, klaar: false, ...extra });
  }

  tekenTutorialGrond() {
    const { width, height } = SIZE;
    const stukken = TUTORIAL.flatMap((level, i) =>
      level.ground.map((ground) => ({
        x: (i + EERSTE - 1) * width + ground.x,
        w: ground.w,
        top: ground.top,
      })),
    );
    stukken[0].x -= INTRO_GROND;
    stukken[0].w += INTRO_GROND;
    const samen = [];
    stukken.forEach((stuk) => {
      const vorige = samen.at(-1);
      const sluitAan = vorige && vorige.x + vorige.w === stuk.x;
      if (sluitAan && vorige.top === stuk.top) vorige.w += stuk.w;
      else samen.push(stuk);
    });
    samen.forEach(({ x, w, top }) => {
      this.tekenBlok(x, top, w, height + PAPIER_BUITEN - top);
    });
    if (KAAL) return;
    this.tutorialBlokken.push(
      maakPapier(
        this,
        -PAPIERRAND,
        -PAPIER_BUITEN,
        PAPIERRAND + 3,
        height + 2 * PAPIER_BUITEN,
      ).setDepth(
        PAPIERRAND_DIEPTE,
      ),
    );
  }

  tekenBlok(x, y, w, h) {
    if (KAAL) return;
    this.tutorialBlokken.push(
      maakPapier(this, x, y, w, h).setDepth(BLOK_DIEPTE),
    );
  }

  addSolid(x, y, w, h, kleur = KAAL_KLEUR.grond) {
    const rect = this.add
      .rectangle(x, y, w, h, KAAL ? kleur : 0x333333)
      .setOrigin(0);
    rect.setVisible(KAAL);
    this.solid.add(rect);
  }
  toonStatus(obstakel) {
    if (!TEST) return;
    const inBeeld = femto.spelers.map((speler) => (speler ? "ja" : "nee"));
    let tekst = femto.verbonden
      ? `Femto: verbonden, in beeld: ${inBeeld.join(" / ")}`
      : "Femto: niet verbonden, speel met de toetsen";
    if (this.debug) {
      const nodig =
        obstakel?.soort === "gat" ? brugHoek(obstakel).toFixed(0) : "-";
      tekst += `\n\nbrug ${femto.fps} fps, beurt: ${obstakel?.speler ?? "-"}${obstakel?.brug ? ` (${obstakel.brug.fase})` : ""}, nodig: ${nodig}°`;
      const { berichten, leeftijd, tussenMax, toestand } = femto.meting;
      tekst += `\nontvangen ${berichten}/s (${toestand}), beeld ${leeftijd ?? "-"} ms oud, grootste gat ${tussenMax} ms`;
      gebaren.forEach((staat, s) => {
        const hoek = staat.armen === null ? "-" : staat.armen.toFixed(0);
        tekst += [
          "",
          `speler ${s + 1}: armen ${hoek}°, recht ${houdtHouding(s, HOUDING.recht) ? "ja" : "nee"}, schuin ${houdtHouding(s, HOUDING.schuin) ? "ja" : "nee"}, ladder ${staat.ladder ? "ja" : "nee"}`,
          `hoogte ${staat.hoogte.toFixed(2)} (spring > ${GEBAAR.springIn}, buk < -${GEBAAR.bukIn}), bukt ${staat.bukt ? "ja" : "nee"}`,
        ].join("\n");
      });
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
    o.lijn ??= maakLijn(this, o.links, o.rechts, o.tutorial && o, o);
    if (o.soort === "ladder") {
      const { centerX, bottom } = o.rect.getBounds();
      return { x: centerX, y: o.lijn.y ?? bottom };
    }
    return { x: o.lijn.x, y: o.lijn.y ?? this.grondOp(o.links - 1) };
  }

  lijnPunt() {
    const o = this.obstakels.find((o) => o.begonnen && !o.klaar);
    if (o === undefined) return null;
    if (o.soort === "samenbrug") return this.samenbrugPunt(o);
    const punt = this.lijnBegin(o);
    if (!o.vast) return { ...punt, strak: this.puntje.isBij(punt) };
    return { ...punt, strak: true };
  }

  samenbrugPunt(o) {
    const { brug } = o;
    const groeit = (d) => vol(d) > 0 && vol(d) < 1;
    const deel =
      brug.delen.find((d) => brug.houdt[d.speler] && groeit(d)) ??
      brug.delen.find(groeit);
    if (!deel) return null;
    const [van, tot] = stuk(deel);
    return { ...o.lijn.punt(deel.van === 0 ? tot : van), strak: true };
  }

  stilBij(obstakel) {
    if (obstakel?.wachtSinds === undefined) return 0;
    return performance.now() - obstakel.wachtSinds;
  }

  isDichtbij(o) {
    if (o === undefined || this.intro || this.overgang) return false;
    return o.level === this.level && o.stop - this.block.x < BORD_VOORUIT;
  }

  nadrukVoor(silhouet, o, dichtbij) {
    if (silhouet.speler === null || !dichtbij) return null;
    return wieIsAanDeBeurt(o).includes(silhouet.speler) ? "beurt" : "wacht";
  }

  silhouetPlek(silhouet, o, dichtbij) {
    if (silhouet.speler === null || !dichtbij || o.soort !== "samenbrug") return null;
    return o.brug.delen.find((d) => d.speler === silhouet.speler).plekX;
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
    const houdt = toets.isDown || houdtVast(o) || this.overslaan;
    o.houdtNu = houdt;
    o.begonnen = houdt || o.vast > 0;
    if (!o.begonnen) return;
    const klaarOmTeTekenen = o.vast > 0 || this.puntje.isBij(this.lijnBegin(o));
    const tekent = houdt && klaarOmTeTekenen;
    if (tekent && !o.geluid) {
      o.geluid = true;
      this.sound.play(OBSTAKEL_GELUID[o.soort]);
    }
    o.vast = vulLijn(o.vast ?? 0, tekent, this.game.loop.delta);
    o.lijn.zet(o.vast / LIJN_DUUR[o.soort]);
    if (o.vast < LIJN_DUUR[o.soort]) return;
    o.klaar = true;
    this.overslaan = false;
    if (o.soort === "gat") this.maakBrug(o);
  }

  probeerSamenbrug(o) {
    const nu = performance.now();
    const { brug } = o;
    const toets = (s) =>
      this.toetsen.B.isDown || this.toetsen[s === 0 ? "ONE" : "TWO"].isDown;
    const houdt = (s, deel) => toets(s) || houdtHouding(s, deel.houding, nu);
    if (this.overslaan) {
      maakAf(brug);
      this.overslaan = false;
    }
    if (brug.fase !== "klaar") {
      stapSamenbrug(brug, houdt, this.game.loop.delta, o.speler === ALLEEN);
    }
    o.begonnen = true;
    o.houdtNu = brug.houdt.some(Boolean);
    o.lijn.zetStukken(brug.delen.map(stuk));

    const vult = brug.delen.some((deel) => deel.vast > 0);
    if (vult && !o.geluid) this.sound.play(OBSTAKEL_GELUID.gat);
    o.geluid = vult;
    if (brug.fase !== "klaar") return;
    o.klaar = true;
    this.maakBrug(brug.gat);
    o.beeld.vier();
    this.sound.play("sprong");
  }

  probeer(obstakel) {
    if (obstakel.soort === "samenbrug") return this.probeerSamenbrug(obstakel);
    if (obstakel.soort === "gat" || obstakel.soort === "ladder") {
      return this.probeerLijn(obstakel);
    }
    const toets = OBSTAKEL_TOETS[obstakel.soort];
    const nu = performance.now();
    const gelukt = this.ingedrukt(toets) || gebaarGelukt(obstakel, nu);
    if (!gelukt && !this.overslaan) return;

    obstakel.klaar = true;
    this.overslaan = false;
    this.sound.play(OBSTAKEL_GELUID[obstakel.soort]);
    if (obstakel.soort === "muur") {
      this.block.body.setVelocityY(-SPRONG_SNELHEID);
      spelersVan(obstakel).forEach((s) => (gebaren[s].springAt = -Infinity));
    }
    if (obstakel.soort === "plafond") {
      this.bukTot = obstakel.rechts + KRABBEL_MAAT / 2;
    }
  }

  volgBoog() {
    const { body } = this.block;
    const midden = body.position.x + body.width / 2;
    const brug = this.obstakels
      .flatMap((o) => (o.brug ? [o.brug.gat] : [o]))
      .find((o) => o.volgt && midden > o.links && midden < o.rechts);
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
      this.addSolid(x, y, 8, 8, KAAL_KLEUR.lijn);
    }
  }

  showPage(duur = 600) {
    const { width, height } = SIZE;
    this.pageX = (this.level - 1) * width;
    launcher.scene = "game";
    launcher.level = this.level;

    if (duur === 0) {
      this.cameras.main.centerOn(this.pageX + width / 2, height / 2);
    } else {
      this.cameras.main.pan(
        this.pageX + width / 2,
        height / 2,
        duur,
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
    this.toonTutorial();
  }

  voerOpdrachtenUit() {
    while (launcher.opdrachten.length > 0) {
      const opdracht = launcher.opdrachten.shift();
      if (opdracht.actie === "level") this.goToLevel(opdracht.level);
      if (opdracht.actie === "overslaan") this.overslaan = true;
      if (opdracht.actie === "wachtscherm") this.scene.start("wait");
    }
  }

  update() {
    this.voerOpdrachtenUit();
    this.beweegAchtergrond();
    const grond = this.silhouetGrond();
    const volgend = this.volgendObstakel();
    const dichtbij = this.isDichtbij(volgend);
    this.silhouetten.forEach((silhouet) => {
      silhouet.plek = this.silhouetPlek(silhouet, volgend, dichtbij);
      silhouet.update(grond, this.nadrukVoor(silhouet, volgend, dichtbij));
    });
    this.obstakels.forEach((o) => o.beeld?.update());
    this.toonTijd();
    if (this.intro) return this.speelIntro();
    if (this.overgang) return this.speelOvergang();
    if (this.level === 0 && this.block.x > this.pageX + OVERGANG_X) {
      return this.startOvergang();
    }
    const obstakel = this.volgendObstakel();
    const wacht = obstakel !== undefined && this.block.x >= obstakel.stop;
    if (wacht) {
      obstakel.wachtSinds ??= performance.now();
      this.probeer(obstakel);
      if (obstakel.houdtNu) obstakel.wachtSinds = performance.now();
    }
    this.toonStatus(obstakel);
    this.spelermerken.update(obstakel, {
      dichtbij: this.isDichtbij(obstakel),
      inBeeld: femto.verbonden ? femto.spelers.map(Boolean) : [true, true],
      houdt: obstakel?.brug?.houdt ?? [false, false],
    });
    this.regie.update(obstakel, wacht);
    const stil = this.stilBij(obstakel);
    const uitleg =
      this.level < 1 && wacht && !obstakel.klaar && !obstakel.houdtNu;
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
    const bukken =
      this.toetsen.DOWN.isDown ||
      (obstakel !== undefined &&
        spelersVan(obstakel).some((s) => gebaren[s].bukt));
    const crouch =
      (bukken && !ladder) || !roomToStand || this.block.x < this.bukTot;
    this.block.setScale(1, crouch ? 0.5 : 1);
    this.volgKrabbels(crouch);

    const { width, height } = SIZE;

    if (this.block.y > height + 50) {
      const start = pagina(this.level).ground[0];
      this.block.body.reset(this.pageX + start.x + 40, start.top - 40);
      this.sound.play("foutje");
      this.regie.gevallen();
    }
    if (this.gate && this.block.x > this.gate.x + 20) {
      this.sound.play("deur");
      stuur({ type: "wereld", tekeningen: this.tekeningen });
      this.scene.start("end", { tekeningen: this.tekeningen });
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
