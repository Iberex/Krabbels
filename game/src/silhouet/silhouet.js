import { SIZE, RESOLUTION, SILHOUET_SCHAAL } from "../config.js";
import { femto } from "../beweging/femto.js";
import { gebaren, GEBAAR } from "../beweging/gebaren.js";
import { figuurKlaar, tekenFiguur, figuurOmtrek } from "./figuur.js";
import { tekenKrijtlijn } from "./krijtlijn.js";
import { STAND, uitLichaam, metHoogte, maakBeweging } from "./pose.js";
import { kiesSpeler, spelerVan } from "./spelers.js";

const BREED = 900;
const HOOG = 1000;
const VOET = 940;
const DEKKING = 0.75;
const DIEPTE = -7.5;
const ONDER_KRABBEL = 60;
const VEER = 4;
const BEELDEN_PER_SECONDE = 15;
const X_SNELHEID = 6;
const OMTREK_DUUR = 3000;
const KLEUR_DUUR = 600;
const NADRUK = { beurt: 0.92, wacht: 0.38 };
const NADRUK_SNELHEID = 5;
const VERVAAG = 0.45;
const VERSCHIJN = 0.25;

export class Silhouet {
  constructor(scene, speler, achter) {
    this.scene = scene;
    this.speler = speler;
    this.vast = null;
    this.achter = achter;
    const sleutel = `pop${speler ?? ""}`;
    this.px = SILHOUET_SCHAAL * RESOLUTION;
    this.bericht = null;
    this.doel = STAND;
    this.houding = STAND;
    this.beweging = maakBeweging();
    this.stap = null;
    this.x = null;
    this.fase = "levend";
    this.intekening = null;
    this.voetY = null;
    this.doelY = null;
    this.vaart = 0;
    this.kleur = spelerVan(speler).kleur;
    this.nadruk = null;
    this.dekking = DEKKING;
    this.plek = null;
    this.zicht = 0;
    if (scene.textures.exists(sleutel)) scene.textures.remove(sleutel);
    this.doek = scene.textures.createCanvas(
      sleutel,
      Math.ceil(BREED * this.px),
      Math.ceil(HOOG * this.px),
    );
    this.beeld = scene.add
      .image(0, 0, sleutel)
      .setOrigin(0.5, VOET / HOOG)
      .setScale(1 / RESOLUTION)
      .setDepth(DIEPTE)
      .setAlpha(DEKKING)
      .setVisible(false);
  }

  maten() {
    return [(BREED / 2) * this.px, VOET * this.px, this.px];
  }

