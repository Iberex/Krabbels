import * as Phaser from "phaser";
import { SIZE, TEST } from "../config.js";
import { maakKrabbel, tekenKrabbel } from "../krabbel.js";
import { verbindWereld, stuurWereld } from "./verbinding.js";
import { maakFase, FEEST_DUUR } from "./fase.js";
import { maakScorebord } from "./scorebord.js";
import { EINDE } from "../einde/instellingen.js";
import { PLATFORMS, DEUR, LIJNEN, route, kiesPlek, boog, opPad, padLengte } from "./plekken.js";

// De gedeelde wereld: hier wonen de Krabbels nadat ze door de deur gegaan zijn.
// Design: Figma JEF26-DESIGN, frame "end_screen" (551:2). De export heeft 4 px rand rondom.
const ACHTERGROND = { sleutel: "end_screen", bestand: "wereld/end_screen.png", rand: 4 };
const D = SIZE.width / 1920; // design-px naar wereld
const GROOTTE = 0.65; // t.o.v. de Krabbel in het spel
const SNELHEID = 110; // design-px per seconde
const SPRONG_DUUR = 0.55; // seconden, plus wat extra voor een verre sprong
const VERSCHIJNEN = 500;
const BUITEN = { x: [480, 310], platform: "linksBoven" }; // net buiten de deur, waar ze vieren (met twee: naast elkaar)
const VIEREN = 5000;
const NA_LICHT = 700; // eerst gaat het scherm aan, dan komt hun Krabbel uit de deur
const TUSSEN = 500;
const ZWAAIEN = 2500;
const RUST = { min: 1500, max: 5000 };
const WANDEL_KANS = 0.85;
const HOP = { hoogte: 26, tempo: 9 };

// Het hele scherm vullen, ook als het niet 16:9 is: liever een randje kwijt dan lege balken.
function vulScherm(scene) {
  const pas = () => {
    const { width, height } = scene.scale.gameSize;
    scene.cameras.main.setZoom(Math.max(width / SIZE.width, height / SIZE.height));
    scene.cameras.main.centerOn(SIZE.width / 2, SIZE.height / 2);
  };
  pas();
  scene.scale.on("resize", pas);
  scene.events.once("shutdown", () => scene.scale.off("resize", pas));
}

export class WereldScene extends Phaser.Scene {
  constructor() {
    super("wereld");
  }

  preload() {
    this.load.image(ACHTERGROND.sleutel, ACHTERGROND.bestand);
    Object.entries(LIJNEN).forEach(([naam, lijn]) => this.load.image(`lijn-${naam}`, lijn.beeld.bestand));
  }

  create() {
    vulScherm(this);
    const { rand } = ACHTERGROND;
    this.add
      .image(-rand * D, -rand * D, ACHTERGROND.sleutel)
      .setOrigin(0)
      .setDisplaySize((1920 + 2 * rand) * D, (1080 + 2 * rand) * D)
      .setDepth(-10);
    // De brug en de helling liggen er altijd, zoals in het spel na een gelukte beweging.
    Object.entries(LIJNEN).forEach(([naam, { beeld }]) => {
      this.add
        .image(beeld.x * D, beeld.y * D, `lijn-${naam}`)
        .setOrigin(0)
        .setScale(D)
        .setDepth(-5);
    });
    this.krabbels = [];
    this.ids = new Set();
    // Wie tijdens het spel door de deur gaat, wacht tot Puntje naar dit scherm wijst.
    this.aanDeDeur = [];
    this.fase = maakFase();
    this.bord = maakScorebord(document.getElementById("bord"));
    this.bordIn = 0;
    this.scores = { top: [], laatste: null };
    this.hun = null;
    this.gevuld = null;
    verbindWereld((bericht) => this.ontvang(bericht));
    if (TEST) {
      this.input.keyboard.on("keydown-R", () => stuurWereld({ type: "leegmaken" }));
    }
  }

  ontvang(bericht) {
    if (bericht.type === "bewoners") {
      const ids = bericht.lijst.map((tekening) => tekening.id);
      this.krabbels
        .filter((krabbel) => !ids.includes(krabbel.id))
        .forEach((krabbel) => this.vertrek(krabbel.id));
      bericht.lijst.forEach((tekening) => this.voegToe(tekening, false));
    }
    if (bericht.type === "nieuw") {
      if (this.fase.stand(this.nu()).fase === "wachten") this.voegToe(bericht.krabbel, true);
      else this.aanDeDeur.push(bericht.krabbel);
    }
    if (bericht.type === "vertrek") {
      this.aanDeDeur = this.aanDeDeur.filter((tekening) => tekening.id !== bericht.id);
      this.vertrek(bericht.id);
    }
    if (bericht.type === "scorebord") this.scores = bericht;
    if (bericht.type === "wereldfase" && this.fase.ontvang(bericht.fase, this.nu())) this.nieuweFase(bericht.fase);
  }