  wisDoek() {
    const ctx = this.doek.getContext();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.doek.width, this.doek.height);
    return ctx;
  }

  teken(pose) {
    tekenFiguur(this.wisDoek(), pose, ...this.maten(), this.kleur);
    this.doek.refresh();
  }

  // Na de handcheck: een silhouet zonder vaste speler blijft bij het slot dat zwaaide.
  zetVast(slot) {
    if (this.speler === null) this.vast = slot;
  }

  verberg() {
    this.fase = "verborgen";
  }

  magTekenen() {
    if (this.fase === "verborgen") this.fase = "wacht";
  }

  toonDirect() {
    this.fase = "levend";
    this.intekening = null;
    this.zicht = 1;
    this.beeld.setAlpha(this.dekking);
    this.stap = null;
  }

  get tekent() {
    return this.fase === "tekent";
  }

  get af() {
    return this.fase === "levend";
  }

  startIntekenen(speler, nummer, dt) {
    this.leesBericht(speler, nummer);
    this.beweging.volg(this.doel, dt);
    const pose = this.beweging.pose();
    const vulling = document.createElement("canvas");
    vulling.width = this.doek.width;
    vulling.height = this.doek.height;
    tekenFiguur(vulling.getContext("2d"), pose, ...this.maten(), this.kleur);
    this.intekening = {
      start: this.scene.time.now,
      pose,
      vulling,
      punten: figuurOmtrek(pose, ...this.maten()),
    };
    this.x = this.doelX();
    this.fase = "tekent";
    this.beeld.setAlpha(1);
    this.tekenIn();
  }

  tekenIn() {
    const { start, pose, vulling, punten } = this.intekening;
    const tijd = this.scene.time.now - start;
    const kleur = Math.max(0, Math.min(1, (tijd - OMTREK_DUUR) / KLEUR_DUUR));
    if (kleur === 1) {
      this.toonDirect();
      this.teken(pose);
    } else {
      const ctx = this.wisDoek();
      ctx.globalAlpha = DEKKING * kleur;
      ctx.drawImage(vulling, 0, 0);
      ctx.globalAlpha = 1;
      const deel = Math.min(1, tijd / OMTREK_DUUR);
      tekenKrijtlijn(ctx, punten, deel, 1 - kleur, this.px);
      this.doek.refresh();
    }
    this.zetPlek();
  }

  get tekenPunt() {
    if (!this.tekent) return null;
    const { start, punten } = this.intekening;
    const deel = Math.min(1, (this.scene.time.now - start) / OMTREK_DUUR);
    const [x, y] = punten[Math.floor(deel * (punten.length - 1))];
    return {
      x: this.x + (x - this.doek.width / 2) / RESOLUTION,
      y: (this.voetY ?? SIZE.height) + (y - VOET * this.px) / RESOLUTION,
      strak: true,
    };
  }

  volgHoogte(grond, dt) {
    if (grond !== null) {
      this.doelY = Math.min(SIZE.height, grond + ONDER_KRABBEL);
    }
    if (this.doelY === null) return;
    this.voetY ??= this.doelY;
    this.vaart +=
      ((this.doelY - this.voetY) * VEER * VEER - this.vaart * 2 * VEER) * dt;
    this.voetY += this.vaart * dt;
  }

  leesBericht(speler, nummer) {
    if (speler === this.bericht) return;
    this.bericht = speler;
    const nieuw = uitLichaam(speler.gewrichten, speler.onzeker);
    this.houding = nieuw ? { ...this.houding, ...nieuw } : STAND;
    const { springt, luchtAt, hoogte, ladder } = gebaren[nummer];
    const vrij = !springt && performance.now() - luchtAt > GEBAAR.landTijd;
    this.doel = metHoogte(this.houding, hoogte, ladder, vrij);
  }

  beweeg(speler, nummer, dt) {
    this.leesBericht(speler, nummer);
    this.beweging.volg(this.doel, dt);
    this.x ??= this.doelX();
    this.x += (this.doelX() - this.x) * (1 - Math.exp(-dt * X_SNELHEID));

    const stap = Math.floor((this.scene.time.now / 1000) * BEELDEN_PER_SECONDE);
    if (stap === this.stap) return;
    this.stap = stap;
    this.teken(this.beweging.pose());
  }

  vergeet() {
    this.beweging.vergeet();
    this.houding = STAND;
    this.stap = null;
    this.x = null;
  }

  doelX() {
    return this.plek ?? this.scene.block.x - this.achter;
  }

  zetNadruk(nadruk, dt) {
    this.nadruk = nadruk;
    const doel = NADRUK[nadruk] ?? DEKKING;
    this.dekking += (doel - this.dekking) * (1 - Math.exp(-dt * NADRUK_SNELHEID));
    if (!this.tekent) this.beeld.setAlpha(this.dekking);
  }

  zetPlek() {
    this.beeld
      .setPosition(this.x, this.voetY ?? SIZE.height)
      .setVisible(true);
  }

  update(grond, nadruk = null) {
    const dt = Math.min(0.05, this.scene.game.loop.delta / 1000);
    this.volgHoogte(grond, dt);
    this.zetNadruk(nadruk, dt);
    if (this.tekent) return this.tekenIn();

    const nummer = kiesSpeler(femto.spelers, this.speler ?? this.vast);
    const speler = femto.spelers[nummer];
    if (!figuurKlaar() || this.fase === "verborgen") {
      this.beeld.setVisible(false);
      this.zicht = 0;
      return this.vergeet();
    }
    if (speler === null) return this.vervaag(dt);
    if (this.fase === "wacht") return this.startIntekenen(speler, nummer, dt);

    this.zicht = Math.min(1, this.zicht + dt / VERSCHIJN);
    this.beweeg(speler, nummer, dt);
    this.beeld.setAlpha(this.dekking * this.zicht);
    this.zetPlek();
  }

  vervaag(dt) {
    this.zicht = Math.max(0, this.zicht - dt / VERVAAG);
    if (this.zicht === 0 || this.x === null) {
      this.beeld.setVisible(false);
      return this.vergeet();
    }
    this.beeld.setAlpha(this.dekking * this.zicht);
    this.zetPlek();
  }
}