  nu() {
    return performance.now() / 1000;
  }

  nieuweFase(fase) {
    if (fase !== "einde" && fase !== "wachten") return;
    // de server wist "laatste" zodra het grote scherm weer wacht; het feest duurt hier langer, dus onthouden
    if (fase === "einde") this.hun = this.scores;
    this.aanDeDeur.splice(0).forEach((tekening, i) => {
      this.time.delayedCall(NA_LICHT + i * TUSSEN, () => this.voegToe(tekening, true, fase === "einde" ? i : null));
    });
  }

  toonFase(delta) {
    const nu = this.nu();
    const { zwart, feest, bord } = this.fase.stand(nu);
    document.getElementById("zwart").classList.toggle("aan", zwart);
    const scores = feest && this.hun ? this.hun : this.scores;
    if (this.gevuld?.scores !== scores || this.gevuld.feest !== feest) {
      this.gevuld = { scores, feest };
      this.bord.vul(scores, { hun: feest });
    }
    this.bordIn = Phaser.Math.Clamp(this.bordIn + (bord ? 1 : -1) * (delta / 800), 0, 1);
    this.bord.toon(this.bordIn, nu);
  }

  bezet(behalve) {
    return this.krabbels.filter((k) => k !== behalve && !k.vertrekt && k.plek).map((k) => k.plek);
  }

  // feest = hun volgnummer als ze net gewonnen hebben (groter, en ze vieren tot het feest gedaan is), anders null
  voegToe(tekening, binnenkomen, feest = null) {
    if (this.ids.has(tekening.id)) return;
    this.ids.add(tekening.id);
    const sleutel = `krabbel${tekening.id}`;
    this.textures.once(`addtexture-${sleutel}`, () => {
      const krabbel = maakKrabbel(this, tekening.id, tekening);
      krabbel.id = tekening.id;
      krabbel.verschuiving = Math.random() * Math.PI * 2;
      krabbel.houder = this.add.container(0, 0, [krabbel.lijf, krabbel.benen]).setScale(GROOTTE);
      krabbel.plek = kiesPlek(this.bezet());
      if (binnenkomen) {
        krabbel.plaats = { x: DEUR.x, y: DEUR.y, platform: DEUR.platform };
        krabbel.richting = 1;
        krabbel.houder.setAlpha(0);
        this.tweens.add({ targets: krabbel.houder, alpha: 1, duration: VERSCHIJNEN });
        krabbel.feest = feest !== null;
        if (krabbel.feest) this.maakGroter(krabbel);
        const buiten = BUITEN.x[(feest ?? 0) % BUITEN.x.length];
        const duur = krabbel.feest ? (FEEST_DUUR - 4) * 1000 : VIEREN;
        this.ga(krabbel, route(DEUR.platform, DEUR.x, BUITEN.platform, buiten), () => this.vier(krabbel, duur));
      } else {
        const { platform, x } = krabbel.plek;
        krabbel.plaats = { x, y: PLATFORMS[platform].y, platform };
        krabbel.richting = Math.random() < 0.5 ? -1 : 1;
        this.rust(krabbel);
      }
      this.krabbels.push(krabbel);
    });
    this.textures.addBase64(sleutel, tekening.png);
  }

  ga(krabbel, stappen, klaar) {
    krabbel.stappen = stappen;
    krabbel.gelopen = 0;
    krabbel.sprong = null;
    krabbel.klaar = klaar;
  }

  naarPlek(krabbel) {
    const { platform, x } = krabbel.plek;
    this.ga(krabbel, route(krabbel.plaats.platform, krabbel.plaats.x, platform, x), () => this.rust(krabbel));
  }

  // Net buiten de deur: hij springt van blijdschap en de anderen springen mee (zwaaien).
  vier(krabbel, duur) {
    krabbel.zwaaiTot = this.time.now + duur;
    this.krabbels.forEach((ander) => {
      if (ander !== krabbel && !ander.vertrekt && !ander.stappen) ander.zwaaiTot = this.time.now + ZWAAIEN;
    });
    this.time.delayedCall(duur, () => {
      if (krabbel.feest) this.tweens.add({ targets: krabbel.houder, scale: GROOTTE, duration: 600 });
      krabbel.feest = false;
      if (!krabbel.vertrekt) this.naarPlek(krabbel);
    });
  }

  maakGroter(krabbel) {
    this.tweens.add({ targets: krabbel.houder, scale: (GROOTTE * EINDE.krabbel) / 100, duration: 2400, ease: "Cubic.easeOut" });
  }

  rust(krabbel) {
    krabbel.stappen = null;
    krabbel.wandelOp = this.time.now + Phaser.Math.Between(RUST.min, RUST.max);
  }

  wandel(krabbel) {
    if (Math.random() > WANDEL_KANS) {
      krabbel.richting *= -1;
      this.rust(krabbel);
      return;
    }
    krabbel.plek = kiesPlek(this.bezet(krabbel));
    this.naarPlek(krabbel);
  }

  vertrek(id) {
    const krabbel = this.krabbels.find((k) => k.id === id);
    if (!krabbel || krabbel.vertrekt) return;
    krabbel.vertrekt = true;
    krabbel.zwaaiTot = 0;
    const { platform, x } = krabbel.plaats;
    this.ga(krabbel, route(platform, x, DEUR.platform, DEUR.x), () => this.verdwijn(krabbel));
  }

  verdwijn(krabbel) {
    krabbel.stappen = null;
    krabbel.weg = true;
    this.tweens.add({
      targets: krabbel.houder,
      alpha: 0,
      duration: VERSCHIJNEN,
      onComplete: () => {
        krabbel.houder.destroy();
        this.textures.remove(`krabbel${krabbel.id}`);
        this.textures.remove(`benen${krabbel.id}`);
        this.krabbels = this.krabbels.filter((k) => k !== krabbel);
        this.ids.delete(krabbel.id);
      },
    });
  }

  // Eén stap van de tocht verder. Geeft terug of hij loopt (voor de beentjes).
  stap(krabbel, dt) {
    const stap = krabbel.stappen[0];
    if (!stap) {
      krabbel.stappen = null;
      krabbel.klaar?.();
      return false;
    }
    const plaats = krabbel.plaats;
    if (stap.soort === "loop") {
      const over = stap.x - plaats.x;
      const beweeg = SNELHEID * dt;
      if (Math.abs(over) > 0.5) krabbel.richting = Math.sign(over);
      if (Math.abs(over) <= beweeg) {
        krabbel.plaats = { x: stap.x, y: stap.y, platform: stap.platform };
        krabbel.stappen.shift();
      } else {
        krabbel.plaats = { ...plaats, x: plaats.x + Math.sign(over) * beweeg, y: stap.y };
      }
      return true;
    }
    if (stap.soort === "pad") {
      stap.lengte ??= padLengte(stap.punten);
      krabbel.gelopen = (krabbel.gelopen ?? 0) + SNELHEID * dt;
      const punt = opPad(stap.punten, krabbel.gelopen);
      if (Math.abs(punt.x - plaats.x) > 0.1) krabbel.richting = Math.sign(punt.x - plaats.x);
      krabbel.plaats = { ...punt, platform: stap.platform };
      if (krabbel.gelopen >= stap.lengte) {
        krabbel.gelopen = 0;
        krabbel.stappen.shift();
      }
      return true;
    }
    krabbel.sprong ??= { t: 0, duur: SPRONG_DUUR + Math.hypot(stap.naar.x - stap.van.x, stap.naar.y - stap.van.y) / 1500 };
    krabbel.sprong.t = Math.min(1, krabbel.sprong.t + dt / krabbel.sprong.duur);
    krabbel.richting = Math.sign(stap.naar.x - stap.van.x) || krabbel.richting;
    const punt = boog(stap.van, stap.naar, stap.hoogte, krabbel.sprong.t);
    krabbel.plaats = { ...punt, platform: stap.platform };
    if (krabbel.sprong.t >= 1) {
      krabbel.sprong = null;
      krabbel.stappen.shift();
    }
    return false;
  }

  update(time, delta) {
    this.toonFase(delta);
    const dt = Math.min(delta, 100) / 1000;
    const seconden = time / 1000;
    this.krabbels.forEach((krabbel) => {
      let loopt = false;
      if (krabbel.stappen) loopt = this.stap(krabbel, dt);
      else if (!krabbel.weg && !krabbel.vertrekt && time > krabbel.wandelOp && !(krabbel.zwaaiTot > time)) {
        this.wandel(krabbel);
      }
      const hop =
        krabbel.zwaaiTot > time && !krabbel.stappen
          ? Math.abs(Math.sin((seconden + krabbel.verschuiving) * HOP.tempo)) * HOP.hoogte
          : 0;
      tekenKrabbel(krabbel, { x: 0, y: 0 }, seconden, loopt);
      krabbel.benen.setFlipX(krabbel.richting < 0);
      krabbel.houder.setPosition(krabbel.plaats.x * D, (krabbel.plaats.y - hop) * D).setDepth(krabbel.plaats.y);
    });
  }
}
